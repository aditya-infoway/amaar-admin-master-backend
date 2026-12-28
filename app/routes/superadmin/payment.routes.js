const { errorResponse } = require("../../helper/index.js");
const payment = require("../../controllers/superadmin/controller/paymentcontroller.js");
const paymentValidation = require("../../controllers/superadmin/validator/paymentvalidator.js");
const { superAdminAuth } = require("../../helper/superAdminAuth.js");
const { printCashReceipt } = require("../../controllers/superadmin/controller/cashreceiptprintcontroller.js");
const { printBankReceipt } = require("../../controllers/superadmin/controller/bankreceiptprintcontroller.js");
const bankPdf = require("../../controllers/superadmin/controller/bankpdfcontroller.js");
const { createUploader } = require("../../middleware/upload.js");
const { cleanupProof } = require("../../helper/paymentProof.js");
var routes = require("express").Router();

const validate = (schema) => (req, res, next) => {
  const { error } = schema.validate(req.body || {});
  if (error) {
    const message = error.details.map((i) => i.message).join(",");
    return errorResponse(res, message);
  }
  next();
};

// multer ka error (file size / type) bhi normal JSON response me jaye
const uploadSingle = createUploader("payment-proof").single("paymentProof");
const uploadProof = (req, res, next) => {
  uploadSingle(req, res, (err) => (err ? errorResponse(res, err.message) : next()));
};
const proofUpload = [uploadProof, cleanupProof];

module.exports = (app) => {
  routes.use(superAdminAuth);

  routes.get("/next-voucher-no", payment.getNextVoucherNo);

  // Cash / Bank Payment
  routes.get("/cash/list", payment.getCashPaymentList);
  routes.post("/cash/create", proofUpload, validate(paymentValidation.createCashPayment), payment.createCashPayment);
  routes.get("/bank/list", payment.getBankPaymentList);
  routes.post("/bank/create", proofUpload, validate(paymentValidation.createBankPayment), payment.createBankPayment);
  routes.get("/bank/pdf/:id", bankPdf.getBankPdfs); // NEFT / RTGS: cheque + form PDF

  // Books
  routes.get("/cash-book", payment.getCashBook);
  routes.get("/bank-book", payment.getBankBook);

  // Cash / Bank Receipt
  routes.get("/cash-receipt/list", payment.getCashReceiptList);
  routes.post("/cash-receipt/create", proofUpload, validate(paymentValidation.createCashReceipt), payment.createCashReceipt);
  routes.get("/cash-receipt/print/:id", printCashReceipt);
  routes.get("/bank-receipt/list", payment.getBankReceiptList);
  routes.post("/bank-receipt/create", proofUpload, validate(paymentValidation.createBankReceipt), payment.createBankReceipt);
  routes.get("/bank-receipt/print/:id", printBankReceipt);

  // Contra
  routes.get("/contra/list", payment.getContraList);
  routes.post("/contra/create", proofUpload, validate(paymentValidation.createContra), payment.createContra);

  app.use("/payment", routes);
};