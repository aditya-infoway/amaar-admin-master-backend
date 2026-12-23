const {
  successResponse,
  errorResponse,
  requiredmessage,
  saveModel,
  updateModel: updateModelHelper,
  selectWithJoins,
  selectWithJoinsV2,
} = require("../../../helper/index.js");

const db = require("../../../modelses");
const Bom = db.bom;

const clean = (v) => (v === undefined || v === null ? "" : String(v).trim());
const isYes = (v) => ["yes", "y", "true", "1"].includes(clean(v).toLowerCase());

// ---------------- Barcode generator: ITM + company-wise sequential number ----------------
const generateBarcodeForCompany = async (companyId) => {
  const PREFIX = "ITM";
  const rows = await selectWithJoins(
    "itemmaster", [], { companyId, delete: 0 }, ["barcode"]
  );

  let maxNum = 0;
  rows.forEach((row) => {
    if (row.barcode && row.barcode.startsWith(PREFIX)) {
      const num = parseInt(row.barcode.slice(PREFIX.length), 10);
      if (!isNaN(num) && num > maxNum) maxNum = num;
    }
  });

  const next = maxNum + 1;
  return `${PREFIX}${String(next).padStart(7, "0")}`;
};

// ---------------- GET NEXT BARCODE (preview, form load ke waqt) ----------------
const getNextBarcode = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const barcode = await generateBarcodeForCompany(companyId);
    return successResponse(res, { barcode }, "Barcode generated successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};
// ---------------- Barcode company me already kisi aur item pe hai ya nahi ----------------
// excludeItemId: update/generate me apna item ignore karne ke liye
const isBarcodeTaken = async (companyId, barcode, excludeItemId = null) => {
  const value = String(barcode || "").trim();
  if (!value) return false;

  const rows = await selectWithJoins(
    "itemmaster",
    [],
    { companyId, barcode: value },
    ["itemId"]
  );

  return rows.some((row) => String(row.itemId) !== String(excludeItemId));
};
// ---------------- Item code: category ke hisaab se next code ----------------
// Category me jo serialNo hai wo start number hai. Us category ke items
// (deleted bhi) me se sabse bada number dhoondh kar +1 karte hain.
// const generateNextItemCode = async (companyId, category) => {
//   const prefix = category.prefix || "";
//   const suffix = category.suffix || "";
//   const head = `${prefix}${suffix}`;
//   const startStr = String(category.serialNo || "");
//   const width = startStr.length || 1;
//   const start = parseInt(startStr, 10) || 1;

//   // delete filter nahi lagaya, kyunki unique index me deleted rows bhi count hoti hain
//   const rows = await selectWithJoins(
//     "itemmaster",
//     [],
//     { companyId, itemCategoryId: category.itemCategoryId },
//     ["itemCode"]
//   );

//   let maxNum = null;
//   rows.forEach((row) => {
//     const code = String(row.itemCode || "");
//     if (!code.startsWith(head)) return;
//     const rest = code.slice(head.length);
//     if (!/^\d+$/.test(rest)) return;
//     const num = parseInt(rest, 10);
//     if (maxNum === null || num > maxNum) maxNum = num;
//   });

//   let next = maxNum === null ? start : Math.max(start, maxNum + 1);

//   // Dusri category ya manual code se clash ho to aage badho
//   for (let i = 0; i < 50; i++) {
//     const candidate = `${head}${String(next).padStart(width, "0")}`;
//     const clash = await selectWithJoins(
//       "itemmaster",
//       [],
//       { companyId, itemCode: candidate },
//       ["itemId"]
//     );
//     if (clash.length === 0) return candidate;
//     next++;
//   }
//   throw new Error("Could not generate a unique item code");
// };

const generateNextItemCode = async (companyId, category) => {
  const prefix = category.prefix || "";
  const suffix = category.suffix || "";
  const head = `${prefix}${suffix}`;
  const startStr = String(category.serialNo || "");
  const width = startStr.length || 1;
  const start = parseInt(startStr, 10) || 1;

  // delete filter nahi lagaya, kyunki unique index me deleted rows bhi count hoti hain
  const rows = await selectWithJoins(
    "itemmaster",
    [],
    { companyId, itemCategoryId: category.itemCategoryId },
    ["itemCode"]
  );

  let maxNum = null;
  rows.forEach((row) => {
    const code = String(row.itemCode || "");
    if (!code.startsWith(head)) return;
    const rest = code.slice(head.length);
    if (!/^\d+$/.test(rest)) return;
    const num = parseInt(rest, 10);
    if (maxNum === null || num > maxNum) maxNum = num;
  });

  let next = maxNum === null ? start : Math.max(start, maxNum + 1);

  // Dusri category / manual code / kisi ke barcode se clash ho to aage badho
  for (let i = 0; i < 50; i++) {
    const candidate = `${head}${String(next).padStart(width, "0")}`;
    const clash = await selectWithJoins(
      "itemmaster",
      [],
      { companyId, itemCode: candidate },
      ["itemId"]
    );
    const barcodeClash = await isBarcodeTaken(companyId, candidate);
    if (clash.length === 0 && !barcodeClash) return candidate;
    next++;
  }
  throw new Error("Could not generate a unique item code");
};

// ---------------- GET NEXT ITEM CODE (category select hone par) ----------------
const getNextItemCode = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { categoryId } = req.params;

    const rows = await selectWithJoins(
      "itemcategory",
      [],
      { itemCategoryId: categoryId, companyId, delete: 0 },
      ["itemCategoryId", "itemCodeType", "prefix", "suffix", "serialNo"]
    );
    if (rows.length === 0) {
      return errorResponse(res, "Selected item category is invalid.");
    }

    const category = rows[0].toJSON ? rows[0].toJSON() : rows[0];

    if (category.itemCodeType !== "auto") {
      return successResponse(res, { itemCodeType: "manual", itemCode: "" }, "Manual item code");
    }

    const itemCode = await generateNextItemCode(companyId, category);
    return successResponse(res, { itemCodeType: "auto", itemCode }, "Next item code generated");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};
// ---------------- CREATE ----------------
// ---------------- CREATE ----------------
// const createItemMaster = async (req, res) => {
//   try {
//     const companyId = req.companyId;
//     if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

//     const {
//       itemCode, itemName, shortName, hsnCode, itemLocation,
//       itemCategoryId, groupId, unit, taxSlab,
//       openingStock, stockValue,
//       thickness, length, width, weight,
//       stockMapping, minQty, maxQty,
//       // purchasePrice, actualPurchasePrice, salesPrice, mrp,
//       barcodeType, barcode, status,
//       createdBy, createdType,
//     } = req.body;

//     // itemCategory company ka hi ho (code settings bhi yahin se lete hain)
//     const categoryRows = await selectWithJoins(
//       "itemcategory",
//       [],
//       { itemCategoryId, companyId, delete: 0 },
//       ["itemCategoryId", "itemCodeType", "prefix", "suffix", "serialNo"]
//     );
//     if (categoryRows.length === 0) {
//       return errorResponse(res, "Selected item category is invalid.");
//     }
//     const category = categoryRows[0].toJSON ? categoryRows[0].toJSON() : categoryRows[0];

//     // Auto category: code server banayega (frontend ka bheja code ignore).
//     // Manual category: user ka code.
//     let finalItemCode = itemCode.trim();
//     if (category.itemCodeType === "auto") {
//       finalItemCode = await generateNextItemCode(companyId, category);
//     }

//     // itemCode company-wise unique
//     const codeExists = await selectWithJoins(
//       "itemmaster", [], { itemCode: finalItemCode, companyId, delete: 0 }, ["itemId"]
//     );
//     if (codeExists.length > 0) {
//       return errorResponse(res, "Item code already exists. Please enter a different code.");
//     }

//     // group company ka hi ho
//     const groupValid = await selectWithJoins(
//       "itemgroup", [], { itemGroupId: groupId, companyId, delete: 0 }, ["itemGroupId"]
//     );
//     if (groupValid.length === 0) {
//       return errorResponse(res, "Selected group is invalid.");
//     }

//     // ---- Barcode resolve karo — manual value ya server-generated ----
//     let finalBarcode = "";
//     if (barcodeType === "generate") {
//       let attempts = 0;
//       do {
//         finalBarcode = await generateBarcodeForCompany(companyId);
//         const clash = await selectWithJoins(
//           "itemmaster", [], { barcode: finalBarcode, companyId, delete: 0 }, ["itemId"]
//         );
//         if (clash.length === 0) break;
//         attempts++;
//       } while (attempts < 5);
//     } else {
//       finalBarcode = (barcode || "").trim();
//     }

