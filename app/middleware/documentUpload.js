const multer = require("multer");
const path = require("path");
const fs = require("fs");

// Same as createUploader, but for documents (resume: PDF / DOC / DOCX)
const createDocUploader = (subfolder) => {
    const uploadPath = path.join("./Uploadimages", subfolder);

    if (!fs.existsSync(uploadPath)) {
        fs.mkdirSync(uploadPath, { recursive: true });
    }

    const storage = multer.diskStorage({
        destination: function (req, file, cb) {
            cb(null, uploadPath);
        },
        filename: function (req, file, cb) {
            const ext = path.extname(file.originalname);
            // random number so resume links cannot be guessed
            const uniqueName =
                subfolder + "_" + Date.now() + "_" + Math.round(Math.random() * 1e9) + ext;
            cb(null, uniqueName);
        },
    });

    const fileFilter = (req, file, cb) => {
        const allowed = /^\.(pdf|doc|docx)$/;
        const isValid = allowed.test(path.extname(file.originalname).toLowerCase());
        if (isValid) {
            cb(null, true);
        } else {
            cb(new Error("Only PDF, DOC or DOCX files are allowed"));
        }
    };

    return multer({
        storage,
        fileFilter,
        limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
    });
};

module.exports = { createDocUploader };