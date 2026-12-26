const Joi = require("joi");

const createUom = Joi.object().keys({
  uomName: Joi.string().trim().required().messages({
    "string.empty": "Unit / UOM name is required",
    "any.required": "Unit / UOM name is required",
  }),
  status: Joi.string().valid("active", "inactive").required().messages({
    "any.only": "Status must be either active or inactive",
    "string.empty": "Status is required",
  }),
  createdBy: Joi.number().allow(null, ""),
  createdType: Joi.string().trim().allow(null, ""),
});

const updateUom = Joi.object().keys({
  uomId: Joi.number().required().messages({
    "number.base": "Unit / UOM id is required",
  }),
  uomName: Joi.string().trim().required().messages({
    "string.empty": "Unit / UOM name is required",
    "any.required": "Unit / UOM name is required",
  }),
  status: Joi.string().valid("active", "inactive").required().messages({
    "any.only": "Status must be either active or inactive",
    "string.empty": "Status is required",
  }),
});

const deleteUom = Joi.object().keys({
  uomId: Joi.number().required().messages({
    "number.base": "Unit / UOM id is required",
  }),
});

const toggleUomStatus = Joi.object().keys({
  uomId: Joi.number().required().messages({
    "number.base": "Unit / UOM id is required",
  }),
  status: Joi.string().valid("active", "inactive").required().messages({
    "any.only": "Status must be either active or inactive",
    "string.empty": "Status is required",
  }),
});

module.exports = { createUom, updateUom, deleteUom, toggleUomStatus };