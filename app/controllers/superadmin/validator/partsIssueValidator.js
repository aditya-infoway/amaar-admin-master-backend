const Joi = require("joi");

const opt = Joi.any().allow("", null);

const createPartsIssue = Joi.object().keys({
  requestType: Joi.string().valid("Issue", "Return").required(),
  issueDate: Joi.string().required().messages({
    "any.required": "Issue Date is required",
    "string.empty": "Issue Date is required",
  }),
  jobCardId: Joi.number().required().messages({
    "any.required": "Job Card is required",
    "number.base": "Job Card is required",
  }),
  financialYearId: Joi.number().required().messages({
    "any.required": "Financial Year Id is required",
    "number.base": "Financial Year Id is required",
  }),
  storeManagerIds: Joi.array().min(1).items(Joi.number()).required().messages({
    "array.min": "Please select at least one Store Manager",
    "any.required": "Please select at least one Store Manager",
  }),
  createdBy: Joi.number().allow(null, ""),
  createdType: Joi.string().trim().allow(null, ""),
  items: Joi.array()
    .min(1)
    .items(
      Joi.object({
        itemId: Joi.number().required(),
        itemCode: opt,
        itemName: opt,
        hsnCode: opt,
        itemLocation: opt,
        unit: opt,
        qty: Joi.number().greater(0).required().messages({
          "number.greater": "Qty must be greater than 0",
        }),
      }),
    )
    .required()
    .messages({ "array.min": "Please add at least one item" }),
});

module.exports = { createPartsIssue };