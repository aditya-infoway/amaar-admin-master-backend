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
const { buildServiceInvoiceHtml, buildServiceInvoiceHtml2 } = require("../../../helper/serviceInvoiceHtml.js");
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
      bankNarration, parts, createdBy, createdType,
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
  const parseTax = (s) => parseFloat(String(s ?? "").replace("%", "")) || 0;

// ---- Job card me issue hue items (Return ignore) ----
const heads = await selectWithJoins(
  "partsissue", [], { companyId, jobCardId, delete: 0 }, ["partsIssueId", "requestType"]
);
const issueIds = heads.filter((h) => h.requestType !== "Return").map((h) => h.partsIssueId);
const issuedMap = new Map();
if (issueIds.length) {
  const lines = await selectWithJoins(
    "partsissueitem", [], { partsIssueId: issueIds, companyId, delete: 0 }, ["itemId", "qty"]
  );
  lines.forEach((l) =>
    issuedMap.set(Number(l.itemId), (issuedMap.get(Number(l.itemId)) || 0) + (Number(l.qty) || 0))
  );
}

// ---- Parts: item + qty + rate frontend se, tax item master se ----
const reqParts = Array.isArray(parts) ? parts : [];
const itemIds = [...new Set(reqParts.map((p) => Number(p.itemId)))];
const masters = itemIds.length
  ? await selectWithJoins(
      "itemmaster", [], { itemId: itemIds, companyId, delete: 0 },
      ["itemId", "itemCode", "itemName", "hsnCode", "unit", "taxSlab"]
    )
  : [];
const masterMap = new Map(masters.map((m) => [Number(m.itemId), m]));

const partLines = [];
const seenItems = new Set();
for (const p of reqParts) {
  const itemId = Number(p.itemId);
  const m = masterMap.get(itemId);
  if (!m) return errorResponse(res, "One or more selected items were not found.");
  if (seenItems.has(itemId)) return errorResponse(res, `Item ${m.itemCode} is added twice.`);
  seenItems.add(itemId);

  const qty = Number(p.qty);
  const rate = Number(p.rate);
  if (!(qty > 0)) return errorResponse(res, `Qty is required for item ${m.itemCode}.`);
  if (!(rate > 0)) return errorResponse(res, `Rate is required for item ${m.itemCode}.`);

  const issuedQty = issuedMap.get(itemId) || 0;
  if (issuedQty <= 0) return errorResponse(res, `Item ${m.itemCode} was not issued for this Job Card.`);
  if (qty > issuedQty) return errorResponse(res, `Qty for item ${m.itemCode} cannot exceed issued qty (${issuedQty}).`);

  const amount = round2(qty * rate);
  const taxPct = parseTax(m.taxSlab);
  partLines.push({
    itemId, itemCode: m.itemCode || "", itemName: m.itemName || "",
    hsnCode: m.hsnCode || "", unit: m.unit || "",
    qty, rate: round2(rate), amount, taxPct,
    taxAmount: round2((amount * taxPct) / 100),
  });
}
const partsAmount = round2(partLines.reduce((s, l) => s + l.amount, 0));
const partsTax = round2(partLines.reduce((s, l) => s + l.taxAmount, 0));

// ---- Labour: taxable + tax (partsissuelabour se) ----
const labRowsAll = await db.partsissuelabour.findAll({
  where: { companyId, jobCardId, delete: 0 }, raw: true,
});
let labourAmount = 0, labourTax = 0;
labRowsAll.forEach((r) => {
  const total = Number(r.total) || 0;
  const taxable = Number(r.amount ?? r.taxableAmount ?? total) || 0;
  labourAmount += taxable;
  labourTax += Math.max(total - taxable, 0);
});
labourAmount = round2(labourAmount);
labourTax = round2(labourTax);

// ---- GST ----
const taxableValue = round2(labourAmount + partsAmount);
if (taxableValue <= 0) return errorResponse(res, "Invoice amount must be greater than 0.");