//     if (finalBarcode) {
//       const barcodeExists = await selectWithJoins(
//         "itemmaster", [], { barcode: finalBarcode, companyId, delete: 0 }, ["itemId"]
//       );
//       if (barcodeExists.length > 0) {
//         return errorResponse(res, "This barcode is already in use. Please choose a different one.");
//       }
//     }

//     const payload = {
//       companyId,
//       itemCode: finalItemCode,
//       itemName: itemName.trim(),
//       shortName: shortName.trim(),
//       hsnCode: hsnCode.trim(),
//       itemLocation: itemLocation || "",
//       itemCategoryId,
//       groupId,
//       unit,
//       taxSlab,
//       openingStock,
//       stockValue,
//       thickness,
//       length,
//       width,
//       weight,
//       stockMapping: Boolean(stockMapping),
//       minQty: stockMapping ? minQty : null,
//       maxQty: stockMapping ? maxQty : null,
//       // purchasePrice,
//       // actualPurchasePrice,
//       // salesPrice,
//       // mrp,
//       barcodeType,
//       barcode: finalBarcode || null,
//       status: status || "active",
//       createdBy,
//       createdType,
//       delete: 0,
//     };

//     const item = await saveModel("itemmaster", payload);

//     return successResponse(res, item, "Item created successfully");
//   } catch (error) {
//     if (error?.name === "SequelizeUniqueConstraintError") {
//       return errorResponse(res, "This barcode or item code is already in use.");
//     }
//     return errorResponse(res, "Something Went Wrong", error);
//   }
// };
// ---------------- CREATE ----------------
// Set ke child items: koi bhi unit, bas isi company ke aur non-deleted
const validateSetChildren = async (companyId, setChildItems, selfId = null) => {
  const children = (Array.isArray(setChildItems) ? setChildItems : []).map((c) => ({
    itemId: Number(c.itemId),
    qty: Number(c.qty),
  }));

  if (children.length === 0) return { error: "Please add at least one set item." };
  if (children.some((c) => !c.itemId || !(c.qty > 0))) {
    return { error: "Invalid set item or quantity." };
  }

  const ids = children.map((c) => c.itemId);
  if (new Set(ids).size !== ids.length) {
    return { error: "Same item cannot be added twice in a set." };
  }
  if (selfId && ids.includes(Number(selfId))) {
    return { error: "An item cannot be added to its own set." };
  }

  const rows = await selectWithJoins(
    "itemmaster", [], { companyId, delete: 0, itemId: ids }, ["itemId"]
  );
  if (rows.length !== ids.length) {
    return { error: "Some selected set items are invalid." };
  }

  return { children };
};
// ---------------- CREATE ----------------
const createItemMaster = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const {
      itemCode, itemName, shortName, hsnCode, itemLocation,
      itemCategoryId, groupId, subGroupId, unitId, unit, taxSlab, // unit ki jagah unitId
      openingStock, stockValue,
      thickness, length, width, weight,
      stockMapping, minQty, maxQty,
      // purchasePrice, actualPurchasePrice, salesPrice, mrp,
      setChildItems,
      status,
      createdBy, createdType,
    } = req.body;

    // itemCategory company ka hi ho (code settings bhi yahin se lete hain)
    const categoryRows = await selectWithJoins(
      "itemcategory",
      [],
      { itemCategoryId, companyId, delete: 0 },
      ["itemCategoryId", "itemCodeType", "prefix", "suffix", "serialNo"]
    );
    if (categoryRows.length === 0) {
      return errorResponse(res, "Selected item category is invalid.");
    }
    const category = categoryRows[0].toJSON ? categoryRows[0].toJSON() : categoryRows[0];

    // Auto category: code server banayega (frontend ka bheja code ignore).
    // Manual category: user ka code.
    let finalItemCode = itemCode.trim();
    if (category.itemCodeType === "auto") {
      finalItemCode = await generateNextItemCode(companyId, category);
    }

    // itemCode company-wise unique
    const codeExists = await selectWithJoins(
      "itemmaster", [], { itemCode: finalItemCode, companyId, delete: 0 }, ["itemId"]
    );
    if (codeExists.length > 0) {
      return errorResponse(res, "Item code already exists. Please enter a different code.");
    }

    // group company ka hi ho
    const groupValid = await selectWithJoins(
      "itemgroup", [], { itemGroupId: groupId, companyId, delete: 0 }, ["itemGroupId"]
    );
    if (groupValid.length === 0) {
      return errorResponse(res, "Selected group is invalid.");
    }

    // sub group (agar select kiya ho) company ka ho aur isi group ke under ho
    if (subGroupId) {
      const subValid = await selectWithJoins(
        "subgroup", [], { subGroupId, groupId, companyId, delete: 0 }, ["subGroupId"]
      );
      if (subValid.length === 0) {
        return errorResponse(res, "Selected sub group is invalid.");
      }
    }

    // unit (UOM) company ka ho, aur uska naam `unit` column ke liye nikalo
    // Static "Set" (unitId null) ya UOM master ka unit
    const isSet =
      String(unitId ?? "").toUpperCase() === "SET" ||
      (!unitId && String(unit || "").trim().toLowerCase() === "set");

    let unitName = "Set";
    let finalUnitId = null;
    if (!isSet) {
      const uomRows = await selectWithJoins(
        "uom", [], { uomId: unitId, companyId, delete: 0 }, ["uomId", "uomName"]
      );
      if (uomRows.length === 0) {
        return errorResponse(res, "Selected unit is invalid.");
      }
      unitName = uomRows[0].uomName;
      finalUnitId = unitId;
    }
    let children = [];
    if (isSet) {
      const result = await validateSetChildren(companyId, setChildItems);
      if (result.error) return errorResponse(res, result.error);
      children = result.children;
    }
    // ---- Barcode = Item Code ----
    const finalBarcode = finalItemCode;
    if (await isBarcodeTaken(companyId, finalBarcode)) {
      return errorResponse(
        res,
        `Barcode "${finalBarcode}" is already used by another item. Please use a different item code.`
      );
    }

    const payload = {
      companyId,
      itemCode: finalItemCode,
      itemName: clean(itemName),
      shortName: clean(shortName),
      hsnCode: clean(hsnCode),
      itemLocation: itemLocation || "",
      itemCategoryId,
      groupId,
      subGroupId: subGroupId || null,
      unit: unitName,
      unitId: finalUnitId,
      taxSlab: clean(taxSlab) || "",
      openingStock: Number(openingStock) || 0,
      stockValue: Number(stockValue) || 0,
      thickness: thickness !== undefined && thickness !== "" ? Number(thickness) : null,
      length: length !== undefined && length !== "" ? Number(length) : null,
      width: width !== undefined && width !== "" ? Number(width) : null,
      weight: weight !== undefined && weight !== "" ? Number(weight) : null,
      stockMapping: Boolean(stockMapping),
      minQty: stockMapping ? minQty : null,
      maxQty: stockMapping ? maxQty : null,
      barcodeType: "generate",
      barcode: finalBarcode,
      status: status || "active",
      createdBy,
      createdType,
      delete: 0,
    };

    const item = await saveModel("itemmaster", payload);
    for (const child of children) {
      await saveModel("itemsetmapping", {
        companyId,
        parentItemId: item.itemId,
        childItemId: child.itemId,
        qty: child.qty,
        status: "active",
        delete: 0,
      });
    }
    return successResponse(res, item, "Item created successfully");
  } catch (error) {
    if (error?.name === "SequelizeUniqueConstraintError") {
      return errorResponse(res, "Item code is already in use.");
    }
    return errorResponse(res, "Something Went Wrong", error);
  }
};
// ---------------- LIST (Category + Group name join) ----------------

