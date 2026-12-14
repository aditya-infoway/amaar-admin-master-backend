const {
  successResponse,
  errorResponse,
  requiredmessage,
  selectWithJoins,
  selectWithJoinsV2,
} = require("../../../helper/index.js");
const { getFinancialYearById } = require("../../../helper/financialYear.js");
const { ALL_GST_CODES } = require("../../../helper/gstLedger.js");

// ---------------- LEDGER REPORT LIST (existing) ----------------
const LEDGER_GROUP_IDS = [1, 4, 8, 30, 31, 34, 35, 36];
const DEFAULT_GROUP_IDS = [8, 24, 27, 38, 39];
const CASH_BANK_GROUP_IDS = [1, 4];

const getLedgerReportList = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId)
      return requiredmessage(res, "Unauthorized. Please login again.");

    const { type = "ledger", search = "" } = req.query;

    const filters = {
      'account."companyId"': companyId,
      'account."delete"': 0,
    };

    if (type === "ledger") {
      filters['account."groupId"'] = { IN: `(${LEDGER_GROUP_IDS.join(",")})` };
    } else if (type === "default") {
      filters['account."groupId"'] = { IN: `(${DEFAULT_GROUP_IDS.join(",")})` };
    }

    const list = await selectWithJoinsV2(
      "account",
      [
        {
          table: '"group"',
          alias: "g",
          onClause: { "g.id": { "=": 'account."groupId"' } },
        },
      ],
      filters,
      [
        "account.id",
        'account."accountName"',
        'g."groupName" AS "groupName"',
        'account."addressLine1"',
        'account."cityName"',
        'account."stateName"',
        'account."currentBalance"',
        'account."currentDrOrCr"',
      ],
      [["account.id", "DESC"]],
      0,
      0,
    );

    const q = String(search).trim().toLowerCase();
    const filtered = q
      ? list.filter((row) =>
        [row.accountName, row.cityName, row.stateName]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q)),
      )
      : list;

    return successResponse(res, filtered, "Ledger report fetched successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- PARTICULARS LABEL (PHP getParticularsLabel ka JS version) ----------------
const PARTICULARS_LABELS = {
  CP: "Cash Payment",
  BP: "Bank Payment",
  CR: "Cash Receipt",
  BR: "Bank Receipt",
  SICR: "Sales Invoice Cash Receipt",
  SIBR: "Sales Invoice Bank Receipt",
  LCR: "Lead Cash Receipt",
  LBR: "Lead Bank Receipt",
  DCR: "Down Payment Cash Receipt",
  DBR: "Down Payment Bank Receipt",
  RFCP: "Refund Cash Payment",
  RFBP: "Refund Bank Payment",
  PCP: "Purchase Cash Payment",
  PBP: "Purchase Bank Payment",
  PUR: "Purchase — Credit",
  "A.PUR": "Accessories Purchase — Credit",
  JNRL: "Journal Entry",
  JCR: "Journal Cash Receipt",
  JBR: "Journal Bank Receipt",
  OB: "Opening Balance",
  SALE: "Sale",
  FIN: "Finance",
  CTD: "Contra Deposit",
  CTW: "Contra Withdrawal",
  CTT: "Contra Transfer",
  CTR: "Contra",
  DN: "Debit Note",
  PCGST: "Purchase CGST", PSGST: "Purchase SGST", PIGST: "Purchase IGST",
  DCGST: "Debit Note CGST", DSGST: "Debit Note SGST", DIGST: "Debit Note IGST",
  SCGST: "Sales CGST", SSGST: "Sales SGST", SIGST: "Sales IGST",
  PURAC: "Purchase Account", SALAC: "Sales Account",
    INV: "Service Invoice",
  ICR: "Invoice Cash Receipt",
  IBR: "Invoice Bank Receipt",
};

const getParticularsLabel = (moduleCode, oppName) => {
  const label = PARTICULARS_LABELS[moduleCode] || moduleCode || "-";
  return oppName ? `${label} — ${oppName}` : label;
};

// ---------------- LEDGER DETAILS (account-wise, payment table se) ----------------
// const getLedgerDetails = async (req, res) => {
//   try {
//     const companyId = req.companyId;
//     if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

//     const { accountId, fromDate, toDate, financialYearId } = req.query;
//     if (!accountId) return errorResponse(res, "Account id is required.");

//     // ---- Account + group fetch ----
//     const accRows = await selectWithJoinsV2(
//       "account",
//       [
//         {
//           table: '"group"',
//           alias: "g",
//           onClause: { "g.id": { "=": 'account."groupId"' } },
//         },
//       ],
//       {
//         "account.id": Number(accountId),
//         'account."companyId"': companyId,
//         'account."delete"': 0,
//       },
//       [
//         "account.id",
//         'account."accountName"',
//         'account."groupId"',
//         'g."groupName" AS "groupName"',
//         'account."openingBalance"',
//         'account."drOrCr"',
//       ],
//       [],
//       0,
//       0
//     );

//     if (!accRows.length) return requiredmessage(res, "Account not found.");
//     const account = accRows[0];
//     const groupId = Number(account.groupId);
//     const isCashBank = CASH_BANK_GROUP_IDS.includes(groupId);

//     // ---- Financial Year ----
//     const fy = financialYearId ? await getFinancialYearById(financialYearId, companyId) : null;
//     const fyStartDate = fy?.startDate || fromDate || new Date().toISOString().slice(0, 10);
//     const effectiveFromDate = fromDate || fyStartDate;
//     const effectiveToDate = toDate || new Date().toISOString().slice(0, 10);

//     // ---- FY-wise opening balance override (accountopeningbalance), fallback account default ----
//     let openingBalance = Number(account.openingBalance) || 0;
//     let openingDrOrCr = account.drOrCr || "DR";

//     if (fy) {
//       const obRows = await selectWithJoins(
//         "accountopeningbalance",
//         [],
//         { companyId, financialYearId: fy.financialYearId, accountId: Number(accountId), delete: 0 },
//         ["openingBalance", "drOrCr"]
//       );
//       if (obRows.length) {
//         openingBalance = Number(obRows[0].openingBalance);
//         openingDrOrCr = obRows[0].drOrCr;
//       }
//     }

//     const fyOpeningSigned = openingDrOrCr === "CR" ? -openingBalance : openingBalance;

//     // ---- Payment rows jisme ye account involve ho ----
//     // groupId 1/4 (Cash/Bank) -> account "self" side pe hota he
//     // baaki groups (Customer/Supplier/etc) -> account "opp" side pe hota he
//     const where = { companyId, delete: 0 };
//     if (isCashBank) {
//       where.selfAccountId = Number(accountId);
//     } else {
//       where.accountId = Number(accountId);
//     }

//     let rows = await selectWithJoins(
//       "payment",
//       [],
//       where,
//       [
//         "paymentId", "date", "voucherNo", "voucherType", "paymentCollectedByModules",
//         "selfAccountId", "selfDrOrCr", "accountId", "accountDrOrCr", "amount", "narration",
//         "purchaseId",
//       ]
//     );

//     rows = rows.sort(
//       (a, b) => (new Date(a.date) - new Date(b.date)) || (a.paymentId - b.paymentId)
//     );

//     // ---- Opp account names (batch fetch) ----
//     const oppIds = [
//       ...new Set(rows.map((r) => (isCashBank ? r.accountId : r.selfAccountId)).filter(Boolean)),
//     ];
//     let oppMap = {};
//     if (oppIds.length) {
//       const oppAccounts = await selectWithJoins(
//         "account", [], { id: oppIds, companyId, delete: 0 }, ["id", "accountName"]
//       );
//       oppAccounts.forEach((a) => { oppMap[a.id] = a.accountName; });
//     }

//     // ---- Purchase Bill No (batch fetch, jin rows me purchaseId set hai) ----
//        // ---- Purchase Bill No (batch fetch, jin rows me purchaseId set hai) ----
//     const purchaseIds = [...new Set(rows.map((r) => r.purchaseId).filter(Boolean))];
//     let purchaseBillMap = {};
//     if (purchaseIds.length) {
//       const purchases = await selectWithJoins(
//         "purchase", [], { purchaseId: purchaseIds, companyId, delete: 0 },
//         ["purchaseId", "billNo"]
//       );
//       purchases.forEach((p) => { purchaseBillMap[p.purchaseId] = p.billNo; });
//     }

//     // ---- Split: FY start → fromDate (opening calc) vs fromDate → toDate (display) ----
//     const beforeRows = rows.filter(
//       (r) => String(r.date) >= String(fyStartDate) && String(r.date) < String(effectiveFromDate)
//     );
//     const inRangeRows = rows.filter(
//       (r) => String(r.date) >= String(effectiveFromDate) && String(r.date) <= String(effectiveToDate)
//     );

//     const resolveDebitCredit = (r) => {
//       const drOrCr = isCashBank ? r.selfDrOrCr : r.accountDrOrCr;
//       const debit = drOrCr === "DR" ? Number(r.amount) : 0;
//       const credit = drOrCr === "CR" ? Number(r.amount) : 0;
//       return [debit, credit];
//     };

//     let runningBalance = fyOpeningSigned;
//     beforeRows.forEach((r) => {
//       const [debit, credit] = resolveDebitCredit(r);
//       runningBalance += debit - credit;
//     });

//     const openingBalanceForRange = runningBalance;

//     const list = [
//       {
//         sr: 1,
//         date: effectiveFromDate,
//         voucherNo: "-",
//         billNo: "-",
//         type: "OB",
//         particulars: "Opening Balance",
//         debit: openingBalanceForRange >= 0 ? openingBalanceForRange.toFixed(2) : "",
//         credit: openingBalanceForRange < 0 ? Math.abs(openingBalanceForRange).toFixed(2) : "",
//         balance: `${Math.abs(openingBalanceForRange).toFixed(2)} ${openingBalanceForRange >= 0 ? "DR" : "CR"}`,
//       },
//     ];

//     let totalDebit = 0;
//     let totalCredit = 0;

//     inRangeRows.forEach((r) => {
//       const [debit, credit] = resolveDebitCredit(r);
//       totalDebit += debit;
//       totalCredit += credit;
//       runningBalance += debit - credit;

//       const oppId = isCashBank ? r.accountId : r.selfAccountId;
//       const oppName = oppMap[oppId] || "";
//       const moduleCode = r.paymentCollectedByModules || r.voucherType || "";

//       list.push({
//         sr: list.length + 1,
//         date: r.date,
//         voucherNo: r.voucherNo || "-",
//         billNo: r.purchaseId ? (purchaseBillMap[r.purchaseId] || "-") : "-",
//         type: moduleCode,
//         particulars: getParticularsLabel(moduleCode, oppName),
//         debit: debit ? debit.toFixed(2) : "",
//         credit: credit ? credit.toFixed(2) : "",
//         balance: `${Math.abs(runningBalance).toFixed(2)} ${runningBalance >= 0 ? "DR" : "CR"}`,
//       });
//     });

//     return successResponse(
//       res,
//       {
//         account: {
//           id: account.id,
//           accountName: account.accountName,
//           groupName: account.groupName,
//         },
//         fromDate: effectiveFromDate,
//         toDate: effectiveToDate,
//         openingBalance: openingBalanceForRange.toFixed(2),
//         openingBalanceLabel: `${Math.abs(openingBalanceForRange).toFixed(2)} ${openingBalanceForRange >= 0 ? "DR" : "CR"}`,
//         totalDebit: totalDebit.toFixed(2),
//         totalCredit: totalCredit.toFixed(2),
//         closingBalance: runningBalance.toFixed(2),
//         closingBalanceLabel: `${Math.abs(runningBalance).toFixed(2)} ${runningBalance >= 0 ? "DR" : "CR"}`,
//         list,
//       },
//       "Ledger details fetched successfully"
//     );
//   } catch (error) {
//     return errorResponse(res, error.message || "Something Went Wrong", error);
//   }
// };
const getLedgerDetails = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId)
      return requiredmessage(res, "Unauthorized. Please login again.");

    const { accountId, fromDate, toDate, financialYearId } = req.query;
    if (!accountId) return errorResponse(res, "Account id is required.");

    // ---- Account + group fetch ----
    const accRows = await selectWithJoinsV2(
      "account",
      [
        {
          table: '"group"',
          alias: "g",
          onClause: { "g.id": { "=": 'account."groupId"' } },
        },
      ],
      {
        "account.id": Number(accountId),
        'account."companyId"': companyId,
        'account."delete"': 0,
      },
      [
        "account.id",
        'account."accountName"',
        'account."groupId"',
        'g."groupName" AS "groupName"',
        'account."openingBalance"',
        'account."drOrCr"',
      ],
      [],
      0,
      0,
    );

    if (!accRows.length) return requiredmessage(res, "Account not found.");
    const account = accRows[0];
    const groupId = Number(account.groupId);
    const isCashBank = CASH_BANK_GROUP_IDS.includes(groupId);

    // ---- Financial Year ----
    const fy = financialYearId
      ? await getFinancialYearById(financialYearId, companyId)
      : null;
    const fyStartDate =
      fy?.startDate || fromDate || new Date().toISOString().slice(0, 10);
    const effectiveFromDate = fromDate || fyStartDate;
    const effectiveToDate = toDate || new Date().toISOString().slice(0, 10);

    // ---- FY-wise opening balance override (accountopeningbalance), fallback account default ----
    let openingBalance = Number(account.openingBalance) || 0;
    let openingDrOrCr = account.drOrCr || "DR";

    if (fy) {
      const obRows = await selectWithJoins(
        "accountopeningbalance",
        [],
        {
          companyId,
          financialYearId: fy.financialYearId,
          accountId: Number(accountId),
          delete: 0,
        },
        ["openingBalance", "drOrCr"],
      );
      if (obRows.length) {
        openingBalance = Number(obRows[0].openingBalance);
        openingDrOrCr = obRows[0].drOrCr;
      }
    }

    const fyOpeningSigned =
      openingDrOrCr === "CR" ? -openingBalance : openingBalance;

    // ---- Payment rows jisme ye account involve ho ----
    // ✅ CHANGED — Cash/Bank account Contra ki wajah se selfAccountId YA accountId, dono side aa sakta hai
    const paymentFields = [
      "paymentId",
      "date",
      "voucherNo",
      "voucherType",
      "paymentCollectedByModules",
      "selfAccountId",
      "selfDrOrCr",
      "accountId",
      "accountDrOrCr",
      "amount",
      "narration",
      "purchaseId",
      "salesId",
       "invoiceId",
    ];

    let rows;
    if (isCashBank) {
      const selfRows = await selectWithJoins(
        "payment",
        [],
        { companyId, delete: 0, selfAccountId: Number(accountId) },
        paymentFields,
      );
      const oppRows = await selectWithJoins(
        "payment",
        [],
        { companyId, delete: 0, accountId: Number(accountId) },
        paymentFields,
      );
      const seen = new Set();
      rows = [...selfRows, ...oppRows].filter((r) => {
        if (seen.has(r.paymentId)) return false;
        seen.add(r.paymentId);
        return true;
      });
    } else {
      rows = await selectWithJoins(
        "payment",
        [],
        { companyId, delete: 0, accountId: Number(accountId) },
        paymentFields,
      );
    }

    rows = rows.sort(
      (a, b) =>
        new Date(a.date) - new Date(b.date) || a.paymentId - b.paymentId,
    );

    // ✅ CHANGED — row-wise decide karo ki current account self hai ya opp
    const getOppIdForRow = (r) =>
      Number(r.selfAccountId) === Number(accountId)
        ? r.accountId
        : r.selfAccountId;

    // ---- Opp account names (batch fetch) ----
    const oppIds = [
      ...new Set(rows.map((r) => getOppIdForRow(r)).filter(Boolean)),
    ];
    let oppMap = {};
    if (oppIds.length) {
      const oppAccounts = await selectWithJoins(
        "account",
        [],
        { id: oppIds, companyId, delete: 0 },
        ["id", "accountName"],
      );
      oppAccounts.forEach((a) => {
        oppMap[a.id] = a.accountName;
      });
    }

    // ---- Purchase Bill No (batch fetch, jin rows me purchaseId set hai) ----
    const purchaseIds = [
      ...new Set(rows.map((r) => r.purchaseId).filter(Boolean)),
    ];
    let purchaseBillMap = {};
    if (purchaseIds.length) {
      const purchases = await selectWithJoins(
        "purchase",
        [],
        { purchaseId: purchaseIds, companyId, delete: 0 },
        ["purchaseId", "billNo"],
      );
      purchases.forEach((p) => {
        purchaseBillMap[p.purchaseId] = p.billNo;
      });
    }
    // ---- Sales Invoice No (batch fetch, jin rows me salesId set hai) ----
    const salesIds = [
      ...new Set(rows.map((r) => r.salesId).filter(Boolean)),
    ];
    let salesBillMap = {};
    if (salesIds.length) {
      const salesRows = await selectWithJoins(
        "sales",
        [],
        { salesId: salesIds, companyId, delete: 0 },
        ["salesId", "salesInvoiceNo"],
      );
      salesRows.forEach((s) => {
        salesBillMap[s.salesId] = s.salesInvoiceNo;
      });
    }
        // ---- Service Invoice No ----
    const invoiceIds = [
      ...new Set(rows.map((r) => r.invoiceId).filter(Boolean)),
    ];
    let invoiceBillMap = {};
    if (invoiceIds.length) {
      const invoiceRows = await selectWithJoins(
        "invoice",
        [],
        { invoiceId: invoiceIds, companyId, delete: 0 },
        ["invoiceId", "invoiceNo"],
      );
      invoiceRows.forEach((i) => {
        invoiceBillMap[i.invoiceId] = i.invoiceNo;
      });
    }
    // ---- Split: FY start → fromDate (opening calc) vs fromDate → toDate (display) ----
    const beforeRows = rows.filter(
      (r) =>
        String(r.date) >= String(fyStartDate) &&
        String(r.date) < String(effectiveFromDate),
    );
    const inRangeRows = rows.filter(
      (r) =>
        String(r.date) >= String(effectiveFromDate) &&
        String(r.date) <= String(effectiveToDate),
    );

    // ✅ CHANGED — group se nahi, row-wise self/opp check karo
    const resolveDebitCredit = (r) => {
      const isSelfInThisRow = Number(r.selfAccountId) === Number(accountId);
      const drOrCr = isSelfInThisRow ? r.selfDrOrCr : r.accountDrOrCr;
      const debit = drOrCr === "DR" ? Number(r.amount) : 0;
      const credit = drOrCr === "CR" ? Number(r.amount) : 0;
      return [debit, credit];
    };

    let runningBalance = fyOpeningSigned;
    beforeRows.forEach((r) => {
      const [debit, credit] = resolveDebitCredit(r);
      runningBalance += debit - credit;
    });

    const openingBalanceForRange = runningBalance;

    const list = [
      {
        sr: 1,
        date: effectiveFromDate,
        voucherNo: "-",
        billNo: "-",
        type: "OB",
        particulars: "Opening Balance",
        debit:
          openingBalanceForRange >= 0 ? openingBalanceForRange.toFixed(2) : "",
        credit:
          openingBalanceForRange < 0
            ? Math.abs(openingBalanceForRange).toFixed(2)
            : "",
        balance: `${Math.abs(openingBalanceForRange).toFixed(2)} ${openingBalanceForRange >= 0 ? "DR" : "CR"}`,
      },
    ];

    let totalDebit = 0;
    let totalCredit = 0;

    inRangeRows.forEach((r) => {
      const [debit, credit] = resolveDebitCredit(r);
      totalDebit += debit;
      totalCredit += credit;
      runningBalance += debit - credit;

      const oppId = getOppIdForRow(r);
      const oppName =
        ALL_GST_CODES.includes(r.paymentCollectedByModules) ||
          (r.paymentCollectedByModules === "SALE" && r.salesId)
          ? (r.narration || "")
          : (oppMap[oppId] || "");
      const moduleCode = r.paymentCollectedByModules || r.voucherType || "";

      list.push({
        sr: list.length + 1,
        date: r.date,
        voucherNo: r.voucherNo || "-",
               billNo: r.purchaseId
          ? purchaseBillMap[r.purchaseId] || "-"
          : r.salesId
            ? salesBillMap[r.salesId] || "-"
            : r.invoiceId
              ? invoiceBillMap[r.invoiceId] || "-"
              : "-",
        type: moduleCode,
        particulars: getParticularsLabel(moduleCode, oppName),
        debit: debit ? debit.toFixed(2) : "",
        credit: credit ? credit.toFixed(2) : "",
        balance: `${Math.abs(runningBalance).toFixed(2)} ${runningBalance >= 0 ? "DR" : "CR"}`,
      });
    });

    return successResponse(
      res,
      {
        account: {
          id: account.id,
          accountName: account.accountName,
          groupName: account.groupName,
        },
        fromDate: effectiveFromDate,
        toDate: effectiveToDate,
        openingBalance: openingBalanceForRange.toFixed(2),
        openingBalanceLabel: `${Math.abs(openingBalanceForRange).toFixed(2)} ${openingBalanceForRange >= 0 ? "DR" : "CR"}`,
        totalDebit: totalDebit.toFixed(2),
        totalCredit: totalCredit.toFixed(2),
        closingBalance: runningBalance.toFixed(2),
        closingBalanceLabel: `${Math.abs(runningBalance).toFixed(2)} ${runningBalance >= 0 ? "DR" : "CR"}`,
        list,
      },
      "Ledger details fetched successfully",
    );
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};
module.exports = {
  getLedgerReportList,
  getLedgerDetails,
};
