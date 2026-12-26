const {
  successResponse,
  errorResponse,
  requiredmessage,
  saveModel,
  updateModel: updateModelHelper,
  selectWithJoins,
} = require("../../../helper/index.js");

const plain = (r) => (r && r.toJSON ? r.toJSON() : r);

const getJobTypes = async (companyId) =>
  ((await selectWithJoins(
    "jobtype", [], { companyId, delete: 0 },
    ["jobTypeId", "companyId", "jobTypeName", "status", "createdBy", "createdType", "created"],
    [["jobTypeId", "DESC"]]
  )) || []).map(plain);

// Company me name unique (case-insensitive)
const isNameTaken = (list, name, ignoreId = null) => {
  const n = name.trim().toLowerCase();
  return list.some(
    (j) =>
      String(j.jobTypeName).trim().toLowerCase() === n &&
      String(j.jobTypeId) !== String(ignoreId ?? "")
  );
};

const NAME_TAKEN_MSG = "Job Type name already exists. Please enter a different name.";

// ---------------- CREATE ----------------
const createJobType = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { jobTypeName, status, createdBy, createdType } = req.body;
    const name = jobTypeName.trim();

    const list = await getJobTypes(companyId);
    if (isNameTaken(list, name)) return errorResponse(res, NAME_TAKEN_MSG);

    const created = await saveModel("jobtype", {
      companyId,
      jobTypeName: name,
      createdBy,
      createdType,
      status,
      delete: 0,
    });

    return successResponse(res, created, "Job type created successfully");
  } catch (error) {
    if (error?.name === "SequelizeUniqueConstraintError") return errorResponse(res, NAME_TAKEN_MSG);
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- LIST ----------------
// ---------------- LIST ----------------
// ?status=active bhejoge to sirf active milenge (dropdown ke liye).
// Bina status ke sab milenge (master page ke liye).
const getJobTypeList = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { status } = req.query;

    let list = await getJobTypes(companyId);
    if (status) list = list.filter((j) => j.status === status);

    // createdBy (id) -> company / employee ka naam
    const ids = [...new Set(list.map((j) => j.createdBy).filter(Boolean))];
    const creatorMap = {};
    if (ids.length) {
      const companies = await selectWithJoins("company", [], { companyId: ids, delete: 0 }, ["companyId", "companyName"]);
      (companies || []).forEach((c) => (creatorMap[String(c.companyId)] = c.companyName));
      const employees = await selectWithJoins("employee", [], { employeeId: ids, delete: 0 }, ["employeeId", "employeeName"]);
      (employees || []).forEach((e) => {
        if (!creatorMap[String(e.employeeId)]) creatorMap[String(e.employeeId)] = e.employeeName;
      });
    }

    const data = list.map((j) => ({
      jobTypeId: j.jobTypeId,
      companyId: j.companyId,
      jobTypeName: j.jobTypeName,
      status: j.status,
      createdBy: creatorMap[String(j.createdBy)] || j.createdBy,
      createdType: j.createdType,
      created: j.created,
    }));

    return successResponse(res, data, "Job type list fetched successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- UPDATE ----------------
const updateJobType = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { jobTypeId, jobTypeName, status } = req.body;
    const name = jobTypeName.trim();

    const list = await getJobTypes(companyId);

    if (!list.some((j) => String(j.jobTypeId) === String(jobTypeId))) {
      return requiredmessage(res, "Job type not found");
    }
    if (isNameTaken(list, name, jobTypeId)) return errorResponse(res, NAME_TAKEN_MSG);

    await updateModelHelper(
      "jobtype",
      { jobTypeName: name, status, updated: new Date() },
      { jobTypeId, companyId }
    );

    return successResponse(res, {}, "Job type updated successfully");
  } catch (error) {
    if (error?.name === "SequelizeUniqueConstraintError") return errorResponse(res, NAME_TAKEN_MSG);
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- DELETE (soft) ----------------
const deleteJobType = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { jobTypeId } = req.body;
    const list = await getJobTypes(companyId);

    if (!list.some((j) => String(j.jobTypeId) === String(jobTypeId))) {
      return requiredmessage(res, "Job type not found");
    }

    await updateModelHelper(
      "jobtype",
      { delete: 1, updated: new Date() },
      { jobTypeId, companyId }
    );

    return successResponse(res, {}, "Job type deleted successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- TOGGLE STATUS ----------------
const toggleJobTypeStatus = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { jobTypeId, status } = req.body;

    if (!jobTypeId || !status) {
      return requiredmessage(res, "Job Type ID and status are required");
    }
    if (!["active", "inactive"].includes(status)) {
      return errorResponse(res, "Invalid status value");
    }

    const list = await getJobTypes(companyId);
    if (!list.some((j) => String(j.jobTypeId) === String(jobTypeId))) {
      return requiredmessage(res, "Job type not found");
    }

    await updateModelHelper(
      "jobtype",
      { status, updated: new Date() },
      { jobTypeId, companyId }
    );

    return successResponse(res, {}, "Job type status updated successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

module.exports = {
  createJobType,
  getJobTypeList,
  updateJobType,
  deleteJobType,
  toggleJobTypeStatus, // 👈 add
};