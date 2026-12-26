const {
  successResponse,
  errorResponse,
  requiredmessage,
  saveModel,
  updateModel: updateModelHelper,
  selectWithJoins,
} = require("../../../helper/index.js");

const LIST_FIELDS = [
  "uomId",
  "companyId",
  "uomName",
  "status",
  "createdBy",
  "createdType",
  "created",
];

// ---------------- CREATE ----------------
const createUom = async (req, res) => {
  try {
    const companyId = req.companyId;

    if (!companyId) {
      return requiredmessage(res, "Unauthorized. Please login again.");
    }

    const { uomName, status, createdBy, createdType } = req.body;

    // Check uomName unique
    const nameExists = await selectWithJoins(
      "uom",
      [],
      { uomName: uomName.trim(), companyId, delete: 0 },
      ["uomId"],
    );

    if (nameExists.length > 0) {
      return errorResponse(
        res,
        "Unit / UOM already exists. Please enter a different name.",
      );
    }

    const payload = {
      companyId,
      uomName: uomName.trim(),
      status: status || "active",
      createdBy,
      createdType,
      delete: 0,
    };

    const uom = await saveModel("uom", payload);

    return successResponse(res, uom, "Unit / UOM created successfully");
  } catch (error) {
    if (error?.name === "SequelizeUniqueConstraintError") {
      return errorResponse(res, "Unit / UOM already exists.");
    }
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- LIST ----------------
const getUomList = async (req, res) => {
  try {
    const companyId = req.companyId;

    if (!companyId) {
      return requiredmessage(res, "Unauthorized. Please login again.");
    }
const { status } = req.query;

    const whereClause = { companyId, delete: 0 };
    if (status === "active" || status === "inactive") {
      whereClause.status = status;
    }
    const list = await selectWithJoins(
      "uom",
      [],
      whereClause, // 👈 yahan whereClause pass karein (pehle { companyId, delete: 0 } tha)
      LIST_FIELDS,
      [["uomId", "DESC"]],
    );

    // createdBy resolve: company ho ya employee
    const createdByIds = [
      ...new Set((list || []).map((row) => row.createdBy).filter(Boolean)),
    ];

    let companyMap = {};
    let employeeMap = {};

    if (createdByIds.length > 0) {
      const companies = await selectWithJoins(
        "company",
        [],
        { companyId: createdByIds, delete: 0 },
        ["companyId", "companyName"],
      );
      companyMap = (companies || []).reduce((acc, item) => {
        acc[String(item.companyId)] = item.companyName;
        return acc;
      }, {});

      const employees = await selectWithJoins(
        "employee",
        [],
        { employeeId: createdByIds, delete: 0 },
        ["employeeId", "employeeName"],
      );
      employeeMap = (employees || []).reduce((acc, item) => {
        acc[String(item.employeeId)] = item.employeeName;
        return acc;
      }, {});
    }

    const data = (list || []).map((row) => ({
      ...(row.toJSON ? row.toJSON() : row),
      createdBy:
        companyMap[String(row.createdBy)] ||
        employeeMap[String(row.createdBy)] ||
        row.createdBy,
    }));

    return successResponse(res, data, "Unit / UOM list fetched successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- GET BY ID ----------------
const getUomById = async (req, res) => {
  try {
    const companyId = req.companyId;

    if (!companyId) {
      return requiredmessage(res, "Unauthorized. Please login again.");
    }

    const { id } = req.params;

    const rows = await selectWithJoins(
      "uom",
      [],
      { uomId: id, companyId, delete: 0 },
      LIST_FIELDS,
    );

    if (rows.length === 0) {
      return requiredmessage(res, "Unit / UOM not found");
    }

    const uomRow = rows[0].toJSON ? rows[0].toJSON() : rows[0];

    if (uomRow.createdBy) {
      const companyRows = await selectWithJoins(
        "company",
        [],
        { companyId: uomRow.createdBy, delete: 0 },
        ["companyId", "companyName"],
      );
      if (companyRows.length > 0) {
        uomRow.createdBy = companyRows[0].companyName;
      } else {
        const employeeRows = await selectWithJoins(
          "employee",
          [],
          { employeeId: uomRow.createdBy, delete: 0 },
          ["employeeId", "employeeName"],
        );
        if (employeeRows.length > 0) {
          uomRow.createdBy = employeeRows[0].employeeName;
        }
      }
    }

    return successResponse(res, uomRow, "Unit / UOM fetched successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- UPDATE ----------------
const updateUom = async (req, res) => {
  try {
    const companyId = req.companyId;

    if (!companyId) {
      return requiredmessage(res, "Unauthorized. Please login again.");
    }

    const { uomId, uomName, status } = req.body;

    const existing = await selectWithJoins(
      "uom",
      [],
      { uomId, companyId, delete: 0 },
      ["uomId"],
    );

    if (existing.length === 0) {
      return requiredmessage(res, "Unit / UOM not found");
    }

    // Check uomName unique (current record ko chhod ke)
    const nameExists = await selectWithJoins(
      "uom",
      [],
      { uomName: uomName.trim(), companyId, delete: 0 },
      ["uomId"],
    );

    const nameTakenByOther = nameExists.some(
      (row) => String(row.uomId) !== String(uomId),
    );

    if (nameTakenByOther) {
      return errorResponse(
        res,
        "Unit / UOM already exists. Please enter a different name.",
      );
    }

    await updateModelHelper(
      "uom",
      {
        uomName: uomName.trim(),
        status,
        updated: new Date(),
      },
      { uomId, companyId },
    );

    return successResponse(res, {}, "Unit / UOM updated successfully");
  } catch (error) {
    if (error?.name === "SequelizeUniqueConstraintError") {
      return errorResponse(res, "Unit / UOM already exists.");
    }
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- DELETE (soft delete) ----------------
const deleteUom = async (req, res) => {
  try {
    const companyId = req.companyId;

    if (!companyId) {
      return requiredmessage(res, "Unauthorized. Please login again.");
    }

    const { uomId } = req.body;

    const existing = await selectWithJoins(
      "uom",
      [],
      { uomId, companyId, delete: 0 },
      ["uomId"],
    );

    if (existing.length === 0) {
      return requiredmessage(res, "Unit / UOM not found");
    }

    await updateModelHelper(
      "uom",
      { delete: 1, updated: new Date() },
      { uomId, companyId },
    );

    return successResponse(res, {}, "Unit / UOM deleted successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};
// ---------------- TOGGLE STATUS ----------------
const toggleUomStatus = async (req, res) => {
  try {
    const companyId = req.companyId;

    if (!companyId) {
      return requiredmessage(res, "Unauthorized. Please login again.");
    }

    const { uomId, status } = req.body;

    if (!uomId || !status) {
      return requiredmessage(res, "UOM ID and status are required");
    }

    if (!["active", "inactive"].includes(status)) {
      return errorResponse(res, "Invalid status value");
    }

    const existing = await selectWithJoins(
      "uom",
      [],
      { uomId, companyId, delete: 0 },
      ["uomId"]
    );

    if (existing.length === 0) {
      return requiredmessage(res, "Unit / UOM not found");
    }

    await updateModelHelper(
      "uom",
      { status, updated: new Date() },
      { uomId, companyId }
    );

    return successResponse(res, {}, "Unit / UOM status updated successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};
module.exports = {
  createUom,
  getUomList,
  getUomById,
  updateUom,
  deleteUom,
  toggleUomStatus
};