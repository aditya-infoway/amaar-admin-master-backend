const Joi = require("joi");

// Set mode check — unitId "SET" ho ya unit "set"
const isSetMode = Joi.when("unitId", {
  is: "SET",
  then: true,
  otherwise: Joi.when("unit", {
    is: Joi.string().trim().valid("Set", "set", "SET"),
    then: true,
    otherwise: false,
  }),
});

const baseSchema = {
  itemCode: Joi.string().trim().required().min(2).max(30).messages({
    "string.empty": "Item Code is required",
    "string.min": "Item Code must be at least 2 characters",
    "string.max": "Item Code must not exceed 30 characters",
  }),
  itemName: Joi.string().trim().required().max(150).messages({
    "string.empty": "Item Name is required",
    "string.max": "Item Name must not exceed 150 characters",
  }),

  // Set mode me bhi required (ye field dikhta hai)
  shortName: Joi.string().trim().required().max(50).messages({
    "string.empty": "Short Name is required",
    "string.max": "Short Name must not exceed 50 characters",
  }),

  // Set mode me bhi required (ye field dikhta hai)
  hsnCode: Joi.string().trim().required().pattern(/^\d{4,24}$/).messages({
    "string.empty": "HSN Code is required",
    "string.pattern.base": "HSN Code must be 4 to 24 digits",
  }),

  itemLocation: Joi.string().trim().allow("", null),

  itemCategoryId: Joi.number().required().messages({
    "any.required": "Item Category is required",
    "number.base": "Item Category is required",
  }),
  groupId: Joi.number().required().messages({
    "any.required": "Group is required",
    "number.base": "Group is required",
  }),
  subGroupId: Joi.number().allow(null, ""),

  unitId: Joi.alternatives()
    .try(Joi.number().integer(), Joi.string().valid("SET"))
    .allow(null, "")
    .optional(),
  unit: Joi.string().allow(null, "").optional(),

  // Set mode me required (min 1), Normal me empty allowed
  setChildItems: Joi.when("unitId", {
    is: "SET",
    then: Joi.array()
      .items(
        Joi.object({
          itemId: Joi.number().integer().required(),
          qty: Joi.number().greater(0).required().messages({
            "number.greater": "Set item qty must be greater than 0",
          }),
        })
      )
      .min(1)
      .required()
      .messages({
        "array.min": "Please add at least one set item",
        "any.required": "Please add at least one set item",
      }),
    otherwise: Joi.array()
      .items(
        Joi.object({
          itemId: Joi.number().integer().required(),
          qty: Joi.number().greater(0).required(),
        })
      )
      .default([]),
  }),

  // 👇 Ye fields Set mode me hide hain, isliye sirf Normal me required
  taxSlab: Joi.when("unitId", {
    is: "SET",
    then: Joi.string().trim().allow("", null),
    otherwise: Joi.string().trim().required().messages({
      "string.empty": "Tax Slab is required",
    }),
  }),

  openingStock: Joi.when("unitId", {
    is: "SET",
    then: Joi.number().allow(null, "").min(0),
    otherwise: Joi.number().required().min(0).messages({
      "any.required": "Opening Stock is required",
      "number.base": "Opening Stock must be a number",
      "number.min": "Opening Stock cannot be negative",
    }),
  }),

  stockValue: Joi.when("unitId", {
    is: "SET",
    then: Joi.number().allow(null, "").min(0),
    otherwise: Joi.number().required().min(0).messages({
      "any.required": "Stock Value is required",
      "number.base": "Stock Value must be a number",
      "number.min": "Stock Value cannot be negative",
    }),
  }),

  thickness: Joi.number().allow(null, "").min(0).messages({
    "number.base": "Thickness must be a number",
    "number.min": "Thickness cannot be negative",
  }),
  length: Joi.number().allow(null, "").min(0).messages({
    "number.base": "Length must be a number",
    "number.min": "Length cannot be negative",
  }),
  width: Joi.number().allow(null, "").min(0).messages({
    "number.base": "Width must be a number",
    "number.min": "Width cannot be negative",
  }),
  weight: Joi.number().allow(null, "").min(0).messages({
    "number.base": "Weight must be a number",
    "number.min": "Weight cannot be negative",
  }),

  stockMapping: Joi.boolean().default(false),
  minQty: Joi.when("stockMapping", {
    is: true,
    then: Joi.number().required().min(0).messages({
      "any.required": "Min Qty is required",
      "number.base": "Min Qty is required",
    }),
    otherwise: Joi.number().allow(null, ""),
  }),
  maxQty: Joi.when("stockMapping", {
    is: true,
    then: Joi.number().required().min(0).messages({
      "any.required": "Max Qty is required",
      "number.base": "Max Qty is required",
    }),
    otherwise: Joi.number().allow(null, ""),
  }),

  status: Joi.string().valid("active", "inactive").default("active"),
  createdBy: Joi.number().allow(null, ""),
  createdType: Joi.string().trim().allow(null, ""),
};

