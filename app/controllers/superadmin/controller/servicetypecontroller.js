const {
  successResponse,
  errorResponse,
  requiredmessage,
  saveModel,
  updateModel: updateModelHelper,
  selectWithJoins,
} = require("../../../helper/index.js");

const plain = (r) => (r && r.toJSON ? r.toJSON() : r);

const getServiceTypes = async (companyId) =>
  ((await selectWithJoins(
    "servicetype", [], { companyId, delete: 0 },
    ["serviceTypeId", "companyId", "serviceTypeName", "status", "createdBy", "createdType", "created"],
    [["serviceTypeId", "DESC"]]
  )) || []).map(plain);

// Company me name unique (case-insensitive)
const isNameTaken = (list, name, ignoreId = null) => {
  const n = name.trim().toLowerCase();
  return list.some(
    (s) =>
      String(s.serviceTypeName).trim().toLowerCase() === n &&
      String(s.serviceTypeId) !== String(ignoreId ?? "")
  );
};

const NAME_TAKEN_MSG = "Service name already exists. Please enter a different name.";

// ---------------- CREATE ----------------
const createServiceType = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { serviceTypeName, status, createdBy, createdType } = req.body;
    const name = serviceTypeName.trim();

    const list = await getServiceTypes(companyId);
    if (isNameTaken(list, name)) return errorResponse(res, NAME_TAKEN_MSG);

    const created = await saveModel("servicetype", {
      companyId,
      serviceTypeName: name,
      createdBy,
      createdType,
      status,
      delete: 0,
    });

    return successResponse(res, created, "Service type created successfully");
  } catch (error) {
    if (error?.name === "SequelizeUniqueConstraintError") return errorResponse(res, NAME_TAKEN_MSG);
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- LIST ----------------
// ---------------- LIST ----------------

const getServiceTypeList = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { status } = req.query;

    let list = await getServiceTypes(companyId);
    if (status) list = list.filter((s) => s.status === status);

    // createdBy (id) -> company / employee ka naam
    const ids = [...new Set(list.map((s) => s.createdBy).filter(Boolean))];
    const creatorMap = {};
    if (ids.length) {
      const companies = await selectWithJoins("company", [], { companyId: ids, delete: 0 }, ["companyId", "companyName"]);
      (companies || []).forEach((c) => (creatorMap[String(c.companyId)] = c.companyName));
      const employees = await selectWithJoins("employee", [], { employeeId: ids, delete: 0 }, ["employeeId", "employeeName"]);
      (employees || []).forEach((e) => {
        if (!creatorMap[String(e.employeeId)]) creatorMap[String(e.employeeId)] = e.employeeName;
      });
    }

    const data = list.map((s) => ({
      serviceTypeId: s.serviceTypeId,
      companyId: s.companyId,
      serviceTypeName: s.serviceTypeName,
      status: s.status,
      createdBy: creatorMap[String(s.createdBy)] || s.createdBy,
      createdType: s.createdType,
      created: s.created,
    }));

    return successResponse(res, data, "Service type list fetched successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- UPDATE ----------------
const updateServiceType = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { serviceTypeId, serviceTypeName, status } = req.body;
    const name = serviceTypeName.trim();

    const list = await getServiceTypes(companyId);

    if (!list.some((s) => String(s.serviceTypeId) === String(serviceTypeId))) {
      return requiredmessage(res, "Service type not found");
    }
    if (isNameTaken(list, name, serviceTypeId)) return errorResponse(res, NAME_TAKEN_MSG);

    await updateModelHelper(
      "servicetype",
      { serviceTypeName: name, status, updated: new Date() },
      { serviceTypeId, companyId }
    );

    return successResponse(res, {}, "Service type updated successfully");
  } catch (error) {
    if (error?.name === "SequelizeUniqueConstraintError") return errorResponse(res, NAME_TAKEN_MSG);
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- DELETE (soft) ----------------
const deleteServiceType = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { serviceTypeId } = req.body;
    const list = await getServiceTypes(companyId);

    if (!list.some((s) => String(s.serviceTypeId) === String(serviceTypeId))) {
      return requiredmessage(res, "Service type not found");
    }

    await updateModelHelper(
      "servicetype",
      { delete: 1, updated: new Date() },
      { serviceTypeId, companyId }
    );

    return successResponse(res, {}, "Service type deleted successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- TOGGLE STATUS ----------------
const toggleServiceTypeStatus = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { serviceTypeId, status } = req.body;

    if (!serviceTypeId || !status) {
      return requiredmessage(res, "Service Type ID and status are required");
    }
    if (!["active", "inactive"].includes(status)) {
      return errorResponse(res, "Invalid status value");
    }

    const list = await getServiceTypes(companyId);
    if (!list.some((s) => String(s.serviceTypeId) === String(serviceTypeId))) {
      return requiredmessage(res, "Service type not found");
    }

    await updateModelHelper(
      "servicetype",
      { status, updated: new Date() },
      { serviceTypeId, companyId }
    );

    return successResponse(res, {}, "Service type status updated successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

module.exports = {
  createServiceType,
  getServiceTypeList,
  updateServiceType,
  deleteServiceType,
  toggleServiceTypeStatus,
};