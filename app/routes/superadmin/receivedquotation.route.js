const { errorResponse } = require("../../helper/index.js");
const rfq = require("../../controllers/superadmin/controller/RFQcontroller.js");
const rfqQuotation = require("../../controllers/superadmin/controller/receivedquotationcontroller.js");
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

  // Received Quotation page (static routes "/:id" se pehle hi rahenge)
  routes.get("/quotation/indents", rfqQuotation.getQuotationIndents);
  routes.get("/quotation/by-indent/:indentId", rfqQuotation.getQuotationsByIndent);

  routes.post("/resend-mail/:rfqSupplierId", rfq.resendRfqMail);
  routes.post("/create", validate(rfqValidation.createRfq), rfq.createRfq);
  routes.get("/:id", rfq.getRfqById); // hamesha sabse last me

  app.use("/rfq", routes);
};