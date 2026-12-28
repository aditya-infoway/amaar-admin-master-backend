const Joi = require("joi");

/* ───────── Reusable rules ───────── */
const emailRule = Joi.string().trim().email({ tlds: { allow: false } }).allow("", null).messages({
  "string.email": "Please enter a valid email address",
});

const panRule = Joi.string().trim().uppercase()
  .pattern(/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/)
  .allow("", null)
  .messages({ "string.pattern.base": "Please enter a valid PAN number (e.g. ABCDE1234F)" });

const aadharRule = Joi.string().trim()
  .pattern(/^\d{12}$/)
  .allow("", null)
  .messages({ "string.pattern.base": "Aadhar number must be exactly 12 digits" });

const gstRule = Joi.string().trim().uppercase()
  .pattern(/^\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}Z[A-Z\d]{1}$/)
  .allow("", null)
  .messages({ "string.pattern.base": "Please enter a valid GST number" });

const phoneRule = Joi.string().trim()
  .pattern(/^[0-9]{6,15}$/)
  .allow("", null)
  .messages({ "string.pattern.base": "Please enter a valid phone number" });

const ifscRule = Joi.string().trim().uppercase()
  .pattern(/^[A-Z]{4}0[A-Z0-9]{6}$/)
  .allow("", null)
  .messages({ "string.pattern.base": "Please enter a valid IFSC code" });
const mobileRule = Joi.string().trim()
  .pattern(/^[6-9][0-9]{9}$/)
  .required()
  .messages({
    "string.empty": "Mobile number is required",
    "string.pattern.base": "Please enter a valid 10-digit mobile number",
    "any.required": "Mobile number is required",
  });
/**
 * Normal form  -> field required (msg ke saath)
 * quickCreate  -> field optional (empty / null allowed)
 *
 * build: extra rules (pattern etc.) dono cases me apply hote hain
 */
const requiredUnlessQuick = (msg, build = (s) => s) =>
  Joi.when("quickCreate", {
    is: true,
    then: build(Joi.string().trim()).allow("", null).optional(),
    otherwise: build(Joi.string().trim()).required().messages({
      "string.empty": msg,
      "any.required": msg,
      "string.base": msg,
    }),
  });
// sirf Bank Account group (id 1) par required
const requiredForBank = (msg, build = (s) => s) =>
  Joi.when("groupId", {
    is: Joi.number().valid(1).required(),
    then: requiredUnlessQuick(msg, build),
    otherwise: build(Joi.string().trim()).allow("", null),
  });
const baseSchema = {
  // Sales Register ke Create Account drawer se true aata hai
  quickCreate: Joi.boolean().default(false),

  accountName: Joi.string().trim().required().messages({
    "string.empty": "Account Name is required",
    "any.required": "Account Name is required",
  }),
  printName: Joi.string().trim().allow("", null),
  groupId: Joi.number().required().messages({
    "any.required": "Group is required",
    "number.base": "Group is required",
  }),
  subGroupId: Joi.number().allow("", null),
  drOrCr: Joi.string().valid("DR", "CR").required().messages({
    "any.only": "Dr./Cr. must be either DR or CR",
    "string.empty": "Dr./Cr. is required",
    "any.required": "Dr./Cr. is required",
  }),
  openingBalance: Joi.number().allow(null).default(0),

  // sirf naam store hota hai
  countryName: requiredUnlessQuick("Country is required"),
  stateName: requiredUnlessQuick("State is required"),
  stateCode: Joi.string().trim().allow("", null),

  districtName: requiredUnlessQuick("District is required"),
  talukaName: Joi.string().trim().allow("", null),
  cityName: requiredUnlessQuick("City is required"),

  area: requiredUnlessQuick("Area is required"),
  addressLine1: requiredUnlessQuick("Address Line 1 is required"),
  addressLine2: Joi.string().trim().allow("", null),
  pincode: requiredUnlessQuick("Pincode is required", (s) =>
    s.pattern(/^[0-9]{6}$/).messages({ "string.pattern.base": "Pincode must be 6 digits" })
  ),

  phoneNo: phoneRule,
mobileNo: mobileRule,
  email: emailRule,
  contactPersonName: Joi.string().trim().allow("", null),

  birthdayOn: Joi.string()
    .trim()
    .pattern(/^\d{4}-\d{2}-\d{2}$/)
    .allow("", null)
    .messages({ "string.pattern.base": "Birthday must be in YYYY-MM-DD format" }),
  anniversary: Joi.string()
    .trim()
    .pattern(/^\d{4}-\d{2}-\d{2}$/)
    .allow("", null)
    .messages({ "string.pattern.base": "Anniversary must be in YYYY-MM-DD format" }),
  bankAccountNo: requiredForBank("Bank Account No. is required"),
  bankName: requiredForBank("Bank Name is required"),
  ifscCode: requiredForBank("IFSC Code is required", (s) =>
    s.uppercase()
      .pattern(/^[A-Z]{4}0[A-Z0-9]{6}$/)
      .messages({ "string.pattern.base": "Please enter a valid IFSC code" })
  ),
  branchName: requiredForBank("Branch is required"),

  gstNo: gstRule,
  panCard: panRule,
  aadharCardNo: aadharRule,

  status: Joi.string().valid("active", "inactive").default("active"),
  financialYearId: Joi.number().required().messages({
    "any.required": "Financial year is required",
    "number.base": "Financial year is required",
  }),
};

const createAccount = Joi.object().keys(baseSchema);

const updateAccount = Joi.object().keys({
  ...baseSchema,
  accountId: Joi.number().required().messages({
    "any.required": "Account id is required",
  }),
});

const deleteAccount = Joi.object().keys({
  accountId: Joi.number().required().messages({
    "any.required": "Account id is required",
  }),
});

module.exports = { createAccount, updateAccount, deleteAccount };