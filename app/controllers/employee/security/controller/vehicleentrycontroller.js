const path = require("path");
const {
  successResponse,
  errorResponse,
  requiredmessage,
  saveModel,
  updateModel: updateModelHelper,
  selectWithJoins,
  toFullUrl,
} = require("../../../../helper/index.js");
const { getFinancialYearById } = require("../../../../helper/financialYear.js");
const { generateGateEntryNo } = require("../../../../helper/gateEntryNo.js");

// multer se aayi file ka relative path banane ke liye
const getFilePath = (files, field) => {
  if (files && files[field] && files[field][0]) {
    return path
      .join("Uploadimages/vehicle_entry", files[field][0].filename)
      .replace(/\\/g, "/");
  }
  return null;
};

// ===== ek row ke saare photo fields ko full URL me convert karta hai =====
const mapPhotoUrls = (row) => ({
  ...row,
  driverPhoto: toFullUrl(row.driverPhoto),
  rcPhoto: toFullUrl(row.rcPhoto),
  vehiclePhotoFront: toFullUrl(row.vehiclePhotoFront),
  vehiclePhotoBack: toFullUrl(row.vehiclePhotoBack),
  exitPhotoFront: toFullUrl(row.exitPhotoFront),
  exitPhotoBack: toFullUrl(row.exitPhotoBack),
});

// ===== Ek unique Entry No generate karo (collision pe retry) =====
const generateUniqueEntryNo = async (companyId, financialYearId) => {
  return generateGateEntryNo(companyId, financialYearId);
};

