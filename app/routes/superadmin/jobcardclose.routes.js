const { errorResponse } = require("../../helper/index.js");
const ctrl = require("../../controllers/superadmin/controller/jobcardclosecontroller.js");
const validation = require("../../controllers/superadmin/validator/jobcardclosevalidator.js");
const { superAdminAuth } = require("../../helper/superAdminAuth.js");

var routes = require("express").Router();

const validate = (schema) => (req, res, next) => {
  const { error } = schema.validate(req.body);
  if (error) return errorResponse(res, error.details.map((i) => i.message).join(","));
  next();
};

module.exports = (app) => {
  routes.use(superAdminAuth);

  routes.get("/details", ctrl.getJobCardCloseDetails);
  routes.post("/create", validate(validation.createJobCardClose), ctrl.createJobCardClose);

  app.use("/jobcard-close", routes);
};