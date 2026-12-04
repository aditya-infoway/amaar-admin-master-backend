const {
  errorResponse,
  successResponse,
  requiredmessage,
  saveModel,
  updateModel,
  selectWithJoins,
  selectWithJoinsV2,
  getBlobTempPublicUrl,
} = require("../../../helper/index.js");
const bcrypt = require("bcryptjs");
const fs = require("fs");
const path = require("path");

// ---- Default Item Categories (auto-created on company creation) ----
const CATEGORY_MASTER_LIST = [
  "Trailer Detail",
  "Main Chassis",
  "Body Details",
  "Hyd Kit",
  "Axle",
  "Suspension",
  "Tyre",
  "Rim",
  "King Pin",
  "Landing Leg",
  "Brake System",
  "Mudgaurd",
  "Paint",
  "Electrical & Reflective Tapes",
  "SUPD & RUPD",
  "Tool Box",
  "Spare Wheel Carrier",
  "Finished Goods",
   "Asset",
];


const syncDefaultItemCategories = async (companyId) => {
  try {
    // Get ALL categories of this company.
    // Important: do NOT filter categoryType/delete here.
    const existingRows = await selectWithJoins(
      "itemcategory",
      [],
      {
        companyId,
      },
      ["itemCategoryId", "categoryName", "categoryType", "status", "delete"],
    );

    for (const categoryName of CATEGORY_MASTER_LIST) {
      const existing = existingRows.find(
        (row) =>
          String(row.categoryName || "")
            .trim()
            .toLowerCase() === categoryName.trim().toLowerCase(),
      );

      // Category exists
      if (existing) {
        const isCorrectDefault =
          String(existing.categoryType || "").toLowerCase() === "default" &&
          Number(existing.delete) === 0;

        if (!isCorrectDefault) {
          await updateModel(
            "itemcategory",
            {
              categoryType: "default",
              status: "active",
              delete: 0,
              updated: new Date(),
            },
            {
              itemCategoryId: existing.itemCategoryId,
              companyId,
            },
          );
        }

        continue;
      }

      // Category does NOT exist
      await saveModel("itemcategory", {
        companyId,
        categoryName,
        categoryType: "default",
        status: "active",
        delete: 0,
      });
    }

    return true;
  } catch (error) {
    throw error;
  }
};




// ---- Default Item Groups (auto-created on company creation) ----
const GROUP_MASTER_LIST = ["Tipper", "Trailer", "Side Wall"];
const DEFAULT_GROUP_CATEGORY = "Finished Goods";

const syncDefaultItemGroups = async (companyId) => {
  // 1. Pehle ensure karo ki default categories (Finished Goods) bani hui hain
  await syncDefaultItemCategories(companyId);

  // 2. Finished Goods ka itemCategoryId nikalo
  const categoryRows = await selectWithJoins(
    "itemcategory",
    [],
    { companyId, delete: 0 },
    ["itemCategoryId", "categoryName"],
  );

  const finishedGoods = categoryRows.find(
    (row) =>
      String(row.categoryName || "").trim().toLowerCase() ===
      DEFAULT_GROUP_CATEGORY.toLowerCase(),
  );

  if (!finishedGoods) {
    throw new Error("Finished Goods category not found for default groups");
  }

  const finishedGoodsId = finishedGoods.itemCategoryId;

  // 3. Is company ke ALL groups (delete filter nahi, taaki deleted default wapas aa sake)
  const existingRows = await selectWithJoins(
    "itemgroup",
    [],
    { companyId },
    ["itemGroupId", "groupName", "groupType", "itemCategoryId", "status", "delete"],
  );

  for (const groupName of GROUP_MASTER_LIST) {
    const existing = existingRows.find(
      (row) =>
        String(row.groupName || "").trim().toLowerCase() ===
        groupName.trim().toLowerCase(),
    );

    if (existing) {
      const isCorrectDefault =
        String(existing.groupType || "").toLowerCase() === "default" &&
        Number(existing.delete) === 0 &&
        String(existing.itemCategoryId) === String(finishedGoodsId);

      if (!isCorrectDefault) {
        await updateModel(
          "itemgroup",
          {
            groupType: "default",
            itemCategoryId: finishedGoodsId,
            status: "active",
            delete: 0,
            updated: new Date(),
          },
          { itemGroupId: existing.itemGroupId, companyId },
        );
      }
      continue;
    }

    await saveModel("itemgroup", {
      companyId,
      groupName,
      groupType: "default",
      itemCategoryId: finishedGoodsId,
      status: "active",
      delete: 0,
    });
  }

  return true;
};