const isSameState =
  !!companyRows[0].state && !!party.stateName &&
  normalizeState(companyRows[0].state) === normalizeState(party.stateName);

const gst = round2(partsTax + labourTax);
const cgstAmount = isSameState ? round2(gst / 2) : 0;
const sgstAmount = cgstAmount;
const igstAmount = isSameState ? 0 : gst;
const gstAmount = round2(cgstAmount + sgstAmount + igstAmount);
const grandTotal = round2(taxableValue + gstAmount);
const effectivePct = taxableValue > 0 ? round2((gstAmount / taxableValue) * 100) : 0;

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
   gstPct: effectivePct,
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
for (const l of partLines) {
  await saveModel("invoiceitem", {
    companyId, invoiceId: invoice.invoiceId,
    itemId: l.itemId, itemCode: l.itemCode, itemName: l.itemName,
    hsnCode: l.hsnCode, unit: l.unit,
    qty: l.qty, rate: l.rate, amount: l.amount,
    taxPct: l.taxPct, taxAmount: l.taxAmount, delete: 0,
  });
}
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
    const parts = await selectWithJoins(
      "invoiceitem", [], { invoiceId: inv.invoiceId, companyId, delete: 0 },
      ["invoiceItemId", "itemCode", "itemName", "hsnCode", "unit", "qty", "rate", "amount", "taxPct"],
      [["invoiceItemId", "ASC"]]
    );

    // 👇 labour fetch karo (table name confirm karo)
      // ---- Labour: partsissuelabour se (job card ke saath) ----
    let labour = [];
    if (inv.jobCardId) {
      const labRows = await db.partsissuelabour.findAll({
        where: { companyId, jobCardId: inv.jobCardId, delete: 0 },
        order: [["partsIssueLabourId", "ASC"]],
        raw: true,
      });

      if (labRows.length) {
        const ids = [...new Set(labRows.map((r) => r.labourCodeId))];
        const masters = await db.labourcode.findAll({
          where: { companyId, labourCodeId: { [Op.in]: ids } },
          raw: true,
        });
        const mById = Object.fromEntries(
          masters.map((m) => [Number(m.labourCodeId), m])
        );

        labour = labRows.map((r) => {
          const m = mById[Number(r.labourCodeId)] || {};
          const total = Number(r.total) || 0;
          const taxable = Number(r.amount ?? r.taxableAmount ?? total) || 0;
          const taxAmount = Math.max(total - taxable, 0);
          const taxPct =
            taxable > 0 ? round2((taxAmount / taxable) * 100) : 0;
          return {
            invoiceLabourId: r.partsIssueLabourId,
            labourCode: m.labourCode || "",
            labourName: m.labourName || "Labour Charges",
            taxable: round2(taxable),
            taxPct,
            taxAmount: round2(taxAmount),
            amount: round2(total),
          };
        });
      }
    }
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
            parts: parts || [],
               labour: labour || [],  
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

