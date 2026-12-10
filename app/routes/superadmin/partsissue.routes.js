const { errorResponse } = require("../../helper/index.js");
const partsIssue = require("../../controllers/superadmin/controller/partsIssueController.js");
const partsIssueValidation = require("../../controllers/superadmin/validator/partsIssueValidator.js");
const { superAdminAuth } = require("../../helper/superAdminAuth.js");

var routes = require("express").Router();

const validate = (schema) => (req, res, next) => {
  const { error } = schema.validate(req.body);
  if (error) return errorResponse(res, error.details.map((i) => i.message).join(","));
  next();
};

module.exports = (app) => {
  routes.use(superAdminAuth);

  routes.get("/next-issue-no", partsIssue.getNextIssueNo);
  routes.get("/list", partsIssue.getPartsIssueList);
  routes.post("/create", validate(partsIssueValidation.createPartsIssue), partsIssue.createPartsIssue);
  routes.delete("/delete", partsIssue.deletePartsIssue);
  routes.get("/:id", partsIssue.getPartsIssueById); // hamesha sabse last me

  app.use("/partsissue", routes);
};