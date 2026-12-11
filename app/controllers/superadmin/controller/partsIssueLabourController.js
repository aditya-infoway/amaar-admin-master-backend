const {
  successResponse,
  errorResponse,
  requiredmessage,
   selectWithJoins,
} = require("../../../helper/index.js");
const { getFinancialYearById } = require("../../../helper/financialYear.js");

const db = require("../../../modelses/index.js");
const PartsIssueLabour = db.partsissuelabour;
const LabourCode = db.labourcode;
const { Op } = db.Sequelize;

const round2 = (v) => Number(Number(v || 0).toFixed(2));

// ---------------- CREATE ----------------
const createPartsIssueLabour = async (req, res) => {
  const t = await db.sequelize.transaction();
  try {
    const companyId = req.companyId;
    if (!companyId) {
      await t.rollback();
      return requiredmessage(res, "Unauthorized. Please login again.");
    }

    const { jobCardId, financialYearId, labours, createdBy, createdType } = req.body;

    const fy = await getFinancialYearById(financialYearId, companyId);
    if (!fy) {
      await t.rollback();
      return errorResponse(res, "Invalid Financial Year.");
    }

    // duplicate labour line ek hi request me
    const ids = labours.map((l) => Number(l.labourCodeId));
    if (new Set(ids).size !== ids.length) {
      await t.rollback();
      return errorResponse(res, "Same labour added more than once.");
    }

    // labour master (tax ke liye) company ka hi, delete=0
    const masters = await LabourCode.findAll({
      where: { companyId, delete: 0, labourCodeId: { [Op.in]: ids } },
      attributes: ["labourCodeId", "taxPercent"],
      raw: true,
      transaction: t,
    });
    const taxById = new Map(
      masters.map((m) => [Number(m.labourCodeId), Number(m.taxPercent) || 0]),
    );
    if (taxById.size !== ids.length) {
      await t.rollback();
      return errorResponse(res, "One or more labour codes are invalid.");
    }

    const rows = labours.map((l) => {
      const qty = Number(l.qty);
      const rate = Number(l.rate);
      const taxPercent = taxById.get(Number(l.labourCodeId));
      const amount = round2(qty * rate);
      const total = round2(amount + (amount * taxPercent) / 100);
      return {
        companyId,
        financialYearId: fy.financialYearId,
        jobCardId,
        labourCodeId: l.labourCodeId,
        qty,
        rate,
        taxPercent,
        amount,
        total,
        createdBy: createdBy || null,
        createdType: createdType || null,
        delete: 0,
      };
    });

    await PartsIssueLabour.bulkCreate(rows, { transaction: t });
    await t.commit();

    return successResponse(
      res,
      { jobCardId, count: rows.length },
      "Labour added successfully",
    );
  } catch (error) {
    await t.rollback();
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};
// ---------------- LIST (job card wise) ----------------
const getPartsIssueLabourList = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const rows = await PartsIssueLabour.findAll({
      where: { companyId, delete: 0 },
      attributes: ["jobCardId", "createdBy", "createdType", "created"],
      order: [["created", "ASC"]],
      raw: true,
    });

    // job card wise ek entry (pehli created wali ki details)
    const byJob = new Map();
    rows.forEach((r) => {
      const cur = byJob.get(r.jobCardId);
      if (cur) cur.labourCount += 1;
      else byJob.set(r.jobCardId, { ...r, labourCount: 1 });
    });
    const list = [...byJob.values()];

    // createdBy (id) -> company / employee ka naam
    const ids = [...new Set(list.map((r) => r.createdBy).filter(Boolean))];
    const creatorMap = {};
    if (ids.length) {
      const companies = await selectWithJoins("company", [], { companyId: ids, delete: 0 }, ["companyId", "companyName"]);
      (companies || []).forEach((c) => (creatorMap[String(c.companyId)] = c.companyName));
      const employees = await selectWithJoins("employee", [], { employeeId: ids, delete: 0 }, ["employeeId", "employeeName"]);
      (employees || []).forEach((e) => {
        if (!creatorMap[String(e.employeeId)]) creatorMap[String(e.employeeId)] = e.employeeName;
      });
    }

    const data = list.map((r) => ({
      jobCardId: r.jobCardId,
      labourCount: r.labourCount,
      createdBy: creatorMap[String(r.createdBy)] || r.createdBy || "",
      createdType: r.createdType || "",
      created: r.created,
    }));

    return successResponse(res, data, "Labour list fetched successfully");
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};
module.exports = { createPartsIssueLabour,getPartsIssueLabourList };