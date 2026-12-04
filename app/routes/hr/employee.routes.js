const { errorResponse } = require("../../helper/index.js");

const employee = require("../../controllers/superadmin/controller/employeecontroller.js");

const employeeValidation = require("../../controllers/superadmin/validator/employeevalidator.js");

const { employeeAuth } = require("../../helper/employeeAuth.js");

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
  // ALL EMPLOYEE LIST
  // ============================================================

  routes.get("/list", employee.getEmployeeList);

  // ============================================================
  // CREATE EMPLOYEE
  // ============================================================

  routes.post(
    "/create",
    validate(employeeValidation.createEmployee),
    employee.createEmployee,
  );

  // ============================================================
  // EMPLOYEE UPDATE
  // ============================================================

  routes.put(
    "/update",
    validate(employeeValidation.updateEmployee),
    employee.updateEmployee,
  );

  // ============================================================
  // DELETE
  // ============================================================

  routes.delete(
    "/delete",
    validate(employeeValidation.deleteEmployee),
    employee.deleteEmployee,
  );

  // ============================================================
  // /:id MUST ALWAYS BE LAST
  // ============================================================

  routes.get("/:id", employee.getEmployeeById);

  // ============================================================
  // BASE ROUTE
  // ============================================================

  app.use("/hr/employee", routes);
};