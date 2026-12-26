const {
  successResponse,
  errorResponse,
  requiredmessage,
  selectWithJoins,
} = require("../../../helper/index.js");
const { getFinancialYearById } = require("../../../helper/financialYear.js");
const { generateVoucherNo } = require("../../../helper/billNoGenerator.js");
const { getCompanyForMail } = require("../../../helper/purchaseOrderMail.js");
const { sendMail } = require("../../../helper/mail.js");
const { buildRfqMail } = require("../../../helper/rfqMail.js");
const { newToken, hashToken, addHours } = require("../../../helper/rfqToken.js");

const db = require("../../../modelses");
const Rfq = db.rfq;
const RfqSupplier = db.rfqsupplier;
const RfqItem = db.rfqitem;
const sequelize = db.sequelize;

const LINK_VALID_HOURS = Number(process.env.RFQ_LINK_VALID_HOURS) || 24;

const cleanUrl = (u) => String(u || "").replace(/\/$/, "");

// Frontend URL: request ka Origin (local/live auto) -> Referer -> .env fallback
// Frontend URL: .env (fixed) -> Origin -> Referer
const getPortalBase = (req) => {
  const fixed = cleanUrl(process.env.RFQ_PORTAL_URL || process.env.FRONTEND_URL);
  if (fixed) return fixed;
  if (req.headers.origin) return cleanUrl(req.headers.origin);
  try {
    if (req.headers.referer) return new URL(req.headers.referer).origin;
  } catch (_) {}
  return "";
};
const buildLink = (base, token) => `${base}/rfq-quote/${token}`;

// Supplier ko mail bhejta hai, status return karta hai: sent | failed | no_email
const sendRfqMailToSupplier = async ({
  company,
  supplier,
  rfqNo,
  rfqDate,
  token,
  items,
  portalBase,
}) => {
  if (!supplier?.email) return "no_email";
  if (!portalBase) {
    console.error("RFQ mail skipped: frontend URL could not be determined");
    return "failed";
  }
  try {
    const { subject, html } = buildRfqMail({
      company,
      supplier,
      rfqNo,
      rfqDate,
      link: buildLink(portalBase, token),
      items,
      validHours: LINK_VALID_HOURS,
    });
    const info = await sendMail({
      to: supplier.email,
      subject,
      html,
      fromName: company?.companyName || "Autobook",
      replyTo: company?.email || undefined,
    });
    return info?.accepted?.length ? "sent" : "failed";
  } catch (e) {
    return "failed";
  }
};

