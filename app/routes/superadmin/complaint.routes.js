const { errorResponse } = require("../../helper/index.js");
const complaint = require("../../controllers/superadmin/controller/complaintcontroller.js");
const complaintValidation = require("../../controllers/superadmin/validator/complaintvalidator.js");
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

  routes.post("/create", validate(complaintValidation.createComplaint), complaint.createComplaint);
  routes.get("/list", complaint.getComplaintList);
  routes.put("/update", validate(complaintValidation.updateComplaint), complaint.updateComplaint);
  routes.put(
    "/toggle-status",
    validate(complaintValidation.toggleComplaintStatus),
    complaint.toggleComplaintStatus
  );
  routes.delete("/delete", validate(complaintValidation.deleteComplaint), complaint.deleteComplaint);

  app.use("/master/complaint", routes);
};