const Joi = require("joi");

const STATUS_VALUES = ["pending", "selected", "rejected", "on_hold", "joined"];

const commonFields = {
  employeeName: Joi.string().trim().required().messages({
    "string.empty": "Employee name is required",
    "any.required": "Employee name is required",
  }),
  mobileNumber: Joi.string()
    .trim()
    .pattern(/^[0-9]{10}$/)
    .required()
    .messages({
      "string.empty": "Mobile number is required",
      "string.pattern.base": "Mobile number must be 10 digits",
      "any.required": "Mobile number is required",
    }),
  email: Joi.string().trim().email().required().messages({
    "string.empty": "Email is required",
    "string.email": "Enter a valid email",
    "any.required": "Email is required",
  }),
  address: Joi.string().trim().required().messages({
    "string.empty": "Address is required",
    "any.required": "Address is required",
  }),
  country: Joi.string().trim().required().messages({
    "string.empty": "Country is required",
    "any.required": "Country is required",
  }),
  state: Joi.string().trim().required().messages({
    "string.empty": "State is required",
    "any.required": "State is required",
  }),
  city: Joi.string().trim().required().messages({
    "string.empty": "City is required",
    "any.required": "City is required",
  }),
  removeResume: Joi.any().optional(), // edit me purani resume hatane ke liye
  status: Joi.string()
    .valid(...STATUS_VALUES)
    .required()
    .messages({
      "any.only": "Please select a valid status",
      "string.empty": "Status is required",
      "any.required": "Status is required",
    }),
};

// ---------------- CREATE ----------------
const createEmployeeInterview = Joi.object()
  .keys({
    ...commonFields,
    createdBy: Joi.number().required().messages({
      "number.base": "createdBy is required",
      "any.required": "createdBy is required",
    }),
    createdType: Joi.string().trim().required().messages({
      "string.empty": "createdType is required",
      "any.required": "createdType is required",
    }),
  })
  .unknown(true);

// ---------------- UPDATE ----------------
const updateEmployeeInterview = Joi.object()
  .keys({
    employeeInterviewId: Joi.number().required().messages({
      "number.base": "Interview id is required",
      "any.required": "Interview id is required",
    }),
    ...commonFields,
  })
  .unknown(true);

// ---------------- DELETE ----------------
const deleteEmployeeInterview = Joi.object().keys({
  employeeInterviewId: Joi.number().required().messages({
    "number.base": "Interview id is required",
    "any.required": "Interview id is required",
  }),
});

module.exports = {
  createEmployeeInterview,
  updateEmployeeInterview,
  deleteEmployeeInterview,
};