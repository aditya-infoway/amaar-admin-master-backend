const {
  successResponse,
  errorResponse,
  requiredmessage,
  saveModel,
  selectWithJoins,
} = require("../../../helper/index.js");
const { getFinancialYearById } = require("../../../helper/financialYear.js");
const { generateVoucherNo } = require("../../../helper/billNoGenerator.js");
const { updateAccountBalance } = require("../../../helper/accountBalance.js");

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
    fixedPrefix: "INV",
  });
  return result.voucherNo || result.billNo;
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
        selfDrOrCr: "DR",        // paisa andar aaya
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

    const partyRows = await selectWithJoins(
      "account", [], { id: rows[0].partyId, companyId },
      ["id", "accountName", "mobileNo", "stateName", "addressLine1"]
    );
    const party = partyRows[0] || {};

    return successResponse(
      res,
      {
        ...rows[0],
        partyName: party.accountName || "",
        partyMobile: party.mobileNo || "",
        partyAddress: party.addressLine1 || "",
        partyState: party.stateName || "",
      },
      "Invoice fetched successfully"
    );
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

module.exports = { getNextInvoiceNo, createInvoice, getInvoiceList, getInvoiceById };