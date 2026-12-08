const { errorResponse } = require("../../helper/index.js");

const employeeInterview = require("../../controllers/employee/hr/controller/employeeinterviewcontroller");

const employeeInterviewValidation = require("../../controllers/employee/hr/validator/employeeinterviewvalidator.js");

const { employeeAuth } = require("../../helper/employeeAuth.js");

const { createUploader } = require("../../middleware/upload.js");

// Resume upload (single file, field name: "resume")
const interviewUpload = createUploader("employee_interview");
const resumeUpload = interviewUpload.single("resume");

var routes = require("express").Router();

const validate = (schema) => (req, res, next) => {
  const { error } = schema.validate(req.body);

  if (error) {
    const message = error.details.map((i) => i.message).join(",");

    console.log("error", message);

    return errorResponse(res, message);
  }

  next();
};

module.exports = (app) => {
  routes.use(employeeAuth);

  routes.get("/list", employeeInterview.getEmployeeInterviewList);

  // multipart: pehle multer (req.body parse hoti hai), phir validate
  routes.post(
    "/create",
    resumeUpload,
    validate(employeeInterviewValidation.createEmployeeInterview),
    employeeInterview.createEmployeeInterview,
  );

  routes.put(
    "/update",
    resumeUpload,
    validate(employeeInterviewValidation.updateEmployeeInterview),
    employeeInterview.updateEmployeeInterview,
  );

  routes.delete(
    "/delete",
    validate(employeeInterviewValidation.deleteEmployeeInterview),
    employeeInterview.deleteEmployeeInterview,
  );
routes.get("/selected-list", employeeInterview.getSelectedInterviewList);
  // /:id hamesha last me
  routes.get("/:id", employeeInterview.getEmployeeInterviewById);

  app.use("/hr/employee-interview", routes);
};