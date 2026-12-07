const { getFinancialYearById } = require("../../../../helper/financialYear.js");
const { generateVoucherNo } = require("../../../../helper/billNoGenerator.js");
const {
  successResponse,
  errorResponse,
  requiredmessage,
  saveModel,
  updateModel: updateModelHelper,
  selectWithJoins,
} = require("../../../../helper/index.js");

// ============================================================
// HELPERS
// ============================================================
const plain = (r) => (r && r.toJSON ? r.toJSON() : r);

const UPLOAD_DIR = "/Uploadimages/employee_register/";
const uploadedPath = (files, key) =>
  files?.[key]?.[0] ? `${UPLOAD_DIR}${files[key][0].filename}` : null;

const isTrue = (v) => v === true || v === "true";

// IFSC hamesha uppercase me save
const cleanIfsc = (v) => (v ? String(v).trim().toUpperCase() : null);

// master employee ke fields (register row ke saath merge hote hain)
const MASTER_FIELDS = [
  "employeeId",
  "companyId",
  "department",
  "branch",
  "roleId",
  "employeeName",
  "mobileNumber",
  "alternateNumber",
  "email",
  "status",
];

// register table ke saare fields
const REGISTER_FIELDS = [
  "employeeRegisterId",
  "employeeId",
  "financialYearId",
  "employeeCode",
  "firstName",
  "lastName",
  "middleName",
  "dateOfBirth",
  "gender",
  "maritalStatus",
  "bloodGroup",
  "personalMobileNo",
  "personalEmail",
  // Nominee Information
  "nomineeName",
  "nomineeMobile",
  "nomineeEmail",
  "nomineeAddress",
  "employeePhoto",
  "aadharNumber",
  "aadharCardUpload",
  "drivingLicenceNumber",
  "drivingLicenceUpload",
  "panNumber",
  "panUpload",
  "voterIdNumber",
  "voterIdUpload",
  "address",
  "country",
  "state",
  "city",
  "pincode",
  "sameAsPermanentAddress",
  "permanentAddress",
  "permanentCountry",
  "permanentState",
  "permanentCity",
  "permanentPincode",
  "joiningDate",
  "employeeType",
  "designation",
  "branchLocation",
  "employeeStatus",
  "noticePeriod",
  // Bank Details
  "bankHolderName",
  "bankName",
  "bankAccountNo",
  "ifscCode",
  "bankBranchName",
  // Assets
  "assetItemIds",
  // Work Information
  "workingDays",
  "weeklyOff",
  "workingHoursFrom",
  "workingHoursTo",
  "workingShift",
  "created",
  "updated",
];

// profile me documents ki images nahi bhejte
const PROFILE_REGISTER_FIELDS = REGISTER_FIELDS.filter(
  (f) =>
    ![
      "aadharCardUpload",
      "drivingLicenceUpload",
      "panUpload",
      "voterIdUpload",
    ].includes(f),
);

const getMasterMap = async (companyId, employeeIds) => {
  if (!employeeIds.length) return {};
  const rows = await selectWithJoins(
    "employee",
    [],
    { employeeId: employeeIds, companyId, delete: 0 },
    MASTER_FIELDS,
  );
  return (rows || []).reduce((map, r) => {
    const p = plain(r);
    map[String(p.employeeId)] = p;
    return map;
  }, {});
};

// register row + master row ek flat object me (register ke created/updated rahenge)
const mergeRow = (master, reg) => ({ ...master, ...plain(reg) });

// ============================================================
// KYC CROSS-VALIDATION (number <-> image, dono taraf)
// ============================================================
const KYC_PAIRS = [
  { numberKey: "aadharNumber", fileKey: "aadharCardUpload", label: "Aadhar Card" },
  { numberKey: "drivingLicenceNumber", fileKey: "drivingLicenceUpload", label: "Driving Licence" },
  { numberKey: "panNumber", fileKey: "panUpload", label: "PAN Card" },
  { numberKey: "voterIdNumber", fileKey: "voterIdUpload", label: "Voter ID" },
];

