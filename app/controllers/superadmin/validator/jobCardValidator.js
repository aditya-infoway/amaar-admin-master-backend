const Joi = require("joi");

const opt = Joi.any().allow("", null);

const base = {
  jobCardNo: opt, // frontend preview, backend ignore karega
  jobCardDate: Joi.string().required().messages({
    "any.required": "Job Card Date is required",
    "string.empty": "Job Card Date is required",
  }),
  jobCardTime: Joi.string().required().messages({
    "any.required": "Job Card Time is required",
    "string.empty": "Job Card Time is required",
  }),
  inspectionId: Joi.number().required().messages({
    "any.required": "Inspection No. is required",
    "number.base": "Inspection No. is required",
  }),
  // inspection se backend khud lega, bas body me aaye to error na de
  gatePassNo: opt,
  customerName: opt,
  vehicleNumber: opt,
  vehicleModel: opt,
  jobType: opt,
  serviceType: opt,
  complaints: Joi.array()
    .min(1)
    .items(
      Joi.object({
        value: Joi.number().required().messages({
          "any.required": "Customer Complaint is required",
          "number.base": "Customer Complaint is required",
        }),
      }),
    )
    .required()
    .messages({ "array.min": "At least one complaint is required" }),
  technicalDiagnosis: Joi.any(), // Quill Delta object
  priority: Joi.string().required().messages({ "any.required": "Priority is required" }),
  estimatedDeliveryDate: opt,
  serviceAdvisor: opt,
  jobCardRemarks: opt,
  jobCardStatus: Joi.string().required().messages({
    "any.required": "Job Card Status is required",
  }),
};

const createJobCard = Joi.object().keys({
  ...base,
  financialYearId: Joi.number().required().messages({
    "any.required": "Financial Year Id is required",
  }),
  createdBy: Joi.number().allow(null, ""),
  createdType: Joi.string().trim().allow(null, ""),
});

const updateJobCard = Joi.object().keys({
  ...base,
  id: Joi.number().required().messages({ "any.required": "Job card id is required" }),
});

module.exports = { createJobCard, updateJobCard };