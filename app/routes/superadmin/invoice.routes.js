const { errorResponse } = require("../../helper/index.js");
const invoice = require("../../controllers/superadmin/controller/invoicecontroller.js");
const invoiceValidation = require("../../controllers/superadmin/validator/invoicevalidator.js");
const { superAdminAuth } = require("../../helper/superAdminAuth.js");

var routes = require("express").Router();

const validate = (schema) => (req, res, next) => {
  const { error } = schema.validate(req.body);
  if (error) return errorResponse(res, error.details.map((i) => i.message).join(","));
  next();
};

module.exports = (app) => {
  routes.use(superAdminAuth);

  routes.get("/next-no", invoice.getNextInvoiceNo);
  routes.get("/list", invoice.getInvoiceList);
  routes.get("/:id", invoice.getInvoiceById);
  routes.post("/create", validate(invoiceValidation.createInvoice), invoice.createInvoice);

  app.use("/invoice", routes);
};