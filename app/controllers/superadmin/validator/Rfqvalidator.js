const Joi = require("joi");

const createRfq = Joi.object().keys({
  financialYearId: Joi.number()
    .required()
    .messages({ "any.required": "financial Year Id is required" }),
  indentId: Joi.number()
    .required()
    .messages({ "any.required": "Indent is required" }),
  rfqDate: Joi.string().allow("", null),
  createdBy: Joi.number().allow(null, ""),
  createdType: Joi.string().trim().allow(null, ""),
  items: Joi.array()
    .min(1)
    .items(
      Joi.object({
        itemId: Joi.number().required(),
        supplierId: Joi.number().required(),
        qty: Joi.number().greater(0).required(),
      }),
    )
    .required()
    .messages({ "array.min": "Please add at least one item." }),
});

// ---------- Public (supplier portal) ----------
const verifyRfqEmail = Joi.object().keys({
  email: Joi.string()
    .email({ tlds: { allow: false } })
    .required()
    .messages({
      "string.email": "Please enter a valid email address.",
      "any.required": "Email is required.",
    }),
});

const submitRfqQuotation = Joi.object().keys({
  items: Joi.array()
    .min(1)
    .items(
      Joi.object({
        rfqItemId: Joi.number().required(),
        rate: Joi.number()
          .greater(0)
          .required()
          .messages({ "number.greater": "Rate must be greater than 0." }),
      }),
    )
    .required(),
});

module.exports = { createRfq, verifyRfqEmail, submitRfqQuotation };