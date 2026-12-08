const { errorResponse } = require("../../helper/index.js");
const rfq = require("../../controllers/superadmin/controller/RFQcontroller.js");
const rfqValidation = require("../../controllers/superadmin/validator/Rfqvalidator.js");
const { superAdminAuth } = require("../../helper/superAdminAuth.js");

var routes = require("express").Router();

const validate = (schema) => (req, res, next) => {
  const { error } = schema.validate(req.body);
  if (error) return errorResponse(res, error.details.map((i) => i.message).join(","));
  next();
};

module.exports = (app) => {
  routes.use(superAdminAuth);

  routes.get("/next-rfq-no", rfq.getNextRfqNo);
  routes.get("/list", rfq.getRfqList);
  routes.post("/resend-mail/:rfqSupplierId", rfq.resendRfqMail);
  routes.post("/create", validate(rfqValidation.createRfq), rfq.createRfq);
  routes.get("/:id", rfq.getRfqById); // hamesha sabse last me

  app.use("/rfq", routes);
};