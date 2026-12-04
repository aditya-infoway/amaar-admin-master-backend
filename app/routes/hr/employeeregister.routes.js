const { errorResponse } = require("../../helper/index.js");

const employeeRegister = require("../../controllers/employee/hr/controller/employeeregistercontroller");

const employeeRegisterValidation = require("../../controllers/employee/hr/validator/employeeregistervalidator");

// HR panel ka auth (superAdminAuth nahi)
const { employeeAuth } = require("../../helper/employeeAuth.js");

const { createUploader } = require("../../middleware/upload.js");

const employeeUpload = createUploader("employee_register");

const registerUpload = employeeUpload.fields([
  { name: "employeePhoto", maxCount: 1 },
  { name: "aadharCardUpload", maxCount: 1 },
  { name: "drivingLicenceUpload", maxCount: 1 },
  { name: "panUpload", maxCount: 1 },
  { name: "voterIdUpload", maxCount: 1 },
]);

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

  // ============================================================
  // SPECIFIC GET ROUTES FIRST
  // ============================================================

  // Next employee ID
  routes.get("/next-employee-id", employeeRegister.getNextEmployeeId);

  // Unregistered employee list ("Select Employee" dropdown)
  routes.get(
    "/unregistered-list",
    employeeRegister.getUnregisteredEmployeeList,
  );

  // Registered employee list
  routes.get("/registered-list", employeeRegister.getRegisteredEmployeeList);

  // Employee profile (employee panel)
  routes.get("/profile", employeeRegister.getEmployeeProfile);

  // Registered employee edit GET
  routes.get("/registered/:id", employeeRegister.getRegisteredEmployeeById);

  // ============================================================
  // REGISTER EMPLOYEE
  // multipart: pehle multer (req.body parse hoti hai), phir validate
  // ============================================================

  routes.post(
    "/register",
    registerUpload,
    validate(employeeRegisterValidation.registerEmployee),
    employeeRegister.registerEmployee,
  );

  // ============================================================
  // REGISTERED EMPLOYEE EDIT / UPDATE
  // ============================================================

  routes.put(
    "/registered/update/:id",
    registerUpload,
    validate(employeeRegisterValidation.updateRegisteredEmployee),
    employeeRegister.updateRegisteredEmployee,
  );

  // ============================================================
  // DELETE (sirf register row, master employee safe)
  // ============================================================

  routes.delete(
    "/delete",
    validate(employeeRegisterValidation.deleteRegisteredEmployee),
    employeeRegister.deleteRegisteredEmployee,
  );

  // ============================================================
  // BASE ROUTE
  // ============================================================

  app.use("/hr/employee-register", routes);
};