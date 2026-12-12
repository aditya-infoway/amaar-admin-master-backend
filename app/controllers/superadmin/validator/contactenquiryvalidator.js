const Joi = require("joi");

const deleteJobApplication = Joi.object().keys({
  applicationId: Joi.number().required().messages({
    "number.base": "Application id is required",
  }),
});

module.exports = { deleteJobApplication };