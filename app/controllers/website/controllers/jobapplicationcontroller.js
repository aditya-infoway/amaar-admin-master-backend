const fs = require("fs");
const {
    successResponse,
    errorResponse,
    saveModel,
} = require("../../../helper/index.js");

const removeFile = (file) => {
    if (file && file.path) fs.unlink(file.path, () => { });
};

const submitJobApplication = async (req, res) => {
    const file = req.file;
    try {
        const { fullName, email, phone, position, experience, location, coverLetter, website } = req.body;

        // honeypot filled => bot, fake success and save nothing
        if (website) {
            removeFile(file);
            return successResponse(res, {}, "Application submitted successfully");
        }

        if (!file) {
            return errorResponse(res, "Resume is required (PDF, DOC or DOCX)");
        }

        await saveModel("jobapplication", {
            fullName: fullName.trim(),
            email: email.trim().toLowerCase(),
            phone: phone.trim(),
            position: position.trim(),
            experience: experience.trim(),
            location: location ? location.trim() : null,
            coverLetter: coverLetter ? coverLetter.trim() : null,
            resumeName: String(file.originalname).slice(0, 255),
            resumePath: `Uploadimages/job_resume/${file.filename}`,
            status: "new",
            delete: 0,
        });

        return successResponse(res, {}, "Application submitted successfully");
    } catch (error) {
        removeFile(file);
        return errorResponse(res, "Something Went Wrong", error);
    }
};

module.exports = { submitJobApplication };