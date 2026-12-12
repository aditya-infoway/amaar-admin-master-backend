const { errorResponse } = require("../../helper/index.js");
const jobApplication = require("../../controllers/superadmin/controller/jobapplicationcontroller.js");
const jobValidation = require("../../controllers/superadmin/validator/jobapplicationvalidator.js");
const { superAdminAuth } = require("../../helper/superAdminAuth.js");

var routes = require("express").Router();

const validate = (schema) => (req, res, next) => {
  const { error } = schema.validate(req.body);
  if (error) {
    return errorResponse(res, error.details.map((i) => i.message).join(","));
  }
  next();
};

module.exports = (app) => {
  routes.use(superAdminAuth);

  routes.get("/list", jobApplication.getJobApplicationList);

  routes.get("/:id", jobApplication.getJobApplicationById);

  routes.delete(
    "/delete",
    validate(jobValidation.deleteJobApplication),
    jobApplication.deleteJobApplication
  );

  app.use("/master/job-application", routes);
};