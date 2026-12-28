const Joi = require("joi");

const createServiceType = Joi.object().keys({
  serviceTypeName: Joi.string().trim().required().messages({
    "string.empty": "Service name is required",
    "any.required": "Service name is required",
  }),
  status: Joi.string().valid("active", "inactive").required().messages({
    "any.only": "Status must be either active or inactive",
    "string.empty": "Status is required",
  }),
  createdBy: Joi.number().allow(null, ""),
  createdType: Joi.string().trim().allow(null, ""),
});

const updateServiceType = Joi.object().keys({
  serviceTypeId: Joi.number().required().messages({
    "number.base": "Service Type id is required",
    "any.required": "Service Type id is required",
  }),
  serviceTypeName: Joi.string().trim().required().messages({
    "string.empty": "Service name is required",
    "any.required": "Service name is required",
  }),
  status: Joi.string().valid("active", "inactive").required().messages({
    "any.only": "Status must be either active or inactive",
    "string.empty": "Status is required",
  }),
});

const deleteServiceType = Joi.object().keys({
  serviceTypeId: Joi.number().required().messages({
    "number.base": "Service Type id is required",
  }),
});

const toggleServiceTypeStatus = Joi.object().keys({
  serviceTypeId: Joi.number().required().messages({
    "number.base": "Service Type id is required",
  }),
  status: Joi.string().valid("active", "inactive").required().messages({
    "any.only": "Status must be either active or inactive",
    "string.empty": "Status is required",
  }),
});

module.exports = {
  createServiceType,
  updateServiceType,
  deleteServiceType,
  toggleServiceTypeStatus, 
};