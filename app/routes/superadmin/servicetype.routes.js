const { errorResponse } = require("../../helper/index.js");
const servicetype = require("../../controllers/superadmin/controller/servicetypecontroller.js");
const servicetypeValidation = require("../../controllers/superadmin/validator/servicetypevalidator.js");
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

  routes.post("/create", validate(servicetypeValidation.createServiceType), servicetype.createServiceType);
  routes.get("/list", servicetype.getServiceTypeList);
  routes.put("/update", validate(servicetypeValidation.updateServiceType), servicetype.updateServiceType);
  routes.put(
  "/toggle-status",
  validate(servicetypeValidation.toggleServiceTypeStatus),
  servicetype.toggleServiceTypeStatus
);
  routes.delete("/delete", validate(servicetypeValidation.deleteServiceType), servicetype.deleteServiceType);

  app.use("/master/servicetype", routes);
};