const { errorResponse } = require("../../helper/index.js");
const invoice = require("../../controllers/superadmin/controller/invoicecontroller.js");
const invoiceValidation = require("../../controllers/superadmin/validator/invoicevalidator.js");
const { superAdminAuth } = require("../../helper/superAdminAuth.js");

const express = require("express");
const routes = express.Router();
const publicRoutes = express.Router();

const validate = (schema) => (req, res, next) => {
  const { error } = schema.validate(req.body);
  if (error) return errorResponse(res, error.details.map((i) => i.message).join(","));
  next();
};

// ---- PUBLIC (login nahi chahiye, QR scan ke liye, signature se verify hota hai) ----
publicRoutes.get("/public-pdf/:id", invoice.publicInvoicePdf);

// ---- PRIVATE (superAdminAuth ke saath) ----
routes.use(superAdminAuth);

routes.get("/next-no", invoice.getNextInvoiceNo);
routes.get("/list", invoice.getInvoiceList);
routes.get("/print/:id", invoice.printInvoice);
routes.get("/print2/:id", invoice.printInvoice2);
routes.get("/:id", invoice.getInvoiceById);
routes.post("/create", validate(invoiceValidation.createInvoice), invoice.createInvoice);

module.exports = (app) => {
  // public pehle mount karo, warna routes.use(superAdminAuth) isse bhi rok dega
  app.use("/invoice", publicRoutes);
  app.use("/invoice", routes);
};