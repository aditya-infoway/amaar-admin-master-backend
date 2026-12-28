const {
  successResponse,
  errorResponse,
  requiredmessage,
  selectWithJoins,
} = require("../../../helper/index.js");
const { getFinancialYearById } = require("../../../helper/financialYear.js");
const { generateVoucherNo } = require("../../../helper/billNoGenerator.js");

const db = require("../../../modelses");
const LabourCode = db.labourcode;
const { Op } = db.Sequelize;

const genLabourId = (companyId, financialYearId) =>
  generateVoucherNo({
    companyId,
    financialYearId,
    tableName: "labourcode",
    idColumn: "labourCodeId",
    prefixFor: "LABOUR",
  });

// labourCode company me unique (delete=0), edit me apni id exclude
const isCodeTaken = async (companyId, code, excludeId = null) => {
  const where = { companyId, delete: 0, labourCode: code.trim() };
  if (excludeId) where.labourCodeId = { [Op.ne]: excludeId };
  return !!(await LabourCode.findOne({ where, attributes: ["labourCodeId"], raw: true }));
};

// ---------------- NEXT NO (preview) ----------------
const getNextLabourNo = async (req, res) => {
  try {
    const companyId = req.companyId;
    const { financialYearId } = req.query;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");
    if (!financialYearId)
      return errorResponse(res, "Financial Year not found. Please select a company year.");

    const fy = await getFinancialYearById(financialYearId, companyId);
    if (!fy) return errorResponse(res, "Invalid Financial Year.");

    const { billNo, fyLabel } = await genLabourId(companyId, fy.financialYearId);
    return successResponse(
      res,
      { labourId: billNo, fyLabel, financialYearId: fy.financialYearId },
      "Labour ID generated successfully",
    );
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// ---------------- CREATE ----------------
const createLabourCode = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const {
      financialYearId, labourCode, labourName, hsnCode, labourCategory, department,
      vehicleTypes, labourUnit, rateType,labourCharge, taxPercent, status, createdBy, createdType,
    } = req.body;

    const fy = await getFinancialYearById(financialYearId, companyId);
    if (!fy) return errorResponse(res, "Invalid Financial Year.");

    if (await isCodeTaken(companyId, labourCode))
      return errorResponse(res, "Labour code already exists. Please enter a different code.");

    // labourId save ke time hi generate (frontend wala preview ignore),
    // race ho to 3 baar retry
    let row = null;
    for (let attempt = 0; attempt < 3 && !row; attempt++) {
      const { billNo } = await genLabourId(companyId, fy.financialYearId);
      try {
        row = await LabourCode.create({
          companyId,
          financialYearId: fy.financialYearId,
          labourId: billNo,
          labourCode: labourCode.trim(),
          hsnCode: hsnCode.trim(),
          labourName: labourName.trim(),
          labourCategory,
          department,
          vehicleTypes,
          labourUnit,
          rateType,
          labourCharge,
          taxPercent,
          status,
          createdBy: createdBy || null,
          createdType: createdType || null,
          delete: 0,
        });
      } catch (err) {
        if (err?.name !== "SequelizeUniqueConstraintError" || attempt === 2) throw err;
      }
    }

    return successResponse(
      res,
      { labourCodeId: row.labourCodeId, labourId: row.labourId },
      "Labour code created successfully",
    );
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// ---------------- LIST ----------------
const getLabourCodeList = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { financialYearId, status } = req.query;
    const where = { companyId, delete: 0 };
    if (financialYearId) where.financialYearId = financialYearId;
    if (status) where.status = status;

    const rows = await selectWithJoins(
      "labourcode",
      [],
      where,
      [
        "labourCodeId", "labourId", "financialYearId", "labourCode", "labourName","hsnCode",
        "labourCategory", "department", "vehicleTypes", "labourUnit", "rateType","labourCharge",
        "taxPercent", "status", "createdBy", "createdType", "created",
      ],
      [["labourCodeId", "DESC"]],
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

    const data = rows.map((r) => ({
      ...r,
      createdBy: creatorMap[String(r.createdBy)] || r.createdBy,
      createdType: r.createdType || "",
    }));

    return successResponse(res, data, "Labour code list fetched successfully");
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// ---------------- UPDATE (labourId / FY change nahi hota) ----------------
const updateLabourCode = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const {
      labourCodeId, labourCode, labourName,hsnCode,  labourCategory, department,
      vehicleTypes, labourUnit, rateType,labourCharge, taxPercent, status,
    } = req.body;

    const row = await LabourCode.findOne({ where: { labourCodeId, companyId, delete: 0 } });
    if (!row) return errorResponse(res, "Labour code not found.");

    if (await isCodeTaken(companyId, labourCode, labourCodeId))
      return errorResponse(res, "Labour code already exists. Please enter a different code.");

    await row.update({
      labourCode: labourCode.trim(),
      labourName: labourName.trim(),
      hsnCode: hsnCode.trim(),
      labourCategory,
      department,
      vehicleTypes,
      labourUnit,
      rateType,
      labourCharge,
      taxPercent,
      status,
      updated: new Date(),
    });

    return successResponse(res, { labourCodeId: row.labourCodeId }, "Labour code updated successfully");
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// ---------------- DELETE (soft) ----------------
const deleteLabourCode = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    // Delete helper body ya query, jo bhi bheje, dono chalega
    const labourCodeId = req.body?.labourCodeId ?? req.query?.labourCodeId;
    if (!labourCodeId) return errorResponse(res, "Labour code id is required.");

    const row = await LabourCode.findOne({ where: { labourCodeId, companyId, delete: 0 } });
    if (!row) return errorResponse(res, "Labour code not found.");

    await row.update({ delete: 1, updated: new Date() });
    return successResponse(res, {}, "Labour code deleted successfully");
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// ---------------- TOGGLE STATUS ----------------
const toggleLabourCodeStatus = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { labourCodeId, status } = req.body;

    if (!labourCodeId || !status) {
      return requiredmessage(res, "Labour Code ID and status are required");
    }
    if (!["active", "inactive"].includes(status)) {
      return errorResponse(res, "Invalid status value");
    }

    const row = await LabourCode.findOne({
      where: { labourCodeId, companyId, delete: 0 },
    });
    if (!row) return errorResponse(res, "Labour code not found.");

    await row.update({ status, updated: new Date() });

    return successResponse(res, {}, "Labour code status updated successfully");
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

module.exports = {
  getNextLabourNo,
  createLabourCode,
  getLabourCodeList,
  updateLabourCode,
  deleteLabourCode,
  toggleLabourCodeStatus, 
};