const buildServiceInvoicePdf = async (companyId, invoiceId, variant = "print1") => {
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

  const taxPct = Number(inv.gstPct) || GST_PCT;

  const mkLine = ({ type = "part", itemCode = "", hsnCode = "", desc, uom = "NOS", qty = 1, price = null, linePct }) => {
    const pct = linePct ?? taxPct;
    const hasPrice = price !== null;
    const amount = hasPrice ? round2(qty * price) : null;
    return {
      type, itemCode, hsnCode, itemDescription: desc, uom, qty,
      basicPrice: hasPrice ? round2(price) : null,
      amount,
      taxableAmount: amount,
      taxPct: pct,
      taxAmount: hasPrice ? round2((amount * pct) / 100) : 0,
    };
  };

  let items = [];

  // ============================================================
  // ✅ VARIANT: PRINT 2 → Job Card Income + Rate
  // ============================================================
if (variant === "print2") {
  // ============ PRINT 2: Parts + Labour (Rate & Amount filled) ============

  // ---- PARTS: invoiceitem se (rate ke saath) ----
  const partsItems = [];
  const savedParts = await selectWithJoins(
    "invoiceitem", [], { invoiceId, companyId, delete: 0 },
    ["itemCode", "itemName", "hsnCode", "unit", "qty", "rate", "taxPct"],
    [["invoiceItemId", "ASC"]]
  );

  savedParts.forEach((p) => {
    const qty = Number(p.qty) || 0;
    const rate = Number(p.rate) || 0;
    const amount = round2(qty * rate);
    const pct = Number(p.taxPct) || taxPct;
    partsItems.push({
      type: "part",
      itemCode: p.itemCode || "",
      hsnCode: p.hsnCode || "",
      itemDescription: p.itemName || "",
      uom: p.unit || "NOS",
      qty,
      basicPrice: round2(rate),   // ✅ Rate column me
      amount,                     // ✅ Amount column me
      taxableAmount: amount,
      taxPct: pct,
      taxAmount: round2((amount * pct) / 100),
    });
  });

  // ---- LABOUR: partsissuelabour se ----
  let labourItems = [];
  const labRows = await db.partsissuelabour.findAll({
    where: { companyId, jobCardId: inv.jobCardId, delete: 0 },
    order: [["partsIssueLabourId", "ASC"]],
    raw: true,
  });

  if (labRows.length) {
    const ids = [...new Set(labRows.map((r) => r.labourCodeId))];
    const masters = await db.labourcode.findAll({
      where: { companyId, labourCodeId: { [Op.in]: ids } },
      raw: true,
    });
    const mById = Object.fromEntries(masters.map((m) => [Number(m.labourCodeId), m]));

    const pickHsn = (...objs) => {
      for (const o of objs) {
        const v = o?.hsnCode ?? o?.hsnSacCode ?? o?.hsnCodeNo ?? o?.hsn ?? o?.sacCode;
        if (v) return String(v);
      }
      return "";
    };

    labRows.forEach((r) => {
      const m = mById[Number(r.labourCodeId)] || {};
      const total = Number(r.total) || 0;
      const taxable = Number(r.amount ?? r.taxableAmount ?? total) || 0;
      const pct = taxable > 0 ? round2(((total - taxable) / taxable) * 100) : 0;
      labourItems.push({
        type: "labour",
        itemCode: m.labourCode || "",
        hsnCode: pickHsn(r, m),
        itemDescription: m.labourName || "Labour Charges",
        uom: r.unit || m.unit || m.unitName || "NOS",
        qty: 1,
        basicPrice: round2(taxable),   // ✅ Rate column me
        amount: round2(taxable),       // ✅ Amount column me
        taxableAmount: round2(taxable),
        taxPct: pct,
        taxAmount: round2((taxable * pct) / 100),
      });
    });
  }

  // fallback: agar labour rows empty ho par invoice me labourAmount ho
  if (!labourItems.length && Number(inv.labourAmount) > 0) {
    const amt = Number(inv.labourAmount);
    labourItems.push({
      type: "labour",
      itemCode: "",
      hsnCode: "",
      itemDescription: "Labour Charges",
      uom: "NOS",
      qty: 1,
      basicPrice: round2(amt),
      amount: round2(amt),
      taxableAmount: round2(amt),
      taxPct,
      taxAmount: round2((amt * taxPct) / 100),
    });
  }

  items = [...partsItems, ...labourItems];
}
  // ============================================================
  // ✅ VARIANT: PRINT 1 → Parts + Labour (Purana logic)
  // ============================================================
  else {
    // ---- Parts: invoiceitem se (agar hai) ----
    const partsItems = [];
    const savedParts = await selectWithJoins(
      "invoiceitem", [], { invoiceId, companyId, delete: 0 },
      ["itemCode", "itemName", "hsnCode", "unit", "qty", "rate", "taxPct"],
      [["invoiceItemId", "ASC"]]
    );
    savedParts.forEach((p) =>
      partsItems.push(mkLine({
        type: "part", itemCode: p.itemCode || "", hsnCode: p.hsnCode || "",
        desc: p.itemName || "", uom: p.unit || "NOS",
        qty: Number(p.qty), price: Number(p.rate), linePct: Number(p.taxPct) || 0,
      }))
    );

    // ---- Parts fallback: partsissue se ----
    const heads = await selectWithJoins(
      "partsissue", [], { companyId, jobCardId: inv.jobCardId, delete: 0 },
      ["partsIssueId", "requestType"],
    );
    if (!partsItems.length && heads.length) {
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

    // agar partsItems khali par partsAmount > 0 → ek total line
    if (!partsItems.length && Number(inv.partsAmount) > 0) {
      partsItems.push(mkLine({ type: "part", desc: "Parts Charges", price: Number(inv.partsAmount) }));
    }

    // ---- Labour: partsissuelabour se ----
    let labourItems = [];
    const labRows = await db.partsissuelabour.findAll({
      where: { companyId, jobCardId: inv.jobCardId, delete: 0 },
      order: [["partsIssueLabourId", "ASC"]],
      raw: true,
    });

    if (labRows.length) {
      const ids = [...new Set(labRows.map((r) => r.labourCodeId))];
      const masters = await db.labourcode.findAll({
        where: { companyId, labourCodeId: { [Op.in]: ids } },
        raw: true,
      });
      const mById = Object.fromEntries(masters.map((m) => [Number(m.labourCodeId), m]));

      const pickHsn = (...objs) => {
        for (const o of objs) {
          const v = o?.hsnCode ?? o?.hsnSacCode ?? o?.hsnCodeNo ?? o?.hsn ?? o?.sacCode;
          if (v) return String(v);
        }
        return "";
      };

      labRows.forEach((r) => {
        const m = mById[Number(r.labourCodeId)] || {};
        const total = Number(r.total) || 0;
        const taxable = Number(r.amount ?? r.taxableAmount ?? total) || 0;
        const pct = taxable > 0 ? round2(((total - taxable) / taxable) * 100) : 0;
        labourItems.push(mkLine({
          type: "labour",
          itemCode: m.labourCode || "",
          hsnCode: pickHsn(r, m),
          uom: r.unit || m.unit || m.unitName || "NOS",
          desc: m.labourName || "Labour Charges",
          price: taxable,
          linePct: pct,
        }));
      });
    }

    // labour total invoice se match na ho → ek total line
    const labourSum = round2(labourItems.reduce((s, i) => s + (i.amount || 0), 0));
    if (Math.abs(labourSum - Number(inv.labourAmount)) > 0.05) {
      labourItems = Number(inv.labourAmount) > 0
        ? [mkLine({ type: "labour", desc: "Labour Charges", price: Number(inv.labourAmount) })]
        : [];
    }

    items = [...partsItems, ...labourItems];
  }

  // ---- Sale object ----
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

  // ---- QR ----
  let qr = "";
  try {
    qr = await buildInvoiceQr(companyId, invoiceId);
  } catch (e) {
    console.error("invoice print: QR generate failed:", e.message);
  }

  // ---- HTML select (variant ke hisaab se) ----
  const isSameState = Number(inv.igstAmount) === 0;

  const html = variant === "print2"
    ? buildServiceInvoiceHtml2({ company, party, sale, items, isSameState, qr })
    : buildServiceInvoiceHtml({ company, party, sale, items, isSameState, qr, shippingAddress: party.address });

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

const printInvoice2 = async (req, res) => {
  try {
    const companyId = req.companyId;
    const invoiceId = Number(req.params.id);
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const result = await buildServiceInvoicePdf(companyId, invoiceId, "print2");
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
  printInvoice2,
  publicInvoicePdf,
};