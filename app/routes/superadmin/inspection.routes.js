const { errorResponse } = require("../../helper/index.js");
const inspection = require("../../controllers/superadmin/controller/inspectioncontroller.js");
const inspectionValidation = require("../../controllers/superadmin/validator/inspectionvalidator.js");
const { superAdminAuth } = require("../../helper/superAdminAuth.js");
const { createUploader } = require("../../middleware/upload.js");

var routes = require("express").Router();

const validate = (schema) => (req, res, next) => {
  const { error, value } = schema.validate(req.body);
  if (error) {
    const message = error.details.map((i) => i.message).join(",");
    return errorResponse(res, message);
  }
  req.body = value;
  next();
};

const uploader = createUploader("inspection");
const photoFields = uploader.fields([{ name: "inspectionPhotos", maxCount: 10 }]);

module.exports = (app) => {
  routes.use(superAdminAuth);

  routes.post("/create", photoFields, validate(inspectionValidation.createInspection), inspection.createInspection);
  routes.get("/list", inspection.getInspectionList);

  // /:id se PEHLE hone chahiye
  routes.get("/next-no", inspection.getNextInspectionNo);
  routes.get("/gate-pass-options", inspection.getGatePassOptions);

  routes.get("/:id", inspection.getInspectionById);
  routes.put("/update", photoFields, validate(inspectionValidation.updateInspection), inspection.updateInspection);
  routes.delete("/delete", validate(inspectionValidation.deleteInspection), inspection.deleteInspection);

  app.use("/inspection", routes);
};