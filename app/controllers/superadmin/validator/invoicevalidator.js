const Joi = require("joi");

const optionalStr = Joi.string().allow("", null);
const amount = Joi.number().min(0);

const createInvoice = Joi.object().keys({
  financialYearId: Joi.number().required(),
  jobCardId: Joi.number().required().messages({ "any.required": "Job Card is required" }),
  invoiceDate: Joi.string().required(),
  terms: Joi.string().valid("Cash", "Credit", "Bank").required(),
  partyId: Joi.number().required().messages({ "any.required": "Party is required" }),
  invoiceNo: optionalStr, // server khud generate karta hai
  narration: optionalStr.max(500),
  dueDate: Joi.when("terms", {
    is: "Credit",
    then: Joi.string().required().messages({ "any.required": "Due Date is required" }),
    otherwise: optionalStr,
  }),
  cashAccountId: Joi.when("terms", {
    is: "Cash",
    then: Joi.number().required(),
    otherwise: Joi.number().allow(null, ""),
  }),
  bankAccountId: Joi.when("terms", {
    is: "Bank",
    then: Joi.number().required(),
    otherwise: Joi.number().allow(null, ""),
  }),
  paymentMode: Joi.when("terms", {
    is: "Bank",
    then: Joi.string().valid("UPI", "NEFT", "RTGS", "IMPS", "CHEQUE", "CARD").required(),
    otherwise: optionalStr,
  }),
  chequeNo: Joi.when("paymentMode", { is: "CHEQUE", then: Joi.string().trim().max(30).required(), otherwise: optionalStr }),
  chequeDate: Joi.when("paymentMode", { is: "CHEQUE", then: Joi.string().required(), otherwise: optionalStr }),
  chequeClearDate: optionalStr,
  bankNarration: optionalStr.max(500),

  labourAmount: amount.required(),
  partsAmount: amount.required(),
  // frontend bhejta hai, par server dobara calculate karta hai
  cgst: amount,
  sgst: amount,
  igst: amount,
  totalAmount: amount,

  createdBy: Joi.number().allow(null),
  createdType: optionalStr,
});

module.exports = { createInvoice };