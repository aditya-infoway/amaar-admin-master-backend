const Joi = require("joi");

const base = {
  labourCode: Joi.string().trim().required().messages({
    "any.required": "Labour Code is required",
    "string.empty": "Labour Code is required",
  }),
  labourName: Joi.string().trim().required().messages({
    "any.required": "Labour Name is required",
    "string.empty": "Labour Name is required",
  }),
  hsnCode: Joi.string().trim().pattern(/^\d{4}(\d{2})?(\d{2})?$/).required().messages({
  "any.required": "HSN Code is required",
  "string.empty": "HSN Code is required",
  "string.pattern.base": "HSN Code must be 4, 6 or 8 digits",
}),
  labourCategory: Joi.string().required().messages({ "any.required": "Labour category is required" }),
  department: Joi.string().required().messages({ "any.required": "Department is required" }),
  vehicleTypes: Joi.string().required().messages({
    "any.required": "Select at least one vehicle type",
    "string.empty": "Select at least one vehicle type",
  }),
  labourUnit: Joi.string().required().messages({ "any.required": "Labour unit is required" }),
  rateType: Joi.string().required().messages({ "any.required": "Rate type is required" }),
  labourCharge: Joi.number().min(0).required().messages({
  "any.required": "Labour Charge is required",
  "number.base": "Labour Charge must be a number",
  "number.min": "Labour Charge must be 0 or more",
}),
  taxPercent: Joi.number().min(0).required().messages({ "any.required": "Tax is required" }),
  status: Joi.string().required().messages({ "any.required": "Status is required" }),
  labourId: Joi.string().allow("", null), // frontend preview, backend ignore karega
};

const createLabourCode = Joi.object().keys({
  ...base,
  financialYearId: Joi.number().required().messages({
    "any.required": "Financial Year Id is required",
  }),
  createdBy: Joi.number().allow(null, ""),
  createdType: Joi.string().trim().allow(null, ""),
});

const updateLabourCode = Joi.object().keys({
  ...base,
  labourCodeId: Joi.number().required().messages({
    "any.required": "Labour code id is required",
  }),
});

const toggleLabourCodeStatus = Joi.object().keys({
  labourCodeId: Joi.number().required().messages({
    "any.required": "Labour code id is required",
    "number.base": "Labour code id is required",
  }),
  status: Joi.string().valid("active", "inactive").required().messages({
    "any.only": "Status must be either active or inactive",
    "string.empty": "Status is required",
  }),
});

module.exports = {
  createLabourCode,
  updateLabourCode,
  toggleLabourCodeStatus, // 👈 add
};