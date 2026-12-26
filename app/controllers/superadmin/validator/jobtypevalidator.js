const Joi = require("joi");

const createJobType = Joi.object().keys({
  jobTypeName: Joi.string().trim().required().messages({
    "string.empty": "Job Type name is required",
    "any.required": "Job Type name is required",
  }),
  status: Joi.string().valid("active", "inactive").required().messages({
    "any.only": "Status must be either active or inactive",
    "string.empty": "Status is required",
  }),
  createdBy: Joi.number().allow(null, ""),
  createdType: Joi.string().trim().allow(null, ""),
});

const updateJobType = Joi.object().keys({
  jobTypeId: Joi.number().required().messages({
    "number.base": "Job Type id is required",
    "any.required": "Job Type id is required",
  }),
  jobTypeName: Joi.string().trim().required().messages({
    "string.empty": "Job Type name is required",
    "any.required": "Job Type name is required",
  }),
  status: Joi.string().valid("active", "inactive").required().messages({
    "any.only": "Status must be either active or inactive",
    "string.empty": "Status is required",
  }),
});

const deleteJobType = Joi.object().keys({
  jobTypeId: Joi.number().required().messages({
    "number.base": "Job Type id is required",
  }),
});

const toggleJobTypeStatus = Joi.object().keys({
  jobTypeId: Joi.number().required().messages({
    "number.base": "Job Type id is required",
  }),
  status: Joi.string().valid("active", "inactive").required().messages({
    "any.only": "Status must be either active or inactive",
    "string.empty": "Status is required",
  }),
});

module.exports = {
  createJobType,
  updateJobType,
  deleteJobType,
  toggleJobTypeStatus, // 👈 add
};