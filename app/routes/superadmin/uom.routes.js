const { errorResponse } = require("../../helper/index.js");
const uom = require("../../controllers/superadmin/controller/uomcontroller.js");
const uomValidation = require("../../controllers/superadmin/validator/uomvalidator.js");
const { superAdminAuth } = require("../../helper/superAdminAuth.js");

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
  routes.use(superAdminAuth);

  routes.post("/create", validate(uomValidation.createUom), uom.createUom);

  routes.get("/list", uom.getUomList);

  routes.get("/:id", uom.getUomById);

  routes.put("/update", validate(uomValidation.updateUom), uom.updateUom);
routes.put(
  "/toggle-status",
  validate(uomValidation.toggleUomStatus),
  uom.toggleUomStatus
);
  routes.delete("/delete", validate(uomValidation.deleteUom), uom.deleteUom);

  app.use("/master/uom", routes);
};