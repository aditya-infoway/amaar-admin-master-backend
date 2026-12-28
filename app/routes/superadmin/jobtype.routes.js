const { errorResponse } = require("../../helper/index.js");
const jobtype = require("../../controllers/superadmin/controller/jobtypecontroller.js");
const jobtypeValidation = require("../../controllers/superadmin/validator/jobtypevalidator.js");
const { superAdminAuth } = require("../../helper/superAdminAuth.js");

var routes = require("express").Router();

const validate = (schema) => (req, res, next) => {
  const { error } = schema.validate(req.body);
  if (error) {
    const message = error.details.map((i) => i.message).join(",");
    return errorResponse(res, message);
  }
  next();  
};

module.exports = (app) => {
  routes.use(superAdminAuth);

  routes.post("/create", validate(jobtypeValidation.createJobType), jobtype.createJobType);
  routes.get("/list", jobtype.getJobTypeList);
  routes.put("/update", validate(jobtypeValidation.updateJobType), jobtype.updateJobType);
  routes.put(
  "/toggle-status",
  validate(jobtypeValidation.toggleJobTypeStatus),
  jobtype.toggleJobTypeStatus
);
  routes.delete("/delete", validate(jobtypeValidation.deleteJobType), jobtype.deleteJobType);

  app.use("/master/jobtype", routes);
};