const getItemMasterList = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const list = await selectWithJoinsV2(
      "itemmaster",
      [
        {
          table: "itemcategory",
          alias: "ic",
          onClause: { 'ic."itemCategoryId"': { "=": 'itemmaster."itemCategoryId"' } },
        },
        {
          table: "itemgroup",
          alias: "ig",
          onClause: { 'ig."itemGroupId"': { "=": 'itemmaster."groupId"' } },
        },
      ],
      {
        'itemmaster."companyId"': companyId,
        'itemmaster."delete"': 0,
      },
      [
        'itemmaster."itemId"',
        'itemmaster."itemCode"',
        'itemmaster."itemName"',
        'itemmaster."shortName"',
        'itemmaster."hsnCode"',
        'itemmaster."itemLocation"',
        'ic."categoryName" AS "categoryName"',
        'ig."groupName" AS "groupName"',
        'itemmaster."subGroupId"',
        'itemmaster."unit"',
        'itemmaster."taxSlab"',
        'itemmaster."openingStock"',
        'itemmaster."stockValue"',
        'itemmaster."thickness"',
        'itemmaster."length"',
        'itemmaster."width"',
        'itemmaster."weight"',
        'itemmaster."stockMapping"',
        'itemmaster."minQty"',
        'itemmaster."maxQty"',
        // 'itemmaster."purchasePrice"',
        // 'itemmaster."actualPurchasePrice"',
        // 'itemmaster."salesPrice"',
        // 'itemmaster."mrp"',
        'itemmaster."barcodeType"',
        'itemmaster."unitId"',
        'itemmaster."barcode"',
        'itemmaster."createdBy"',
        'itemmaster."createdType"',
        "itemmaster.status",
        "itemmaster.created",
      ],
      [['itemmaster."itemId"', "DESC"]],
      0,
      0
    );
    // sub group ka naam (join ki jagah alag map, taaki bina sub group wale items na jaayein)
    const subGroupRows = await selectWithJoins(
      "subgroup",
      [],
      { companyId, delete: 0 },
      ["subGroupId", "subGroupName"]
    );
    const subGroupMap = (subGroupRows || []).reduce((acc, s) => {
      acc[String(s.subGroupId)] = s.subGroupName;
      return acc;
    }, {});
    const locationRows = await selectWithJoins(
      "location",
      [],
      { companyId, delete: 0 },
      ["locationId", "locationName"]
    );
    const locationMap = (locationRows || []).reduce((acc, l) => {
      acc[String(l.locationId)] = l.locationName;
      return acc;
    }, {});
    // createdBy me companyId ya employeeId store hota hai — name resolve karo
    const createdByIds = [
      ...new Set((list || []).map((row) => row.createdBy).filter(Boolean)),
    ];

    let companyMap = {};
    if (createdByIds.length > 0) {
      const companies = await selectWithJoins(
        "company",
        [],
        { companyId: createdByIds, delete: 0 },
        ["companyId", "companyName"]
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
        ["employeeId", "employeeName"]
      );
      employeeMap = (employees || []).reduce((acc, item) => {
        acc[String(item.employeeId)] = item.employeeName;
        return acc;
      }, {});
    }

    const data = (list || []).map((row) => {
      const subGroupName = subGroupMap[String(row.subGroupId)] || "";
      const isSetItem =
        String(row.unit || "").trim().toLowerCase() === "set" && !row.unitId;

      return {
        ...row,
        groupName: subGroupName || row.groupName,
        subGroupName,
        locationName: locationMap[String(row.itemLocation)] || "",
        createdBy:
          companyMap[String(row.createdBy)] ||
          employeeMap[String(row.createdBy)] ||
          row.createdBy,
        isSetItem, // 👈 frontend tab filter ke liye
      };
    });
    return successResponse(res, data, "Item list fetched successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- GET BY ID ----------------
const getItemMasterById = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { id } = req.params;

    const rows = await selectWithJoins(
      "itemmaster", [], { itemId: id, companyId, delete: 0 }, ["*"]
    );

    if (rows.length === 0) return requiredmessage(res, "Item not found");

    const itemRow = rows[0].toJSON ? rows[0].toJSON() : rows[0];

    // createdBy resolve — company ho ya employee
    if (itemRow.createdBy) {
      const companyRows = await selectWithJoins(
        "company",
        [],
        { companyId: itemRow.createdBy, delete: 0 },
        ["companyId", "companyName"]
      );
      if (companyRows.length > 0) {
        itemRow.createdBy = companyRows[0].companyName;
      } else {
        const employeeRows = await selectWithJoins(
          "employee",
          [],
          { employeeId: itemRow.createdBy, delete: 0 },
          ["employeeId", "employeeName"]
        );
        if (employeeRows.length > 0) {
          itemRow.createdBy = employeeRows[0].employeeName;
        }
      }
    }

    const mappings = await selectWithJoins(
      "itemsetmapping", [],
      { parentItemId: id, companyId, delete: 0 },
      ["childItemId", "qty"]
    );
    const mappedIds = (mappings || []).map((m) => m.childItemId);
    const activeRows = mappedIds.length
      ? await selectWithJoins(
        "itemmaster", [], { companyId, delete: 0, itemId: mappedIds }, ["itemId"]
      )
      : [];
    const activeIds = new Set(activeRows.map((r) => String(r.itemId)));

    itemRow.setChildItems = (mappings || [])
      .filter((m) => activeIds.has(String(m.childItemId)))
      .map((m) => ({ itemId: String(m.childItemId), qty: Number(m.qty) }));
    return successResponse(res, itemRow, "Item fetched successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- UPDATE ----------------
// const updateItemMaster = async (req, res) => {
//   try {
//     const companyId = req.companyId;
//     if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

//     const {
//       itemId, itemCode, itemName, shortName, hsnCode, itemLocation,
//       itemCategoryId, groupId, unit, taxSlab,
//       openingStock, stockValue,
//       thickness, length, width, weight,
//       stockMapping, minQty, maxQty,
//       // purchasePrice, actualPurchasePrice, salesPrice, mrp,
//       barcodeType, barcode, status,
//     } = req.body;

//     const existing = await selectWithJoins(
//       "itemmaster", [], { itemId, companyId, delete: 0 }, ["itemId", "barcode", "barcodeType"]
//     );
//     if (existing.length === 0) {
//       return requiredmessage(res, "Item not found");
//     }

//     const codeExists = await selectWithJoins(
//       "itemmaster", [], { itemCode: itemCode.trim(), companyId, delete: 0 }, ["itemId"]
//     );
//     const codeTakenByOther = codeExists.some((row) => String(row.itemId) !== String(itemId));
//     if (codeTakenByOther) {
//       return errorResponse(res, "Item code already exists. Please enter a different code.");
//     }

//     const categoryValid = await selectWithJoins(
//       "itemcategory", [], { itemCategoryId, companyId, delete: 0 }, ["itemCategoryId"]
//     );
//     if (categoryValid.length === 0) {
//       return errorResponse(res, "Selected item category is invalid.");
//     }

//     const groupValid = await selectWithJoins(
//       "itemgroup", [], { itemGroupId: groupId, companyId, delete: 0 }, ["itemGroupId"]
//     );
//     if (groupValid.length === 0) {
//       return errorResponse(res, "Selected group is invalid.");
//     }

//     let finalBarcode = "";
//     if (barcodeType === "generate") {
//       // Agar pehle se generate tha aur value already hai, to same rakho — dobara generate mat karo
//       if (existing[0].barcodeType === "generate" && existing[0].barcode) {
//         finalBarcode = existing[0].barcode;
//       } else {
//         let attempts = 0;
//         do {
//           finalBarcode = await generateBarcodeForCompany(companyId);
//           const clash = await selectWithJoins(
//             "itemmaster", [], { barcode: finalBarcode, companyId, delete: 0 }, ["itemId"]
//           );
//           const clashOther = clash.some((row) => String(row.itemId) !== String(itemId));
//           if (!clashOther) break;
//           attempts++;
//         } while (attempts < 5);
//       }
//     } else {
//       finalBarcode = (barcode || "").trim();
//     }

//     // barcode uniqueness — sirf tab check karo jab barcode non-empty ho
//     if (finalBarcode) {
//       const barcodeExists = await selectWithJoins(
//         "itemmaster", [], { barcode: finalBarcode, companyId, delete: 0 }, ["itemId"]
//       );
//       const clashOther = barcodeExists.some((row) => String(row.itemId) !== String(itemId));
//       if (clashOther) {
//         return errorResponse(res, "This barcode is already in use. Please choose a different one.");
//       }
//     }

//     await updateModelHelper(
//       "itemmaster",
//       {
//         itemCode: itemCode.trim(),
//         itemName: itemName.trim(),
//         shortName: shortName.trim(),
//         hsnCode: hsnCode.trim(),
//         itemLocation: itemLocation || "",
//         itemCategoryId,
//         groupId,
//         unit,
//         taxSlab,
//         openingStock,
//         stockValue,
//         thickness,
//         length,
//         width,
//         weight,
//         stockMapping: Boolean(stockMapping),
//         minQty: stockMapping ? minQty : null,
//         maxQty: stockMapping ? maxQty : null,
//         // purchasePrice,
//         // actualPurchasePrice,
//         // salesPrice,
//         // mrp,
//         barcodeType,
//         barcode: finalBarcode || null, // 👈 blank barcode ko NULL store karo
//         status: status || "active",
//         updated: new Date(),
//       },
//       { itemId, companyId }
//     );

//     return successResponse(res, {}, "Item updated successfully");
//   } catch (error) {
//     if (error?.name === "SequelizeUniqueConstraintError") {
//       return errorResponse(res, "This barcode or item code is already in use.");
//     }
//     return errorResponse(res, "Something Went Wrong", error);
//   }
// };
// ---------------- UPDATE ----------------
const updateItemMaster = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const {
      itemId, itemCode, itemName, shortName, hsnCode, itemLocation,
      itemCategoryId, groupId, subGroupId, unitId, unit, taxSlab, // unit ki jagah unitId
      openingStock, stockValue,
      thickness, length, width, weight,
      stockMapping, minQty, maxQty,
      setChildItems,
      // purchasePrice, actualPurchasePrice, salesPrice, mrp,
      // barcodeType, barcode,   // barcode temporarily disabled
      status,
    } = req.body;

    const existing = await selectWithJoins(
      "itemmaster", [], { itemId, companyId, delete: 0 }, ["itemId"]
    );
    if (existing.length === 0) {
      return requiredmessage(res, "Item not found");
    }

    const codeExists = await selectWithJoins(
      "itemmaster", [], { itemCode: itemCode.trim(), companyId, delete: 0 }, ["itemId"]
    );
    const codeTakenByOther = codeExists.some((row) => String(row.itemId) !== String(itemId));
    if (codeTakenByOther) {
      return errorResponse(res, "Item code already exists. Please enter a different code.");
    }

    const categoryValid = await selectWithJoins(
      "itemcategory", [], { itemCategoryId, companyId, delete: 0 }, ["itemCategoryId"]
    );
    if (categoryValid.length === 0) {
      return errorResponse(res, "Selected item category is invalid.");
    }

    const groupValid = await selectWithJoins(
      "itemgroup", [], { itemGroupId: groupId, companyId, delete: 0 }, ["itemGroupId"]
    );
    if (groupValid.length === 0) {
      return errorResponse(res, "Selected group is invalid.");
    }

    // sub group (agar select kiya ho) company ka ho aur isi group ke under ho
    if (subGroupId) {
      const subValid = await selectWithJoins(
        "subgroup", [], { subGroupId, groupId, companyId, delete: 0 }, ["subGroupId"]
      );
      if (subValid.length === 0) {
        return errorResponse(res, "Selected sub group is invalid.");
      }
    }

    // Static "Set" (unitId null) ya UOM master ka unit
    const isSet =
      String(unitId ?? "").toUpperCase() === "SET" ||
      (!unitId && String(unit || "").trim().toLowerCase() === "set");

    let unitName = "Set";
    let finalUnitId = null;
    if (!isSet) {
      const uomRows = await selectWithJoins(
        "uom", [], { uomId: unitId, companyId, delete: 0 }, ["uomId", "uomName"]
      );
      if (uomRows.length === 0) {
        return errorResponse(res, "Selected unit is invalid.");
      }
      unitName = uomRows[0].uomName;
      finalUnitId = unitId;
    }
    let children = [];
    if (isSet) {
      const result = await validateSetChildren(companyId, setChildItems, itemId);
      if (result.error) return errorResponse(res, result.error);
      children = result.children;
    }
    // ---- Barcode (temporarily disabled) ----
    // (purana commented barcode block yahan jaisa tha waisa hi rakh sakte ho)

    await updateModelHelper(
      "itemmaster",
      {
        itemCode: clean(itemCode),
        itemName: clean(itemName),
        shortName: clean(shortName),
        hsnCode: clean(hsnCode),
        itemLocation: itemLocation || "",
        itemCategoryId,
        groupId,
        subGroupId: subGroupId || null,
        unit: unitName,
        unitId: finalUnitId,
        taxSlab: clean(taxSlab) || "",
        openingStock: Number(openingStock) || 0,
        stockValue: Number(stockValue) || 0,
        thickness: thickness !== undefined && thickness !== "" ? Number(thickness) : null,
        length: length !== undefined && length !== "" ? Number(length) : null,
        width: width !== undefined && width !== "" ? Number(width) : null,
        weight: weight !== undefined && weight !== "" ? Number(weight) : null,
        stockMapping: Boolean(stockMapping),
        minQty: stockMapping ? minQty : null,
        maxQty: stockMapping ? maxQty : null,
        status: status || "active",
        updated: new Date(),
      },
      { itemId, companyId }
    );
    await updateModelHelper(
      "itemsetmapping",
      { delete: 1, updated: new Date() },
      { parentItemId: Number(itemId), companyId }
    );

    // nayi mapping insert
    // nayi mapping insert (Set nahi hai to childIds khali rahega)
    for (const child of children) {
      await saveModel("itemsetmapping", {
        companyId,
        parentItemId: Number(itemId),
        childItemId: child.itemId,
        qty: child.qty,
        status: "active",
        delete: 0,
      });
    }
    return successResponse(res, {}, "Item updated successfully");
  } catch (error) {
    if (error?.name === "SequelizeUniqueConstraintError") {
      return errorResponse(res, "Item code is already in use.");
    }
    return errorResponse(res, "Something Went Wrong", error);
  }
};
// ---------------- DELETE (soft delete) ----------------
const deleteItemMaster = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { itemId } = req.body;

    const existing = await selectWithJoins(
      "itemmaster", [], { itemId, companyId, delete: 0 }, ["itemId"]
    );
    if (existing.length === 0) return requiredmessage(res, "Item not found");

    await updateModelHelper(
      "itemmaster",
      { delete: 1, updated: new Date() },
      { itemId, companyId }
    );

    return successResponse(res, {}, "Item deleted successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- SET MANUAL BARCODE (Barcode Manager se) ----------------
const setItemBarcode = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { itemId, barcode } = req.body;
    const trimmed = (barcode || "").trim();

    const existing = await selectWithJoins(
      "itemmaster", [], { itemId, companyId, delete: 0 }, ["itemId"]
    );
    if (existing.length === 0) return requiredmessage(res, "Item not found");

    if (trimmed) {
      const clash = await selectWithJoins(
        "itemmaster", [], { barcode: trimmed, companyId, delete: 0 }, ["itemId"]
      );
      const clashOther = clash.some((row) => String(row.itemId) !== String(itemId));
      if (clashOther) {
        return errorResponse(res, "This barcode is already in use. Please choose a different one.");
      }
    }

    await updateModelHelper(
      "itemmaster",
      { barcode: trimmed || null, barcodeType: "manual", updated: new Date() },
      { itemId, companyId }
    );

    return successResponse(res, { barcode: trimmed }, "Barcode saved successfully");
  } catch (error) {
    if (error?.name === "SequelizeUniqueConstraintError") {
      return errorResponse(res, "This barcode is already in use.");
    }
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- AUTO GENERATE BARCODE for a single item ----------------
// const autoGenerateItemBarcode = async (req, res) => {
//   try {
//     const companyId = req.companyId;
//     if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

//     const { itemId } = req.body;

//     const existing = await selectWithJoins(
//       "itemmaster", [], { itemId, companyId, delete: 0 }, ["itemId"]
//     );
//     if (existing.length === 0) return requiredmessage(res, "Item not found");

//     let finalBarcode = "";
//     let attempts = 0;
//     do {
//       finalBarcode = await generateBarcodeForCompany(companyId);
//       const clash = await selectWithJoins(
//         "itemmaster", [], { barcode: finalBarcode, companyId, delete: 0 }, ["itemId"]
//       );
//       if (clash.length === 0) break;
//       attempts++;
//     } while (attempts < 5);

//     await updateModelHelper(
//       "itemmaster",
//       { barcode: finalBarcode, barcodeType: "generate", updated: new Date() },
//       { itemId, companyId }
//     );

//     return successResponse(res, { barcode: finalBarcode }, "Barcode generated successfully");
//   } catch (error) {
//     return errorResponse(res, "Something Went Wrong", error);
//   }
// };

// ---------------- BULK AUTO GENERATE (selected rows) ----------------
// const bulkAutoGenerateBarcode = async (req, res) => {
//   try {
//     const companyId = req.companyId;
//     if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

//     const { itemIds } = req.body; // array of numbers
//     if (!Array.isArray(itemIds) || itemIds.length === 0) {
//       return errorResponse(res, "No items selected.");
//     }

//     const results = [];
//     for (const itemId of itemIds) {
//       const existing = await selectWithJoins(
//         "itemmaster", [], { itemId, companyId, delete: 0 }, ["itemId"]
//       );
//       if (existing.length === 0) continue;

//       let finalBarcode = "";
//       let attempts = 0;
//       do {
//         finalBarcode = await generateBarcodeForCompany(companyId);
//         const clash = await selectWithJoins(
//           "itemmaster", [], { barcode: finalBarcode, companyId, delete: 0 }, ["itemId"]
//         );
//         if (clash.length === 0) break;
//         attempts++;
//       } while (attempts < 5);

//       await updateModelHelper(
//         "itemmaster",
//         { barcode: finalBarcode, barcodeType: "generate", updated: new Date() },
//         { itemId, companyId }
//       );

//       results.push({ itemId, barcode: finalBarcode });
//     }

//     return successResponse(res, results, "Barcodes generated successfully");
//   } catch (error) {
//     return errorResponse(res, "Something Went Wrong", error);
//   }
// };

// ---------------- AUTO GENERATE BARCODE for a single item (barcode = item code) ----------------
const autoGenerateItemBarcode = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { itemId } = req.body;

    const existing = await selectWithJoins(
      "itemmaster", [], { itemId, companyId, delete: 0 }, ["itemId", "itemCode"]
    );
    if (existing.length === 0) return requiredmessage(res, "Item not found");

    const finalBarcode = String(existing[0].itemCode || "").trim();
    if (!finalBarcode) return errorResponse(res, "Item code is missing for this item.");

    if (await isBarcodeTaken(companyId, finalBarcode, itemId)) {
      return errorResponse(
        res,
        `Barcode "${finalBarcode}" is already used by another item.`
      );
    }

    await updateModelHelper(
      "itemmaster",
      { barcode: finalBarcode, barcodeType: "generate", updated: new Date() },
      { itemId, companyId }
    );

    return successResponse(res, { barcode: finalBarcode }, "Barcode generated successfully");
  } catch (error) {
    if (error?.name === "SequelizeUniqueConstraintError") {
      return errorResponse(res, "This barcode is already in use.");
    }
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- BULK AUTO GENERATE (selected rows, barcode = item code) ----------------
const bulkAutoGenerateBarcode = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { itemIds } = req.body; // array of numbers
    if (!Array.isArray(itemIds) || itemIds.length === 0) {
      return errorResponse(res, "No items selected.");
    }

    const results = [];
    const skipped = [];

    for (const itemId of itemIds) {
      const existing = await selectWithJoins(
        "itemmaster", [], { itemId, companyId, delete: 0 }, ["itemId", "itemCode"]
      );
      if (existing.length === 0) continue;

      const finalBarcode = String(existing[0].itemCode || "").trim();
      if (!finalBarcode) {
        skipped.push({ itemId, reason: "Item code is missing" });
        continue;
      }

      if (await isBarcodeTaken(companyId, finalBarcode, itemId)) {
        skipped.push({ itemId, reason: `Barcode "${finalBarcode}" already used by another item` });
        continue;
      }

      await updateModelHelper(
        "itemmaster",
        { barcode: finalBarcode, barcodeType: "generate", updated: new Date() },
        { itemId, companyId }
      );

      results.push({ itemId, barcode: finalBarcode });
    }

    if (results.length === 0 && skipped.length > 0) {
      return errorResponse(res, `No barcode generated. ${skipped[0].reason}.`);
    }

    return successResponse(
      res,
      { generated: results, skipped },
      skipped.length > 0
        ? `${results.length} barcode(s) generated, ${skipped.length} skipped.`
        : "Barcodes generated successfully"
    );
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};


