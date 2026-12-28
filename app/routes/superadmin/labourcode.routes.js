const { errorResponse } = require("../../helper/index.js");
const labour = require("../../controllers/superadmin/controller/labourcodecontroller.js");
const labourValidation = require("../../controllers/superadmin/validator/labourCodeValidator.js");
const { superAdminAuth } = require("../../helper/superAdminAuth.js");

var routes = require("express").Router();

const validate = (schema) => (req, res, next) => {
  const { error } = schema.validate(req.body);
  if (error) return errorResponse(res, error.details.map((i) => i.message).join(","));
  next();
};

module.exports = (app) => {
  routes.use(superAdminAuth);

  routes.get("/next-no", labour.getNextLabourNo);
  routes.get("/list", labour.getLabourCodeList);
  routes.post("/create", validate(labourValidation.createLabourCode), labour.createLabourCode);
  routes.put("/update", validate(labourValidation.updateLabourCode), labour.updateLabourCode);
  routes.put(
  "/toggle-status",
  validate(labourValidation.toggleLabourCodeStatus),
  labour.toggleLabourCodeStatus
);
  routes.delete("/delete", labour.deleteLabourCode);

  app.use("/master/labourcode", routes);
};