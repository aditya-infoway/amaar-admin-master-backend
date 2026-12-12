const Joi = require("joi");

const optional = () => Joi.string().trim().allow("", null);

const common = {
  inspectionNo: optional(),
  gatePassNo: optional(),
  inspectionDate: Joi.string().trim().required().messages({
    "string.empty": "Inspection date is required",
    "any.required": "Inspection date is required",
  }),
 
  inspectionTime: Joi.string().trim().required().messages({
    "string.empty": "Inspection time is required",
    "any.required": "Inspection time is required",
  }),
  customerName: Joi.string().trim().required().messages({
    "string.empty": "Customer name is required",
    "any.required": "Customer name is required",
  }),
  vehicleNumber: Joi.string().trim().required().messages({
    "string.empty": "Vehicle number is required",
    "any.required": "Vehicle number is required",
  }),
  vehicleModel: optional(),
  kmReading: optional(),
  engine: optional(),
  gearbox: optional(),
  brake: optional(),
  hydraulicSystem: optional(),
  suspension: optional(),
  electricalSystem: optional(),
  tyre: optional(),
  bodyChassis: optional(),
  oilLeakage: optional(),
  existingDamage: optional(),
  inspectionRemarks: optional(),
  // Photos file ke roop me multer sambhalta hai; body me kabhi text aa jaye to reject na ho
inspectionPhotos: Joi.any().optional(),
};

const createInspection = Joi.object().keys({
  ...common,
  financialYearId: Joi.number().integer().positive().required().messages({
    "any.required": "Financial Year not found. Please select a company year.",
    "number.base": "Financial Year not found. Please select a company year.",
  }),
  createdBy: Joi.number().allow(null, ""),
  createdType: optional(),
});

const updateInspection = Joi.object().keys({
  ...common,
  inspectionId: Joi.number().required().messages({
    "number.base": "Inspection id is required",
    "any.required": "Inspection id is required",
  }),
   removePhotos: Joi.string().allow("", null)
});

const deleteInspection = Joi.object().keys({
  inspectionId: Joi.number().required().messages({
    "number.base": "Inspection id is required",
    "any.required": "Inspection id is required",
  }),
});

module.exports = { createInspection, updateInspection, deleteInspection };