// ---------------- VEHICLE ITEMS LIST (for Vehicle Purchase Bill drawer) ----------------
const getVehicleItemList = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const list = await selectWithJoinsV2(
      "itemmaster",
      [
        {
          table: "itemcategory",
          alias: "ic",
          onClause: { 'ic."itemCategoryId"': { "=": 'itemmaster."itemCategoryId"' } },
        },
        {
          table: "itemgroup",
          alias: "ig",
          onClause: { 'ig."itemGroupId"': { "=": 'itemmaster."groupId"' } },
        },
      ],
      {
        'itemmaster."companyId"': companyId,
        'itemmaster."delete"': 0,
      },
      [
        'itemmaster."itemId"',
        'itemmaster."itemCode"',
        'itemmaster."itemName"',
        'itemmaster."hsnCode"',
        'ic."categoryName" AS "categoryName"',
        'ig."groupName" AS "groupName"',

        'itemmaster."unit"',
        'itemmaster."taxSlab"',
        // 'itemmaster."salesPrice"',
        'itemmaster."barcode"',
      ],
      [['itemmaster."itemId"', "DESC"]],
      0,
      0
    );

    return successResponse(res, list, "Vehicle item list fetched successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- ITEM LOOKUP BY BARCODE (for scan input) ----------------
const getItemByBarcode = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { barcode } = req.params;
    if (!barcode) return errorResponse(res, "Barcode is required.");

    const rows = await selectWithJoinsV2(
      "itemmaster",
      [
        {
          table: "itemcategory",
          alias: "ic",
          onClause: { 'ic."itemCategoryId"': { "=": 'itemmaster."itemCategoryId"' } },
        },
        {
          table: "itemgroup",
          alias: "ig",
          onClause: { 'ig."itemGroupId"': { "=": 'itemmaster."groupId"' } },
        },
      ],
      {
        'itemmaster."companyId"': companyId,
        'itemmaster."barcode"': barcode.trim(),
        'itemmaster."delete"': 0,
      },
      [
        'itemmaster."itemId"',
        'itemmaster."itemCode"',
        'itemmaster."itemName"',
        'itemmaster."hsnCode"',
        'ic."categoryName" AS "categoryName"',
        'ig."groupName" AS "groupName"',
        'itemmaster."unit"',
        'itemmaster."taxSlab"',
        // 'itemmaster."salesPrice"',
        'itemmaster."barcode"',
      ],
      [],
      1,
      0
    );

    if (rows.length === 0) {
      return errorResponse(res, "No item found for this barcode.");
    }

    return successResponse(res, rows[0], "Item found successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

const getPurchaseItemList = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const list = await selectWithJoinsV2(
      "itemmaster", [],
      { 'itemmaster."companyId"': companyId, 'itemmaster."delete"': 0 },
      [
        'itemmaster."itemId"', 'itemmaster."itemCode"', 'itemmaster."itemName"',
        'itemmaster."hsnCode"', 'itemmaster."unit"', 'itemmaster."taxSlab"',
        // 'itemmaster."purchasePrice"',
      ],
      [['itemmaster."itemId"', "DESC"]], 0, 0
    );

    return successResponse(res, list, "Item list fetched successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};


const getItemImportTemplateLists = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const categories = await selectWithJoins(
      "itemcategory", [], { companyId, delete: 0 },
      ["itemCategoryId", "categoryName", "itemCodeType"]
    );
    const groups = await selectWithJoins(
      "itemgroup", [], { companyId, delete: 0 }, ["itemGroupId", "groupName", "itemCategoryId"]
    );
    const subGroups = await selectWithJoins(
      "subgroup", [], { companyId, delete: 0 }, ["subGroupId", "subGroupName", "groupId"]
    );
    // Location master (table name: check your location controller)
    const locationRows = await selectWithJoins(
      "location", [], { companyId, delete: 0 }, ["locationId", "locationName"]
    );
    const locations = locationRows
      .map((l) => l.locationName)
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));

    const result = categories
      .map((c) => {
        const list = [];
        groups
          .filter((g) => String(g.itemCategoryId) === String(c.itemCategoryId))
          .sort((a, b) => a.groupName.localeCompare(b.groupName))
          .forEach((g) => {
            list.push(g.groupName); // group
            subGroups
              .filter((s) => String(s.groupId) === String(g.itemGroupId))
              .sort((a, b) => a.subGroupName.localeCompare(b.subGroupName))
              .forEach((s) => list.push(s.subGroupName)); // sub group, plain name
          });

        return {
          name: c.categoryName,
          codeType: String(c.itemCodeType || "").trim().toLowerCase() === "auto" ? "auto" : "manual",
          groups: list,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));

    return successResponse(
      res,
      { categories: result, locations },
      "Template lists fetched successfully"
    );
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};


// ---------------- BULK IMPORT (from Excel) — validate ALL rows first, reject whole file if any error ----------------
// const bulkImportItemMaster = async (req, res) => {
//   try {
//     const companyId = req.companyId;
//     if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

//     const { items, createdBy, createdType } = req.body;

//     const categories = await selectWithJoins(
//       "itemcategory", [], { companyId, delete: 0 }, ["itemCategoryId", "categoryName"]
//     );
//     const groups = await selectWithJoins(
//       "itemgroup", [], { companyId, delete: 0 }, ["itemGroupId", "groupName"]
//     );
//     const categoryMap = new Map(categories.map((c) => [c.categoryName.trim().toLowerCase(), c.itemCategoryId]));
//     const groupMap = new Map(groups.map((g) => [g.groupName.trim().toLowerCase(), g.itemGroupId]));

//     // active + soft-deleted items
//     const existingItems = await selectWithJoins(
//       "itemmaster", [], { companyId }, ["itemId", "itemCode", "barcode", "delete"]
//     );
//     const activeCodes = new Set(
//       existingItems.filter((i) => Number(i.delete) === 0).map((i) => (i.itemCode || "").trim().toLowerCase())
//     );
//     const deletedItemsByCode = new Map(
//       existingItems.filter((i) => Number(i.delete) === 1).map((i) => [(i.itemCode || "").trim().toLowerCase(), i])
//     );
//     const activeBarcodes = new Set(
//       existingItems.filter((i) => Number(i.delete) === 0 && i.barcode).map((i) => i.barcode.trim().toLowerCase())
//     );

//     // ---------------- PASS 1: validate every row, save nothing ----------------
//     const errors = [];
//     const seenCodes = new Set();
//     const seenBarcodes = new Set();
//     const normalizedRows = [];

//     items.forEach((row, i) => {
//       const rowNum = i + 2;
//       const fail = (reason) => errors.push({ row: rowNum, itemCode: clean(row.itemCode), reason });

//       const itemCode = clean(row.itemCode);
//       const itemName = clean(row.itemName);
//       const categoryName = clean(row.categoryName);
//       const groupName = clean(row.groupName);

//       if (!itemCode) return fail("Item Code is required");
//       if (!itemName) return fail("Item Name is required");
//       if (!categoryName) return fail("Item Category is required");
//       if (!groupName) return fail("Group is required");

//       const itemCategoryId = categoryMap.get(categoryName.toLowerCase());
//       if (!itemCategoryId) return fail(`Item Category "${categoryName}" not found`);

//       const groupId = groupMap.get(groupName.toLowerCase());
//       if (!groupId) return fail(`Group "${groupName}" not found`);

//       const stockMapping = isYes(row.stockMapping);
//       const autoGenerate = isYes(row.generateBarcode);

//       // numeric fields (Min/Max only matter when Stock Mapping = Yes)
//       const numericFields = {
//         thickness: "Thickness", length: "Length", width: "Width", weight: "Weight",
//         openingStock: "Opening Stock", stockValue: "Stock Value",
//         ...(stockMapping ? { minQty: "Min Qty", maxQty: "Max Qty" } : {}),
//       };
//       for (const [key, label] of Object.entries(numericFields)) {
//         const v = clean(row[key]);
//         if (v !== "" && isNaN(Number(v))) return fail(`${label} must be a number`);
//       }
//       if (
//         stockMapping &&
//         clean(row.minQty) !== "" && clean(row.maxQty) !== "" &&
//         Number(row.minQty) > Number(row.maxQty)
//       ) {
//         return fail("Min Qty cannot be greater than Max Qty");
//       }

//       // item code
//       const codeKey = itemCode.toLowerCase();
//       if (activeCodes.has(codeKey)) return fail("Item code already exists in database");
//       if (seenCodes.has(codeKey)) return fail("Duplicate item code within the imported file");

//       // barcode: Yes -> generated later (Barcode Number ignored); No/blank -> manual value or null
//       const barcode = autoGenerate ? "" : clean(row.barcode);
//       const barcodeKey = barcode ? barcode.toLowerCase() : null;
//       if (barcodeKey && activeBarcodes.has(barcodeKey)) return fail("Barcode already exists in database");
//       if (barcodeKey && seenBarcodes.has(barcodeKey)) return fail("Duplicate barcode within the imported file");

//       seenCodes.add(codeKey);
//       if (barcodeKey) seenBarcodes.add(barcodeKey);

//       normalizedRows.push({
//         rowNum,
//         itemCode,
//         itemName,
//         shortName: clean(row.shortName) || itemName,
//         hsnCode: clean(row.hsnCode),
//         itemLocation: clean(row.itemLocation),
//         itemCategoryId,
//         groupId,
//         unit: clean(row.unit),
//         taxSlab: clean(row.taxSlab),
//         thickness: clean(row.thickness) || null,
//         length: clean(row.length) || null,
//         width: clean(row.width) || null,
//         weight: clean(row.weight) || null,
//         openingStock: clean(row.openingStock) !== "" ? clean(row.openingStock) : 0,
//         stockValue: clean(row.stockValue) !== "" ? clean(row.stockValue) : 0,
//         stockMapping,
//         minQty: stockMapping ? clean(row.minQty) || null : null,
//         maxQty: stockMapping ? clean(row.maxQty) || null : null,
//         barcode: barcode || null,
//         autoGenerate,
//       });
//     });

//     if (errors.length > 0) {
//       return errorResponse(res, `Import rejected: ${errors.length} row(s) have errors.`, errors);
//     }

//     // ---------------- PASS 2: save ----------------
//     // Rows with a manual barcode are saved first, so auto-generated barcodes
//     // can never collide with a manual ITM000000x from the same file.
//     normalizedRows.sort((a, b) => Number(a.autoGenerate) - Number(b.autoGenerate));

//     const created = [];

//     for (const row of normalizedRows) {
//       const deletedItem = deletedItemsByCode.get(row.itemCode.toLowerCase());

//       const finalBarcode = row.autoGenerate
//         ? await generateBarcodeForCompany(companyId)
//         : row.barcode;

//       const fields = {
//         itemName: row.itemName,
//         shortName: row.shortName,
//         hsnCode: row.hsnCode,
//         itemLocation: row.itemLocation,
//         itemCategoryId: row.itemCategoryId,
//         groupId: row.groupId,
//         unit: row.unit,
//         taxSlab: row.taxSlab,
//         thickness: row.thickness,
//         length: row.length,
//         width: row.width,
//         weight: row.weight,
//         openingStock: row.openingStock,
//         openingStock: row.openingStock || 0,
//         stockValue: row.stockValue || 0,
//         minQty: row.minQty,
//         maxQty: row.maxQty,
//         barcodeType: row.autoGenerate ? "generate" : "manual",
//         barcode: finalBarcode,
//         status: "active",
//       };

//       let savedItem;
//       if (deletedItem) {
//         // restore the soft-deleted record
//         await updateModelHelper(
//           "itemmaster",
//           { ...fields, createdBy, createdType, delete: 0, updated: new Date() },
//           { itemId: deletedItem.itemId, companyId }
//         );
//         savedItem = { itemId: deletedItem.itemId };
//       } else {
//         savedItem = await saveModel("itemmaster", {
//           companyId,
//           itemCode: row.itemCode,
//           ...fields,
//           createdBy,
//           createdType,
//           delete: 0,
//         });
//       }

//       created.push({ row: row.rowNum, itemId: savedItem.itemId, itemCode: row.itemCode });
//     }

//     return successResponse(res, { created }, `${created.length} item(s) imported successfully.`);
//   } catch (error) {
//     if (error?.name === "SequelizeUniqueConstraintError") {
//       return errorResponse(res, "Import failed: a barcode or item code is already in use.");
//     }
//     return errorResponse(res, "Something Went Wrong", error);
//   }
// };

const bulkImportItemMaster = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) {
      return requiredmessage(res, "Unauthorized. Please login again.");
    }

    const { items, createdBy, createdType } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return errorResponse(res, "No items found for import.");
    }

    const categories = await selectWithJoins(
      "itemcategory",
      [],
      { companyId, delete: 0 },
      ["itemCategoryId", "categoryName", "itemCodeType", "prefix", "suffix", "serialNo"]
    );

    const groups = await selectWithJoins(
      "itemgroup",
      [],
      { companyId, delete: 0 },
      ["itemGroupId", "groupName", "itemCategoryId"]
    );

    const subGroups = await selectWithJoins(
      "subgroup",
      [],
      { companyId, delete: 0 },
      ["subGroupId", "subGroupName", "groupId"]
    );

    const locationRows = await selectWithJoins(
      "location",
      [],
      { companyId, delete: 0 },
      ["locationId", "locationName"]
    );

    const locationMap = new Map(
      locationRows.map((l) => [
        String(l.locationName).trim().toLowerCase(),
        l.locationId,
      ])
    );
    const uomRows = await selectWithJoins(
      "uom",
      [],
      { companyId, delete: 0 },
      ["uomId", "uomName"]
    );

    const uomMap = new Map(
      uomRows.map((u) => [
        String(u.uomName || "").trim().toLowerCase(),
        u.uomId,
      ])
    );
    // ---------------- CATEGORY MAP ----------------

    const categoryInfoMap = new Map(
      categories.map((c) => [
        c.categoryName.trim().toLowerCase(),
        {
          itemCategoryId: c.itemCategoryId,
          itemCodeType: c.itemCodeType,
          prefix: c.prefix,
          suffix: c.suffix,
          serialNo: c.serialNo,
        },
      ])
    );

    // ---------------- GROUP + SUBGROUP MAP ----------------

    const groupMap = new Map();

    const addEntry = (key, entry) => {
      groupMap.set(
        key,
        groupMap.has(key) ? { ambiguous: true } : entry
      );
    };

    groups.forEach((g) => {
      addEntry(
        `${g.itemCategoryId}|${g.groupName.trim().toLowerCase()}`,
        {
          groupId: g.itemGroupId,
          subGroupId: null,
        }
      );
    });

    subGroups.forEach((s) => {
      const parent = groups.find(
        (g) => String(g.itemGroupId) === String(s.groupId)
      );

      if (!parent) return;

      addEntry(
        `${parent.itemCategoryId}|${s.subGroupName.trim().toLowerCase()}`,
        {
          groupId: parent.itemGroupId,
          subGroupId: s.subGroupId,
        }
      );
    });

    // ---------------- EXISTING ITEMS ----------------

    const existingItems = await selectWithJoins(
      "itemmaster",
      [],
      { companyId },
      [
        "itemId",
        "itemCode",
        "barcode",
        "itemName",
        "delete",
      ]
    );

    // Active item codes
    const activeCodes = new Set(
      existingItems
        .filter((i) => Number(i.delete) === 0)
        .map((i) => String(i.itemCode || "").trim().toLowerCase())
        .filter(Boolean)
    );

    // Deleted items for restore
    const deletedItemsByCode = new Map(
      existingItems
        .filter((i) => Number(i.delete) === 1)
        .map((i) => [
          String(i.itemCode || "").trim().toLowerCase(),
          i,
        ])
    );

    // Barcode owner (active + deleted)
    const barcodeOwner = new Map(
      existingItems
        .filter((i) => i.barcode)
        .map((i) => [
          String(i.barcode).trim().toLowerCase(),
          i.itemId,
        ])
    );

    // Active Item Names
    const activeItemNames = new Set(
      existingItems
        .filter((i) => Number(i.delete) === 0)
        .map((i) => String(i.itemName || "").trim().toLowerCase())
        .filter(Boolean)
    );

    // ---------------- PASS 1: VALIDATION ----------------

    const errors = [];

    const seenCodes = new Set();
    const seenItemNames = new Set();

    const normalizedRows = [];

    items.forEach((row, i) => {
      const rowNum = i + 2;

      const fail = (reason) =>
        errors.push({
          row: rowNum,
          itemCode: clean(row.itemCode),
          reason,
        });

      const itemCode = clean(row.itemCode);
      const itemName = clean(row.itemName);
      const categoryName = clean(row.categoryName);
      const groupName = clean(row.groupName);

      // Required fields
      if (!itemName) return fail("Item Name is required");

      if (!categoryName) return fail("Item Category is required");

      if (!groupName) return fail("Group is required");

      // ---------------- CATEGORY VALIDATION ----------------

      const category = categoryInfoMap.get(categoryName.toLowerCase());

      if (!category) {
        return fail(`Item Category "${categoryName}" not found`);
      }

      const itemCategoryId = category.itemCategoryId;

      // ---------------- GROUP VALIDATION ----------------

      const groupEntry = groupMap.get(
        `${itemCategoryId}|${groupName.toLowerCase()}`
      );

      if (!groupEntry) {
        return fail(
          `Group "${groupName}" not found in category "${categoryName}"`
        );
      }

      if (groupEntry.ambiguous) {
        return fail(
          `"${groupName}" matches more than one group or sub group in category "${categoryName}". Rename one of them.`
        );
      }

      const { groupId, subGroupId } = groupEntry;

      // ---------------- LOCATION VALIDATION ----------------

      const locationName = clean(row.itemLocation);

      if (!locationName) {
        return fail("Item Location is required");
      }

      const locationId = locationMap.get(locationName.toLowerCase());

      if (!locationId) {
        return fail(`Item Location "${locationName}" not found`);
      }

      // ---------------- UNIT + TAX VALIDATION ----------------

      if (!clean(row.unit)) {
        return fail("Unit / UOM is required");
      }

      if (!clean(row.taxSlab)) {
        return fail("Tax Slab is required");
      }

      // ---------------- ITEM CODE TYPE VALIDATION ----------------

      const autoCode =
        String(category.itemCodeType || "").trim().toLowerCase() === "auto";

      if (autoCode && itemCode) {
        return fail(
          `Category "${categoryName}" uses an auto item code. Leave Item Code blank.`
        );
      }

      if (!autoCode && !itemCode) {
        return fail(
          "Item Code is required for this category (manual code)"
        );
      }

      // ---------------- BASIC VALIDATION ----------------

      if (itemName.length > 150) {
        return fail("Item Name must not exceed 150 characters");
      }

      if ((clean(row.shortName) || itemName).length > 50) {
        return fail("Short Name must not exceed 50 characters");
      }

      const hsnCode = clean(row.hsnCode);

      if (!/^\d{4,24}$/.test(hsnCode)) {
        return fail("HSN Code must be 4 to 24 digits");
      }

      if (!autoCode && (itemCode.length < 2 || itemCode.length > 30)) {
        return fail("Item Code must be between 2 and 30 characters");
      }

      // ==================================================
      // ITEM NAME DUPLICATE VALIDATION
      // ==================================================

      const itemNameKey = itemName.toLowerCase();

      if (activeItemNames.has(itemNameKey)) {
        return fail(
          `Item Name "${itemName}" already exists in database`
        );
      }

      if (seenItemNames.has(itemNameKey)) {
        return fail(
          `Duplicate Item Name "${itemName}" within the imported file`
        );
      }

      // ---------------- STOCK MAPPING ----------------

      const stockMapping = isYes(row.stockMapping);

      const numericFields = {
        thickness: "Thickness",
        length: "Length",
        width: "Width",
        weight: "Weight",
        openingStock: "Opening Stock",
        stockValue: "Stock Value",
        ...(stockMapping
          ? {
            minQty: "Min Qty",
            maxQty: "Max Qty",
          }
          : {}),
      };

      for (const [key, label] of Object.entries(numericFields)) {
        const v = clean(row[key]);

        if (v !== "" && isNaN(Number(v))) {
          return fail(`${label} must be a number`);
        }

        if (v !== "" && Number(v) < 0) {
          return fail(`${label} cannot be negative`);
        }
      }

      if (
        stockMapping &&
        clean(row.minQty) !== "" &&
        clean(row.maxQty) !== "" &&
        Number(row.minQty) > Number(row.maxQty)
      ) {
        return fail("Min Qty cannot be greater than Max Qty");
      }

      // ==================================================
      // ITEM CODE + BARCODE DUPLICATE VALIDATION
      // ==================================================

      if (!autoCode) {
        const codeKey = itemCode.toLowerCase();

        if (activeCodes.has(codeKey)) {
          return fail("Item code already exists in database");
        }

        if (seenCodes.has(codeKey)) {
          return fail("Duplicate item code within the imported file");
        }

        // Barcode = Item Code
        const sameCodeDeleted = deletedItemsByCode.get(codeKey);

        const owner = barcodeOwner.get(codeKey);

        if (
          owner !== undefined &&
          (!sameCodeDeleted ||
            String(owner) !== String(sameCodeDeleted.itemId))
        ) {
          return fail(
            `Barcode "${itemCode}" is already used by another item`
          );
        }

        seenCodes.add(codeKey);
      }

      // Add duplicate tracking only after successful row validation
      seenItemNames.add(itemNameKey);

      // ---------------- NORMALIZED ROW ----------------

      normalizedRows.push({
        rowNum,
        itemCode,
        autoCode,
        category,

        itemName,
        shortName: clean(row.shortName) || itemName,
        hsnCode,

        itemLocation: String(locationId),

        itemCategoryId,
        groupId,
        subGroupId,

        unit: clean(row.unit),
        unitId:
          clean(row.unit).trim().toLowerCase() === "set"
            ? null
            : uomMap.get(clean(row.unit).trim().toLowerCase()) || null,
        taxSlab: clean(row.taxSlab),

        thickness: clean(row.thickness) || null,
        length: clean(row.length) || null,
        width: clean(row.width) || null,
        weight: clean(row.weight) || null,

        openingStock:
          clean(row.openingStock) !== ""
            ? clean(row.openingStock)
            : 0,

        stockValue:
          clean(row.stockValue) !== ""
            ? clean(row.stockValue)
            : 0,

        stockMapping,

        minQty: stockMapping ? clean(row.minQty) || null : null,
        maxQty: stockMapping ? clean(row.maxQty) || null : null,
      });
    });

    // ---------------- STOP IMPORT IF ERRORS ----------------

    if (errors.length > 0) {
      const errorMessage = errors
        .map((err) => `Row ${err.row}: ${err.reason}`)
        .join("\n");

      return errorResponse(
        res,
        errorMessage,
        errors
      );
    }

    // ==================================================
    // PASS 2: SAVE ITEMS
    // ==================================================

    // Manual codes first, then auto-generated codes
    normalizedRows.sort(
      (a, b) => Number(a.autoCode) - Number(b.autoCode)
    );

    const created = [];

    for (const row of normalizedRows) {
      const finalItemCode = row.autoCode
        ? await generateNextItemCode(companyId, row.category)
        : row.itemCode;

      const deletedItem = deletedItemsByCode.get(
        finalItemCode.toLowerCase()
      );

      const fields = {
        itemName: row.itemName,
        shortName: row.shortName,
        hsnCode: row.hsnCode,

        itemLocation: row.itemLocation,

        itemCategoryId: row.itemCategoryId,
        groupId: row.groupId,
        subGroupId: row.subGroupId,

        unit: row.unit,
        unitId: row.unitId,
        taxSlab: row.taxSlab,

        thickness: row.thickness,
        length: row.length,
        width: row.width,
        weight: row.weight,

        openingStock: row.openingStock || 0,
        stockValue: row.stockValue || 0,

        stockMapping: row.stockMapping,
        minQty: row.minQty,
        maxQty: row.maxQty,

        // Barcode = Item Code
        barcodeType: "generate",
        barcode: finalItemCode,

        status: "active",
      };

      let savedItem;

      if (deletedItem) {
        // Restore soft-deleted item
        await updateModelHelper(
          "itemmaster",
          {
            ...fields,
            createdBy,
            createdType,
            delete: 0,
            updated: new Date(),
          },
          {
            itemId: deletedItem.itemId,
            companyId,
          }
        );

        savedItem = {
          itemId: deletedItem.itemId,
        };
      } else {
        savedItem = await saveModel("itemmaster", {
          companyId,
          itemCode: finalItemCode,
          ...fields,
          createdBy,
          createdType,
          delete: 0,
        });
      }

      created.push({
        row: row.rowNum,
        itemId: savedItem.itemId,
        itemCode: finalItemCode,
      });
    }

    return successResponse(
      res,
      { created },
      `${created.length} item(s) imported successfully.`
    );

  } catch (error) {
    console.error("bulkImportItemMaster error:", error);

    if (error?.name === "SequelizeUniqueConstraintError") {
      return errorResponse(
        res,
        "Import failed: a barcode, item code, or unique field is already in use."
      );
    }

    return errorResponse(res, "Something Went Wrong", error);
  }
};

