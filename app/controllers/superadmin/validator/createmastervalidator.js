const Joi = require("joi");

// ---------------- CREATE ----------------

const createCreateMaster = Joi.object().keys({
  type: Joi.string().trim().required().messages({
    "string.empty": "Type is required",
    "any.required": "Type is required",
  }),

  description: Joi.string().trim().required().messages({
    "string.empty": "Description is required",
    "any.required": "Description is required",
  }),

  // Actual Item hidden
  // actualItem: Joi.array()
  //   .items(
  //     Joi.object({
  //       id: Joi.string().trim().required().messages({
  //         "string.empty": "Actual item id is required",
  //         "any.required": "Actual item id is required",
  //       }),
  //
  //       name: Joi.string().trim().required().messages({
  //         "string.empty": "Actual item name is required",
  //         "any.required": "Actual item name is required",
  //       }),
  //
  //       weight: Joi.number().allow(null, "").min(0).messages({
  //         "number.base": "Actual item weight must be a number",
  //       }),
  //     }),
  //   )
  //
  //   .min(1)
  //   .required()
  //   .messages({
  //     "array.base": "Actual item must be an array",
  //     "array.min": "At least one actual item is required",
  //     "any.required": "Actual item is required",
  //   }),

  // Frontend abhi bhi actualItem: [] bhej raha hai, isliye optional allow rakha
  // (Joi unknown key reject karta hai). Frontend se hata do to ye line bhi hata sakte ho.
  actualItem: Joi.array().items(Joi.any()).allow(null).optional(),

  code: Joi.string().trim().required().messages({
    "string.empty": "Code is required",
    "any.required": "Code is required",
  }),

  // Weight optional hai, 0 / khali / null allowed
  totalWeight: Joi.number().min(0).allow(null, "").optional().messages({
    "number.base": "Weight must be a valid number",
    "number.min": "Weight cannot be negative",
  }),

  status: Joi.string().valid("active", "inactive").required().messages({
    "any.only": "Status must be either active or inactive",
    "string.empty": "Status is required",
    "any.required": "Status is required",
  }),
});

// ---------------- UPDATE ----------------

const updateCreateMaster = Joi.object().keys({
  createMasterId: Joi.number().required().messages({
    "number.base": "Create master id is required",
    "any.required": "Create master id is required",
  }),

  type: Joi.string().trim().required().messages({
    "string.empty": "Type is required",
    "any.required": "Type is required",
  }),

  description: Joi.string().trim().required().messages({
    "string.empty": "Description is required",
    "any.required": "Description is required",
  }),

  // Actual Item hidden
  // actualItem: Joi.array()
  //   .items(
  //     Joi.object({
  //       id: Joi.string().trim().required().messages({
  //         "string.empty": "Actual item id is required",
  //         "any.required": "Actual item id is required",
  //       }),
  //       name: Joi.string().trim().required().messages({
  //         "string.empty": "Actual item name is required",
  //         "any.required": "Actual item name is required",
  //       }),
  //       weight: Joi.number().allow(null, "").min(0).messages({
  //         "number.base": "Actual item weight must be a number",
  //       }),
  //     }),
  //   )
  //   .min(1)
  //   .required()
  //   .messages({
  //     "array.base": "Actual item must be an array",
  //     "array.min": "At least one actual item is required",
  //     "any.required": "Actual item is required",
  //   }),

  // Frontend abhi bhi actualItem: [] bhej raha hai, isliye optional allow rakha
  actualItem: Joi.array().items(Joi.any()).allow(null).optional(),

  code: Joi.string().trim().required().messages({
    "string.empty": "Code is required",
    "any.required": "Code is required",
  }),

  // Weight optional hai, 0 / khali / null allowed
  totalWeight: Joi.number().min(0).allow(null, "").optional().messages({
    "number.base": "Weight must be a valid number",
    "number.min": "Weight cannot be negative",
  }),

  status: Joi.string().valid("active", "inactive").required().messages({
    "any.only": "Status must be either active or inactive",
    "string.empty": "Status is required",
    "any.required": "Status is required",
  }),
});

// ---------------- DELETE ----------------

const deleteCreateMaster = Joi.object().keys({
  createMasterId: Joi.number().required().messages({
    "number.base": "Create master id is required",
    "any.required": "Create master id is required",
  }),
});

module.exports = {
  createCreateMaster,
  updateCreateMaster,
  deleteCreateMaster,
};