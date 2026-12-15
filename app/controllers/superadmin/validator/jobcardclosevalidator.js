const Joi = require("joi");

const createJobCardClose = Joi.object().keys({
  jobCardId: Joi.number().required().messages({
    "any.required": "Job Card is required",
    "number.base": "Job Card is required",
  }),
  closeDate: Joi.string().trim().required().messages({
    "string.empty": "Close date is required",
    "any.required": "Close date is required",
  }),
  remarks: Joi.string().trim().allow("", null),
  financialYearId: Joi.number().required().messages({
    "any.required": "Financial Year Id is required",
  }),
  companyId: Joi.number().allow(null, ""),
  createdBy: Joi.number().allow(null, ""),
  createdType: Joi.string().trim().allow(null, ""),
});

module.exports = { createJobCardClose };