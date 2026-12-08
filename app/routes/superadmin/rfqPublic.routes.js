const { errorResponse } = require("../../helper/index.js");
const rfqPublic = require("../../controllers/superadmin/controller/rfqPublic.js");
const rfqValidation = require("../../controllers/superadmin/validator/Rfqvalidator.js");

var routes = require("express").Router();

const validate = (schema) => (req, res, next) => {
  const { error } = schema.validate(req.body);
  if (error) return errorResponse(res, error.details.map((i) => i.message).join(","));
  next();
};

// PUBLIC: yahan superAdminAuth NAHI lagana (supplier login nahi karta)
module.exports = (app) => {
  routes.get("/:token", rfqPublic.getPortalInfo);
  routes.post("/:token/verify", validate(rfqValidation.verifyRfqEmail), rfqPublic.verifyEmail);
  routes.get("/:token/form", rfqPublic.getQuotationForm);
  routes.post("/:token/submit", validate(rfqValidation.submitRfqQuotation), rfqPublic.submitQuotation);

  app.use("/rfq-public", routes);
};