const {
  successResponse,
  errorResponse,
  requiredmessage,
  selectWithJoins,
} = require("../../../helper/index.js");
const { getFinancialYearById } = require("../../../helper/financialYear.js");
const { generateVoucherNo } = require("../../../helper/billNoGenerator.js");

const db = require("../../../modelses");
const JobCard = db.jobcard;
const JobCardComplaint = db.jobcardcomplaint;
const sequelize = db.sequelize;
const { Op } = db.Sequelize;

const genJobCardNo = (companyId, financialYearId) =>
  generateVoucherNo({
    companyId,
    financialYearId,
    tableName: "jobcard",
    idColumn: "jobCardId",
    prefixFor: "JOBCARD",
  });

const toInt = (v) => (v === "" || v === null || v === undefined ? null : Number(v));
const toDate = (v) => (v ? v : null);
const toJson = (v) => (v ? JSON.stringify(v) : null);
const fromJson = (v) => {
  try {
    return v ? JSON.parse(v) : { ops: [] };
  } catch (e) {
    return { ops: [] };
  }
};

// inspection se gate pass / customer / vehicle backend khud lega
const getInspection = async (inspectionId, companyId) => {
  const rows = await selectWithJoins(
    "inspection",
    [],
    { inspectionId, companyId, delete: 0 },
    ["inspectionId", "gatePassNo", "customerName", "vehicleNumber", "vehicleModel"],
  );
  return rows[0] || null;
};

const buildFields = (body, insp) => ({
  jobCardDate: body.jobCardDate,
  jobCardTime: body.jobCardTime,
  inspectionId: insp.inspectionId,
  gatePassNo: insp.gatePassNo || null,
  customerName: insp.customerName || null,
  vehicleNumber: insp.vehicleNumber || null,
  vehicleModel: insp.vehicleModel || null,
  jobTypeId: toInt(body.jobType),
  serviceTypeId: toInt(body.serviceType),
  technicalDiagnosis: toJson(body.technicalDiagnosis),
  priority: body.priority,
  estimatedDeliveryDate: toDate(body.estimatedDeliveryDate),
  serviceAdvisorId: toInt(body.serviceAdvisor),
  jobCardRemarks: body.jobCardRemarks ? String(body.jobCardRemarks).trim() : null,
  jobCardStatus: body.jobCardStatus,
});

// same complaint dobara aaye to ek hi rakho
const uniqueComplaintIds = (complaints) => [
  ...new Set(complaints.map((c) => Number(c.value))),
];

const saveComplaints = (jobCardId, companyId, complaints, t) =>
  JobCardComplaint.bulkCreate(
    uniqueComplaintIds(complaints).map((complaintId) => ({
      jobCardId,
      companyId,
      complaintId,
      delete: 0,
    })),
    { transaction: t },
  );
