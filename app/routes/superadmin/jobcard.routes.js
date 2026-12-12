const { errorResponse } = require("../../helper/index.js");
const jobCard = require("../../controllers/superadmin/controller/jobCardController.js");
const jobCardValidation = require("../../controllers/superadmin/validator/jobCardValidator.js");
const { superAdminAuth } = require("../../helper/superAdminAuth.js");

var routes = require("express").Router();

const validate = (schema) => (req, res, next) => {
  const { error } = schema.validate(req.body);
  if (error) return errorResponse(res, error.details.map((i) => i.message).join(","));
  next();
};

module.exports = (app) => {
  routes.use(superAdminAuth);

  routes.get("/next-no", jobCard.getNextJobCardNo);
  routes.get("/list", jobCard.getJobCardList);
  routes.post("/create", validate(jobCardValidation.createJobCard), jobCard.createJobCard);
  routes.put("/update", validate(jobCardValidation.updateJobCard), jobCard.updateJobCard);
  routes.delete("/delete", jobCard.deleteJobCard);
  routes.get("/close-details", jobCard.getJobCardCloseDetails);
  routes.get("/list", jobCard.getJobCardCloseList);
  routes.get("/close/list", jobCard.getJobCardCloseList);
  routes.get("/:id", jobCard.getJobCardById); // hamesha sabse last me

  app.use("/job-card", routes);
};