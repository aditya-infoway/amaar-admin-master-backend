const {
  successResponse,
  errorResponse,
  requiredmessage,
  saveModel,
  updateModel: updateModelHelper,
  selectWithJoins,
  selectWithJoinsV2,
} = require("../../../helper/index.js");

const { accountopeningbalance: AccountOpeningBalance } = require("../../../modelses");
const { isProtectedGstAccount, syncDefaultGstAccounts } = require("../../../helper/gstLedger.js");
const db = require("../../../modelses");
// ---------------- Date helpers ----------------
// Sequelize's DATEONLY type casts the value with moment.js before binding it to the
// SQL query. moment("").format() (or moment(<garbage>).format()) returns the literal
// string "Invalid date" — which Postgres then rejects with
// "invalid input syntax for type date". So ANY value that isn't a clean YYYY-MM-DD
// string must become null before it reaches Sequelize.
const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const normalizeDateOnly = (value) => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return DATE_ONLY_REGEX.test(trimmed) ? trimmed : null;
};



// ---------------- CREATE ----------------
// const createAccount = async (req, res) => {
//   try {
//     const companyId = req.companyId;
//     if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

//     const {
//       accountName, printName, groupId, openingBalance, drOrCr,
//       countryName, stateName,
//       districtName, talukaName, cityName, area,
//       addressLine1, addressLine2, pincode, phoneNo, mobileNo,
//       email, contactPersonName, birthdayOn, anniversary,
//       bankAccountNo, bankName, ifscCode, branchName,
//       gstNo, panCard, aadharCardNo, status, financialYearId,
//     } = req.body;


//     // mobile number companyId ke andar unique - ek hi baar allow
//     const mobileExists = await selectWithJoins(
//       "account",
//       [],
//       { mobileNo: mobileNo.trim(), companyId, delete: 0 },
//       ["id"]
//     );

//     if (mobileExists.length > 0) {
//       return errorResponse(res, "This mobile number is already registered for another account.");
//     }

//     // Aadhar / PAN / GST images — multer se req.files me aayenge (uploadKycImages middleware)
//     const aadharImage = req.files?.aadharImage?.[0]
//       ? `/uploads/account-kyc/${req.files.aadharImage[0].filename}`
//       : "";
//     const panImage = req.files?.panImage?.[0]
//       ? `/uploads/account-kyc/${req.files.panImage[0].filename}`
//       : "";
//     const gstImage = req.files?.gstImage?.[0]
//       ? `/uploads/account-kyc/${req.files.gstImage[0].filename}`
//       : "";

//     const payload = {
//       companyId,
//       accountName: accountName.trim(),
//       printName: (printName || accountName).trim(),
//       groupId,
//       openingBalance: openingBalance || 0,
//       drOrCr: drOrCr || "DR",
//       currentBalance: openingBalance || 0,
//       currentDrOrCr: drOrCr || "DR",
//       countryName, stateName,
//       districtName, talukaName, cityName, area,
//       addressLine1, addressLine2: addressLine2 || "",
//       pincode, phoneNo: phoneNo || "", mobileNo: mobileNo.trim(),
//       email: email || "", contactPersonName: contactPersonName || "",
//       birthdayOn: normalizeDateOnly(birthdayOn),
//       anniversary: normalizeDateOnly(anniversary),
//       bankAccountNo: bankAccountNo || "", bankName: bankName || "",
//       ifscCode: ifscCode || "", branchName: branchName || "",
//       gstNo: gstNo || "", panCard: panCard || "", aadharCardNo: aadharCardNo || "",
//       aadharImage, panImage, gstImage,
//       status: status || "active",
//       delete: 0,
//     };

//     const account = await saveModel("account", payload);

//     if (financialYearId) {
//       await AccountOpeningBalance.create({
//         companyId,
//         financialYearId,
//         accountId: account.id,
//         openingBalance: openingBalance || 0,
//         drOrCr: drOrCr || "DR",
//         createdBy: companyId,
//         createdType: "Super Admin",
//       });
//     }