// ---- Create Company Details + Financial Year ----
const createCompanyDetails = async (req, res) => {
  try {
    const companyId = await getCompanyIdFromToken(req);

    if (!companyId) {
      return requiredmessage(res, "Unauthorized. Please login again.");
    }

    const {
      companyName,
      companyCode,
      natureOfBusiness,
      taxSystem,
      addressLine1,
      addressLine2,
      city,
      pinCode,
      country,
      state,
      stateCode,
      district,
      mobile,
      phone,
      email,
      website,
      dateFormat,
      gstNo,
      vatNo,
      panNo,
      tanNo,
      dlNo1,
      dlNo2,
      dealsIn,
      bankHolderName,
      bankAccountNo,
      branchName,
      ifscCode,
      financialYear,
    } = req.body;

    // ---- 1. Insert into companydetails table ----
    const companyDetailsPayload = {
      companyId,
      companyName,
      companyCode: String(companyCode || "").trim().toUpperCase(),
      natureOfBusiness,
      taxSystem,
      addressLine1,
      addressLine2: addressLine2 || "",
      city,
      pinCode,
      country,
      state,
      stateCode,
      district,
      mobile,
      phone: phone || "",
      email,
      website: website || "",
      dateFormat,
      gstNo: gstNo || "",
      vatNo: vatNo || "",
      panNo: panNo || "",
      tanNo: tanNo || "",
      dlNo1: dlNo1 || "",
      dlNo2: dlNo2 || "",
      dealsIn: dealsIn || "",
      bankHolderName: bankHolderName || "",
      bankAccountNo: bankAccountNo || "",
      branchName: branchName || "",
      ifscCode: ifscCode || "",
      delete: 0,
    };

    const companyDetailsData = await saveModel(
      "companydetails",
      companyDetailsPayload,
    );
    const companyDetailsId = companyDetailsData?.companyDetailsId;

    if (!companyDetailsId) {
      return errorResponse(res, "Failed to save company details");
    }

    // ---- 2. Insert into financialyear table ----
    const financialYearPayload = {
      companyDetailsId,
      companyId,
      startDate: financialYear.startDate,
      endDate: financialYear.endDate,
      delete: 0,
    };

    const financialYearData = await saveModel(
      "financialyear",
      financialYearPayload,
    );
    const financialYearId = financialYearData?.financialYearId;

    if (!financialYearId) {
      return errorResponse(res, "Failed to save financial year details");
    }

    await syncDefaultItemCategories(companyId);
    await syncDefaultItemGroups(companyId);
    await syncDefaultGstAccounts(companyId);

    return successResponse(
      res,
      { companyDetailsId, financialYearId },
      "Company details saved successfully.",
    );
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---- Get company from token ----
const getCompanyIdFromToken = async (req) => {
  const token = req.headers["x-token"] || req.headers["X-Token"] || "";

  if (!token) {
    return null;
  }

  const companyRows = await selectWithJoins(
    "company",
    [],
    { token, delete: 0 },
    ["companyId"],
  );

  if (companyRows.length === 0) {
    return null;
  }

  return companyRows[0].companyId;
};

// ---- Get all Financial Years for logged-in company (with companyName) ----
const getFinancialYears = async (req, res) => {
  try {
    const companyId = await getCompanyIdFromToken(req);

    if (!companyId) {
      return requiredmessage(
        res,
        "Invalid or expired session. Please login again.",
      );
    }

    const tableName = "financialyear";
    const joinTables = [
      {
        table: "companydetails",
        alias: "cd",
        onClause: {
          '"cd"."companyDetailsId"': {
            "=": '"financialyear"."companyDetailsId"',
          },
        },
      },
    ];
    const whereClause = {
      '"financialyear"."companyId"': companyId,
      '"financialyear"."delete"': 0,
      '"cd"."delete"': 0,
    };
    const attributes = [
      '"financialyear"."financialYearId"',
      '"financialyear"."companyDetailsId"',
      '"financialyear"."companyId"',
      '"financialyear"."startDate"',
      '"financialyear"."endDate"',
      '"cd"."companyName"',
    ];
    const order = [['"financialyear"."startDate"', "DESC"]];

    const rows = await selectWithJoinsV2(
      tableName,
      joinTables,
      whereClause,
      attributes,
      order,
      null,
      0,
    );

    return successResponse(res, rows, "Financial years fetched successfully.");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---- Get single Company Details by companyDetailsId ----
const getCompanyDetails = async (req, res) => {
  try {
    const companyId = await getCompanyIdFromToken(req);

    if (!companyId) {
      return requiredmessage(
        res,
        "Invalid or expired session. Please login again.",
      );
    }

    const companyDetailsId = req.query.companyDetailsId;

    if (!companyDetailsId) {
      return requiredmessage(res, "companyDetailsId is required");
    }

    const rows = await selectWithJoins(
      "companydetails",
      [],
      {
        companyDetailsId,
        companyId,
        delete: 0,
      },
      [
        "companyDetailsId",
        "companyId",
        "companyName",
        "companyCode",
        "natureOfBusiness",
        "taxSystem",
        "addressLine1",
        "addressLine2",
        "city",
        "pinCode",
        "country",
        "state",
        "stateCode",
        "district",
        "mobile",
        "phone",
        "email",
        "website",
        "dateFormat",
        "latitude",   // ✅ naya
        "longitude",  // ✅ naya
        "gstNo",
        "vatNo",
        "panNo",
        "tanNo",
        "dlNo1",
        "dlNo2",
        "dealsIn",
        "bankHolderName",
        "bankAccountNo",
        "branchName",
        "ifscCode",
        "logo", // 👈 add karo
        "icon",
      ],
    );

    if (rows.length === 0) {
      return requiredmessage(res, "Company details not found.");
    }

    const data = rows[0];
    data.logo = getBlobTempPublicUrl(data.logo); // 👈 full URL bana do
    data.icon = getBlobTempPublicUrl(data.icon);

    return successResponse(res, data, "Company details fetched successfully.");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---- Update Company Details (with optional logo upload) ----
const updateCompanyDetails = async (req, res) => {
  try {
    const companyId = await getCompanyIdFromToken(req);

    if (!companyId) {
      return requiredmessage(res, "Unauthorized. Please login again.");
    }

    const {
      companyDetailsId,
      companyName,
      companyCode,
      natureOfBusiness,
      taxSystem,
      addressLine1,
      addressLine2,
      city,
      pinCode,
      country,
      state,
      stateCode,
      district,
      mobile,
      phone,
      email,
      website,
      dateFormat,
      latitude,   // ✅ naya
      longitude,  // ✅ naya
      gstNo,
      vatNo,
      panNo,
      tanNo,
      dlNo1,
      dlNo2,
      dealsIn,
      bankHolderName,
      bankAccountNo,
      branchName,
      ifscCode,
    } = req.body;

    const existing = await selectWithJoins(
      "companydetails",
      [],
      { companyDetailsId, companyId, delete: 0 },
      ["companyDetailsId", "logo", "icon"],
    );

    if (existing.length === 0) {
      return requiredmessage(res, "Company details not found.");
    }

    const updatePayload = {
      companyName,
      companyCode: String(companyCode || "").trim().toUpperCase(),
      natureOfBusiness,
      taxSystem,
      addressLine1,
      addressLine2: addressLine2 || "",
      city,
      pinCode,
      country,
      state,
      stateCode,
      district,
      mobile,
      phone: phone || "",
      email,
      website: website || "",
      dateFormat,
      latitude: latitude || null,     // ✅ naya
      longitude: longitude || null,   // ✅ naya
      gstNo: gstNo || "",
      vatNo: vatNo || "",
      panNo: panNo || "",
      tanNo: tanNo || "",
      dlNo1: dlNo1 || "",
      dlNo2: dlNo2 || "",
      dealsIn: dealsIn || "",
      bankHolderName: bankHolderName || "",
      bankAccountNo: bankAccountNo || "",
      branchName: branchName || "",
      ifscCode: ifscCode || "",
      updated: new Date(),
    };

    const removeOldFile = (oldFile) => {
      if (!oldFile) return;
      fs.unlink(path.join("./Uploadimages", oldFile), (err) => {
        if (err) console.log("Old file delete failed:", err.message);
      });
    };

    const logoFile = req.files?.logo?.[0];
    const iconFile = req.files?.icon?.[0];

    if (logoFile) {
      updatePayload.logo = "company_logo/" + logoFile.filename;
      removeOldFile(existing[0].logo);
    }

    if (iconFile) {
      updatePayload.icon = "company_logo/" + iconFile.filename;
      removeOldFile(existing[0].icon);
    }

    await updateModel("companydetails", updatePayload, {
      companyDetailsId,
      companyId,
    });

    return successResponse(res, {}, "Company details updated successfully.");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};
// ---- Change Company Password ----
const changeCompanyPassword = async (req, res) => {
  try {
    const companyId = await getCompanyIdFromToken(req);

    if (!companyId) {
      return requiredmessage(res, "Unauthorized. Please login again.");
    }

    // ✅ email bhi destructure karo
    const { email, currentPassword, newPassword, confirmPassword } = req.body;

    if (!currentPassword || !newPassword || !confirmPassword) {
      return requiredmessage(res, "All password fields are required.");
    }
    if (newPassword.length < 4 || newPassword.length > 24) {
      return requiredmessage(
        res,
        "New password must be between 4 and 24 characters long."
      );
    }

    if (newPassword !== confirmPassword) {
      return requiredmessage(res, "New password and confirm password do not match.");
    }

    if (currentPassword === newPassword) {
      return requiredmessage(
        res,
        "New password must be different from current password."
      );
    }

    // ✅ email column bhi fetch karo
    const company = await selectWithJoins(
      "company",
      [],
      { companyId, delete: 0 },
      ["companyId", "email", "password"]
    );

    if (!company.length) {
      return requiredmessage(res, "Company not found.");
    }

    // ✅ Email match check
    if (
      String(company[0].email || "").trim().toLowerCase() !==
      String(email || "").trim().toLowerCase()
    ) {
      return requiredmessage(res, "Email ID does not match.");
    }

    // Verify current password
    const isValid = await bcrypt.compare(
      currentPassword,
      company[0].password
    );

    if (!isValid) {
      return requiredmessage(res, "Current password is incorrect.");
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await updateModel(
      "company",
      {
        password: hashedPassword,
        updated: new Date(),
      },
      { companyId, delete: 0 }
    );

    return successResponse(res, {}, "Password changed successfully.");
  } catch (error) {
    console.log("Change password error:", error);
    return errorResponse(res, "Something Went Wrong", error);
  }
};
module.exports = {
  createCompanyDetails,
  getFinancialYears,
  getCompanyDetails,
  updateCompanyDetails,
  syncDefaultItemCategories,
  syncDefaultItemGroups,
  changeCompanyPassword,
};