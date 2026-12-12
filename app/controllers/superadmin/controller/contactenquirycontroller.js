const {
  successResponse,
  errorResponse,
  requiredmessage,
  updateModel: updateModelHelper,
  selectWithJoins,
} = require("../../../helper/index.js");

const FIELDS = ["enquiryId", "name", "company", "email", "phone", "subject", "message", "status", "created"];



// ---------------- ADMIN: LIST ----------------
const getContactEnquiryList = async (req, res) => {
  try {
    const list = await selectWithJoins(
      "contactenquiry",
      [],
      { delete: 0 },
      FIELDS,
      [["enquiryId", "DESC"]]
    );

    return successResponse(res, list, "Contact enquiry list fetched successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- ADMIN: GET BY ID ----------------
const getContactEnquiryById = async (req, res) => {
  try {
    const { id } = req.params;

    const rows = await selectWithJoins(
      "contactenquiry",
      [],
      { enquiryId: id, delete: 0 },
      FIELDS
    );

    if (rows.length === 0) {
      return requiredmessage(res, "Enquiry not found");
    }

    return successResponse(res, rows[0], "Contact enquiry fetched successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- ADMIN: DELETE (soft delete) ----------------
const deleteContactEnquiry = async (req, res) => {
  try {
    const { enquiryId } = req.body;

    const existing = await selectWithJoins(
      "contactenquiry",
      [],
      { enquiryId, delete: 0 },
      ["enquiryId"]
    );

    if (existing.length === 0) {
      return requiredmessage(res, "Enquiry not found");
    }

    await updateModelHelper(
      "contactenquiry",
      { delete: 1, updated: new Date() },
      { enquiryId }
    );

    return successResponse(res, {}, "Enquiry deleted successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

module.exports = {
  getContactEnquiryList,
  getContactEnquiryById,
  deleteContactEnquiry,
};