//     return successResponse(res, account, "Account created successfully");
//   } catch (error) {
//     if (error?.name === "SequelizeUniqueConstraintError") {
//       return errorResponse(res, "This mobile number is already registered for another account.");
//     }
//     return errorResponse(res, "Something Went Wrong", error);
//   }
// };

// ---------------- CREATE ----------------
const createAccount = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const {
      accountName, printName, groupId, openingBalance, drOrCr,
      countryName, stateName, stateCode,
      districtName, talukaName, cityName, area,
      addressLine1, addressLine2, pincode, phoneNo, mobileNo,
      email, contactPersonName, birthdayOn, anniversary,
      bankAccountNo, bankName, ifscCode, branchName,
      gstNo, panCard, aadharCardNo, status, financialYearId,
      // quickCreate: Sales Register drawer se aata hai, DB me save nahi hota
    } = req.body;

    const mobile = String(mobileNo || "").trim();

    // mobile number companyId ke andar unique - ek hi baar allow
    const mobileExists = await selectWithJoins(
      "account",
      [],
      { mobileNo: mobile, companyId, delete: 0 },
      ["id"]
    );

    if (mobileExists.length > 0) {
      return errorResponse(res, "This mobile number is already registered for another account.");
    }

    // Aadhar / PAN / GST images — multer se req.files me aayenge (uploadKycImages middleware)
    const aadharImage = req.files?.aadharImage?.[0]
      ? `/uploads/account-kyc/${req.files.aadharImage[0].filename}`
      : "";
    const panImage = req.files?.panImage?.[0]
      ? `/uploads/account-kyc/${req.files.panImage[0].filename}`
      : "";
    const gstImage = req.files?.gstImage?.[0]
      ? `/uploads/account-kyc/${req.files.gstImage[0].filename}`
      : "";
    const bankLogo = req.files?.bankLogo?.[0]
      ? `/uploads/account-kyc/${req.files.bankLogo[0].filename}`
      : "";
   if (Number(groupId) === 1 && !bankLogo && String(req.body.quickCreate) !== "true") {
  return errorResponse(res, "Bank Logo is required");
}
    const payload = {
      companyId,
      accountName: accountName.trim(),
      printName: (printName || accountName).trim(),
      groupId,
      openingBalance: openingBalance || 0,
      drOrCr: drOrCr || "DR",
      currentBalance: openingBalance || 0,
      currentDrOrCr: drOrCr || "DR",

      // model me allowNull:false wale fields -> quick create me "" default
      countryName: countryName || "",
      stateName: stateName || "",
      addressLine1: addressLine1 || "",
      pincode: pincode || "",

      // allowNull:true wale fields
      districtName: districtName || "",
      talukaName: talukaName || "",
      cityName: cityName || "",
      area: area || "",
      addressLine2: addressLine2 || "",

      phoneNo: phoneNo || "",
      mobileNo: mobile,
      email: email || "",
      contactPersonName: contactPersonName || "",
      birthdayOn: normalizeDateOnly(birthdayOn),
      anniversary: normalizeDateOnly(anniversary),
      bankAccountNo: bankAccountNo || "",
      bankName: bankName || "",
      ifscCode: ifscCode || "",
      branchName: branchName || "",
      gstNo: gstNo || "",
      panCard: panCard || "",
      aadharCardNo: aadharCardNo || "",
      aadharImage, panImage, gstImage, bankLogo,
      status: status || "active",
      delete: 0,
    };

    const account = await saveModel("account", payload);

    if (financialYearId) {
      await AccountOpeningBalance.create({
        companyId,
        financialYearId,
        accountId: account.id,
        openingBalance: openingBalance || 0,
        drOrCr: drOrCr || "DR",
        createdBy: companyId,
        createdType: "Super Admin",
      });
    }

    return successResponse(res, account, "Account created successfully");
  } catch (error) {
    if (error?.name === "SequelizeUniqueConstraintError") {
      return errorResponse(res, "This mobile number is already registered for another account.");
    }
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- LIST ----------------
const getAccountList = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");
    try {
      await syncDefaultGstAccounts(companyId);
    } catch (syncError) {
      console.error("syncDefaultGstAccounts failed:", syncError.message);
    }
    const list = await selectWithJoinsV2(
      "account",
      [
        {
          table: '"group"',
          alias: "g",
          onClause: { "g.id": { "=": 'account."groupId"' } },
        },
      ],
      {
        'account."companyId"': companyId,   // 👈 quoted
        'account."delete"': 0,              // 👈 quoted — "delete" bhi reserved keyword hai
      },
      [
        "account.id",
        'account."accountName"',
        'account."groupId"',
        'account."printName"',
        'g."groupName" AS "groupName"',
        'account."drOrCr"',
        'account."countryName"',
        'account."stateName"',
        'account."cityName"',
        "account.area",
        'account."addressLine1"',
        'account."mobileNo"',
        'account."openingBalance"',
        'account."currentBalance"',
        'account."currentDrOrCr"',
        "account.status",
        "account.created",
      ],
      [["account.id", "DESC"]],
      0,
      0
    );

    const data = list.map((r) => {
      const isDefault = isProtectedGstAccount(r);
      return { ...r, mobileNo: isDefault ? "-" : r.mobileNo, isDefault };
    });
    return successResponse(res, data, "Account list fetched successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- GET BY ID ----------------
const getAccountById = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { id } = req.params;

    const rows = await selectWithJoins(
      "account",
      [],
      { id, companyId, delete: 0 },
      ["*"]
    );

    if (rows.length === 0) return requiredmessage(res, "Account not found");

    const acc = rows[0].toJSON ? rows[0].toJSON() : rows[0];
    const isDefault = isProtectedGstAccount(acc);

    // 👇 groupName resolve — companyId condition hata di
    let groupName = "";
    if (acc.groupId) {
      const groupRows = await selectWithJoins(
        "group",
        [],
        { id: acc.groupId, delete: 0 },
        ["id", "groupName"]
      );
      if (groupRows[0]) {
        groupName = groupRows[0].groupName;
      } else {
        // sub group (account-group) me dhoondo — yahan bhi companyId condition check karein
        const agRows = await selectWithJoins(
          "accountgroup",
          [],
          { groupId: acc.groupId, companyId, delete: 0 },
          ["groupId", "subGroupName", "groupName"]
        );
        groupName = agRows[0]?.subGroupName || agRows[0]?.groupName || "";
      }
    }

    return successResponse(
      res,
      {
        ...acc,
        groupName,
        mobileNo: isDefault ? "-" : acc.mobileNo,
        isDefault,
      },
      "Account fetched successfully"
    );
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- UPDATE ----------------
const updateAccount = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { accountId, mobileNo, openingBalance, drOrCr, financialYearId, ...rest } = req.body;

    const existing = await selectWithJoins(
      "account",
      [],
      { id: accountId, companyId, delete: 0 },
      ["id", "accountName", "groupId", "openingBalance", "drOrCr", "currentBalance", "currentDrOrCr", "bankLogo"]
    );

    if (existing.length === 0) return requiredmessage(res, "Account not found");

    // default GST accounts: address/email etc. editable, but name, group and mobile are fixed
    const isDefaultAcc = isProtectedGstAccount(existing[0]);
    if (isDefaultAcc) {
      delete rest.accountName;
      delete rest.groupId;
      delete rest.subGroupId;
    }
  if (!isDefaultAcc && Number(req.body.groupId) === 1 && !req.files?.bankLogo?.[0] && !existing[0].bankLogo) {
  return errorResponse(res, "Bank Logo is required");
}
    if (!isDefaultAcc) {
      const mobileExists = await selectWithJoins(
        "account",
        [],
        { mobileNo: mobileNo.trim(), companyId, delete: 0 },
        ["id"]
      );
      const mobileTakenByOther = mobileExists.some(
        (row) => String(row.id) !== String(accountId)
      );
      if (mobileTakenByOther) {
        return errorResponse(res, "This mobile number is already registered for another account.");
      }
    }

    const current = existing[0];
    const openingChanged =
      Number(current.openingBalance) !== Number(openingBalance || 0) ||
      current.drOrCr !== drOrCr;

    const updatePayload = {
      ...rest,
      updated: new Date(),
    };

    if (!isDefaultAcc) updatePayload.mobileNo = mobileNo.trim();

    // ---- Date fix ----
    // "" (empty string) ya kisi bhi non YYYY-MM-DD string ko null bana do, warna
    // Sequelize ka DATEONLY caster moment.js se "Invalid date" literal bana ke
    // Postgres ko bhej deta hai (jo DB error deta hai).
    if (Object.prototype.hasOwnProperty.call(updatePayload, "birthdayOn")) {
      updatePayload.birthdayOn = normalizeDateOnly(updatePayload.birthdayOn);
    }
    if (Object.prototype.hasOwnProperty.call(updatePayload, "anniversary")) {
      updatePayload.anniversary = normalizeDateOnly(updatePayload.anniversary);
    }

    // Aadhar / PAN / GST images — sirf tabhi update karo jab naya file bheja gaya ho.
    // File na bheje jaane par existing DB value untouched rehti hai (updateModelHelper
    // sirf updatePayload me diye gaye columns hi update karta hai).
    if (req.files?.aadharImage?.[0]) {
      updatePayload.aadharImage = `/uploads/account-kyc/${req.files.aadharImage[0].filename}`;
    }
    if (req.files?.panImage?.[0]) {
      updatePayload.panImage = `/uploads/account-kyc/${req.files.panImage[0].filename}`;
    }
    if (req.files?.gstImage?.[0]) {
      updatePayload.gstImage = `/uploads/account-kyc/${req.files.gstImage[0].filename}`;
    }

    if (openingChanged) {
      updatePayload.openingBalance = openingBalance || 0;
      updatePayload.drOrCr = drOrCr || "DR";
      updatePayload.currentBalance = openingBalance || 0;
      updatePayload.currentDrOrCr = drOrCr || "DR";

      if (financialYearId) {
        await AccountOpeningBalance.upsert({
          companyId,
          financialYearId,
          accountId,
          openingBalance: openingBalance || 0,
          drOrCr: drOrCr || "DR",
          createdBy: companyId,
          createdType: "Super Admin",
          updated: new Date(),
        });
      }
    }
    if (req.files?.bankLogo?.[0]) {
      updatePayload.bankLogo = `/uploads/account-kyc/${req.files.bankLogo[0].filename}`;
    }

    if (updatePayload.printName !== undefined) {
      updatePayload.printName =
        updatePayload.printName.trim() || updatePayload.accountName || existing[0].accountName;
    }
    await updateModelHelper("account", updatePayload, { id: accountId, companyId });

    return successResponse(res, {}, "Account updated successfully");
  } catch (error) {
    if (error?.name === "SequelizeUniqueConstraintError") {
      return errorResponse(res, "This mobile number is already registered for another account.");
    }
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- DELETE (soft delete) ----------------
const deleteAccount = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { accountId } = req.body;

    const existing = await selectWithJoins(
      "account",
      [],
      { id: accountId, companyId, delete: 0 },
      ["id", "accountName", "groupId"]
    );

    if (existing.length === 0) return requiredmessage(res, "Account not found");

    if (isProtectedGstAccount(existing[0])) {
      return errorResponse(res, "Default GST accounts cannot be deleted.");
    }

    await updateModelHelper(
      "account",
      { delete: 1, updated: new Date() },
      { id: accountId, companyId }
    );

    return successResponse(res, {}, "Account deleted successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

const getCashAccountList = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const list = await selectWithJoinsV2(
      "account",
      [],
      {
        'account."companyId"': companyId,
        'account."groupId"': 4,
        'account."delete"': 0,
      },
      [
        "account.id",
        'account."accountName"',
        'account."mobileNo"',
        'account."currentBalance"',
        'account."currentDrOrCr"',
      ],
      [["account.id", "DESC"]],
      0,
      0
    );

    return successResponse(res, list, "Account list fetched successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

const getBankAccountList = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const list = await selectWithJoinsV2(
      "account",
      [],
      {
        'account."companyId"': companyId,
        'account."groupId"': 1,
        'account."delete"': 0,
      },
      [
        "account.id",
        'account."accountName"',
        'account."mobileNo"',
        'account."currentBalance"',
        'account."currentDrOrCr"',
      ],
      [["account.id", "DESC"]],
      0,
      0
    );

    return successResponse(res, list, "Account list fetched successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

const getSupplierAccountList = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const list = await selectWithJoinsV2(
      "account",
      [],
      {
        'account."companyId"': companyId,
        'account."groupId"': { IN: "(30,34)" },
        'account."delete"': 0,
      },
      [
        "account.id",
        'account."accountName"',
        'account."mobileNo"',
        'account."email"',
        'account."cityName"',
        'account."currentBalance"',
        'account."currentDrOrCr"',
        'account."stateName"',
      ],
      [["account.id", "DESC"]],
      0,
      0
    );

    return successResponse(res, list, "Account list fetched successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

const getCustomerAccountList = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const list = await selectWithJoinsV2(
      "account",
      [],
      {
        'account."companyId"': companyId,
        'account."groupId"': { IN: "(31,35)" },
        'account."delete"': 0,
      },
      [
        "account.id",
        'account."accountName"',
        'account."mobileNo"',
        'account."email"',
        'account."cityName"',
        'account."currentBalance"',
        'account."currentDrOrCr"',
        'account."stateName"',
      ],
      [["account.id", "DESC"]],
      0,
      0
    );

    return successResponse(res, list, "Account list fetched successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

const getOppAccountList = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const list = await selectWithJoinsV2(
      "account",
      [],
      {
        'account."companyId"': companyId,
        'account."groupId"': { IN: "(30,31,34,35)" },
        'account."delete"': 0,
      },
      [
        "account.id",
        'account."accountName"',
        'account."mobileNo"',
        'account."currentBalance"',
        'account."currentDrOrCr"',
        'account."stateName"',
      ],
      [["account.id", "DESC"]],
      0,
      0
    );

    return successResponse(res, list, "Account list fetched successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};
const getSundryCreditorAccountList = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const list = await selectWithJoinsV2(
      "account",
      [],
      {
        'account."companyId"': companyId,
        'account."groupId"': 30,
        'account."delete"': 0,
      },
      [
        "account.id",
        'account."accountName"',
        'account."mobileNo"',
        'account."email"',
        'account."cityName"',
        'account."currentBalance"',
        'account."currentDrOrCr"',
        'account."stateName"',
      ],
      [["account.id", "DESC"]],
      0,
      0
    );

    return successResponse(res, list, "Sundry Creditor account list fetched successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};
// ---------------- BULK IMPORT (Excel) ----------------
const bulkImportAccount = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const rows = Array.isArray(req.body.rows) ? req.body.rows : [];
    const financialYearId = req.body.financialYearId || null;
    if (!rows.length) return errorResponse(res, "No rows found in the file.");

    const clean = (v) => String(v ?? "").trim();
    const norm = (v) => clean(v).replace(/\s+/g, " ").toLowerCase();

    // Group master (group table me companyId/delete ho to filter lagana)
    const groups = await selectWithJoins("group", [], {}, ["id", "groupName"]);
    const groupMap = new Map(groups.map((g) => [norm(g.groupName), g.id]));

    // Existing accounts: name + mobile
    const existing = await selectWithJoins(
      "account", [], { companyId, delete: 0 }, ["accountName", "mobileNo"]
    );
    const existingNames = new Set(existing.map((a) => norm(a.accountName)));
    const existingMobiles = new Set(
      existing.map((a) => clean(a.mobileNo)).filter((m) => m && m !== "-")
    );

    const errors = [];
    const pushErr = (r, column, reason, suggestion) =>
      errors.push({
        row: `Row ${r.excelRow}`,
        excelRow: r.excelRow,
        accountName: r.accountName || "",
        column,
        reason,
        suggestion,
      });

       const REQUIRED = [
      ["accountName", "Account Name"],
      ["groupName", "Group"],
      ["drOrCr", "Dr/Cr"],
      ["countryName", "Country"],
      ["stateName", "State"],
      ["districtName", "District"],
      ["talukaName", "Taluka"],
      ["cityName", "City"],
      ["area", "Area"],
      ["addressLine1", "Address Line 1"],
      ["pincode", "Pincode"],
      ["mobileNo", "Mobile"],
    ];

    // sirf Bank Account group ke liye required
    const BANK_REQUIRED = [
      ["bankAccountNo", "Bank Account No"],
      ["bankName", "Bank Name"],
      ["ifscCode", "IFSC Code"],
      ["branchName", "Branch"],
    ];
    const FORMATS = [
      ["pincode", "Pincode", /^[0-9]{6}$/, "Pincode must be 6 digits."],
      ["mobileNo", "Mobile", /^[6-9][0-9]{9}$/, "Enter a valid 10-digit mobile number."],
      ["phoneNo", "Phone", /^[0-9]{6,15}$/, "Enter a valid phone number (6 to 15 digits)."],
      ["email", "Email", /^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Enter a valid email address."],
      ["ifscCode", "IFSC Code", /^[A-Z]{4}0[A-Z0-9]{6}$/, "Enter a valid IFSC code (e.g. SBIN0001234)."],
      ["gstNo", "GST No", /^\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}Z[A-Z\d]{1}$/, "Enter a valid GST number."],
      ["panCard", "PAN Card", /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/, "Enter a valid PAN (e.g. ABCDE1234F)."],
      ["aadharCardNo", "Aadhar Card No", /^\d{12}$/, "Aadhar number must be exactly 12 digits."],
      ["birthdayOn", "Birthday On", DATE_ONLY_REGEX, "Use date format YYYY-MM-DD."],
      ["anniversary", "Anniversary", DATE_ONLY_REGEX, "Use date format YYYY-MM-DD."],
    ];
    const UPPER = new Set(["ifscCode", "gstNo", "panCard"]);

    const seenNames = new Set();
    const seenMobiles = new Set();
    const prepared = [];

    for (const r of rows) {
         let bad = false;

      const isBank = Number(groupMap.get(norm(r.groupName))) === 1;
      const required = isBank ? [...REQUIRED, ...BANK_REQUIRED] : REQUIRED;

      for (const [key, label] of required) {
        if (!clean(r[key])) {
          pushErr(r, label, `${label} is required`, `Fill the ${label} column.`);
          bad = true;
        }
      }
      if (bad) continue;

      const name = clean(r.accountName);
      if (existingNames.has(norm(name)) || seenNames.has(norm(name))) {
        pushErr(r, "Account Name", `"${name}" already exists`, "Use a different name, or remove the duplicate row.");
        continue;
      }

      const mobile = clean(r.mobileNo);
      if (existingMobiles.has(mobile)) {
        pushErr(r, "Mobile", `Mobile "${mobile}" is already registered for another account`, "Use a different mobile number.");
        continue;
      }
      if (seenMobiles.has(mobile)) {
        pushErr(r, "Mobile", `Mobile "${mobile}" is repeated in the file`, "Each account needs a unique mobile number.");
        continue;
      }

      const groupId = groupMap.get(norm(r.groupName));
      if (!groupId) {
        pushErr(r, "Group", `Group "${r.groupName}" not found`, "Select the group from the dropdown.");
        continue;
      }

      const drOrCr = clean(r.drOrCr).toUpperCase();
      if (!["DR", "CR"].includes(drOrCr)) {
        pushErr(r, "Dr/Cr", `Invalid Dr/Cr "${r.drOrCr}"`, "Select DR or CR.");
        continue;
      }

      const opening = clean(r.openingBalance) === "" ? 0 : Number(r.openingBalance);
      if (Number.isNaN(opening) || opening < 0) {
        pushErr(r, "Opening Balance", `Invalid opening balance "${r.openingBalance}"`, "Enter a number, 0 or more.");
        continue;
      }

      const statusRaw = norm(r.status) || "active";
      if (!["active", "inactive"].includes(statusRaw)) {
        pushErr(r, "Status", `Invalid status "${r.status}"`, "Select Active or Inactive.");
        continue;
      }

      for (const [key, label, regex, msg] of FORMATS) {
        const val = UPPER.has(key) ? clean(r[key]).toUpperCase() : clean(r[key]);
        if (val && !regex.test(val)) {
          pushErr(r, label, `Invalid ${label} "${r[key]}"`, msg);
          bad = true;
        }
      }
      if (bad) continue;

      seenNames.add(norm(name));
      seenMobiles.add(mobile);

      const s = (k) => clean(r[k]); // create jaise optional = "" (null nahi)

      prepared.push({
        companyId,
        accountName: name,
        printName: name,
        groupId,
        openingBalance: opening,
        drOrCr,
        currentBalance: opening,
        currentDrOrCr: drOrCr,
        countryName: s("countryName"),
        stateName: s("stateName"),
        districtName: s("districtName"),
        talukaName: s("talukaName"),
        cityName: s("cityName"),
        area: s("area"),
        addressLine1: s("addressLine1"),
        addressLine2: s("addressLine2"),
        pincode: s("pincode"),
        phoneNo: s("phoneNo"),
        mobileNo: mobile,
        email: s("email"),
        contactPersonName: s("contactPersonName"),
        birthdayOn: normalizeDateOnly(s("birthdayOn")),
        anniversary: normalizeDateOnly(s("anniversary")),
        bankAccountNo: s("bankAccountNo"),
        bankName: s("bankName"),
        ifscCode: s("ifscCode").toUpperCase(),
        branchName: s("branchName"),
        gstNo: s("gstNo").toUpperCase(),
        panCard: s("panCard").toUpperCase(),
        aadharCardNo: s("aadharCardNo"),
        aadharImage: "",
        panImage: "",
        gstImage: "",
        status: statusRaw,
        delete: 0,
      });
    }

    // Koi bhi error => poori file reject
    if (errors.length > 0) {
      return errorResponse(
        res,
        `Import rejected (${errors.length} problem${errors.length > 1 ? "s" : ""}).`,
        errors,
      );
    }

    const t = await db.sequelize.transaction();
    try {
      const created = await db.account.bulkCreate(prepared, {
        transaction: t,
        returning: true,
      });

      // Create jaisa: FY-wise opening balance entry
      if (financialYearId) {
        await AccountOpeningBalance.bulkCreate(
          created.map((acc, i) => ({
            companyId,
            financialYearId,
            accountId: acc.id,
            openingBalance: prepared[i].openingBalance,
            drOrCr: prepared[i].drOrCr,
            createdBy: companyId,
            createdType: "Super Admin",
          })),
          { transaction: t },
        );
      }

      await t.commit();
    } catch (err) {
      await t.rollback();
      throw err;
    }

    return successResponse(
      res,
      { imported: prepared.length },
      `${prepared.length} account(s) imported successfully.`,
    );
  } catch (error) {
    if (error?.name === "SequelizeUniqueConstraintError") {
      return errorResponse(res, "A mobile number in the file is already registered.");
    }
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};
module.exports = {
  bulkImportAccount,
  createAccount,
  getAccountList,
  getAccountById,
  updateAccount,
  deleteAccount,
  getCashAccountList,
  getBankAccountList,
  getSupplierAccountList,
  getCustomerAccountList,
  getOppAccountList,
  getSundryCreditorAccountList
};