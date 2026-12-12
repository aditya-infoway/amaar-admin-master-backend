const {
    successResponse,
    errorResponse,
    saveModel,
} = require("../../../helper/index.js");

const submitContactEnquiry = async (req, res) => {
    try {
        const { name, company, email, phone, subject, message, website } = req.body;

        // honeypot filled => bot, fake success and save nothing
        if (website) {
            return successResponse(res, {}, "Enquiry submitted successfully");
        }

        await saveModel("contactenquiry", {
            name: name.trim(),
            company: company ? company.trim() : null,
            email: email.trim().toLowerCase(),
            phone: phone.trim(),
            subject: subject.trim(),
            message: message.trim(),
            status: "new",
            delete: 0,
        });

        return successResponse(res, {}, "Enquiry submitted successfully");
    } catch (error) {
        return errorResponse(res, "Something Went Wrong", error);
    }
};

module.exports = { submitContactEnquiry };