// ---------------- NEXT ENTRY NO (form pe preview ke liye) ----------------
const getNextVehicleEntryNo = async (req, res) => {
  try {
    const companyId = req.companyId;
    const { financialYearId } = req.query;

    if (!companyId) {
      return requiredmessage(res, "Unauthorized. Please login again.");
    }
    if (!financialYearId) {
      return errorResponse(
        res,
        "Financial Year not found. Please select a company year.",
      );
    }

    const fy = await getFinancialYearById(financialYearId, companyId);
    if (!fy) return errorResponse(res, "Invalid Financial Year.");

    const generated = await generateUniqueEntryNo(companyId, fy.financialYearId);
    if (!generated) {
      return errorResponse(
        res,
        "Could not generate a unique Entry number. Please try again.",
      );
    }

    return successResponse(
      res,
      {
        entryNo: generated.entryNo,
        fyLabel: generated.fyLabel,
        financialYearId: fy.financialYearId,
      },
      "Entry number generated successfully",
    );
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// ---------------- CREATE ----------------
const createVehicleEntry = async (req, res) => {
  try {
    const companyId = req.companyId;
    const employeeId = req.employeeId;
    if (!companyId) {
      return requiredmessage(res, "Unauthorized. Please login again.");
    }

    const {
      financialYearId,
      entryDate,
      entryTime,
      vehicleType,
      vehicleNumber,
      chassisNumber,
      vehicleBrand,
      driverName,
      mobileNumber,
      company,
      purpose,
      employeeToMeet,
      gateNumber,
      vehicleCondition,
      status,
    } = req.body;

    if (!financialYearId) {
      return errorResponse(
        res,
        "Financial Year not found. Please select a company year.",
      );
    }

    const fy = await getFinancialYearById(financialYearId, companyId);
    if (!fy) return errorResponse(res, "Invalid Financial Year.");

    const alreadyIn = await selectWithJoins(
      "vehicleentry",
      [],
      { chassisNumber: chassisNumber.trim(), companyId, status: "IN", delete: 0 },
      ["vehicleEntryId"],
    );

    if (alreadyIn.length > 0) {
      return errorResponse(
        res,
        "This vehicle is already marked IN. Please mark exit first.",
      );
    }

    // ===== save ke time hi final number generate hota hai =====
    const generated = await generateUniqueEntryNo(companyId, fy.financialYearId);
    if (!generated) {
      return errorResponse(
        res,
        "Could not generate a unique Entry number. Please try again.",
      );
    }

    const payload = {
      companyId,
      financialYearId: fy.financialYearId,
      entryNo: generated.entryNo,
      entryDate,
      entryTime,
      vehicleType,
      vehicleNumber: vehicleNumber ? vehicleNumber.trim() : null,
      chassisNumber: chassisNumber.trim(),
      vehicleBrand: vehicleBrand || null,
      driverName,
      mobileNumber,
      company: company || null,
      purpose,
      employeeToMeet: employeeToMeet || null,
      gateNumber: gateNumber || null,
      vehicleCondition,
      status: status || "IN",
      driverPhoto: getFilePath(req.files, "driverPhoto"),
      rcPhoto: getFilePath(req.files, "rcPhoto"),
      vehiclePhotoFront: getFilePath(req.files, "vehiclePhotoFront"),
      vehiclePhotoBack: getFilePath(req.files, "vehiclePhotoBack"),
      createdBy: employeeId,
      createdType: "Security",
      delete: 0,
    };

    const entry = await saveModel("vehicleentry", payload);

    return successResponse(
      res,
      mapPhotoUrls(entry),
      "Vehicle entry created successfully",
    );
  } catch (error) {
    if (error?.name === "SequelizeUniqueConstraintError") {
      return errorResponse(res, "This Entry number already exists.");
    }
    return errorResponse(res, "Something Went Wrong", error);
  }
};

const ENTRY_COLUMNS = [
  "vehicleEntryId", "companyId", "financialYearId", "entryNo",
  "entryDate", "entryTime", "vehicleType",
  "vehicleNumber", "chassisNumber", "vehicleBrand", "driverName", "mobileNumber", "company",
  "purpose", "employeeToMeet", "gateNumber", "vehicleCondition", "status",
  "driverPhoto", "rcPhoto", "vehiclePhotoFront", "vehiclePhotoBack",
  "exitTime", "exitVehicleCondition", "conditionChangedAtExit",
  "exitPhotoFront", "exitPhotoBack",
];

// ---------------- LIST ----------------
const getVehicleEntryList = async (req, res) => {
  try {
    const companyId = req.companyId;

    if (!companyId) {
      return requiredmessage(res, "Unauthorized. Please login again.");
    }

    const { financialYearId } = req.query;

    const where = { companyId, delete: 0 };
    if (financialYearId) where.financialYearId = financialYearId;

    const list = await selectWithJoins(
      "vehicleentry",
      [],
      where,
      ENTRY_COLUMNS,
      [["vehicleEntryId", "DESC"]],
    );

    return successResponse(
      res,
      list.map(mapPhotoUrls),
      "Vehicle entry list fetched successfully",
    );
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- GET BY ID ----------------
const getVehicleEntryById = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) {
      return requiredmessage(res, "Unauthorized. Please login again.");
    }

    const { id } = req.params;

    const rows = await selectWithJoins(
      "vehicleentry",
      [],
      { vehicleEntryId: id, companyId, delete: 0 },
      ENTRY_COLUMNS,
    );

    if (rows.length === 0) {
      return requiredmessage(res, "Vehicle entry not found");
    }

    return successResponse(
      res,
      mapPhotoUrls(rows[0]),
      "Vehicle entry fetched successfully",
    );
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- UPDATE (exit se pehle edit) ----------------
// entryNo / financialYearId edit me change nahi hote.
const updateVehicleEntry = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) {
      return requiredmessage(res, "Unauthorized. Please login again.");
    }

    const {
      vehicleEntryId,
      entryDate,
      entryTime,
      vehicleType,
      vehicleNumber,
      chassisNumber,
      vehicleBrand,
      driverName,
      mobileNumber,
      company,
      purpose,
      employeeToMeet,
      gateNumber,
      vehicleCondition,
      status,
    } = req.body;

    const existing = await selectWithJoins(
      "vehicleentry",
      [],
      { vehicleEntryId, companyId, delete: 0 },
      ["vehicleEntryId"],
    );
    const dup = await selectWithJoins(
      "vehicleentry",
      [],
      { chassisNumber: chassisNumber.trim(), companyId, status: "IN", delete: 0 },
      ["vehicleEntryId"],
    );
    if (dup.some((d) => String(d.vehicleEntryId) !== String(vehicleEntryId))) {
      return errorResponse(res, "This chassis number is already marked IN.");
    }
    if (existing.length === 0) {
      return requiredmessage(res, "Vehicle entry not found");
    }

    const payload = {
      entryDate,
      entryTime,
      vehicleType,
      vehicleNumber: vehicleNumber ? vehicleNumber.trim() : null,
      chassisNumber: chassisNumber.trim(),
      vehicleBrand: vehicleBrand || null,
      driverName,
      mobileNumber,
      company: company || null,
      purpose,
      employeeToMeet: employeeToMeet || null,
      gateNumber: gateNumber || null,
      vehicleCondition,
      status: status || "IN",
      updated: new Date(),
    };

    const driverPhoto = getFilePath(req.files, "driverPhoto");
    const rcPhoto = getFilePath(req.files, "rcPhoto");
    const vehiclePhotoFront = getFilePath(req.files, "vehiclePhotoFront");
    const vehiclePhotoBack = getFilePath(req.files, "vehiclePhotoBack");

    if (driverPhoto) payload.driverPhoto = driverPhoto;
    if (rcPhoto) payload.rcPhoto = rcPhoto;
    if (vehiclePhotoFront) payload.vehiclePhotoFront = vehiclePhotoFront;
    if (vehiclePhotoBack) payload.vehiclePhotoBack = vehiclePhotoBack;

    await updateModelHelper("vehicleentry", payload, { vehicleEntryId, companyId });

    return successResponse(res, {}, "Vehicle entry updated successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- EXIT (vehicle ko OUT mark karna) ----------------
// ---------------- EXIT (vehicle ko OUT mark karna) ----------------
const exitVehicleEntry = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) {
      return requiredmessage(res, "Unauthorized. Please login again.");
    }

    const { vehicleEntryId, exitTime, exitVehicleCondition } = req.body;
    const conditionChangedAtExit =
      req.body.conditionChangedAtExit === true ||
      req.body.conditionChangedAtExit === "true";

    const existing = await selectWithJoins(
      "vehicleentry",
      [],
      { vehicleEntryId, companyId, delete: 0 },
      ["vehicleEntryId", "status", "vehicleNumber", "entryNo"],
    );

    if (existing.length === 0) {
      return requiredmessage(res, "Vehicle entry not found");
    }

    if (existing[0].status === "OUT") {
      return errorResponse(res, "This vehicle is already marked OUT.");
    }

    // ---- Is gate pass par koi job card open ho to exit nahi ----
    const gatePassNo = (existing[0].entryNo || "").trim();
    if (gatePassNo) {
      const jobCards = await selectWithJoins(
        "jobcard",
        [],
        { companyId, gatePassNo, delete: 0 },
        ["jobCardId", "jobCardNo", "jobCardStatus"],
      );
      const openJobCard = jobCards.find((j) => j.jobCardStatus !== "Closed");
      if (openJobCard) {
        return errorResponse(
          res,
          `Job card ${openJobCard.jobCardNo} (Gate Pass ${gatePassNo}) is not closed yet. Close it before marking this vehicle OUT.`,
        );
      }
    }

    const exitPhotoFront = getFilePath(req.files, "exitPhotoFront");
    const exitPhotoBack = getFilePath(req.files, "exitPhotoBack");

    if (conditionChangedAtExit && (!exitPhotoFront || !exitPhotoBack)) {
      return errorResponse(
        res,
        "Front and back exit photos are required when condition changed",
      );
    }

    const payload = {
      status: "OUT",
      exitTime,
      exitVehicleCondition,
      conditionChangedAtExit,
      exitPhotoFront: conditionChangedAtExit ? exitPhotoFront : null,
      exitPhotoBack: conditionChangedAtExit ? exitPhotoBack : null,
      updated: new Date(),
    };

    await updateModelHelper("vehicleentry", payload, { vehicleEntryId, companyId });

    return successResponse(res, {}, "Vehicle exit marked successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- DELETE (soft delete) ----------------
const deleteVehicleEntry = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) {
      return requiredmessage(res, "Unauthorized. Please login again.");
    }

    const { vehicleEntryId } = req.body;

    const existing = await selectWithJoins(
      "vehicleentry",
      [],
      { vehicleEntryId, companyId, delete: 0 },
      ["vehicleEntryId"],
    );

    if (existing.length === 0) {
      return requiredmessage(res, "Vehicle entry not found");
    }

    await updateModelHelper(
      "vehicleentry",
      { delete: 1, updated: new Date() },
      { vehicleEntryId, companyId },
    );

    return successResponse(res, {}, "Vehicle entry deleted successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

module.exports = {
  getNextVehicleEntryNo,
  createVehicleEntry,
  getVehicleEntryList,
  getVehicleEntryById,
  updateVehicleEntry,
  exitVehicleEntry,
  deleteVehicleEntry,
};