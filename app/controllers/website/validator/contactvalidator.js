const Joi = require("joi");

const submitContact = Joi.object().keys({
    name: Joi.string().trim().required().messages({
        "string.empty": "Full name is required",
    }),
    company: Joi.string().trim().allow("", null),
    email: Joi.string().trim().required().messages({
        "string.empty": "Email is required",
    }),
    phone: Joi.string().trim().pattern(/^[0-9]{10}$/).required().messages({
        "string.empty": "Phone number is required",
        "string.pattern.base": "Phone number must be 10 digits",
    }),
    subject: Joi.string().trim().required().messages({
        "string.empty": "Subject is required",
    }),
    message: Joi.string().trim().required().messages({
        "string.empty": "Message is required",
    }),
    website: Joi.string().allow("", null), // honeypot, keep hidden and empty
});

module.exports = { submitContact };