const createItemMaster = Joi.object().keys(baseSchema);

const updateItemMaster = Joi.object().keys({
  ...baseSchema,
  itemId: Joi.number().required().messages({
    "any.required": "Item id is required",
  }),
});

const deleteItemMaster = Joi.object().keys({
  itemId: Joi.number().required().messages({
    "any.required": "Item id is required",
  }),
});

const setItemBarcode = Joi.object().keys({
  itemId: Joi.number().required(),
  barcode: Joi.string().trim().allow("", null).max(30)
    .pattern(/^[A-Za-z0-9-]*$/)
    .messages({
      "string.max": "Barcode must not exceed 30 characters",
      "string.pattern.base": "Barcode can only contain letters, numbers, and hyphens",
    }),
});

const autoGenerateItemBarcode = Joi.object().keys({
  itemId: Joi.number().required(),
});

const bulkAutoGenerateBarcode = Joi.object().keys({
  itemIds: Joi.array().items(Joi.number()).min(1).required(),
});


const textOrNumber = Joi.alternatives().try(Joi.string().trim(), Joi.number()).allow("", null);
const optionalNumber = Joi.alternatives().try(Joi.number(), Joi.string().trim()).allow("", null);

// const bulkImportItemMaster = Joi.object().keys({
//   items: Joi.array()
//     .items(
//       Joi.object().keys({
//         // Auto category me blank rehta hai, manual category me controller required check karta hai
//         itemCode: textOrNumber,
//         itemName: Joi.string().trim().required(),
//         categoryName: Joi.string().trim().required(),
//         groupName: Joi.string().trim().required(),
//         shortName: textOrNumber,
//         hsnCode: textOrNumber,
//         itemLocation: textOrNumber,
//         unit: textOrNumber,
//         taxSlab: textOrNumber,
//         thickness: optionalNumber,
//         length: optionalNumber,
//         width: optionalNumber,
//         weight: optionalNumber,
//         openingStock: optionalNumber,
//         stockValue: optionalNumber,
//         minQty: optionalNumber,
//         maxQty: optionalNumber,
//         stockMapping: textOrNumber,
//         generateBarcode: Joi.alternatives().try(Joi.boolean(), Joi.number(), Joi.string()).allow("", null),
//         barcode: textOrNumber,
//       })
//     )
//     .min(1)
//     .required()
//     .messages({
//       "array.min": "No items to import.",
//       "any.required": "Items array is required.",
//     }),
// });



const bulkImportItemMaster = Joi.object().keys({
  createdBy: Joi.number().allow(null, ""),
  createdType: Joi.string().trim().allow(null, ""),
  items: Joi.array()
    .items(
      Joi.object().keys({
        // Excel ka Code Type sirf dikhane ke liye hai, backend category se type nikalta hai
        codeType: Joi.any().strip(),
        // Barcode ab item code hi hai, purane columns ignore
        generateBarcode: Joi.any().strip(),
        barcode: Joi.any().strip(),
        // Auto category me blank rehta hai, manual me controller required check karta hai
        itemCode: textOrNumber,
        itemName: Joi.string().trim().required().messages({
          "string.empty": "Item Name is required",
          "any.required": "Item Name is required",
        }),
        categoryName: Joi.string().trim().required().messages({
          "string.empty": "Category Name is required",
          "any.required": "Category Name is required",
        }),
        groupName: Joi.string().trim().required(),
        shortName: textOrNumber,
        hsnCode: Joi.alternatives()
          .try(Joi.string().trim(), Joi.number())
          .required()
          .messages({
            "any.required": "HSN Code is required",
            "string.empty": "HSN Code is required",
          }),
        itemLocation: textOrNumber,
        unit: textOrNumber,
        taxSlab: textOrNumber,
        thickness: optionalNumber,
        length: optionalNumber,
        width: optionalNumber,
        weight: optionalNumber,
        openingStock: optionalNumber,
        stockValue: optionalNumber,
        minQty: optionalNumber,
        maxQty: optionalNumber,
        stockMapping: textOrNumber,
      })
    )
    .min(1)
    .required()
    .messages({
      "array.min": "No items to import.",
      "any.required": "Items array is required.",
    }),
});
module.exports = {
  createItemMaster,
  updateItemMaster,
  deleteItemMaster,
  setItemBarcode,
  autoGenerateItemBarcode,
  bulkAutoGenerateBarcode,
  bulkImportItemMaster,
};