// ---------------- NEXT NO (preview) ----------------
const getNextJobCardNo = async (req, res) => {
  try {
    const companyId = req.companyId;
    const { financialYearId } = req.query;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");
    if (!financialYearId)
      return errorResponse(res, "Financial Year not found. Please select a company year.");

    const fy = await getFinancialYearById(financialYearId, companyId);
    if (!fy) return errorResponse(res, "Invalid Financial Year.");

    const { billNo, fyLabel } = await genJobCardNo(companyId, fy.financialYearId);
    return successResponse(
      res,
      { jobCardNo: billNo, fyLabel, financialYearId: fy.financialYearId },
      "Job card number generated successfully",
    );
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};
// ---------------- CREATE ----------------
const createJobCard = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { financialYearId, inspectionId, complaints, createdBy, createdType } = req.body;

    const fy = await getFinancialYearById(financialYearId, companyId);
    if (!fy) return errorResponse(res, "Invalid Financial Year.");

    const insp = await getInspection(inspectionId, companyId);
    if (!insp) return errorResponse(res, "Selected inspection was not found.");

    // ek inspection ka ek hi job card
    const existing = await JobCard.findOne({
      where: { inspectionId, companyId, delete: 0 },
      attributes: ["jobCardNo"],
      raw: true,
    });
    if (existing)
      return errorResponse(
        res,
        `Job card already created for this inspection (${existing.jobCardNo}).`,
      );

    // jobCardNo save ke time hi generate, race ho to 3 baar retry
    let row = null;
    for (let attempt = 0; attempt < 3 && !row; attempt++) {
      const { billNo } = await genJobCardNo(companyId, fy.financialYearId);
      const t = await sequelize.transaction();
      try {
        row = await JobCard.create(
          {
            companyId,
            financialYearId: fy.financialYearId,
            jobCardNo: billNo,
            ...buildFields(req.body, insp),
            createdBy: createdBy || null,
            createdType: createdType || null,
            delete: 0,
          },
          { transaction: t },
        );
        await saveComplaints(row.jobCardId, companyId, complaints, t);
        await t.commit();
      } catch (err) {
        await t.rollback();
        row = null;
        if (err?.name !== "SequelizeUniqueConstraintError" || attempt === 2) throw err;
      }
    }

    return successResponse(
      res,
      { jobCardId: row.jobCardId, jobCardNo: row.jobCardNo },
      "Job card created successfully",
    );
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// ---------------- LIST ----------------
const getJobCardList = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { financialYearId, jobCardStatus } = req.query;
    const where = { companyId, delete: 0 };
    if (financialYearId) where.financialYearId = financialYearId;
    if (jobCardStatus) where.jobCardStatus = jobCardStatus;

    const rows = await selectWithJoins(
      "jobcard",
      [],
      where,
      [
        "jobCardId", "jobCardNo", "financialYearId", "jobCardDate", "jobCardTime",
        "inspectionId", "gatePassNo", "customerName", "vehicleNumber", "vehicleModel",
        "priority", "serviceAdvisorId", "jobCardStatus", "createdBy", "createdType", "created",
      ],
      [["jobCardId", "DESC"]],
    );

    // createdBy (id) -> company / employee ka naam
    const ids = [...new Set(rows.map((r) => r.createdBy).filter(Boolean))];
    const creatorMap = {};
    if (ids.length) {
      const companies = await selectWithJoins("company", [], { companyId: ids, delete: 0 }, ["companyId", "companyName"]);
      (companies || []).forEach((c) => (creatorMap[String(c.companyId)] = c.companyName));
      const employees = await selectWithJoins("employee", [], { employeeId: ids, delete: 0 }, ["employeeId", "employeeName"]);
      (employees || []).forEach((e) => {
        if (!creatorMap[String(e.employeeId)]) creatorMap[String(e.employeeId)] = e.employeeName;
      });
    }

    // service advisor (employee) ka naam
    const advIds = [...new Set(rows.map((r) => r.serviceAdvisorId).filter(Boolean))];
    const advMap = {};
    if (advIds.length) {
      const emps = await selectWithJoins("employee", [], { employeeId: advIds, delete: 0 }, ["employeeId", "employeeName"]);
      (emps || []).forEach((e) => (advMap[String(e.employeeId)] = e.employeeName));
    }

    const data = rows.map((r) => ({
      ...r,
      registrationNumber: r.vehicleNumber, // list column "Reg. No." ke liye
      serviceAdvisor: advMap[String(r.serviceAdvisorId)] || "",
      createdBy: creatorMap[String(r.createdBy)] || r.createdBy,
      createdType: r.createdType || "",
    }));

    return successResponse(res, data, "Job card list fetched successfully");
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// ---------------- GET BY ID ----------------
const getJobCardById = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { id } = req.params;
    const row = await JobCard.findOne({
      where: { jobCardId: id, companyId, delete: 0 },
      raw: true,
    });
    if (!row) return errorResponse(res, "Job card not found.");

    const comps = await JobCardComplaint.findAll({
      where: { jobCardId: id, companyId, delete: 0 },
      order: [["jobCardComplaintId", "ASC"]],
      attributes: ["complaintId"],
      raw: true,
    });

    // form ke Combobox ids string me match karte hain
    return successResponse(
      res,
      {
        ...row,
        id: String(row.jobCardId),
        inspectionId: String(row.inspectionId),
        jobType: row.jobTypeId ? String(row.jobTypeId) : "",
        serviceType: row.serviceTypeId ? String(row.serviceTypeId) : "",
        serviceAdvisor: row.serviceAdvisorId ? String(row.serviceAdvisorId) : "",
        technicalDiagnosis: fromJson(row.technicalDiagnosis),
        estimatedDeliveryDate: row.estimatedDeliveryDate || "",
        complaints: comps.length
          ? comps.map((c) => ({ value: String(c.complaintId) }))
          : [{ value: "" }],
      },
      "Job card fetched successfully",
    );
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// ---------------- UPDATE (jobCardNo / FY change nahi hota) ----------------
const updateJobCard = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { id, inspectionId, complaints } = req.body;

    const row = await JobCard.findOne({ where: { jobCardId: id, companyId, delete: 0 } });
    if (!row) return errorResponse(res, "Job card not found.");

    const insp = await getInspection(inspectionId, companyId);
    if (!insp) return errorResponse(res, "Selected inspection was not found.");

    // inspection badli hai to us inspection ka job card pehle se na ho
    const clash = await JobCard.findOne({
      where: { inspectionId, companyId, delete: 0, jobCardId: { [Op.ne]: id } },
      attributes: ["jobCardNo"],
      raw: true,
    });
    if (clash)
      return errorResponse(
        res,
        `Job card already created for this inspection (${clash.jobCardNo}).`,
      );

    const t = await sequelize.transaction();
    try {
      await row.update({ ...buildFields(req.body, insp), updated: new Date() }, { transaction: t });
      await JobCardComplaint.update(
        { delete: 1 },
        { where: { jobCardId: id, companyId }, transaction: t },
      );
      await saveComplaints(row.jobCardId, companyId, complaints, t);
      await t.commit();
    } catch (err) {
      await t.rollback();
      throw err;
    }

    return successResponse(res, { jobCardId: row.jobCardId }, "Job card updated successfully");
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// ---------------- DELETE (soft) ----------------
const deleteJobCard = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const id = req.body?.id ?? req.query?.id;
    if (!id) return errorResponse(res, "Job card id is required.");

    const row = await JobCard.findOne({ where: { jobCardId: id, companyId, delete: 0 } });
    if (!row) return errorResponse(res, "Job card not found.");

    await row.update({ delete: 1, updated: new Date() });
    await JobCardComplaint.update({ delete: 1 }, { where: { jobCardId: id, companyId } });
    return successResponse(res, {}, "Job card deleted successfully");
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

module.exports = {
    getNextJobCardNo,
  createJobCard,
  getJobCardList,
  getJobCardById,
  updateJobCard,
  deleteJobCard,
};