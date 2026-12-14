const {
  successResponse,
  errorResponse,
  requiredmessage,
  saveModel,
  selectWithJoins,
} = require("../../../helper/index.js");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const QRCode = require("qrcode");
const { getFinancialYearById } = require("../../../helper/financialYear.js");
const { generateVoucherNo } = require("../../../helper/billNoGenerator.js");
const { updateAccountBalance } = require("../../../helper/accountBalance.js");
const { htmlToPdf } = require("../../../helper/pdfBrowser.js");
const { buildServiceInvoiceHtml } = require("../../../helper/serviceInvoiceHtml.js");
const db = require("../../../modelses");
const { Op } = db.Sequelize;
const GST_PCT = 18;
const round2 = (n) => Number((Number(n) || 0).toFixed(2));
const normalizeState = (s) =>
  (s ?? "").toString().trim().toLowerCase().replace(/\s*\(.*?\)\s*/g, "").replace(/\s+/g, " ");

const nextInvoiceNo = async (companyId, financialYearId) => {
  const result = await generateVoucherNo({
    companyId,
    financialYearId,
    tableName: "invoice",
    idColumn: "invoiceId",
    prefixFor: "INVOICE",
  });
  return result.billNo || result.voucherNo; // billNo pehle
};

const findAccount = async (id, companyId) => {
  const rows = await selectWithJoins(
    "account", [], { id, companyId, delete: 0 }, ["id", "accountName", "stateName"]
  );
  return rows[0] || null;
};