const validateKycPairs = (body, files) => {
  for (const { numberKey, fileKey, label } of KYC_PAIRS) {
    const number = body[numberKey] ? String(body[numberKey]).trim() : "";
    const file = files[fileKey];

    if (number && !file) {
      return `Please upload ${label} image since ${label} number is entered.`;
    }
    if (!number && file) {
      return `Please enter ${label} number since ${label} image is uploaded.`;
    }
  }
  return null;
};

// ============================================================
// NEXT EMPLOYEE CODE  (EMP/26-27/001)
// ============================================================
const generateEmployeeCode = async (companyId, fy) => {
  let attempts = 0;
  const maxAttempts = 5;

  while (attempts < maxAttempts) {
    attempts++;
    const result = await generateVoucherNo({
      companyId,
      financialYearId: fy.financialYearId,
      tableName: "employeeregister",
      idColumn: "employeeRegisterId",
      prefixFor: "EMPLOYEE",
    });

    const exists = await selectWithJoins(
      "employeeregister",
      [],
      {
        companyId,
        financialYearId: fy.financialYearId,
        employeeCode: result.billNo,
        delete: 0,
      },
      ["employeeRegisterId"],
    );

    if (exists.length === 0) {
      return { employeeCode: result.billNo, fyLabel: result.fyLabel };
    }
    await new Promise((r) => setTimeout(r, 50));
  }
  return null;
};