// ---------------- GET NEXT RFQ NO (PO ki tarah hi) ----------------
const getNextRfqNo = async (req, res) => {
  try {
    const companyId = req.companyId;
    const { financialYearId } = req.query;
    if (!companyId)
      return requiredmessage(res, "Unauthorized. Please login again.");
    if (!financialYearId)
      return errorResponse(
        res,
        "Financial Year not found. Please select a company year.",
      );

    const fy = await getFinancialYearById(financialYearId, companyId);
    if (!fy) return errorResponse(res, "Invalid Financial Year.");

    const { billNo, fyLabel } = await generateVoucherNo({
      companyId,
      financialYearId: fy.financialYearId,
      tableName: "rfq",
      idColumn: "rfqId",
      prefixFor: "RFQ",
    });

    return successResponse(
      res,
      { rfqNumber: billNo, fyLabel, financialYearId: fy.financialYearId },
      "RFQ number generated successfully",
    );
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// ---------------- CREATE RFQ (save + har supplier ko email link) ----------------
const createRfq = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId)
      return requiredmessage(res, "Unauthorized. Please login again.");

    const { financialYearId, indentId, rfqDate, items, createdBy, createdType } =
      req.body;

    if (!financialYearId)
      return errorResponse(
        res,
        "Financial Year not found. Please select a company year.",
      );
    if (!indentId) return errorResponse(res, "Please select an indent.");
    if (!Array.isArray(items) || items.length === 0)
      return errorResponse(res, "Please add at least one item.");

    const fy = await getFinancialYearById(financialYearId, companyId);
    if (!fy) return errorResponse(res, "Invalid Financial Year.");

    // ---- indent valid hai? ----
    const indentRows = await selectWithJoins(
      "indent",
      [],
      { indentId, companyId, delete: 0 },
      ["indentId", "indentNo"],
    );
    if (indentRows.length === 0)
      return errorResponse(res, "Selected indent was not found.");
    // ---- is indent ka RFQ pehle se ban chuka hai? ----
    const existingRfq = await selectWithJoins(
      "rfq",
      [],
      { indentId, companyId, delete: 0 },
      ["rfqId", "rfqNo"],
    );
    if (existingRfq.length > 0)
      return errorResponse(
        res,
        `RFQ already generated for this indent (${existingRfq[0].rfqNo}).`,
      );
    // ---- item details indent se hi lo (frontend pe bharosa nahi) ----
    const indentItems = await selectWithJoins(
      "indentitem",
      [],
      { indentId, companyId },
      ["itemId", "itemCode", "itemName", "unit", "hsnCode", "taxSlab"],
    );
    const indentItemMap = new Map(indentItems.map((r) => [Number(r.itemId), r]));

    // ---- supplier-wise group (same item + same supplier dobara aaye to ek hi rakhta hai) ----
    const bySupplier = new Map(); // supplierId -> Map(itemId -> row)
    for (const row of items) {
      const itemId = Number(row.itemId);
      const supplierId = Number(row.supplierId);
      const qty = Number(row.qty) || 0;
      const ind = indentItemMap.get(itemId);

      if (!ind)
        return errorResponse(
          res,
          `Item ${itemId} does not belong to the selected indent.`,
        );
      if (!supplierId) return errorResponse(res, `Supplier missing for "${ind.itemName}".`);
      if (qty <= 0)
        return errorResponse(res, `Invalid quantity for "${ind.itemName}".`);

      if (!bySupplier.has(supplierId)) bySupplier.set(supplierId, new Map());
      bySupplier.get(supplierId).set(itemId, {
        itemId,
        itemCode: ind.itemCode || "",
        itemName: ind.itemName || "",
        hsnCode: ind.hsnCode || "",
        unit: ind.unit || "",
        qty,
        gstPct: Number(ind.taxSlab) || 0,
      });
    }

    // ---- suppliers valid hain? ----
    const supplierIds = [...bySupplier.keys()];
    const supRows = await selectWithJoins(
      "account",
      [],
      { id: supplierIds, companyId, delete: 0 },
      ["id", "accountName", "mobileNo", "email"],
    );
    if (supRows.length !== supplierIds.length)
      return errorResponse(res, "One or more selected suppliers are invalid.");
    const supMap = new Map(supRows.map((s) => [Number(s.id), s]));

    // ---- RFQ number ----
    const { billNo } = await generateVoucherNo({
      companyId,
      financialYearId: fy.financialYearId,
      tableName: "rfq",
      idColumn: "rfqId",
      prefixFor: "RFQ",
    });

    const finalRfqDate = rfqDate || new Date().toISOString().slice(0, 10);
    const portalBase = getPortalBase(req);
    // ---- DB save (transaction) ----
    const t = await sequelize.transaction();
    const jobs = []; // mail ke liye
    let rfq;
    try {
      rfq = await Rfq.create(
        {
          companyId,
          financialYearId: fy.financialYearId,
          rfqNo: billNo,
          rfqDate: finalRfqDate,
          indentId,

          createdBy: createdBy || null,
          createdType: createdType || null,
          delete: 0,
        },
        { transaction: t },
      );

      for (const [supplierId, itemMap] of bySupplier) {
        const token = newToken();
        const rs = await RfqSupplier.create(
          {
            rfqId: rfq.rfqId,
            companyId,
            supplierId,
            accessTokenHash: hashToken(token),
            linkExpiresAt: addHours(LINK_VALID_HOURS),
            delete: 0,
          },
          { transaction: t },
        );

        const rows = [...itemMap.values()];
        for (const row of rows) {
          await RfqItem.create(
            {
              rfqId: rfq.rfqId,
              rfqSupplierId: rs.rfqSupplierId,
              companyId,
              supplierId,
              ...row,
              delete: 0,
            },
            { transaction: t },
          );
        }

        jobs.push({
          rfqSupplierId: rs.rfqSupplierId,
          token,
          supplier: supMap.get(supplierId),
          rows,
        });
      }

      await t.commit();
    } catch (err) {
      await t.rollback();
      if (err?.name === "SequelizeUniqueConstraintError")
        return errorResponse(
          res,
          "RFQ number already used. Please reload and try again.",
        );
      throw err;
    }

    // ---- mail (commit ke baad; mail fail ho to bhi RFQ save rahega) ----
    const company = await getCompanyForMail(companyId);
    const mailResults = [];
    for (const job of jobs) {
      const mailStatus = await sendRfqMailToSupplier({
        company,
        supplier: job.supplier,
        rfqNo: billNo,
        rfqDate: finalRfqDate,
        token: job.token,
        items: job.rows,
        portalBase,
      });
      await RfqSupplier.update(
        { mailStatus, mailSentAt: mailStatus === "sent" ? new Date() : null },
        { where: { rfqSupplierId: job.rfqSupplierId } },
      );
      mailResults.push({
        supplierId: job.supplier.id,
        supplierName: job.supplier.accountName,
        mailStatus,
      });
    }

    return successResponse(
      res,
      { rfqId: rfq.rfqId, rfqNumber: billNo, mail: mailResults },
      "RFQ created successfully",
    );
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// ---------------- LIST ----------------
const getRfqList = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId)
      return requiredmessage(res, "Unauthorized. Please login again.");

    const { financialYearId } = req.query;
    const where = { companyId, delete: 0 };
    if (financialYearId) where.financialYearId = financialYearId;

    const rfqs = await selectWithJoins(
      "rfq",
      [],
      where,
      ["rfqId", "rfqNo", "rfqDate", "indentId", "createdBy", "createdType"],
      [["rfqId", "DESC"]],
    );
    if (!rfqs.length) return successResponse(res, [], "RFQ list fetched successfully");

    const rfqIds = rfqs.map((r) => r.rfqId);
    const indentIds = [...new Set(rfqs.map((r) => r.indentId).filter(Boolean))];

    const [indents, suppliers, rfqItems] = await Promise.all([
      selectWithJoins(
        "indent",
        [],
        { indentId: indentIds, companyId, delete: 0 },
        ["indentId", "indentNo"],
      ),
      selectWithJoins(
        "rfqsupplier",
        [],
        { rfqId: rfqIds, companyId, delete: 0 },
        ["rfqId", "quoteStatus"],
      ),
      selectWithJoins(
        "rfqitem",
        [],
        { rfqId: rfqIds, companyId, delete: 0 },
        ["rfqId", "itemId"],
      ),
    ]);

    const indentMap = new Map(indents.map((i) => [i.indentId, i.indentNo]));

    const supByRfq = {};
    suppliers.forEach((s) => {
      (supByRfq[s.rfqId] ||= []).push(s);
    });
    const itemsByRfq = {};
    rfqItems.forEach((i) => {
      (itemsByRfq[i.rfqId] ||= new Set()).add(i.itemId);
    });

    // createdBy naam resolve (Super Admin = company, warna employee)
    const createdByIds = [
      ...new Set(rfqs.map((r) => r.createdBy).filter(Boolean)),
    ];
    let companyMap = {};
    let employeeMap = {};
    if (createdByIds.length) {
      const companies = await selectWithJoins(
        "company",
        [],
        { companyId: createdByIds, delete: 0 },
        ["companyId", "companyName"],
      );
      companyMap = (companies || []).reduce((acc, c) => {
        acc[String(c.companyId)] = c.companyName;
        return acc;
      }, {});
      const employees = await selectWithJoins(
        "employee",
        [],
        { employeeId: createdByIds, delete: 0 },
        ["employeeId", "employeeName"],
      );
      employeeMap = (employees || []).reduce((acc, e) => {
        acc[String(e.employeeId)] = e.employeeName;
        return acc;
      }, {});
    }

    const data = rfqs.map((r) => {
      const sups = supByRfq[r.rfqId] || [];
      const quoted = sups.filter((s) => s.quoteStatus === "Submitted").length;
      const status =
        quoted === 0
          ? "Pending"
          : quoted === sups.length
            ? "Received"
            : "Partially Received";
      const key = String(r.createdBy);
      const createdByName =
        r.createdType === "Super Admin"
          ? companyMap[key]
          : employeeMap[key] || companyMap[key];
      return {
        id: String(r.rfqId),
        rfqNumber: r.rfqNo,
        rfqDate: r.rfqDate,
        indentNo: indentMap.get(r.indentId) || "",
        totalItems: itemsByRfq[r.rfqId] ? itemsByRfq[r.rfqId].size : 0,
        supplierCount: sups.length,
        quotedCount: quoted,
        status,
        createdBy: createdByName || r.createdBy || "",
        createdType: r.createdType || "",
      };
    });

    return successResponse(res, data, "RFQ list fetched successfully");
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// ---------------- GET BY ID (supplier-wise items + submitted rates) ----------------
const getRfqById = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId)
      return requiredmessage(res, "Unauthorized. Please login again.");
    const { id } = req.params;

    const rows = await selectWithJoins(
      "rfq",
      [],
      { rfqId: id, companyId, delete: 0 },
      ["rfqId", "rfqNo", "rfqDate", "indentId", "createdBy", "createdType"],
    );
    if (rows.length === 0) return requiredmessage(res, "RFQ not found.");
    const rfq = rows[0];

    const [indentRows, sups, items] = await Promise.all([
      selectWithJoins(
        "indent",
        [],
        { indentId: rfq.indentId, companyId, delete: 0 },
        ["indentNo", "modelName"],
      ),
      selectWithJoins(
        "rfqsupplier",
        [],
        { rfqId: id, companyId, delete: 0 },
        [
          "rfqSupplierId",
          "supplierId",
          "mailStatus",
          "mailSentAt",
          "quoteStatus",
          "submittedAt",
          "verifiedAt",
          "linkExpiresAt",
        ],
      ),
      selectWithJoins(
        "rfqitem",
        [],
        { rfqId: id, companyId, delete: 0 },
        [
          "rfqItemId",
          "rfqSupplierId",
          "itemId",
          "itemCode",
          "itemName",
          "hsnCode",
          "unit",
          "qty",
          "gstPct",
          "rate",
        ],
      ),
    ]);

    // 👇 createdBy resolve — company ho ya employee
    let createdByName = "";
    if (rfq.createdBy) {
      const companyRows = await selectWithJoins(
        "company",
        [],
        { companyId: rfq.createdBy, delete: 0 },
        ["companyId", "companyName"],
      );
      if (companyRows.length > 0) {
        createdByName = companyRows[0].companyName;
      } else {
        const employeeRows = await selectWithJoins(
          "employee",
          [],
          { employeeId: rfq.createdBy, delete: 0 },
          ["employeeId", "employeeName"],
        );
        if (employeeRows.length > 0) {
          createdByName = employeeRows[0].employeeName;
        }
      }
    }

    const supplierIds = sups.map((s) => s.supplierId);
    const accounts = supplierIds.length
      ? await selectWithJoins(
          "account",
          [],
          { id: supplierIds, companyId, delete: 0 },
          ["id", "accountName", "mobileNo", "email"],
        )
      : [];
    const accMap = new Map(accounts.map((a) => [Number(a.id), a]));

    const suppliers = sups.map((s) => {
      const acc = accMap.get(Number(s.supplierId)) || {};
      return {
        ...s,
        supplierName: acc.accountName || "",
        mobileNo: acc.mobileNo || "",
        email: acc.email || "",
        items: items.filter((i) => i.rfqSupplierId === s.rfqSupplierId),
      };
    });

    return successResponse(
      res,
      {
        ...rfq,
        createdBy: createdByName || rfq.createdBy || "",
        indentNo: indentRows[0]?.indentNo || "",
        modelName: indentRows[0]?.modelName || "",
        suppliers,
      },
      "RFQ fetched successfully",
    );
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// ---------------- RESEND MAIL (naya link banata hai, purana link band) ----------------
const resendRfqMail = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId)
      return requiredmessage(res, "Unauthorized. Please login again.");
    const { rfqSupplierId } = req.params;

    const rs = await RfqSupplier.findOne({
      where: { rfqSupplierId, companyId, delete: 0 },
    });
    if (!rs) return errorResponse(res, "RFQ supplier entry not found.");
    if (rs.quoteStatus === "Submitted")
      return errorResponse(res, "This supplier has already submitted the quotation.");

    const rfq = await Rfq.findOne({
      where: { rfqId: rs.rfqId, companyId, delete: 0 },
      raw: true,
    });
    if (!rfq) return errorResponse(res, "RFQ not found.");

    const supRows = await selectWithJoins(
      "account",
      [],
      { id: rs.supplierId, companyId, delete: 0 },
      ["id", "accountName", "email"],
    );
    if (!supRows.length) return errorResponse(res, "Supplier not found.");
    if (!supRows[0].email)
      return errorResponse(res, "This supplier has no email address saved.");

    const rows = await RfqItem.findAll({
      where: { rfqSupplierId: rs.rfqSupplierId, delete: 0 },
      order: [["rfqItemId", "ASC"]],
      raw: true,
    });

    const token = newToken();
    await rs.update({
      accessTokenHash: hashToken(token),
      linkExpiresAt: addHours(LINK_VALID_HOURS),
      verifyAttempts: 0,
      sessionTokenHash: null,
      sessionExpiresAt: null,
    });

    const company = await getCompanyForMail(companyId);
    const mailStatus = await sendRfqMailToSupplier({
      company,
      supplier: supRows[0],
      rfqNo: rfq.rfqNo,
      rfqDate: rfq.rfqDate,
      token,
      items: rows,
      portalBase: getPortalBase(req),
    });
    await rs.update({
      mailStatus,
      mailSentAt: mailStatus === "sent" ? new Date() : rs.mailSentAt,
    });

    if (mailStatus !== "sent")
      return errorResponse(res, "Mail could not be sent. Please try again.");
    return successResponse(res, { mailStatus }, "RFQ mail sent successfully");
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

module.exports = {
  getNextRfqNo,
  createRfq,
  getRfqList,
  getRfqById,
  resendRfqMail,
};