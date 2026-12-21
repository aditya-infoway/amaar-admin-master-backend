const {
  successResponse, errorResponse, requiredmessage, selectWithJoins,
} = require("../../../helper/index.js");
const { getFinancialYearById } = require("../../../helper/financialYear.js");

const db = require("../../../modelses");
const JobCardClose = db.jobcardclose;
const PartsIssueLabour = db.partsissuelabour;
const LabourCode = db.labourcode;
const { Op } = db.Sequelize;
const parseTax = (s) => parseFloat(String(s ?? "").replace("%", "")) || 0;
// job card ka parts (issue - return) + labour
const buildJobCardData = async (companyId, jobCardId) => {
  const heads = await selectWithJoins(
    "partsissue", [], { companyId, jobCardId, delete: 0 }, ["partsIssueId", "requestType"],
  );
  const typeById = {};
  heads.forEach((h) => (typeById[h.partsIssueId] = h.requestType));

  let parts = [];
  if (heads.length) {
    const lines = await selectWithJoins(
      "partsissueitem", [],
      { partsIssueId: heads.map((h) => h.partsIssueId), companyId, delete: 0 },
      ["partsIssueId", "itemId", "itemCode", "itemName", "hsnCode", "unit", "qty"],
    );
    const byItem = new Map();
    lines.forEach((l) => {
      const q = Number(l.qty) || 0;
      const cur = byItem.get(l.itemId) || {
        itemId: Number(l.itemId), itemCode: l.itemCode || "", itemName: l.itemName || "",
        hsnCode: l.hsnCode || "", unit: l.unit || "", issuedQty: 0, returnedQty: 0,
      };
      if (typeById[l.partsIssueId] === "Return") cur.returnedQty += q;
      else cur.issuedQty += q;
      byItem.set(l.itemId, cur);
    });
    parts = [...byItem.values()].map((p) => ({ ...p, netQty: p.issuedQty - p.returnedQty }));
      const masterItems = parts.length
      ? await selectWithJoins(
          "itemmaster", [], { itemId: parts.map((p) => p.itemId), companyId, delete: 0 },
          ["itemId", "taxSlab"],
        )
      : [];
    const taxMap = new Map(masterItems.map((m) => [Number(m.itemId), parseTax(m.taxSlab)]));
    parts = parts.map((p) => ({ ...p, taxPct: taxMap.get(p.itemId) || 0 }));
  
  }

  const labRows = await PartsIssueLabour.findAll({
    where: { companyId, jobCardId, delete: 0 },
    order: [["partsIssueLabourId", "ASC"]],
    raw: true,
  });
  const ids = [...new Set(labRows.map((r) => r.labourCodeId))];
  const masters = ids.length
    ? await LabourCode.findAll({
        where: { companyId, labourCodeId: { [Op.in]: ids } },
        attributes: ["labourCodeId", "labourCode", "labourName"],
        raw: true,
      })
    : [];
  const mById = new Map(masters.map((m) => [Number(m.labourCodeId), m]));
 // column naam check karne ke liye, baad me hata dena

  const labour = labRows.map((r) => {
    const m = mById.get(Number(r.labourCodeId)) || {};
    const total = Number(r.total) || 0;
    const taxable = Number(r.amount ?? r.taxableAmount ?? total) || 0;
    return {
      id: r.partsIssueLabourId,
      labourCode: m.labourCode || "",
      labourName: m.labourName || "",
      amount: total,
      taxable,
      taxAmount: Number(Math.max(total - taxable, 0).toFixed(2)),
    };
  });
  return { parts, labour };
};

// ---------------- DETAILS ----------------
const getJobCardCloseDetails = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");
    const { jobCardId } = req.query;
    if (!jobCardId) return errorResponse(res, "Job card id is required.");

    const data = await buildJobCardData(companyId, Number(jobCardId));
    return successResponse(res, data, "Job card details fetched successfully");
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// ---------------- CREATE ----------------
const createJobCardClose = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { jobCardId, closeDate, remarks, financialYearId, createdBy, createdType } = req.body;

    const fy = await getFinancialYearById(financialYearId, companyId);
    if (!fy) return errorResponse(res, "Invalid Financial Year.");

    const jc = await selectWithJoins(
      "jobcard", [], { jobCardId, companyId, delete: 0 }, ["jobCardId"],
    );
    if (!jc.length) return errorResponse(res, "Selected job card was not found.");

    const already = await JobCardClose.findOne({
      where: { companyId, jobCardId, delete: 0 }, raw: true,
    });
    if (already) return errorResponse(res, "This job card is already closed.");

    const { parts, labour } = await buildJobCardData(companyId, Number(jobCardId));
    const partsNetQty = parts.reduce((s, p) => s + p.netQty, 0);
    const labourTotal = labour.reduce((s, l) => s + l.amount, 0);

    const row = await JobCardClose.create({
      companyId,
      financialYearId: fy.financialYearId,
      closeDate,
      jobCardId,
      remarks: remarks || null,
      partsNetQty,
      labourTotal,
      createdBy: createdBy || null,
      createdType: createdType || null,
      delete: 0,
    });

    // job card status Closed (column naam jobcard model ke hisaab se check karo)
    await db.jobcard.update(
      { jobCardStatus: "Closed", updated: new Date() },
      { where: { jobCardId, companyId } },
    );

    return successResponse(res, { jobCardCloseId: row.jobCardCloseId }, "Job card closed successfully");
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

module.exports = { getJobCardCloseDetails, createJobCardClose };