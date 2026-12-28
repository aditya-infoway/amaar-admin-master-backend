const Joi = require("joi");

const createComplaint = Joi.object().keys({
  complaintName: Joi.string().trim().required().messages({
    "string.empty": "Complaint is required",
    "any.required": "Complaint is required",
  }),
  status: Joi.string().valid("active", "inactive").required().messages({
    "any.only": "Status must be either active or inactive",
    "string.empty": "Status is required",
  }),
  createdBy: Joi.number().allow(null, ""),
  createdType: Joi.string().trim().allow(null, ""),
});

const updateComplaint = Joi.object().keys({
  complaintId: Joi.number().required().messages({
    "number.base": "Complaint id is required",
    "any.required": "Complaint id is required",
  }),
  complaintName: Joi.string().trim().required().messages({
    "string.empty": "Complaint is required",
    "any.required": "Complaint is required",
  }),
  status: Joi.string().valid("active", "inactive").required().messages({
    "any.only": "Status must be either active or inactive",
    "string.empty": "Status is required",
  }),
});

const deleteComplaint = Joi.object().keys({
  complaintId: Joi.number().required().messages({
    "number.base": "Complaint id is required",
  }),
});

const toggleComplaintStatus = Joi.object().keys({
  complaintId: Joi.number().required().messages({
    "number.base": "Complaint id is required",
    "any.required": "Complaint id is required",
  }),
  status: Joi.string().valid("active", "inactive").required().messages({
    "any.only": "Status must be either active or inactive",
    "string.empty": "Status is required",
  }),
});

module.exports = {
  createComplaint,
  updateComplaint,
  deleteComplaint,
  toggleComplaintStatus, // 👈 add
};