const {
  successResponse,
  errorResponse,
  requiredmessage,
  selectWithJoins,
} = require("../../../helper/index.js");
const { getFinancialYearById } = require("../../../helper/financialYear.js");
const { generateVoucherNo } = require("../../../helper/billNoGenerator.js");

const db = require("../../../modelses");
const PartsIssue = db.partsissue;
const PartsIssueItem = db.partsissueitem;
const PartsIssueManager = db.partsissuemanager;
const sequelize = db.sequelize;

const genIssueNo = (companyId, financialYearId, requestType) =>
  generateVoucherNo({
    companyId,
    financialYearId,
    tableName: "partsissue",
    idColumn: "partsIssueId",
    prefixFor: requestType === "Return" ? "PARTS RETURN" : "PARTS ISSUE",
    extraWhere: { requestType },
  });

// is job card me item-wise net issued = issue - return
const getNetIssuedByItem = async (companyId, jobCardId) => {
  const heads = await selectWithJoins(
    "partsissue",
    [],
    { companyId, jobCardId, delete: 0 },
    ["partsIssueId", "requestType"],
  );
  if (!heads.length) return {};

  const typeById = {};
  heads.forEach((h) => (typeById[h.partsIssueId] = h.requestType));

  const lines = await selectWithJoins(
    "partsissueitem",
    [],
    { partsIssueId: heads.map((h) => h.partsIssueId), companyId, delete: 0 },
    ["partsIssueId", "itemId", "qty"],
  );

  const net = {};
  lines.forEach((l) => {
    const q = Number(l.qty) || 0;
    net[l.itemId] =
      (net[l.itemId] || 0) + (typeById[l.partsIssueId] === "Return" ? -q : q);
  });
  return net;
};

const creatorNames = async (rows) => {
  const ids = [...new Set(rows.map((r) => r.createdBy).filter(Boolean))];
  const map = {};
  if (!ids.length) return map;
  const companies = await selectWithJoins("company", [], { companyId: ids, delete: 0 }, ["companyId", "companyName"]);
  (companies || []).forEach((c) => (map[String(c.companyId)] = c.companyName));
  const employees = await selectWithJoins("employee", [], { employeeId: ids, delete: 0 }, ["employeeId", "employeeName"]);
  (employees || []).forEach((e) => {
    if (!map[String(e.employeeId)]) map[String(e.employeeId)] = e.employeeName;
  });
  return map;
};