const getFinishedGoodsItemList = async (req, res) => {
  try {
    const companyId = req.companyId;

    if (!companyId) {
      return errorResponse(res, "Company not found.", 401);
    }

    const categoryRows = await selectWithJoins(
      "itemcategory",
      [],
      { companyId, categoryName: "Finished Goods", delete: 0 },
      ["itemCategoryId", "categoryName"]
    );

    if (!categoryRows || categoryRows.length === 0) {
      return successResponse(res, [], "Finished Goods category not found.");
    }

    const itemCategoryId = categoryRows[0].itemCategoryId;

    const items = await selectWithJoins(
      "itemmaster",
      [],
      { companyId, itemCategoryId, delete: 0 },
      ["itemId", "itemCode", "itemName", "shortName", "unit", "status"]
    );

    // Enquiry ke liye: sirf wahi items jinka BOM bana ho aur Active ho
    if (req.query.withBom === "1") {
      const { Op, fn, col, where } = db.Sequelize;

      const activeBoms = await Bom.findAll({
        where: {
          companyId,
          delete: 0,
          [Op.and]: [where(fn("LOWER", col("status")), "active")],
        },
        attributes: ["finishedGoodsItemId", "bomCode"],
        raw: true,
      });

      // 1) jin BOM mein item ka link bhara hai
      const activeIds = new Set(
        activeBoms
          .map((b) => Number(b.finishedGoodsItemId))
          .filter(Boolean)
      );

      // 2) jin BOM mein link NULL hai, unhe bomCode == itemCode se pakdo
      const activeCodes = new Set(
        activeBoms
          .filter((b) => !b.finishedGoodsItemId && b.bomCode)
          .map((b) => String(b.bomCode).trim().toLowerCase())
      );

      const filtered = (items || []).filter(
        (it) =>
          activeIds.has(Number(it.itemId)) ||
          activeCodes.has(String(it.itemCode || "").trim().toLowerCase())
      );

      return successResponse(
        res,
        filtered,
        "Finished Goods items with active BOM fetched successfully."
      );
    }

    // BOM form ka "Select Finished Goods" dropdown: saare Finished Goods
    return successResponse(res, items || [], "Finished Goods items fetched successfully.");
  } catch (error) {
    console.error("getFinishedGoodsItemList error:", error);
    return errorResponse(res, error.message || "Failed to fetch Finished Goods items.", 500);
  }
};
// ---------------- ASSET ITEMS LIST (category = Asset) ----------------
const getAssetItemList = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    // "Asset" category (case / spacing insensitive)
    const categories = await selectWithJoins(
      "itemcategory",
      [],
      { companyId, delete: 0 },
      ["itemCategoryId", "categoryName"]
    );

    const assetCategory = (categories || []).find(
      (c) =>
        String(c.categoryName || "").trim().replace(/\s+/g, " ").toLowerCase() === "asset"
    );

    if (!assetCategory) {
      return successResponse(res, [], "Asset category not found.");
    }

    const items = await selectWithJoins(
      "itemmaster",
      [],
      { companyId, itemCategoryId: assetCategory.itemCategoryId, delete: 0, status: "active" },
      ["itemId", "itemCode", "itemName", "shortName", "unit", "status"],
      [["itemName", "ASC"]]
    );

    const data = (items || []).map((row) => (row.toJSON ? row.toJSON() : row));

    return successResponse(res, data, "Asset items fetched successfully.");
  } catch (error) {
    console.error("getAssetItemList error:", error);
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// itemmaster controller me add karo
const getSetItemsList = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { excludeItemId } = req.query;

    const rows = await selectWithJoinsV2(
      "itemmaster", [],
      {
        'itemmaster."companyId"': companyId,
        'itemmaster."delete"': 0,
      },
      [
        'itemmaster."itemId"',
        'itemmaster."itemCode"',
        'itemmaster."itemName"',
        'itemmaster."unit"',
      ],
      [['itemmaster."itemId"', "DESC"]],
      0,
      0
    );

    const filtered = excludeItemId
      ? rows.filter((r) => String(r.itemId) !== String(excludeItemId))
      : rows;

    return successResponse(res, filtered, "Set items fetched successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};
// Set ke child items qty aur dimensions ke saath (BOM drawer)
const getSetChildren = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const mappings = await selectWithJoins(
      "itemsetmapping", [],
      { parentItemId: req.params.itemId, companyId, delete: 0 },
      ["childItemId", "qty"]
    );
    if (mappings.length === 0) return successResponse(res, [], "No set items found");

    const items = await selectWithJoins(
      "itemmaster", [],
      { companyId, delete: 0, itemId: mappings.map((m) => m.childItemId) },
      ["itemId", "itemCode", "itemName", "unit", "thickness", "length", "width", "weight"]
    );
    const itemMap = new Map(items.map((i) => [String(i.itemId), i]));

    const data = mappings.flatMap((m) => {
      const i = itemMap.get(String(m.childItemId));
      if (!i) return [];
      return [{
        itemId: i.itemId,
        itemCode: i.itemCode,
        itemName: i.itemName,
        unit: i.unit,
        qty: Number(m.qty) || 1,
        thickness: Number(i.thickness) || 0,
        length: Number(i.length) || 0,
        width: Number(i.width) || 0,
        unitWeight: Number(i.weight) || 0,
      }];
    });

    return successResponse(res, data, "Set items fetched successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};
module.exports = {
  getSetItemsList,
  getSetChildren,
  getNextBarcode,
  getNextItemCode,
  createItemMaster,
  getItemMasterList,
  getItemMasterById,
  updateItemMaster,
  deleteItemMaster,
  setItemBarcode,
  autoGenerateItemBarcode,
  bulkAutoGenerateBarcode,
  getVehicleItemList,
  getItemByBarcode,
  getPurchaseItemList,
  getItemImportTemplateLists,
  bulkImportItemMaster,
  getFinishedGoodsItemList,
  getAssetItemList
};