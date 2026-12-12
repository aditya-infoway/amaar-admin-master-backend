const {
    successResponse,
    errorResponse,
    requiredmessage,
    saveModel,
    updateModel: updateModelHelper,
    selectWithJoins,
} = require("../../../helper/index.js");

const FIELDS = [
    "applicationId", "fullName", "email", "phone", "position", "experience",
    "location", "coverLetter", "resumeName", "resumePath", "status", "created",
];




// ---------------- ADMIN: LIST ----------------
const getJobApplicationList = async (req, res) => {
    try {
        const list = await selectWithJoins(
            "jobapplication",
            [],
            { delete: 0 },
            FIELDS,
            [["applicationId", "DESC"]]
        );

        return successResponse(res, list, "Job application list fetched successfully");
    } catch (error) {
        return errorResponse(res, "Something Went Wrong", error);
    }
};

// ---------------- ADMIN: GET BY ID ----------------
const getJobApplicationById = async (req, res) => {
    try {
        const { id } = req.params;

        const rows = await selectWithJoins(
            "jobapplication",
            [],
            { applicationId: id, delete: 0 },
            FIELDS
        );

        if (rows.length === 0) {
            return requiredmessage(res, "Application not found");
        }

        return successResponse(res, rows[0], "Job application fetched successfully");
    } catch (error) {
        return errorResponse(res, "Something Went Wrong", error);
    }
};

// ---------------- ADMIN: DELETE (soft delete) ----------------
const deleteJobApplication = async (req, res) => {
    try {
        const { applicationId } = req.body;

        const existing = await selectWithJoins(
            "jobapplication",
            [],
            { applicationId, delete: 0 },
            ["applicationId"]
        );

        if (existing.length === 0) {
            return requiredmessage(res, "Application not found");
        }

        await updateModelHelper(
            "jobapplication",
            { delete: 1, updated: new Date() },
            { applicationId }
        );

        return successResponse(res, {}, "Application deleted successfully");
    } catch (error) {
        return errorResponse(res, "Something Went Wrong", error);
    }
};

module.exports = {
    getJobApplicationList,
    getJobApplicationById,
    deleteJobApplication,
};