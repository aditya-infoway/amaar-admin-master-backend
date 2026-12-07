const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const {
  successResponse,
  errorResponse,
  requiredmessage,
  saveModel,
  updateModel: updateModelHelper,
  selectWithJoins,
} = require("../../../helper/index.js");

// "" / undefined / null -> null, warna Number
const toIdOrNull = (v) =>
  v === undefined || v === null || v === "" ? null : Number(v);

const isProductionDept = (department) =>
  String(department || "").toLowerCase() === "production";

// ============================================================
// ROLE / PROCESS / PARTY common validation (create + update)
//
// Production: process YA role (dono me se ek) + party required
//   - process select  -> roleId 0, processId set
//   - role select     -> roleId set, processId null
// Baaki departments: role required
// ============================================================
const resolveRoleAndProcess = async ({
  department,
  roleId,
  processId,
  accountId,
  companyId,
}) => {
  const isProduction = isProductionDept(department);

  if (isProduction) {
    const hasProcess = Number(processId) > 0;
    const hasRole = Number(roleId) > 0;

    if (!hasProcess && !hasRole) {
      return { error: "Please select a role" };
    }
    if (hasProcess && !accountId) {
      return { error: "Please select a party (Sundry Creditor account)" };
    }

    // Process select hua
    if (hasProcess) {
      const processExists = await selectWithJoins(
        "main_process_detail",
        [],
        { processId: Number(processId), companyId, delete: 0 },
        ["processId"],
      );
      if (processExists.length === 0) {
        return { error: "Selected process not found" };
      }
      return {
        isProduction,
        isContractorManager: false,
        finalRoleId: 0,
        finalProcessId: Number(processId),
      };
    }

    // Role select hua (Washing / Production / Store / Contractor / Fitting Manager etc.)
    const roleExists = await selectWithJoins(
      "role",
      [],
      { roleId: Number(roleId), department, delete: 0 },
      ["roleId", "roleName"],
    );
    if (roleExists.length === 0) {
      return { error: "Selected role not found for this department" };
    }
    return {
      isProduction,
      isContractorManager: roleExists[0].roleName === "Contractor Manager",
      finalRoleId: Number(roleId),
      finalProcessId: null,
    };
  }

  // Baaki departments
  const roleExists = await selectWithJoins(
    "role",
    [],
    { roleId, department, delete: 0 },
    ["roleId", "roleName"],
  );
  if (roleExists.length === 0) {
    return { error: "Selected role not found for this department" };
  }

  const isContractorManager = roleExists[0].roleName === "Contractor Manager";
  if (isContractorManager && !accountId) {
    return { error: "Please select a party (Sundry Creditor account)" };
  }

  return {
    isProduction,
    isContractorManager,
    finalRoleId: Number(roleId),
    finalProcessId: null,
  };
};