// ---------------- GET NEXT INVOICE NO ----------------
const getNextInvoiceNo = async (req, res) => {
  try {
    const companyId = req.companyId;
    const { financialYearId } = req.query;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");
    if (!financialYearId) return errorResponse(res, "Financial Year not found in session.");

    const invoiceNo = await nextInvoiceNo(companyId, financialYearId);
    return successResponse(res, { invoiceNo, financialYearId }, "Invoice number generated successfully");
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// ---------------- CREATE INVOICE ----------------
const createInvoice = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const {
      financialYearId, jobCardId, invoiceDate, terms, partyId, dueDate, narration,
      cashAccountId, bankAccountId, paymentMode, chequeNo, chequeDate, chequeClearDate,
      bankNarration, labourAmount, partsAmount, createdBy, createdType,
    } = req.body;

    const fy = await getFinancialYearById(financialYearId, companyId);
    if (!fy) return errorResponse(res, "Invalid Financial Year in session.");

    // ek job card ka ek hi invoice
    const dup = await selectWithJoins(
      "invoice", [], { companyId, jobCardId, delete: 0 }, ["invoiceId", "invoiceNo"]
    );
    if (dup.length > 0) {
      return errorResponse(res, `Invoice ${dup[0].invoiceNo} already exists for this Job Card.`);
    }

    const party = await findAccount(partyId, companyId);
    if (!party) return errorResponse(res, "Selected party is invalid.");

    // Cash/Bank account jisme paisa AAYEGA
    let receiveAccountId = null;
    if (terms === "Cash") receiveAccountId = cashAccountId;
    if (terms === "Bank") receiveAccountId = bankAccountId;
    if (receiveAccountId && !(await findAccount(receiveAccountId, companyId))) {
      return errorResponse(res, `Selected ${terms.toLowerCase()} account is invalid.`);
    }

    const companyRows = await selectWithJoins(
      "companydetails", [], { companyId, delete: 0 }, ["companyId", "state"]
    );
    if (companyRows.length === 0) return errorResponse(res, "Company details not found.");

    // ---- GST server par calculate ----
    const taxableValue = round2(Number(labourAmount) + Number(partsAmount));
    if (taxableValue <= 0) return errorResponse(res, "Invoice amount must be greater than 0.");

    const isSameState =
      !!companyRows[0].state && !!party.stateName &&
      normalizeState(companyRows[0].state) === normalizeState(party.stateName);

    const gst = round2((taxableValue * GST_PCT) / 100);
    const cgstAmount = isSameState ? round2(gst / 2) : 0;
    const sgstAmount = cgstAmount;
    const igstAmount = isSameState ? 0 : gst;
    const gstAmount = round2(cgstAmount + sgstAmount + igstAmount);
    const grandTotal = round2(taxableValue + gstAmount);

    const invoiceNo = await nextInvoiceNo(companyId, fy.financialYearId);
    const isCheque = terms === "Bank" && paymentMode === "CHEQUE";

    const invoice = await saveModel("invoice", {
      companyId,
      financialYearId: fy.financialYearId,
      date: new Date(),
      invoiceNo,
      invoiceDate,
      jobCardId,
      terms,
      partyId,
      dueDate: terms === "Credit" ? dueDate : null,
      narration: narration || "",
      labourAmount: round2(labourAmount),
      partsAmount: round2(partsAmount),
      taxableValue,
      gstPct: GST_PCT,
      gstAmount,
      cgstAmount,
      sgstAmount,
      igstAmount,
      grandTotal,
      cashAccountId: terms === "Cash" ? cashAccountId : null,
      bankAccountId: terms === "Bank" ? bankAccountId : null,
      paymentMode: terms === "Bank" ? paymentMode : null,
      chequeNo: isCheque ? chequeNo : null,
      chequeDate: isCheque ? chequeDate : null,
      chequeClearDate: isCheque ? chequeClearDate || null : null,
      bankNarration: terms === "Bank" ? bankNarration || "" : null,
      createdBy: createdBy || 0,
      createdType,
      delete: 0,
    });

    const common = {
      companyId,
      financialYearId: fy.financialYearId,
      date: invoiceDate,
      amount: grandTotal,
      invoiceId: invoice.invoiceId,
      createdBy: createdBy || 0,
      createdType,
      status: "active",
      delete: 0,
    };

    // ---- Sales entry: party DR ----
    await saveModel("payment", {
      ...common,
      voucherType: "SALES",
      paymentCollectedByModules: "INV",
      voucherNo: null,
      selfAccountId: partyId,
      selfDrOrCr: "DR",
      accountId: partyId,
      accountDrOrCr: "DR",
      paymentMode: "CREDIT",
      narration: narration || "",
    });

    if (terms === "Credit") {
      // party se paisa lena baaki
      await updateAccountBalance(partyId, grandTotal, "DR", companyId);
    } else {
      // ---- Cash / Bank receipt ----
      const isCash = terms === "Cash";
      const voucherType = isCash ? "CASH RECEIPT" : "BANK RECEIPT";
      const { voucherNo } = await generateVoucherNo({
        companyId,
        financialYearId: fy.financialYearId,
        tableName: "payment",
        idColumn: "paymentId",
        fixedPrefix: isCash ? "CR" : "BR",
        extraWhere: { voucherType },
      });

      await saveModel("payment", {
        ...common,
        voucherType,
        paymentCollectedByModules: isCash ? "ICR" : "IBR",
        voucherNo,
        selfAccountId: receiveAccountId,
        selfDrOrCr: "DR", // paisa andar aaya
        accountId: partyId,
        accountDrOrCr: "CR",
        paymentMode: isCash ? "CASH" : paymentMode,
        chequeNo: isCheque ? chequeNo : null,
        chequeDate: isCheque ? chequeDate : null,
        chequeClearDate: isCheque ? chequeClearDate || null : null,
        narration: (isCash ? narration : bankNarration || narration) || "",
      });

      await updateAccountBalance(receiveAccountId, grandTotal, "DR", companyId);
    }

    // TODO: Sales GST ledger + Sales account posting (gstLedger.js dekhne ke baad)

    return successResponse(
      res,
      { invoiceId: invoice.invoiceId, invoiceNo, cgstAmount, sgstAmount, igstAmount, grandTotal },
      "Invoice created successfully"
    );
  } catch (error) {
    if (error?.name === "SequelizeUniqueConstraintError") {
      return errorResponse(res, "Invoice number already used. Please save again.");
    }
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// ---------------- INVOICE REGISTER ----------------
const getInvoiceList = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const where = { companyId, delete: 0 };
    if (req.query.financialYearId) where.financialYearId = req.query.financialYearId;

    const invoices = await selectWithJoins("invoice", [], where, [
      "invoiceId", "invoiceNo", "invoiceDate", "terms", "partyId", "jobCardId",
      "labourAmount", "partsAmount", "taxableValue",
      "cgstAmount", "sgstAmount", "igstAmount", "grandTotal",
      "createdBy", "createdType",
    ]);
    if (!invoices.length) return successResponse(res, [], "Invoice list fetched successfully");

    const partyIds = [...new Set(invoices.map((i) => i.partyId))];
    const parties = await selectWithJoins(
      "account", [], { id: partyIds, companyId }, ["id", "accountName", "mobileNo"]
    );
    const partyMap = Object.fromEntries(parties.map((p) => [p.id, p]));

    // ---- Job Card No ----
    let jobCardMap = {};
    try {
      const jobCards = await selectWithJoins(
        "jobcard", [], { jobCardId: [...new Set(invoices.map((i) => i.jobCardId))], companyId },
        ["jobCardId", "jobCardNo"]
      );
      jobCardMap = Object.fromEntries(jobCards.map((j) => [j.jobCardId, j.jobCardNo]));
    } catch (e) {
      console.error("Invoice list: job card lookup failed:", e.message);
    }

    // ---- createdBy name: company ya employee ----
    const createdByIds = [...new Set(invoices.map((i) => i.createdBy).filter(Boolean))];
    let companyMap = {};
    let employeeMap = {};
    if (createdByIds.length) {
      const companies = await selectWithJoins(
        "company", [], { companyId: createdByIds, delete: 0 }, ["companyId", "companyName"]
      );
      companyMap = Object.fromEntries(companies.map((c) => [c.companyId, c.companyName]));
      const employees = await selectWithJoins(
        "employee", [], { employeeId: createdByIds, delete: 0 }, ["employeeId", "employeeName"]
      );
      employeeMap = Object.fromEntries(employees.map((e) => [e.employeeId, e.employeeName]));
    }

    const data = invoices.map((i) => ({
      id: String(i.invoiceId),
      invoiceNo: i.invoiceNo,
      invoiceDate: i.invoiceDate,
      terms: i.terms,
      jobCardId: i.jobCardId,
      partyName: partyMap[i.partyId]?.accountName || "",
      mobileNo: partyMap[i.partyId]?.mobileNo || "",
      labourAmount: i.labourAmount,
      partsAmount: i.partsAmount,
      taxableValue: i.taxableValue,
      cgstAmount: i.cgstAmount,
      sgstAmount: i.sgstAmount,
      igstAmount: i.igstAmount,
      grandTotal: i.grandTotal,
      totalAmount: i.grandTotal,
      jobCardNo: jobCardMap[i.jobCardId] || "",
      status: i.terms === "Credit" ? "Pending" : "Paid",
      createdBy: companyMap[i.createdBy] || employeeMap[i.createdBy] || "",
      createdType: i.createdType || "",
    }));

    return successResponse(res, data, "Invoice list fetched successfully");
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// ---------------- GET INVOICE BY ID ----------------
// ---------------- GET INVOICE BY ID ----------------
const getInvoiceById = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const rows = await selectWithJoins(
      "invoice", [], { invoiceId: req.params.id, companyId, delete: 0 },
      [
        "invoiceId", "invoiceNo", "invoiceDate", "jobCardId", "terms", "partyId", "dueDate",
        "narration", "labourAmount", "partsAmount", "taxableValue", "gstPct", "gstAmount",
        "cgstAmount", "sgstAmount", "igstAmount", "grandTotal", "cashAccountId",
        "bankAccountId", "paymentMode", "chequeNo", "chequeDate", "chequeClearDate",
        "bankNarration",
      ]
    );
    if (rows.length === 0) return requiredmessage(res, "Invoice not found");
    const inv = rows[0];

    const partyRows = await selectWithJoins(
      "account", [], { id: inv.partyId, companyId },
      ["id", "accountName", "mobileNo", "stateName", "addressLine1"]
    );
    const party = partyRows[0] || {};

    // Job card no
    let jobCardNo = "";
    if (inv.jobCardId) {
      const jc = await selectWithJoins(
        "jobcard", [], { jobCardId: inv.jobCardId, companyId }, ["jobCardId", "jobCardNo"]
      );
      jobCardNo = jc[0]?.jobCardNo || "";
    }

    // Cash / Bank account name
    const receiveId = inv.terms === "Cash" ? inv.cashAccountId
      : inv.terms === "Bank" ? inv.bankAccountId : null;
    const receiveAcc = receiveId ? await findAccount(receiveId, companyId) : null;

    return successResponse(
      res,
      {
        ...inv,
        jobCardNo,
        partyName: party.accountName || "",
        partyMobile: party.mobileNo || "",
        partyAddress: party.addressLine1 || "",
        partyState: party.stateName || "",
        receiveAccountName: receiveAcc?.accountName || "",
      },
      "Invoice fetched successfully"
    );
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// ============================================================
// PRINT / QR
// ============================================================
const fileToDataUri = (relPath) => {
  try {
    if (!relPath) return "";
    const clean = String(relPath).replace(/^Uploadimages[\\/]/, "");
    const full = path.join(process.cwd(), "Uploadimages", clean);
    if (!fs.existsSync(full)) return "";
    let ext = path.extname(full).slice(1).toLowerCase();
    if (ext === "jpg") ext = "jpeg";
    if (ext === "svg") ext = "svg+xml";
    return `data:image/${ext};base64,${fs.readFileSync(full).toString("base64")}`;
  } catch {
    return "";
  }
};

// sales wale link se alag prefix, taaki ek ka signature dusre pe na chale
const signInvoiceLink = (companyId, invoiceId) =>
  crypto
    .createHmac("sha256", process.env.PRINT_LINK_SECRET)
    .update(`service-invoice-pdf:${companyId}:${invoiceId}`)
    .digest("hex")
    .slice(0, 24);

const buildInvoiceQr = async (companyId, invoiceId) => {
  if (!process.env.PRINT_LINK_SECRET) {
    console.error("PRINT_LINK_SECRET .env me set nahi hai, QR skip ho raha hai.");
    return "";
  }
  const baseUrl = String(process.env.BASE_URL || "http://localhost:8001").replace(/\/+$/, "");
  const sig = signInvoiceLink(companyId, invoiceId);
  const url = `${baseUrl}/invoice/public-pdf/${invoiceId}?c=${companyId}&s=${sig}`;
  return QRCode.toDataURL(url, { margin: 1, width: 300, errorCorrectionLevel: "L" });
};

const buildServiceInvoicePdf = async (companyId, invoiceId) => {
  const [inv] = await selectWithJoins(
    "invoice", [],
    { invoiceId, companyId, delete: 0 },
    [
      "invoiceId", "invoiceNo", "invoiceDate", "jobCardId", "terms", "partyId",
      "narration", "labourAmount", "partsAmount", "taxableValue", "gstPct",
      "cgstAmount", "sgstAmount", "igstAmount", "grandTotal",
    ],
  );
  if (!inv) return { error: "Invoice not found." };

  // ---- Job card no + vehicle ----
  let jobCardNo = "", vehicleNumber = "", vehicleModel = "";
  if (inv.jobCardId) {
    const jc = await selectWithJoins(
      "jobcard", [], { jobCardId: inv.jobCardId, companyId },
      ["jobCardId", "jobCardNo", "vehicleNumber", "vehicleModel"],
    );
    jobCardNo = jc[0]?.jobCardNo || "";
    vehicleNumber = jc[0]?.vehicleNumber || "";
    vehicleModel = jc[0]?.vehicleModel || "";
  }

  // ---- Party ----
  const [acc = {}] = await selectWithJoins(
    "account", [],
    { id: inv.partyId, companyId, delete: 0 },
    ["accountName", "addressLine1", "area", "cityName", "stateName", "pincode", "gstNo", "panCard"],
  );
  const party = {
    accountName: acc.accountName || "",
    address: [acc.addressLine1, acc.area, acc.cityName, acc.stateName, acc.pincode]
      .filter(Boolean).join(", "),
    stateName: acc.stateName || "",
    gstNo: acc.gstNo || "",
    panNo: acc.panCard || "",
  };

  // ---- Company ----
  let company = {};
  try {
    const rows = await selectWithJoins(
      "companydetails", [], { companyId, delete: 0 },
      [
        "companyName", "addressLine1", "addressLine2", "city", "pinCode",
        "state", "stateCode", "mobile", "email", "gstNo", "panNo", "logo",
      ],
    );
    const c = rows[0] || {};
    company = {
      companyName: c.companyName || "",
      address: [c.addressLine1, c.addressLine2, c.city, c.pinCode].filter(Boolean).join(", "),
      state: c.state || "",
      stateCode: c.stateCode || "",
      mobileNo: c.mobile || "",
      email: c.email || "",
      gstNo: c.gstNo || "",
      panNo: c.panNo || "",
      logo: fileToDataUri(c.logo),
    };
  } catch (e) {
    console.error("invoice print: company fetch failed:", e.message);
  }

  // ---------- Items: parts (item wise, bina rate) + labour (code wise) ----------
  const taxPct = Number(inv.gstPct) || GST_PCT;

  // price null ho to rate/amount PDF me khali dikhega
  const mkLine = ({ type = "part", itemCode = "", hsnCode = "", desc, uom = "NOS", qty = 1, price = null }) => {
    const hasPrice = price !== null;
    const amount = hasPrice ? round2(qty * price) : null;
    return {
      type,
      itemCode,
      hsnCode,
      itemDescription: desc,
      uom,
      qty,
      basicPrice: hasPrice ? round2(price) : null,
      amount,
      taxableAmount: amount,
      taxPct,
      taxAmount: hasPrice ? round2((amount * taxPct) / 100) : 0,
    };
  };

  // ---- Parts: issue - return = net qty ----
  const partsItems = [];
  const heads = await selectWithJoins(
    "partsissue", [], { companyId, jobCardId: inv.jobCardId, delete: 0 },
    ["partsIssueId", "requestType"],
  );
  if (heads.length) {
    const typeById = {};
    heads.forEach((h) => (typeById[h.partsIssueId] = h.requestType));

    const lines = await selectWithJoins(
      "partsissueitem", [],
      { partsIssueId: heads.map((h) => h.partsIssueId), companyId, delete: 0 },
      ["partsIssueId", "itemId", "itemCode", "itemName", "hsnCode", "unit", "qty"],
    );

    const byItem = new Map();
    lines.forEach((l) => {
      const q = Number(l.qty) || 0;
      const cur = byItem.get(l.itemId) || {
        itemCode: l.itemCode || "", hsnCode: l.hsnCode || "",
        desc: l.itemName || "", uom: l.unit || "NOS", net: 0,
      };
      cur.net += typeById[l.partsIssueId] === "Return" ? -q : q;
      byItem.set(l.itemId, cur);
    });

    byItem.forEach((p) => {
      if (p.net > 0) {
        partsItems.push(mkLine({
          type: "part", itemCode: p.itemCode, hsnCode: p.hsnCode,
          desc: p.desc, uom: p.uom, qty: p.net,
        }));
      }
    });
  }

  // parts ka koi item na mile par partsAmount ho, to ek total line
  if (!partsItems.length && Number(inv.partsAmount) > 0) {
    partsItems.push(mkLine({ type: "part", desc: "Parts Charges", price: Number(inv.partsAmount) }));
  }

  // ---- Labour: code wise ----
   // ---- Labour: code wise ----
  let labourItems = [];
  const labRows = await db.partsissuelabour.findAll({
    where: { companyId, jobCardId: inv.jobCardId, delete: 0 },
    order: [["partsIssueLabourId", "ASC"]],
    raw: true, // saare columns
  });

  if (labRows.length) {
    const ids = [...new Set(labRows.map((r) => r.labourCodeId))];
    const masters = await db.labourcode.findAll({
      where: { companyId, labourCodeId: { [Op.in]: ids } },
      raw: true, // saare columns
    });
    const mById = Object.fromEntries(masters.map((m) => [Number(m.labourCodeId), m]));

    // pehli baar actual column naam dekhne ke liye (HSN confirm hone ke baad hata dena)
  

    // HSN pehle issue wali row se, nahi to labour master se
    const pickHsn = (...objs) => {
      for (const o of objs) {
        const v = o?.hsnCode ?? o?.hsnSacCode ?? o?.hsnCodeNo ?? o?.hsn ?? o?.sacCode;
        if (v) return String(v);
      }
      return "";
    };

    labRows.forEach((r) => {
      const m = mById[Number(r.labourCodeId)] || {};
      labourItems.push(mkLine({
        type: "labour",
        itemCode: m.labourCode || "",
        hsnCode: pickHsn(r, m),
        uom: r.unit || m.unit || m.unitName || "NOS",
        desc: m.labourName || "Labour Charges",
        price: Number(r.total) || 0,
      }));
    });
  }

  // labour lines ka total invoice se match na ho to ek total line
  const labourSum = round2(labourItems.reduce((s, i) => s + (i.amount || 0), 0));
  if (Math.abs(labourSum - Number(inv.labourAmount)) > 0.05) {
    labourItems = Number(inv.labourAmount) > 0
      ? [mkLine({ type: "labour", desc: "Labour Charges", price: Number(inv.labourAmount) })]
      : [];
  }

  const items = [...partsItems, ...labourItems];

  const sale = {
    invoiceNo: inv.invoiceNo,
    invoiceDate: inv.invoiceDate,
    terms: inv.terms,
    narration: inv.narration,
    jobCardNo,
    vehicleNumber,
    vehicleModel,
    gstPct: taxPct,
    partsAmount: Number(inv.partsAmount) || 0,
    labourAmount: Number(inv.labourAmount) || 0,
    taxableAmount: Number(inv.taxableValue) || 0,
    cgstAmount: inv.cgstAmount,
    sgstAmount: inv.sgstAmount,
    igstAmount: inv.igstAmount,
    grandTotal: inv.grandTotal,
  };

  let qr = "";
  try {
    qr = await buildInvoiceQr(companyId, invoiceId);
  } catch (e) {
    console.error("invoice print: QR generate failed:", e.message);
  }

  const html = buildServiceInvoiceHtml({
    company,
    party,
    sale,
    items,
    isSameState: Number(inv.igstAmount) === 0,
    qr,
    shippingAddress: party.address,
  });
  const pdf = await htmlToPdf(html);
  const safeName = String(inv.invoiceNo || invoiceId).replace(/[^\w.-]+/g, "-");
  return { pdf, safeName };
};

const sendPdf = (res, { pdf, safeName }) => {
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Length", pdf.length);
  res.setHeader("Content-Disposition", `inline; filename="invoice-${safeName}.pdf"`);
  return res.end(pdf);
};

// Login wala print (Invoice register ka Print button)
const printInvoice = async (req, res) => {
  try {
    const companyId = req.companyId;
    const invoiceId = Number(req.params.id);
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const result = await buildServiceInvoicePdf(companyId, invoiceId);
    if (result.error) return errorResponse(res, result.error);
    return sendPdf(res, result);
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// QR scan wala public link (login nahi chahiye, signature se verify)
const publicInvoicePdf = async (req, res) => {
  try {
    const invoiceId = Number(req.params.id);
    const companyId = Number(req.query.c);
    const sig = String(req.query.s || "");

    if (!process.env.PRINT_LINK_SECRET) return res.status(500).send("Server configuration error.");
    if (!invoiceId || !companyId || !sig) return res.status(400).send("Invalid invoice link.");

    const a = Buffer.from(sig);
    const b = Buffer.from(signInvoiceLink(companyId, invoiceId));
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return res.status(403).send("Invalid invoice link.");
    }

    const result = await buildServiceInvoicePdf(companyId, invoiceId);
    if (result.error) return res.status(404).send(result.error);
    return sendPdf(res, result);
  } catch (error) {
    console.error("publicInvoicePdf error:", error);
    return res.status(500).send("Could not generate invoice.");
  }
};

module.exports = {
  getNextInvoiceNo,
  createInvoice,
  getInvoiceList,
  getInvoiceById,
  printInvoice,
  publicInvoicePdf,
};