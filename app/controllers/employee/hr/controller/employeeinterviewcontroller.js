const {
  successResponse,
  errorResponse,
  requiredmessage,
  saveModel,
  updateModel: updateModelHelper,
  selectWithJoins,
} = require("../../../../helper/index.js");

const INTERVIEW_FIELDS = [
  "employeeInterviewId",
  "companyId",
  "employeeName",
  "mobileNumber",
  "email",
  "address",
  "country",
  "state",
  "city",
  "resume",
  "status",
  "createdBy",
  "createdType",
  "created",
];

// multer ki saved file ka path (windows slashes normalize)
const getResumePath = (req) =>
  req.file ? req.file.path.replace(/\\/g, "/") : null;

// ---------------- CREATE ----------------
const createEmployeeInterview = async (req, res) => {
  try {
    const companyId = req.companyId;

    if (!companyId) {
      return requiredmessage(res, "Unauthorized. Please login again.");
    }

    const {
      employeeName,
      mobileNumber,
      email,
      address,
      country,
      state,
      city,
      status,
      createdBy,
      createdType,
    } = req.body;

    const payload = {
      companyId,
      employeeName: employeeName.trim(),
      mobileNumber: mobileNumber.trim(),
      email: email.trim().toLowerCase(),
      address: address.trim(),
      country: country.trim(),
      state: state.trim(),
      city: city.trim(),
      resume: getResumePath(req),
      status,
      createdBy,
      createdType,
      delete: 0,
    };

    const interview = await saveModel("employeeinterview", payload);

    return successResponse(
      res,
      {
        employeeInterviewId: interview.employeeInterviewId,
        employeeName: interview.employeeName,
        status: interview.status,
      },
      "Interview created successfully",
    );
  } catch (error) {
    console.error("createEmployeeInterview error:", error);
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- LIST ----------------
const getEmployeeInterviewList = async (req, res) => {
  try {
    const companyId = req.companyId;

    if (!companyId) {
      return requiredmessage(res, "Unauthorized. Please login again.");
    }

    const list = await selectWithJoins(
      "employeeinterview",
      [],
      { companyId, delete: 0 },
      INTERVIEW_FIELDS,
      [["employeeInterviewId", "DESC"]],
    );

    const data = (list || []).map((row) => (row.toJSON ? row.toJSON() : row));

    return successResponse(res, data, "Interview list fetched successfully");
  } catch (error) {
    console.error("getEmployeeInterviewList error:", error);
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- GET BY ID ----------------
const getEmployeeInterviewById = async (req, res) => {
  try {
    const companyId = req.companyId;

    if (!companyId) {
      return requiredmessage(res, "Unauthorized. Please login again.");
    }

    const { id } = req.params;

    const rows = await selectWithJoins(
      "employeeinterview",
      [],
      { employeeInterviewId: id, companyId, delete: 0 },
      INTERVIEW_FIELDS,
    );

    if (rows.length === 0) {
      return requiredmessage(res, "Interview not found");
    }

    const row = rows[0].toJSON ? rows[0].toJSON() : rows[0];

    return successResponse(res, row, "Interview fetched successfully");
  } catch (error) {
    console.error("getEmployeeInterviewById error:", error);
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- UPDATE ----------------
const updateEmployeeInterview = async (req, res) => {
  try {
    const companyId = req.companyId;

    if (!companyId) {
      return requiredmessage(res, "Unauthorized. Please login again.");
    }

    const {
      employeeInterviewId,
      employeeName,
      mobileNumber,
      email,
      address,
      country,
      state,
      city,
      status,
      removeResume,
    } = req.body;

    const existing = await selectWithJoins(
      "employeeinterview",
      [],
      { employeeInterviewId, companyId, delete: 0 },
      ["employeeInterviewId"],
    );

    if (existing.length === 0) {
      return requiredmessage(res, "Interview not found");
    }

    const updateData = {
      employeeName: employeeName.trim(),
      mobileNumber: mobileNumber.trim(),
      email: email.trim().toLowerCase(),
      address: address.trim(),
      country: country.trim(),
      state: state.trim(),
      city: city.trim(),
      status,
      updated: new Date(),
    };

    // nayi file aayi to replace, Remove dabaya to null, warna purani rehne do
    const newResume = getResumePath(req);
    if (newResume) {
      updateData.resume = newResume;
    } else if (removeResume === "1" || removeResume === "true") {
      updateData.resume = null;
    }

    await updateModelHelper("employeeinterview", updateData, {
      employeeInterviewId,
      companyId,
    });

    return successResponse(res, {}, "Interview updated successfully");
  } catch (error) {
    console.error("updateEmployeeInterview error:", error);
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- DELETE (soft delete) ----------------
const deleteEmployeeInterview = async (req, res) => {
  try {
    const companyId = req.companyId;

    if (!companyId) {
      return requiredmessage(res, "Unauthorized. Please login again.");
    }

    const { employeeInterviewId } = req.body;

    const existing = await selectWithJoins(
      "employeeinterview",
      [],
      { employeeInterviewId, companyId, delete: 0 },
      ["employeeInterviewId"],
    );

    if (existing.length === 0) {
      return requiredmessage(res, "Interview not found");
    }

    await updateModelHelper(
      "employeeinterview",
      { delete: 1, updated: new Date() },
      { employeeInterviewId, companyId },
    );

    return successResponse(res, {}, "Interview deleted successfully");
  } catch (error) {
    console.error("deleteEmployeeInterview error:", error);
    return errorResponse(res, "Something Went Wrong", error);
  }
};
// ---------------- SELECTED LIST (employee create ke liye) ----------------
const getSelectedInterviewList = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const list = await selectWithJoins(
      "employeeinterview",
      [],
      { companyId, delete: 0, status: "selected" },
      INTERVIEW_FIELDS,
      [["employeeInterviewId", "DESC"]],
    );
    const data = (list || []).map((row) => (row.toJSON ? row.toJSON() : row));
    return successResponse(res, data, "Selected interviews fetched successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};
module.exports = {
  createEmployeeInterview,
  getEmployeeInterviewList,
  getEmployeeInterviewById,
  updateEmployeeInterview,
  deleteEmployeeInterview,
  getSelectedInterviewList,
};