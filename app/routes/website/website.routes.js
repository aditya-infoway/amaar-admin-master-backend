const fs = require("fs");
const rateLimit = require("express-rate-limit");
const { errorResponse } = require("../../helper/index.js");
const { createDocUploader } = require("../../middleware/documentUpload.js");
const contactController = require("../../controllers/website/controllers/contactenquirycontroller.js");
const careerController = require("../../controllers/website/controllers/jobapplicationcontroller.js");
const contactValidation = require("../../controllers/website/validator/contactvalidator.js");
const careerValidation = require("../../controllers/website/validator/careervalidator.js");

var routes = require("express").Router();

const limiter = (max, minutes) =>
    rateLimit({
        windowMs: minutes * 60 * 1000,
        max,
        standardHeaders: true,
        legacyHeaders: false,
        handler: (req, res) =>
            errorResponse(res, "Too many submissions from your network. Please try again later."),
    });

const resumeUpload = createDocUploader("job_resume").single("resume");

const uploadResume = (req, res, next) => {
    resumeUpload(req, res, (err) => {
        if (err) {
            return errorResponse(
                res,
                err.code === "LIMIT_FILE_SIZE" ? "Resume must be 5 MB or smaller" : err.message
            );
        }
        next();
    });
};

// validate + delete the uploaded resume if validation fails
const validate = (schema) => (req, res, next) => {
    const { error } = schema.validate(req.body);
    if (error) {
        if (req.file && req.file.path) fs.unlink(req.file.path, () => { });
        return errorResponse(res, error.details.map((i) => i.message).join(","));
    }
    next();
};

// PUBLIC: no superAdminAuth here
module.exports = (app) => {
    routes.post(
        "/contact",
        limiter(5, 15),
        validate(contactValidation.submitContact),
        contactController.submitContactEnquiry
    );

    routes.post(
        "/apply",
        limiter(3, 60),
        uploadResume,
        validate(careerValidation.submitCareer),
        careerController.submitJobApplication
    );

    app.use("/website-public", routes);
};