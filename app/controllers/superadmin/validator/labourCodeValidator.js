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
  labourCategory: Joi.string().required().messages({ "any.required": "Labour category is required" }),
  department: Joi.string().required().messages({ "any.required": "Department is required" }),
  vehicleTypes: Joi.string().required().messages({
    "any.required": "Select at least one vehicle type",
    "string.empty": "Select at least one vehicle type",
  }),
  labourUnit: Joi.string().required().messages({ "any.required": "Labour unit is required" }),
  rateType: Joi.string().required().messages({ "any.required": "Rate type is required" }),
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

module.exports = { createLabourCode, updateLabourCode };