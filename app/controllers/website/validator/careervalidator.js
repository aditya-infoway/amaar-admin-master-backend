const Joi = require("joi");

const submitCareer = Joi.object().keys({
  fullName: Joi.string().trim().required().messages({
    "string.empty": "Full name is required",
  }),
  email: Joi.string().trim().required().messages({
    "string.empty": "Email is required",
  }),
  phone: Joi.string().trim().pattern(/^[0-9]{10}$/).required().messages({
    "string.empty": "Phone number is required",
    "string.pattern.base": "Phone number must be 10 digits",
  }),
  position: Joi.string().trim().required().messages({
    "string.empty": "Position is required",
  }),
  experience: Joi.string().trim().required().messages({
    "string.empty": "Experience is required",
  }),
  location: Joi.string().trim().allow("", null),
  coverLetter: Joi.string().trim().allow("", null),
  website: Joi.string().allow("", null), // honeypot, keep hidden and empty
});

module.exports = { submitCareer };