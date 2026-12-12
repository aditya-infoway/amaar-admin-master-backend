const { errorResponse } = require("../../helper/index.js");
const contactEnquiry = require("../../controllers/superadmin/controller/contactenquirycontroller.js");
const contactValidation = require("../../controllers/superadmin/validator/contactenquiryvalidator.js");
const { superAdminAuth } = require("../../helper/superAdminAuth.js");

var routes = require("express").Router();

const validate = (schema) => (req, res, next) => {
    const { error } = schema.validate(req.body);
    if (error) {
        return errorResponse(res, error.details.map((i) => i.message).join(","));
    }
    next();
};

module.exports = (app) => {
    routes.use(superAdminAuth);

    routes.get("/list", contactEnquiry.getContactEnquiryList);

    routes.get("/:id", contactEnquiry.getContactEnquiryById);

    routes.delete(
        "/delete",
        validate(contactValidation.deleteContactEnquiry),
        contactEnquiry.deleteContactEnquiry
    );

    app.use("/master/contact-enquiry", routes);
};                       