const getNextEmployeeId = async (req, res) => {
  try {
    const companyId = req.companyId;
    const { financialYearId } = req.query;

    if (!companyId)
      return requiredmessage(res, "Unauthorized. Please login again.");
    if (!financialYearId)
      return errorResponse(
        res,
        "Financial Year not found. Please select a company year.",
      );

    const fy = await getFinancialYearById(financialYearId, companyId);
    if (!fy) return errorResponse(res, "Invalid Financial Year.");

    const generated = await generateEmployeeCode(companyId, fy);
    if (!generated) {
      return errorResponse(
        res,
        "Could not generate a unique Employee ID. Please try again.",
      );
    }

    return successResponse(
      res,
      {
        employeeId: generated.employeeCode,
        fyLabel: generated.fyLabel,
        financialYearId: fy.financialYearId,
      },
      "Employee ID generated successfully",
    );
  } catch (error) {
    console.error("getNextEmployeeId error:", error);
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// ============================================================
// UNREGISTERED LIST ("Select Employee" combobox)
// = master employees jinka active register row nahi hai
// ============================================================
const getUnregisteredEmployeeList = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId)
      return requiredmessage(res, "Unauthorized. Please login again.");

    const employees = await selectWithJoins(
      "employee",
      [],
      { companyId, delete: 0 },
      [
        "employeeId",
        "employeeName",
        "mobileNumber",
        "email",
        "department",
        "branch",
        "interviewId",
      ],
      [["employeeId", "DESC"]],
    );

    const registered = await selectWithJoins(
      "employeeregister",
      [],
      { companyId, delete: 0 },
      ["employeeId"],
    );
    const registeredIds = new Set(
      (registered || []).map((r) => String(r.employeeId)),
    );

    const list = (employees || [])
      .map(plain)
      .filter((e) => !registeredIds.has(String(e.employeeId)));

    // interview se address / country / state / city
    const interviewIds = [
      ...new Set(list.map((e) => Number(e.interviewId)).filter((n) => n > 0)),
    ];

    let interviewMap = {};
    if (interviewIds.length > 0) {
      const interviews = await selectWithJoins(
        "employeeinterview",
        [],
        { employeeInterviewId: interviewIds, companyId, delete: 0 },
        ["employeeInterviewId", "address", "country", "state", "city"],
      );
      interviewMap = (interviews || []).map(plain).reduce((acc, row) => {
        acc[String(row.employeeInterviewId)] = row;
        return acc;
      }, {});
    }

    const data = list.map((e) => {
      const iv = interviewMap[String(e.interviewId)] || {};
      return {
        ...e,
        address: iv.address || "",
        country: iv.country || "",
        state: iv.state || "",
        city: iv.city || "",
      };
    });

    return successResponse(
      res,
      data,
      "Unregistered employee list fetched successfully",
    );
  } catch (error) {
    console.error("getUnregisteredEmployeeList error:", error);
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ============================================================
// REGISTER
// ============================================================
const registerEmployee = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId)
      return requiredmessage(res, "Unauthorized. Please login again.");

    const body = req.body;
    const files = req.files || {};
    const employeeId = Number(body.employeeId);
    const { financialYearId } = body;

    if (!employeeId) return errorResponse(res, "Please select an employee.");
    if (!financialYearId)
      return errorResponse(
        res,
        "Financial Year not found. Please select a company year.",
      );

    const fy = await getFinancialYearById(financialYearId, companyId);
    if (!fy) return errorResponse(res, "Invalid Financial Year.");

    // master employee exist karta ho
    const master = await selectWithJoins(
      "employee",
      [],
      { employeeId, companyId, delete: 0 },
      ["employeeId"],
    );
    if (master.length === 0) return requiredmessage(res, "Employee not found");

    // pehle se registered na ho
    const already = await selectWithJoins(
      "employeeregister",
      [],
      { employeeId, companyId, delete: 0 },
      ["employeeRegisterId"],
    );
    if (already.length > 0) {
      return errorResponse(res, "This employee has already been registered.");
    }

    // ---- uploads ----
    const aadharCardUpload = uploadedPath(files, "aadharCardUpload");
    const drivingLicenceUpload = uploadedPath(files, "drivingLicenceUpload");
    const panUpload = uploadedPath(files, "panUpload");
    const voterIdUpload = uploadedPath(files, "voterIdUpload");
    const employeePhoto = uploadedPath(files, "employeePhoto");

    const kycError = validateKycPairs(body, {
      aadharCardUpload,
      drivingLicenceUpload,
      panUpload,
      voterIdUpload,
    });
    if (kycError) return errorResponse(res, kycError);

    const generated = await generateEmployeeCode(companyId, fy);
    if (!generated) {
      return errorResponse(
        res,
        "Could not generate a unique Employee ID. Please try again.",
      );
    }
    const { employeeCode } = generated;

    const sameAsPermanent = isTrue(body.sameAsPermanentAddress);

    await saveModel("employeeregister", {
      companyId,
      employeeId,
      financialYearId: fy.financialYearId,
      employeeCode,

      firstName: String(body.firstName).trim(),
      lastName: String(body.lastName).trim(),
      middleName: body.middleName || null,
      dateOfBirth: body.dateOfBirth,
      gender: body.gender,
      maritalStatus: body.maritalStatus,
      bloodGroup: body.bloodGroup || null,
      personalMobileNo: String(body.personalMobileNo).trim(),
      personalEmail: body.personalEmail || null,
      // ---- Nominee Information ----
      nomineeName: body.nomineeName ? String(body.nomineeName).trim() : null,
      nomineeMobile: body.nomineeMobile ? String(body.nomineeMobile).trim() : null,
      nomineeEmail: body.nomineeEmail
        ? String(body.nomineeEmail).trim().toLowerCase()
        : null,
      nomineeAddress: body.nomineeAddress ? String(body.nomineeAddress).trim() : null,
      employeePhoto,
      aadharNumber: body.aadharNumber || null,
      aadharCardUpload,
      drivingLicenceNumber: body.drivingLicenceNumber || null,
      drivingLicenceUpload,
      panNumber: body.panNumber || null,
      panUpload,
      voterIdNumber: body.voterIdNumber || null,
      voterIdUpload,

      address: body.address,
      country: body.country,
      state: body.state,
      city: body.city,
      pincode: body.pincode,

      sameAsPermanentAddress: sameAsPermanent,
      permanentAddress: body.permanentAddress || null,
      permanentCountry: body.permanentCountry || null,
      permanentState: body.permanentState || null,
      permanentCity: body.permanentCity || null,
      permanentPincode: body.permanentPincode || null,

      joiningDate: body.joiningDate,
      employeeType: body.employeeType,
      designation: body.designation,
      branchLocation: body.branchLocation || null,
      employeeStatus: body.employeeStatus,
      noticePeriod: body.noticePeriod || null,

      // ---- Bank Details ----
      bankHolderName: body.bankHolderName || null,
      bankName: body.bankName || null,
      bankAccountNo: body.bankAccountNo || null,
      ifscCode: cleanIfsc(body.ifscCode),
      bankBranchName: body.bankBranchName || null,

      // ---- Assets (comma separated itemIds) ----
      assetItemIds: body.assetItemIds || null,

      workingDays: body.workingDays || null,
      weeklyOff: body.weeklyOff || null,
      workingHoursFrom: body.workingHoursFrom || null,
      workingHoursTo: body.workingHoursTo || null,
      workingShift: body.workingShift || null,

      delete: 0,
    });

    return successResponse(
      res,
      { employeeId, employeeCode },
      "Employee registered successfully",
    );
  } catch (error) {
    console.error("registerEmployee error:", error);
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ============================================================
// REGISTERED LIST
// ============================================================
const getRegisteredEmployeeList = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId)
      return requiredmessage(res, "Unauthorized. Please login again.");

    const { financialYearId } = req.query;

    const where = { companyId, delete: 0 };
    if (financialYearId) where.financialYearId = Number(financialYearId);

    const regs = await selectWithJoins(
      "employeeregister",
      [],
      where,
      REGISTER_FIELDS,
      [["employeeRegisterId", "DESC"]],
    );

    if (!regs || regs.length === 0) {
      return successResponse(
        res,
        [],
        "Registered employee list fetched successfully",
      );
    }

    const masterMap = await getMasterMap(companyId, [
      ...new Set(regs.map((r) => r.employeeId)),
    ]);

    // master employee delete ho chuka ho to row skip
    const data = regs
      .filter((r) => masterMap[String(r.employeeId)])
      .map((r) => mergeRow(masterMap[String(r.employeeId)], r));

    return successResponse(
      res,
      data,
      "Registered employee list fetched successfully",
    );
  } catch (error) {
    console.error("getRegisteredEmployeeList error:", error);
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ============================================================
// REGISTERED BY ID  (id = master employeeId)
// ============================================================
const getRegisteredEmployeeById = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId)
      return requiredmessage(res, "Unauthorized. Please login again.");

    const employeeId = Number(req.params.id);
    if (!employeeId) return errorResponse(res, "Employee ID is required.");

    const regs = await selectWithJoins(
      "employeeregister",
      [],
      { employeeId, companyId, delete: 0 },
      REGISTER_FIELDS,
    );
    if (!regs || regs.length === 0) {
      return requiredmessage(res, "Registered employee not found.");
    }

    const masterMap = await getMasterMap(companyId, [employeeId]);
    const master = masterMap[String(employeeId)];
    if (!master) return requiredmessage(res, "Employee not found");

    return successResponse(
      res,
      mergeRow(master, regs[0]),
      "Registered employee fetched successfully",
    );
  } catch (error) {
    console.error("getRegisteredEmployeeById error:", error);
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ============================================================
// UPDATE REGISTERED  (id = master employeeId)
// ============================================================
const updateRegisteredEmployee = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId)
      return requiredmessage(res, "Unauthorized. Please login again.");

    const employeeId = Number(req.params.id);
    if (!employeeId) return errorResponse(res, "Invalid Employee ID.");

    const rows = await selectWithJoins(
      "employeeregister",
      [],
      { employeeId, companyId, delete: 0 },
      REGISTER_FIELDS,
    );
    if (!rows || rows.length === 0) {
      return requiredmessage(res, "Registered employee not found.");
    }
    const existing = plain(rows[0]);

    const body = req.body || {};
    const files = req.files || {};

    // naya file aaye to wahi, warna purana rakho
    const employeePhoto =
      uploadedPath(files, "employeePhoto") || existing.employeePhoto || null;
    const aadharCardUpload =
      uploadedPath(files, "aadharCardUpload") || existing.aadharCardUpload || null;
    const drivingLicenceUpload =
      uploadedPath(files, "drivingLicenceUpload") ||
      existing.drivingLicenceUpload ||
      null;
    const panUpload =
      uploadedPath(files, "panUpload") || existing.panUpload || null;
    const voterIdUpload =
      uploadedPath(files, "voterIdUpload") || existing.voterIdUpload || null;

    const kycError = validateKycPairs(body, {
      aadharCardUpload,
      drivingLicenceUpload,
      panUpload,
      voterIdUpload,
    });
    if (kycError) return errorResponse(res, kycError);

    const sameAsPermanent = isTrue(body.sameAsPermanentAddress);

    await updateModelHelper(
      "employeeregister",
      {
        firstName:
          body.firstName !== undefined
            ? String(body.firstName).trim()
            : existing.firstName,
        lastName:
          body.lastName !== undefined
            ? String(body.lastName).trim()
            : existing.lastName,
        middleName: body.middleName || null,
        dateOfBirth: body.dateOfBirth || null,
        gender: body.gender || null,
        maritalStatus: body.maritalStatus || null,
        bloodGroup: body.bloodGroup || null,
        personalMobileNo: body.personalMobileNo
          ? String(body.personalMobileNo).trim()
          : null,
        personalEmail: body.personalEmail
          ? String(body.personalEmail).trim().toLowerCase()
          : null,
        // ---- Nominee Information ----
        // field bheja hi na ho (purana edit form) to purani value rakho
        nomineeName:
          body.nomineeName !== undefined
            ? body.nomineeName
              ? String(body.nomineeName).trim()
              : null
            : existing.nomineeName || null,
        nomineeMobile:
          body.nomineeMobile !== undefined
            ? body.nomineeMobile
              ? String(body.nomineeMobile).trim()
              : null
            : existing.nomineeMobile || null,
        nomineeEmail:
          body.nomineeEmail !== undefined
            ? body.nomineeEmail
              ? String(body.nomineeEmail).trim().toLowerCase()
              : null
            : existing.nomineeEmail || null,
        nomineeAddress:
          body.nomineeAddress !== undefined
            ? body.nomineeAddress
              ? String(body.nomineeAddress).trim()
              : null
            : existing.nomineeAddress || null,
        employeePhoto,
        aadharNumber: body.aadharNumber || null,
        aadharCardUpload,
        drivingLicenceNumber: body.drivingLicenceNumber || null,
        drivingLicenceUpload,
        panNumber: body.panNumber || null,
        panUpload,
        voterIdNumber: body.voterIdNumber || null,
        voterIdUpload,

        address: body.address || null,
        country: body.country || null,
        state: body.state || null,
        city: body.city || null,
        pincode: body.pincode || null,

        sameAsPermanentAddress: sameAsPermanent,
        permanentAddress: sameAsPermanent
          ? body.address || null
          : body.permanentAddress || null,
        permanentCountry: sameAsPermanent
          ? body.country || null
          : body.permanentCountry || null,
        permanentState: sameAsPermanent
          ? body.state || null
          : body.permanentState || null,
        permanentCity: sameAsPermanent
          ? body.city || null
          : body.permanentCity || null,
        permanentPincode: sameAsPermanent
          ? body.pincode || null
          : body.permanentPincode || null,

        joiningDate: body.joiningDate || null,
        employeeType: body.employeeType || null,
        designation: body.designation || null,
        branchLocation: body.branchLocation || null,
        employeeStatus: body.employeeStatus || null,
        noticePeriod: body.noticePeriod || null,

        // ---- Bank Details ----
        // field bheja hi na ho (purana edit form) to purani value rakho
        bankHolderName:
          body.bankHolderName !== undefined
            ? body.bankHolderName || null
            : existing.bankHolderName || null,
        bankName:
          body.bankName !== undefined
            ? body.bankName || null
            : existing.bankName || null,
        bankAccountNo:
          body.bankAccountNo !== undefined
            ? body.bankAccountNo || null
            : existing.bankAccountNo || null,
        ifscCode:
          body.ifscCode !== undefined
            ? cleanIfsc(body.ifscCode)
            : existing.ifscCode || null,
        bankBranchName:
          body.bankBranchName !== undefined
            ? body.bankBranchName || null
            : existing.bankBranchName || null,

        // ---- Assets ----
        assetItemIds:
          body.assetItemIds !== undefined
            ? body.assetItemIds || null
            : existing.assetItemIds || null,

        workingDays: body.workingDays || existing.workingDays || null,
        weeklyOff: body.weeklyOff || existing.weeklyOff || null,
        workingHoursFrom:
          body.workingHoursFrom || existing.workingHoursFrom || null,
        workingHoursTo: body.workingHoursTo || existing.workingHoursTo || null,
        workingShift: body.workingShift || existing.workingShift || null,

        updated: new Date(),
      },
      { employeeId, companyId, delete: 0 },
    );

    return successResponse(
      res,
      { employeeId, employeeCode: existing.employeeCode },
      "Employee updated successfully",
    );
  } catch (error) {
    console.error("updateRegisteredEmployee error:", error);
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ============================================================
// DELETE REGISTERED (sirf register row soft-delete, master employee safe)
// ============================================================
const deleteRegisteredEmployee = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId)
      return requiredmessage(res, "Unauthorized. Please login again.");

    const { employeeId } = req.body;

    const existing = await selectWithJoins(
      "employeeregister",
      [],
      { employeeId, companyId, delete: 0 },
      ["employeeRegisterId"],
    );
    if (existing.length === 0) {
      return requiredmessage(res, "Registered employee not found.");
    }

    await updateModelHelper(
      "employeeregister",
      { delete: 1, updated: new Date() },
      { employeeId, companyId, delete: 0 },
    );

    return successResponse(res, {}, "Registered employee deleted successfully");
  } catch (error) {
    console.error("deleteRegisteredEmployee error:", error);
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ============================================================
// PROFILE  (GET ?employeeId=123)  — master + register merge
// ============================================================
const getEmployeeProfile = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId)
      return requiredmessage(res, "Unauthorized. Please login again.");

    const employeeId = Number(req.query.employeeId);
    if (!employeeId || Number.isNaN(employeeId)) {
      return errorResponse(res, "Valid Employee ID is required.");
    }

    const masterMap = await getMasterMap(companyId, [employeeId]);
    const master = masterMap[String(employeeId)];
    if (!master) return requiredmessage(res, "Employee profile not found.");

    const regs = await selectWithJoins(
      "employeeregister",
      [],
      { employeeId, companyId, delete: 0 },
      PROFILE_REGISTER_FIELDS,
    );

    const profile = regs.length
      ? { ...mergeRow(master, regs[0]), isRegistered: 1 }
      : { ...master, isRegistered: 0 };

    return successResponse(res, profile, "Employee profile fetched successfully");
  } catch (error) {
    console.error("getEmployeeProfile error:", error);
    return errorResponse(res, "Something Went Wrong", error);
  }
};

module.exports = {
  getNextEmployeeId,
  getUnregisteredEmployeeList,
  registerEmployee,
  getRegisteredEmployeeList,
  getRegisteredEmployeeById,
  updateRegisteredEmployee,
  deleteRegisteredEmployee,
  getEmployeeProfile,
};