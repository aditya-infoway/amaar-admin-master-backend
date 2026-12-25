const { selectWithJoins } = require("./index.js");

// Credit purchases ki manual payments (Cash + Bank) ka total
const getPaidMap = async (companyId, purchaseIds) => {
  if (!purchaseIds.length) return {};
  const rows = await selectWithJoins(
    "payment", [],
    {
      companyId,
      purchaseId: purchaseIds,
      voucherType: ["CASH PAYMENT", "BANK PAYMENT"],
      delete: 0,
    },
    ["purchaseId", "amount"]
  );
  const map = {};
  rows.forEach((r) => {
    map[r.purchaseId] = (map[r.purchaseId] || 0) + Number(r.amount || 0);
  });
  return map;
};

// Pending wali saari Credit purchases
const getPendingPurchases = async (companyId) => {
  const purchases = await selectWithJoins(
    "purchase", [],
    { companyId, terms: "Credit", delete: 0 },
    ["purchaseId", "billNo", "purchaseBillNo", "purchaseDate", "accountId", "grandTotal"]
  );
  if (!purchases.length) return [];

  const paidMap = await getPaidMap(companyId, purchases.map((p) => p.purchaseId));

  const accIds = [...new Set(purchases.map((p) => p.accountId))];
  const accounts = await selectWithJoins("account", [], { id: accIds, companyId, delete: 0 }, ["id", "accountName"]);
  const accMap = {};
  accounts.forEach((a) => { accMap[a.id] = a.accountName; });

  return purchases
    .map((p) => {
      const paidAmount = paidMap[p.purchaseId] || 0;
      const pendingAmount = Number((Number(p.grandTotal) - paidAmount).toFixed(2));
      return {
        purchaseId: p.purchaseId,
        billNo: p.billNo,
        purchaseBillNo: p.purchaseBillNo,
        purchaseDate: p.purchaseDate,
        accountId: p.accountId,
        supplierName: accMap[p.accountId] || "",
        grandTotal: Number(p.grandTotal),
        paidAmount,
        pendingAmount,
      };
    })
    .filter((p) => p.pendingAmount > 0);
};

// Ek purchase ka pending (create time par validate karne ke liye). Credit nahi hai to null
const getPurchasePending = async (purchaseId, companyId) => {
  const rows = await selectWithJoins(
    "purchase", [],
    { purchaseId, companyId, terms: "Credit", delete: 0 },
    ["purchaseId", "accountId", "grandTotal"]
  );
  if (!rows.length) return null;

  const paidMap = await getPaidMap(companyId, [rows[0].purchaseId]);
  const paid = paidMap[rows[0].purchaseId] || 0;

  return {
    purchaseId: rows[0].purchaseId,
    accountId: rows[0].accountId,
    pendingAmount: Number((Number(rows[0].grandTotal) - paid).toFixed(2)),
  };
};

module.exports = { getPendingPurchases, getPurchasePending };