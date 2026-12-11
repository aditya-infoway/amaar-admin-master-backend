const Joi = require("joi");

const labourLine = Joi.object().keys({
  labourCodeId: Joi.number().required().messages({
    "any.required": "Labour is required",
  }),
  qty: Joi.number().greater(0).required().messages({
    "any.required": "Qty is required",
    "number.greater": "Qty must be greater than 0",
  }),
  rate: Joi.number().greater(0).required().messages({
    "any.required": "Rate is required",
    "number.greater": "Rate must be greater than 0",
  }),
  // taxPercent / amount / total frontend ke hain, backend khud dobara calculate karega
  taxPercent: Joi.number().allow(null, ""),
  amount: Joi.number().allow(null, ""),
  total: Joi.number().allow(null, ""),
});

const createPartsIssueLabour = Joi.object().keys({
  jobCardId: Joi.number().required().messages({
    "any.required": "Job Card is required",
  }),
  financialYearId: Joi.number().required().messages({
    "any.required": "Financial Year Id is required",
  }),
  createdBy: Joi.number().allow(null, ""),
  createdType: Joi.string().trim().allow(null, ""),
  labours: Joi.array().items(labourLine).min(1).required().messages({
    "array.min": "Please add at least one labour.",
    "any.required": "Please add at least one labour.",
  }),
});

module.exports = { createPartsIssueLabour };