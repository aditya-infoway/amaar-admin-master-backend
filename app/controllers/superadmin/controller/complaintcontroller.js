const {
  successResponse,
  errorResponse,
  requiredmessage,
  saveModel,
  updateModel: updateModelHelper,
  selectWithJoins,
} = require("../../../helper/index.js");

const plain = (r) => (r && r.toJSON ? r.toJSON() : r);

const getComplaints = async (companyId) =>
  ((await selectWithJoins(
    "complaint", [], { companyId, delete: 0 },
    ["complaintId", "companyId", "complaintName", "status", "createdBy", "createdType", "created"],
    [["complaintId", "DESC"]]
  )) || []).map(plain);

// Company me name unique (case-insensitive)
const isNameTaken = (list, name, ignoreId = null) => {
  const n = name.trim().toLowerCase();
  return list.some(
    (c) =>
      String(c.complaintName).trim().toLowerCase() === n &&
      String(c.complaintId) !== String(ignoreId ?? "")
  );
};

const NAME_TAKEN_MSG = "Complaint already exists. Please enter a different name.";

// ---------------- CREATE ----------------
const createComplaint = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { complaintName, status, createdBy, createdType } = req.body;
    const name = complaintName.trim();

    const list = await getComplaints(companyId);
    if (isNameTaken(list, name)) return errorResponse(res, NAME_TAKEN_MSG);

    const created = await saveModel("complaint", {
      companyId,
      complaintName: name,
      createdBy,
      createdType,
      status,
      delete: 0,
    });

    return successResponse(res, created, "Complaint created successfully");
  } catch (error) {
    if (error?.name === "SequelizeUniqueConstraintError") return errorResponse(res, NAME_TAKEN_MSG);
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- LIST ----------------
// ?status=active -> sirf active (dropdown ke liye), bina status ke sab (master page)
const getComplaintList = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { status } = req.query;

    let list = await getComplaints(companyId);
    if (status) list = list.filter((c) => c.status === status);

    // createdBy (id) -> company / employee ka naam
    const ids = [...new Set(list.map((c) => c.createdBy).filter(Boolean))];
    const creatorMap = {};
    if (ids.length) {
      const companies = await selectWithJoins("company", [], { companyId: ids, delete: 0 }, ["companyId", "companyName"]);
      (companies || []).forEach((c) => (creatorMap[String(c.companyId)] = c.companyName));
      const employees = await selectWithJoins("employee", [], { employeeId: ids, delete: 0 }, ["employeeId", "employeeName"]);
      (employees || []).forEach((e) => {
        if (!creatorMap[String(e.employeeId)]) creatorMap[String(e.employeeId)] = e.employeeName;
      });
    }

    const data = list.map((c) => ({
      complaintId: c.complaintId,
      companyId: c.companyId,
      complaintName: c.complaintName,
      status: c.status,
      createdBy: creatorMap[String(c.createdBy)] || c.createdBy,
      createdType: c.createdType,
      created: c.created,
    }));

    return successResponse(res, data, "Complaint list fetched successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- UPDATE ----------------
const updateComplaint = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { complaintId, complaintName, status } = req.body;
    const name = complaintName.trim();

    const list = await getComplaints(companyId);

    if (!list.some((c) => String(c.complaintId) === String(complaintId))) {
      return requiredmessage(res, "Complaint not found");
    }
    if (isNameTaken(list, name, complaintId)) return errorResponse(res, NAME_TAKEN_MSG);

    await updateModelHelper(
      "complaint",
      { complaintName: name, status, updated: new Date() },
      { complaintId, companyId }
    );

    return successResponse(res, {}, "Complaint updated successfully");
  } catch (error) {
    if (error?.name === "SequelizeUniqueConstraintError") return errorResponse(res, NAME_TAKEN_MSG);
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- DELETE (soft) ----------------
const deleteComplaint = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { complaintId } = req.body;
    const list = await getComplaints(companyId);

    if (!list.some((c) => String(c.complaintId) === String(complaintId))) {
      return requiredmessage(res, "Complaint not found");
    }

    await updateModelHelper(
      "complaint",
      { delete: 1, updated: new Date() },
      { complaintId, companyId }
    );

    return successResponse(res, {}, "Complaint deleted successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- TOGGLE STATUS ----------------
const toggleComplaintStatus = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { complaintId, status } = req.body;

    if (!complaintId || !status) {
      return requiredmessage(res, "Complaint ID and status are required");
    }
    if (!["active", "inactive"].includes(status)) {
      return errorResponse(res, "Invalid status value");
    }

    const list = await getComplaints(companyId);
    if (!list.some((c) => String(c.complaintId) === String(complaintId))) {
      return requiredmessage(res, "Complaint not found");
    }

    await updateModelHelper(
      "complaint",
      { status, updated: new Date() },
      { complaintId, companyId }
    );

    return successResponse(res, {}, "Complaint status updated successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

module.exports = {
  createComplaint,
  getComplaintList,
  updateComplaint,
  deleteComplaint,
  toggleComplaintStatus, // 👈 add
};