const { errorResponse } = require("../../helper/index.js");
const account = require("../../controllers/superadmin/controller/accountcontroller.js");
const accountValidation = require("../../controllers/superadmin/validator/accountvalidator.js");
const { superAdminAuth } = require("../../helper/superAdminAuth.js");
const { createUploader } = require("../../middleware/upload.js");

const accountUpload = createUploader("account_kyc");

var routes = require("express").Router();

const validate = (schema) => (req, res, next) => {
  const { error } = schema.validate(req.body);
  if (error) {
    const message = error.details.map((i) => i.message).join(",");
    return errorResponse(res, message);
  }
  next();
};

const accountFiles = accountUpload.fields([
  { name: "aadharImage", maxCount: 1 },
  { name: "panImage", maxCount: 1 },
  { name: "gstImage", maxCount: 1 },
  { name: "bankLogo", maxCount: 1 },
]);

module.exports = (app) => {
  routes.use(superAdminAuth);

  // multer pehle, taaki validate() ko req.body mile
  routes.post("/create", accountFiles, validate(accountValidation.createAccount), account.createAccount);
  routes.post("/bulk-import", account.bulkImportAccount);
  routes.get("/list", account.getAccountList);
  routes.get("/cash/list", account.getCashAccountList);
  routes.get("/bank/list", account.getBankAccountList);
  routes.get("/supplier/list", account.getSupplierAccountList);
  routes.get("/customer/list", account.getCustomerAccountList);
  routes.get("/opposite/list", account.getOppAccountList);
  routes.get("/sundry-creditor/list", account.getSundryCreditorAccountList);
  routes.get("/:id", account.getAccountById);
  routes.put("/update", accountFiles, validate(accountValidation.updateAccount), account.updateAccount);
  routes.delete("/delete", validate(accountValidation.deleteAccount), account.deleteAccount);

  app.use("/master/account", routes);
};