// ---------------- NEXT ISSUE / RETURN NO (preview) ----------------
const getNextIssueNo = async (req, res) => {
  try {
    const companyId = req.companyId;
    const { financialYearId, requestType = "Issue" } = req.query;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");
    if (!financialYearId)
      return errorResponse(res, "Financial Year not found. Please select a company year.");

    const fy = await getFinancialYearById(financialYearId, companyId);
    if (!fy) return errorResponse(res, "Invalid Financial Year.");

    const { billNo } = await genIssueNo(companyId, fy.financialYearId, requestType);
    return successResponse(res, { issueNo: billNo }, "Number generated successfully");
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// ---------------- CREATE ----------------
const createPartsIssue = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const {
      requestType, issueDate, jobCardId, financialYearId,
      storeManagerIds, items, createdBy, createdType,
    } = req.body;

    const fy = await getFinancialYearById(financialYearId, companyId);
    if (!fy) return errorResponse(res, "Invalid Financial Year.");

    // job card valid?
    const jc = await selectWithJoins(
      "jobcard",
      [],
      { jobCardId, companyId, delete: 0 },
      ["jobCardId", "jobCardNo"],
    );
    if (!jc.length) return errorResponse(res, "Selected job card was not found.");

    // store managers valid?
    const mgrIds = [...new Set(storeManagerIds.map(Number))];
    const mgrs = await selectWithJoins(
      "employee",
      [],
      { employeeId: mgrIds, companyId, delete: 0 },
      ["employeeId"],
    );
    if (mgrs.length !== mgrIds.length)
      return errorResponse(res, "One or more selected store managers are invalid.");

    // same item dobara aaye to qty jod do
    const byItem = new Map();
    for (const row of items) {
      const id = Number(row.itemId);
      const prev = byItem.get(id);
      if (prev) prev.qty += Number(row.qty);
      else byItem.set(id, { ...row, itemId: id, qty: Number(row.qty) });
    }
    const lines = [...byItem.values()];

    // item master me hain?
    const masters = await selectWithJoins(
      "itemmaster",
      [],
      { itemId: lines.map((l) => l.itemId), companyId, delete: 0 },
      ["itemId"],
    );
    if (masters.length !== lines.length)
      return errorResponse(res, "One or more selected items are invalid.");

    // Return: us job card me jitna net issued hai usse zyada nahi
    if (requestType === "Return") {
      const net = await getNetIssuedByItem(companyId, jobCardId);
      for (const l of lines) {
        const max = Number(net[l.itemId]) || 0;
        if (l.qty > max)
          return errorResponse(
            res,
            `Return qty for "${l.itemName || l.itemCode || "item"}" cannot exceed ${max} (issued qty in this job card)`,
          );
      }
    }

    // number save ke time hi generate, race ho to 3 baar retry
    let row = null;
    for (let attempt = 0; attempt < 3 && !row; attempt++) {
      const { billNo } = await genIssueNo(companyId, fy.financialYearId, requestType);
      const t = await sequelize.transaction();
      try {
        row = await PartsIssue.create(
          {
            companyId,
            financialYearId: fy.financialYearId,
            requestType,
            issueNo: billNo,
            issueDate,
            jobCardId,
            createdBy: createdBy || null,
            createdType: createdType || null,
            delete: 0,
          },
          { transaction: t },
        );

        await PartsIssueItem.bulkCreate(
          lines.map((l) => ({
            partsIssueId: row.partsIssueId,
            companyId,
            itemId: l.itemId,
            itemCode: l.itemCode || null,
            itemName: l.itemName || null,
            hsnCode: l.hsnCode || null,
            itemLocation: l.itemLocation || null,
            qty: l.qty,
            unit: l.unit || null,
            delete: 0,
          })),
          { transaction: t },
        );

        await PartsIssueManager.bulkCreate(
          mgrIds.map((employeeId) => ({
            partsIssueId: row.partsIssueId,
            companyId,
            employeeId,
            delete: 0,
          })),
          { transaction: t },
        );

        await t.commit();
      } catch (err) {
        await t.rollback();
        row = null;
        if (err?.name !== "SequelizeUniqueConstraintError" || attempt === 2) throw err;
      }
    }

    return successResponse(
      res,
      { partsIssueId: row.partsIssueId, issueNo: row.issueNo },
      requestType === "Return" ? "Parts returned successfully" : "Parts issued successfully",
    );
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// ---------------- LIST ----------------
const getPartsIssueList = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { financialYearId, requestType } = req.query;
    const where = { companyId, delete: 0 };
    if (financialYearId) where.financialYearId = financialYearId;
    if (requestType) where.requestType = requestType;

    const rows = await selectWithJoins(
      "partsissue",
      [],
      where,
      [
        "partsIssueId", "requestType", "issueNo", "issueDate", "jobCardId",
        "createdBy", "createdType", "created",
      ],
      [["partsIssueId", "DESC"]],
    );
    if (!rows.length) return successResponse(res, [], "Parts issue list fetched successfully");

    const ids = rows.map((r) => r.partsIssueId);

    const [jobCards, lines] = await Promise.all([
      selectWithJoins(
        "jobcard",
        [],
        { jobCardId: [...new Set(rows.map((r) => r.jobCardId))], companyId },
        ["jobCardId", "jobCardNo"],
      ),
      selectWithJoins(
        "partsissueitem",
        [],
        { partsIssueId: ids, companyId, delete: 0 },
        ["partsIssueId", "itemId", "qty"],
      ),
    ]);

    const jcMap = {};
    jobCards.forEach((j) => (jcMap[j.jobCardId] = j.jobCardNo));

    const totals = {};
    lines.forEach((l) => {
      const t = (totals[l.partsIssueId] ||= { items: 0, qty: 0 });
      t.items += 1;
      t.qty += Number(l.qty) || 0;
    });

    const creators = await creatorNames(rows);

    const data = rows.map((r) => ({
      ...r,
      jobCardNo: jcMap[r.jobCardId] || "",
      totalItems: totals[r.partsIssueId]?.items || 0,
      totalQty: totals[r.partsIssueId]?.qty || 0,
      createdBy: creators[String(r.createdBy)] || r.createdBy,
      createdType: r.createdType || "",
    }));

    return successResponse(res, data, "Parts issue list fetched successfully");
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// ---------------- GET BY ID ----------------
const getPartsIssueById = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { id } = req.params;
    const row = await PartsIssue.findOne({
      where: { partsIssueId: id, companyId, delete: 0 },
      raw: true,
    });
    if (!row) return errorResponse(res, "Parts issue not found.");

    const [lines, mgrs, jc] = await Promise.all([
      PartsIssueItem.findAll({
        where: { partsIssueId: id, companyId, delete: 0 },
        order: [["partsIssueItemId", "ASC"]],
        raw: true,
      }),
      PartsIssueManager.findAll({
        where: { partsIssueId: id, companyId, delete: 0 },
        attributes: ["employeeId"],
        raw: true,
      }),
      selectWithJoins("jobcard", [], { jobCardId: row.jobCardId, companyId }, ["jobCardId", "jobCardNo"]),
    ]);

    const emps = mgrs.length
      ? await selectWithJoins(
          "employee",
          [],
          { employeeId: mgrs.map((m) => m.employeeId), companyId },
          ["employeeId", "employeeName"],
        )
      : [];
    // itemLocation (id) -> location ka naam
    const locIds = [...new Set(lines.map((l) => l.itemLocation).filter(Boolean))];
    const locMap = {};
    if (locIds.length) {
      const locs = await selectWithJoins(
        "location",
        [],
        { locationId: locIds, companyId, delete: 0 },
        ["locationId", "locationName"],
      );
      (locs || []).forEach((l) => (locMap[String(l.locationId)] = l.locationName));
    }
    return successResponse(
      res,
      {
        ...row,
        jobCardNo: jc[0]?.jobCardNo || "",
        storeManagers: emps.map((e) => ({
          id: String(e.employeeId),
          name: e.employeeName,
        })),
               items: lines.map((l) => ({
          ...l,
          itemLocation: locMap[String(l.itemLocation)] || l.itemLocation || "",
        })),
      },
      "Parts issue fetched successfully",
    );
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};
// ---------------- RETURNABLE ITEMS (job card ke issued items) ----------------
const getReturnableItems = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { jobCardId } = req.query;
    if (!jobCardId) return errorResponse(res, "Job card id is required.");

    const net = await getNetIssuedByItem(companyId, Number(jobCardId));
    const itemIds = Object.keys(net).filter((id) => Number(net[id]) > 0).map(Number);
    if (!itemIds.length) return successResponse(res, [], "No returnable items");

    const masters = await selectWithJoins(
      "itemmaster",
      [],
      { itemId: itemIds, companyId, delete: 0 },
      ["itemId", "itemCode", "itemName", "hsnCode", "unit", "itemLocation", "itemCategoryId"],
    );

    const locIds = [...new Set(masters.map((m) => m.itemLocation).filter((v) => v && /^\d+$/.test(String(v))).map(Number))];
    const catIds = [...new Set(masters.map((m) => m.itemCategoryId).filter(Boolean).map(Number))];
    const locRows = locIds.length
      ? await selectWithJoins("location", [], { locationId: locIds, companyId, delete: 0 }, ["locationId", "locationName"])
      : [];
    const catRows = catIds.length
      ? await selectWithJoins("itemcategory", [], { itemCategoryId: catIds, companyId, delete: 0 }, ["itemCategoryId", "categoryName"])
      : [];
    const locName = {}; locRows.forEach((l) => (locName[String(l.locationId)] = l.locationName));
    const catName = {}; catRows.forEach((c) => (catName[String(c.itemCategoryId)] = c.categoryName));

    const data = masters.map((m) => ({
      itemId: Number(m.itemId),
      itemCode: m.itemCode || "",
      itemName: m.itemName || "",
      hsnCode: m.hsnCode || "",
      unit: m.unit || "",
      itemLocation: String(m.itemLocation || ""),
      locationName: locName[String(m.itemLocation)] || "",
      itemCategory: catName[String(m.itemCategoryId)] || "",
      maxQty: Number(net[m.itemId]) || 0,
    }));

    return successResponse(res, data, "Returnable items fetched successfully");
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};
// ---------------- DELETE (soft) ----------------
const deletePartsIssue = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const partsIssueId = req.body?.partsIssueId ?? req.query?.partsIssueId;
    if (!partsIssueId) return errorResponse(res, "Parts issue id is required.");

    const row = await PartsIssue.findOne({
      where: { partsIssueId, companyId, delete: 0 },
    });
    if (!row) return errorResponse(res, "Parts issue not found.");

    // Issue delete karne se pehle: us job card me iske baad Return na ho jo ise cover karta ho
    if (row.requestType === "Issue") {
      const net = await getNetIssuedByItem(companyId, row.jobCardId);
      const lines = await PartsIssueItem.findAll({
        where: { partsIssueId, companyId, delete: 0 },
        raw: true,
      });
      for (const l of lines) {
        if ((Number(net[l.itemId]) || 0) - Number(l.qty) < 0)
          return errorResponse(
            res,
            `Cannot delete: "${l.itemName || l.itemCode}" is already returned against this job card.`,
          );
      }
    }

    const t = await sequelize.transaction();
    try {
      await row.update({ delete: 1, updated: new Date() }, { transaction: t });
      await PartsIssueItem.update({ delete: 1 }, { where: { partsIssueId, companyId }, transaction: t });
      await PartsIssueManager.update({ delete: 1 }, { where: { partsIssueId, companyId }, transaction: t });
      await t.commit();
    } catch (err) {
      await t.rollback();
      throw err;
    }

    return successResponse(res, {}, "Parts issue deleted successfully");
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

module.exports = {
  getNextIssueNo,
  createPartsIssue,
  getPartsIssueList,
  getPartsIssueById,
  getReturnableItems,
  deletePartsIssue,
};