// ---------------- CREATE ----------------
const createEmployee = async (req, res) => {
  try {
    const companyId = req.companyId;

    if (!companyId) {
      return requiredmessage(res, "Unauthorized. Please login again.");
    }

    const {
      department,
      branch,
      roleId,
      processId,
      subProcessId,
      accountId,
      employeeName,
      mobileNumber,
      alternateNumber,
      email,
      password,
      interviewId,
      createdBy,
      createdType,
    } = req.body;

    const resolved = await resolveRoleAndProcess({
      department,
      roleId,
      processId,
      accountId,
      companyId,
    });
    if (resolved.error) return errorResponse(res, resolved.error);

    const { isProduction, isContractorManager, finalRoleId, finalProcessId } =
      resolved;

    // email companyId-wise unique
    const emailExists = await selectWithJoins(
      "employee",
      [],
      { email: email.trim().toLowerCase(), companyId, delete: 0 },
      ["employeeId"],
    );

    if (emailExists.length > 0) {
      return errorResponse(
        res,
        "Email already exists. Please enter a different email.",
      );
    }

    // password diya hi nahi to login nahi banega (password null)
    const hashedPassword =
      password && password.trim() ? await bcrypt.hash(password.trim(), 10) : null;
    const token = crypto.randomBytes(30).toString("hex");

    const payload = {
      companyId,
      department,
      branch,
      roleId: finalRoleId,
      processId: finalProcessId,
      subProcessId: finalProcessId ? toIdOrNull(subProcessId) : null,
      employeeName,
      mobileNumber: mobileNumber.trim(),
      alternateNumber: alternateNumber ? alternateNumber.trim() : null,
      email: email.trim().toLowerCase(),
      password: hashedPassword,
      interviewId: toIdOrNull(interviewId),
      token,
      status: "ACTIVE",
      accountId:
        finalProcessId || (!isProduction && isContractorManager)
          ? toIdOrNull(accountId)
          : null,
      createdBy,
      createdType,
      delete: 0,
    };

    const employee = await saveModel("employee", payload);
    // interview ko Joined mark karo
    if (interviewId) {
      await updateModelHelper(
        "employeeinterview",
        { status: "joined", updated: new Date() },
        { employeeInterviewId: Number(interviewId), companyId },
      );
    }
    const responseData = {
      employeeId: employee.employeeId,
      employeeName: employee.employeeName,
      email: employee.email,
      status: employee.status,
      token: employee.token,
    };

    return successResponse(res, responseData, "Employee created successfully");
  } catch (error) {
    if (error?.name === "SequelizeUniqueConstraintError") {
      return errorResponse(res, "Mobile number or email already exists.");
    }
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- LIST ----------------
const getEmployeeList = async (req, res) => {
  try {
    const companyId = req.companyId;

    if (!companyId) {
      return requiredmessage(res, "Unauthorized. Please login again.");
    }

    const list = await selectWithJoins(
      "employee",
      [],
      { companyId, delete: 0 },
      [
        "employeeId",
        "companyId",
        "department",
        "branch",
        "roleId",
        "processId",
        "subProcessId",
        "accountId",
        "employeeName",
        "mobileNumber",
        "alternateNumber",
        "email",
        "status",
        "createdBy",
        "createdType",
        "created",
      ],
      [["employeeId", "DESC"]],
    );

    const createdByIds = [
      ...new Set((list || []).map((row) => row.createdBy).filter(Boolean)),
    ];

    let companyMap = {};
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
    }

    let employeeMap = {};
    if (createdByIds.length > 0) {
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

    return successResponse(res, data, "Employee list fetched successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- GET BY ID ----------------
const getEmployeeById = async (req, res) => {
  try {
    const companyId = req.companyId;

    if (!companyId) {
      return requiredmessage(res, "Unauthorized. Please login again.");
    }

    const { id } = req.params;

    const rows = await selectWithJoins(
      "employee",
      [],
      { employeeId: id, companyId, delete: 0 },
      [
        "employeeId",
        "companyId",
        "department",
        "branch",
        "roleId",
        "processId",
        "subProcessId",
        "accountId",
        "employeeName",
        "mobileNumber",
        "alternateNumber",
        "email",
        "status",
        "createdBy",
        "createdType",
        "created",
      ],
    );

    if (rows.length === 0) {
      return requiredmessage(res, "Employee not found");
    }

    const employeeRow = rows[0].toJSON ? rows[0].toJSON() : rows[0];

    if (employeeRow.createdBy) {
      const companyRows = await selectWithJoins(
        "company",
        [],
        { companyId: employeeRow.createdBy, delete: 0 },
        ["companyId", "companyName"],
      );
      if (companyRows.length > 0) {
        employeeRow.createdBy = companyRows[0].companyName;
      }
    }

    return successResponse(res, employeeRow, "Employee fetched successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- UPDATE ----------------
const updateEmployee = async (req, res) => {
  try {
    const companyId = req.companyId;

    if (!companyId) {
      return requiredmessage(res, "Unauthorized. Please login again.");
    }

    const {
      employeeId,
      department,
      branch,
      roleId,
      processId,
      subProcessId,
      employeeName,
      mobileNumber,
      alternateNumber,
      email,
      password,
      accountId,
    } = req.body;

    const existing = await selectWithJoins(
      "employee",
      [],
      { employeeId, companyId, delete: 0 },
      ["employeeId"],
    );

    if (existing.length === 0) {
      return requiredmessage(res, "Employee not found");
    }

    const resolved = await resolveRoleAndProcess({
      department,
      roleId,
      processId,
      accountId,
      companyId,
    });
    if (resolved.error) return errorResponse(res, resolved.error);

    const { isProduction, isContractorManager, finalRoleId, finalProcessId } =
      resolved;

    // email uniqueness (khud ko exclude karke)
    const emailExists = await selectWithJoins(
      "employee",
      [],
      { email: email.trim().toLowerCase(), companyId, delete: 0 },
      ["employeeId"],
    );

    const emailTakenByOther = emailExists.some(
      (row) => String(row.employeeId) !== String(employeeId),
    );

    if (emailTakenByOther) {
      return errorResponse(
        res,
        "Email already exists. Please enter a different email.",
      );
    }

    const updatePayload = {
      department,
      branch,
      roleId: finalRoleId,
      processId: finalProcessId,
      subProcessId: finalProcessId ? toIdOrNull(subProcessId) : null,
      employeeName,
      mobileNumber: mobileNumber.trim(),
      alternateNumber: alternateNumber ? alternateNumber.trim() : null,
      email: email.trim().toLowerCase(),
      accountId:
        finalProcessId || (!isProduction && isContractorManager)
          ? toIdOrNull(accountId)
          : null,
      updated: new Date(),
    };

    if (password && password.trim()) {
      updatePayload.password = await bcrypt.hash(password.trim(), 10);
    }

    await updateModelHelper("employee", updatePayload, {
      employeeId,
      companyId,
    });

    return successResponse(res, {}, "Employee updated successfully");
  } catch (error) {
    if (error?.name === "SequelizeUniqueConstraintError") {
      return errorResponse(res, "Mobile number or email already exists.");
    }
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- DELETE (soft delete) ----------------
const deleteEmployee = async (req, res) => {
  try {
    const companyId = req.companyId;

    if (!companyId) {
      return requiredmessage(res, "Unauthorized. Please login again.");
    }

    const { employeeId } = req.body;

    const existing = await selectWithJoins(
      "employee",
      [],
      { employeeId, companyId, delete: 0 },
      ["employeeId"],
    );

    if (existing.length === 0) {
      return requiredmessage(res, "Employee not found");
    }

    await updateModelHelper(
      "employee",
      { delete: 1, updated: new Date() },
      { employeeId, companyId },
    );

    // is employee ka register row bhi hide (agar registered ho)
    await updateModelHelper(
      "employeeregister",
      { delete: 1, updated: new Date() },
      { employeeId, companyId, delete: 0 },
    );

    return successResponse(res, {}, "Employee deleted successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ============================================================
// CONTRACTOR MANAGERS
// ============================================================

const getContractorManagers = async (req, res) => {
  try {
    const companyId = req.user?.companyId;

    const role = await selectWithJoins(
      "role",
      [],
      {
        delete: 0,
        roleName: "Contractor Manager",
      },
      ["roleId"],
      [["roleId", "ASC"]],
    );

    if (!role || role.length === 0) {
      return successResponse(res, [], "Contractor Manager role not found");
    }

    const roleId = role[0].roleId;

    const where = {
      delete: 0,
      roleId: roleId,
    };

    if (companyId) {
      where.companyId = companyId;
    }

    const list = await selectWithJoins(
      "employee",
      [],
      where,
      ["employeeId", "employeeName", "department", "branch", "roleId"],
      [["employeeName", "ASC"]],
    );

    return successResponse(
      res,
      list,
      "Contractor Manager list fetched successfully",
    );
  } catch (error) {
    console.error("getContractorManagers error:", error);

    return errorResponse(res, "Something Went Wrong", error);
  }
};

const getAssignableContractors = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) {
      return requiredmessage(res, "Unauthorized. Please login again.");
    }

    const all = await selectWithJoins(
      "employee",
      [],
      { companyId, delete: 0 },
      ["employeeId", "employeeName", "department", "processId", "subProcessId"],
      [["employeeName", "ASC"]],
    );

    // Sirf Production wale jinka process set hai
    const employees = all.filter(
      (e) => isProductionDept(e.department) && Number(e.processId) > 0,
    );

    const processIds = [...new Set(employees.map((e) => Number(e.processId)))];
    const subIds = [
      ...new Set(
        employees.map((e) => Number(e.subProcessId)).filter((n) => n > 0),
      ),
    ];

    const processRows = processIds.length
      ? await selectWithJoins(
        "main_process_detail",
        [],
        { processId: processIds, companyId, delete: 0 },
        ["processId", "processName"],
      )
      : [];

    const subRows = subIds.length
      ? await selectWithJoins(
        "sub_process",
        [],
        { subProcessId: subIds, delete: 0 },
        ["subProcessId", "subProcessName"],
      )
      : [];

    const processName = new Map(
      processRows.map((p) => [Number(p.processId), p.processName]),
    );
    const subName = new Map(
      subRows.map((s) => [Number(s.subProcessId), s.subProcessName]),
    );

    const data = employees.map((e) => ({
      employeeId: e.employeeId,
      employeeName: e.employeeName,
      processId: Number(e.processId),
      processName: processName.get(Number(e.processId)) || "",
      subProcessId: Number(e.subProcessId) || null,
      subProcessName: subName.get(Number(e.subProcessId)) || "",
    }));

    return successResponse(res, data, "Contractors fetched successfully");
  } catch (error) {
    console.error("getAssignableContractors error:", error);
    return errorResponse(res, "Something Went Wrong", error);
  }
};

module.exports = {
  createEmployee,
  getEmployeeList,
  getEmployeeById,
  updateEmployee,
  deleteEmployee,
  getContractorManagers,
  getAssignableContractors,
};