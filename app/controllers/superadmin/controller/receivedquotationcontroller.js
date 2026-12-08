const {
  successResponse,
  errorResponse,
  requiredmessage,
  selectWithJoins,
} = require("../../../helper/index.js");

// ---------------- DROPDOWN: sirf wahi indents jinke liye RFQ bana hai ----------------
const getQuotationIndents = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId)
      return requiredmessage(res, "Unauthorized. Please login again.");

    const { financialYearId } = req.query;
    const where = { companyId, delete: 0 };
    if (financialYearId) where.financialYearId = financialYearId;

    const rfqs = await selectWithJoins("rfq", [], where, ["rfqId", "indentId"]);
    const indentIds = [...new Set(rfqs.map((r) => r.indentId).filter(Boolean))];
    if (!indentIds.length)
      return successResponse(res, [], "Indents fetched successfully");

    const indents = await selectWithJoins(
      "indent",
      [],
      { indentId: indentIds, companyId, delete: 0 },
      ["indentId", "indentNo", "modelName"],
      [["indentId", "DESC"]],
    );

    const data = indents.map((i) => ({
      id: i.indentId,
      indentId: i.indentId,
      indentNo: i.indentNo,
      modelName: i.modelName || "",
    }));

    return successResponse(res, data, "Indents fetched successfully");
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// ---------------- INDENT SELECT: item-wise list, har item ke andar uske vendors + rate + PO status ----------------
const getQuotationsByIndent = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId)
      return requiredmessage(res, "Unauthorized. Please login again.");

    const { indentId } = req.params;
    if (!indentId) return errorResponse(res, "Indent id is required.");

    const indentRows = await selectWithJoins(
      "indent",
      [],
      { indentId, companyId, delete: 0 },
      ["indentId", "indentNo", "modelName"],
    );
    if (!indentRows.length) return errorResponse(res, "Indent not found.");
    const indent = indentRows[0];

    const rfqs = await selectWithJoins(
      "rfq",
      [],
      { indentId, companyId, delete: 0 },
      ["rfqId", "rfqNo", "rfqDate"],
      [["rfqId", "ASC"]],
    );
    if (!rfqs.length)
      return successResponse(
        res,
        { indent, summary: { suppliers: 0, received: 0 }, items: [] },
        "Quotations fetched successfully",
      );

    const rfqIds = rfqs.map((r) => r.rfqId);
    const rfqMap = new Map(rfqs.map((r) => [r.rfqId, r]));

    const [sups, rfqItems] = await Promise.all([
      selectWithJoins(
        "rfqsupplier",
        [],
        { rfqId: rfqIds, companyId, delete: 0 },
        [
          "rfqSupplierId",
          "rfqId",
          "supplierId",
          "quoteStatus",
          "submittedAt",
        ],
        [["rfqSupplierId", "ASC"]],
      ),
      selectWithJoins(
        "rfqitem",
        [],
        { rfqId: rfqIds, companyId, delete: 0 },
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
        [["rfqItemId", "ASC"]],
      ),
    ]);

    const supplierIds = [...new Set(sups.map((s) => s.supplierId))];
    const accounts = supplierIds.length
      ? await selectWithJoins(
          "account",
          [],
          { id: supplierIds, companyId, delete: 0 },
          ["id", "accountName", "mobileNo", "email"],
        )
      : [];
    const accMap = new Map(accounts.map((a) => [Number(a.id), a]));
    const supMap = new Map(sups.map((s) => [s.rfqSupplierId, s]));

    // ---- PO ban chuka hai? (same indent + same item + same supplier) ----
    // NOTE: Draft PO bhi count hota hai. Sirf Generated chahiye to
    // neeche poStatus === "Generated" wali condition lagao.
    const poMap = new Map();
    const pos = await selectWithJoins(
      "purchaseorder",
      [],
      { companyId, indentId, delete: 0 },
      ["purchaseOrderId", "poNumber", "status"],
    );
    if (pos.length) {
      const poById = new Map(pos.map((p) => [p.purchaseOrderId, p]));
      const poDetails = await selectWithJoins(
        "purchaseorderdetails",
        [],
        {
          purchaseOrderId: pos.map((p) => p.purchaseOrderId),
          companyId,
          delete: 0,
        },
        ["purchaseOrderId", "itemId", "supplierId"],
      );
      poDetails.forEach((d) => {
        const key = `${Number(d.itemId)}-${Number(d.supplierId)}`;
        if (!poMap.has(key)) poMap.set(key, poById.get(d.purchaseOrderId));
      });
    }

    // ---- item-wise grouping ----
    const itemMap = new Map();
    for (const i of rfqItems) {
      const s = supMap.get(i.rfqSupplierId);
      if (!s) continue;
      const acc = accMap.get(Number(s.supplierId)) || {};
      const rfq = rfqMap.get(s.rfqId) || {};

      if (!itemMap.has(i.itemId)) {
        itemMap.set(i.itemId, {
          itemId: i.itemId,
          itemCode: i.itemCode || "",
          itemName: i.itemName || "",
          hsnCode: i.hsnCode || "",
          unit: i.unit || "",
          qty: Number(i.qty) || 0,
          gstPct: Number(i.gstPct) || 0,
          vendors: [],
        });
      }

      const po = poMap.get(`${Number(i.itemId)}-${Number(s.supplierId)}`);
      itemMap.get(i.itemId).vendors.push({
        rfqItemId: i.rfqItemId,
        rfqSupplierId: s.rfqSupplierId,
        rfqId: s.rfqId,
        rfqNo: rfq.rfqNo || "",
        supplierId: s.supplierId,
        supplierName: acc.accountName || "",
        mobileNo: acc.mobileNo || "",
        email: acc.email || "",
        quoteStatus: s.quoteStatus,
        submittedAt: s.submittedAt,
        rate:
          i.rate === null || i.rate === undefined ? null : Number(i.rate),
        poCreated: Boolean(po),
        poNumber: po?.poNumber || "",
        poStatus: po?.status || "",
      });
    }

    return successResponse(
      res,
      {
        indent,
        summary: {
          suppliers: sups.length,
          received: sups.filter((s) => s.quoteStatus === "Submitted").length,
        },
        items: [...itemMap.values()],
      },
      "Quotations fetched successfully",
    );
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

module.exports = { getQuotationIndents, getQuotationsByIndent };