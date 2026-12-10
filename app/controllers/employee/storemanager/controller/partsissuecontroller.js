const {
  successResponse,
  errorResponse,
  requiredmessage,
  selectWithJoins,
} =require("../../../../helper/index.js");

const db = require("../../../../modelses");

const PartsIssue = db.partsissue;
const PartsIssueItem = db.partsissueitem;
const PartsIssueManager = db.partsissuemanager;


// ======================================================
// COMMON FUNCTION: GET ASSIGNED ISSUE IDS
// ======================================================

const getManagerAssignedIssueIds = async (companyId, employeeId) => {
  const assigned = await PartsIssueManager.findAll({
    where: {
      companyId,
      employeeId,
      delete: 0,
    },
    attributes: ["partsIssueId"],
    raw: true,
  });

  return [
    ...new Set(
      assigned.map((r) => Number(r.partsIssueId))
    ),
  ];
};


// ======================================================
// 1. GET ASSIGNED PARTS ISSUE / RETURN LIST
// ======================================================

const getAssignedPartsIssues = async (req, res) => {
  try {
    const companyId = req.companyId;
    const employeeId = req.employeeId;

    if (!companyId || !employeeId) {
      return requiredmessage(
        res,
        "Unauthorized. Please login again."
      );
    }

    const { financialYearId, requestType } = req.query;

    const partsIssueIds = await getManagerAssignedIssueIds(
      companyId,
      employeeId
    );

    if (!partsIssueIds.length) {
      return successResponse(
        res,
        [],
        "No assigned parts issue found."
      );
    }

    const where = {
      partsIssueId: partsIssueIds,
      companyId,
      delete: 0,
    };

    if (financialYearId) {
      where.financialYearId = Number(financialYearId);
    }

    if (requestType) {
      where.requestType = requestType;
    }

    const rows = await PartsIssue.findAll({
      where,
      order: [["partsIssueId", "DESC"]],
      raw: true,
    });

    if (!rows.length) {
      return successResponse(
        res,
        [],
        "No assigned parts issue found."
      );
    }

    const issueIds = rows.map(
      (r) => r.partsIssueId
    );

    // Get Job Card Details

    const jobCardIds = [
      ...new Set(rows.map((r) => Number(r.jobCardId))),
    ];

    const jobCards = await selectWithJoins(
      "jobcard",
      [],
      {
        jobCardId: jobCardIds,
        companyId,
        delete: 0,
      },
      ["jobCardId", "jobCardNo"]
    );

    const jobCardMap = {};

    jobCards.forEach((j) => {
      jobCardMap[j.jobCardId] = j.jobCardNo;
    });

    // Get Items Summary

    const items = await PartsIssueItem.findAll({
      where: {
        partsIssueId: issueIds,
        companyId,
        delete: 0,
      },
      raw: true,
    });

    const itemSummary = {};

    items.forEach((item) => {
      if (!itemSummary[item.partsIssueId]) {
        itemSummary[item.partsIssueId] = {
          totalItems: 0,
          totalQty: 0,
        };
      }

      itemSummary[item.partsIssueId].totalItems += 1;

      itemSummary[item.partsIssueId].totalQty +=
        Number(item.qty) || 0;
    });

    const data = rows.map((row) => ({
      ...row,

      jobCardNo:
        jobCardMap[row.jobCardId] || "",

      totalItems:
        itemSummary[row.partsIssueId]?.totalItems || 0,

      totalQty:
        itemSummary[row.partsIssueId]?.totalQty || 0,
    }));

    return successResponse(
      res,
      data,
      "Assigned parts issue list fetched successfully."
    );

  } catch (error) {
    console.error(
      "getAssignedPartsIssues error:",
      error
    );

    return errorResponse(
      res,
      error.message || "Something Went Wrong",
      error
    );
  }
};


// ======================================================
// 2. GET ASSIGNED JOBCARDS DROPDOWN
// ======================================================

const getAssignedJobCards = async (req, res) => {
  try {
    const companyId = req.companyId;
    const employeeId = req.employeeId;

    if (!companyId || !employeeId) {
      return requiredmessage(
        res,
        "Unauthorized. Please login again."
      );
    }

    const { requestType, financialYearId } = req.query;

    // Get Assigned Issue IDs

    const partsIssueIds = await getManagerAssignedIssueIds(
      companyId,
      employeeId
    );

    if (!partsIssueIds.length) {
      return successResponse(
        res,
        [],
        "No assigned job cards found."
      );
    }

    // Get Parts Issue Records

    const where = {
      partsIssueId: partsIssueIds,
      companyId,
      delete: 0,
    };

    if (requestType) {
      where.requestType = requestType;
    }

    if (financialYearId) {
      where.financialYearId = Number(financialYearId);
    }

    const issues = await PartsIssue.findAll({
      where,
      attributes: [
        "partsIssueId",
        "issueNo",
        "requestType",
        "jobCardId",
        "issueDate",
      ],
      order: [["partsIssueId", "DESC"]],
      raw: true,
    });

    if (!issues.length) {
      return successResponse(
        res,
        [],
        "No assigned job cards found."
      );
    }

    // Get Unique Job Card IDs

    const jobCardIds = [
      ...new Set(
        issues.map((r) => Number(r.jobCardId))
      ),
    ];

    // Fetch Job Card Details

    const jobCards = await selectWithJoins(
      "jobcard",
      [],
      {
        jobCardId: jobCardIds,
        companyId,
        delete: 0,
      },
      ["jobCardId", "jobCardNo"]
    );

    const jobCardMap = {};

    jobCards.forEach((j) => {
      jobCardMap[j.jobCardId] = j.jobCardNo;
    });

    // Prepare Dropdown Data

    const data = issues.map((issue) => ({
      id: issue.jobCardId,
      jobCardId: issue.jobCardId,

      jobCardNo:
        jobCardMap[issue.jobCardId] || "",

      partsIssueId: issue.partsIssueId,
      issueNo: issue.issueNo,

      requestType: issue.requestType,
      issueDate: issue.issueDate,
    }));

    return successResponse(
      res,
      data,
      "Assigned job cards fetched successfully."
    );

  } catch (error) {
    console.error(
      "getAssignedJobCards error:",
      error
    );

    return errorResponse(
      res,
      error.message || "Something Went Wrong",
      error
    );
  }
};


// ======================================================
// 3. GET ASSIGNED ISSUE NUMBERS BY JOBCARD
// ======================================================

const getAssignedIssueNumbers = async (req, res) => {
  try {
    const companyId = req.companyId;
    const employeeId = req.employeeId;

    const {
      jobCardId,
      requestType,
      financialYearId,
    } = req.query;

    if (!companyId || !employeeId) {
      return requiredmessage(
        res,
        "Unauthorized. Please login again."
      );
    }

    if (!jobCardId) {
      return errorResponse(
        res,
        "Job Card is required."
      );
    }

    const partsIssueIds = await getManagerAssignedIssueIds(
      companyId,
      employeeId
    );

    if (!partsIssueIds.length) {
      return successResponse(
        res,
        [],
        "No assigned issue numbers found."
      );
    }

    const where = {
      partsIssueId: partsIssueIds,
      companyId,
      jobCardId: Number(jobCardId),
      delete: 0,
    };

    if (requestType) {
      where.requestType = requestType;
    }

    if (financialYearId) {
      where.financialYearId = Number(financialYearId);
    }

    const issues = await PartsIssue.findAll({
      where,
      attributes: [
        "partsIssueId",
        "issueNo",
        "requestType",
        "jobCardId",
        "issueDate",
      ],
      order: [["partsIssueId", "DESC"]],
      raw: true,
    });

    return successResponse(
      res,
      issues,
      "Assigned issue numbers fetched successfully."
    );

  } catch (error) {
    console.error(
      "getAssignedIssueNumbers error:",
      error
    );

    return errorResponse(
      res,
      error.message || "Something Went Wrong",
      error
    );
  }
};


// ======================================================
// 4. GET ASSIGNED PARTS ISSUE / RETURN DETAIL
// ======================================================

const getAssignedPartsIssueDetail = async (req, res) => {
  try {
    const companyId = req.companyId;
    const employeeId = req.employeeId;

    const { id } = req.params;

    if (!companyId || !employeeId) {
      return requiredmessage(
        res,
        "Unauthorized. Please login again."
      );
    }

    if (!id || isNaN(Number(id))) {
      return errorResponse(
        res,
        "Valid Parts Issue ID is required."
      );
    }

    // Verify Store Manager Assignment

    const assigned = await PartsIssueManager.findOne({
      where: {
        partsIssueId: Number(id),
        companyId,
        employeeId,
        delete: 0,
      },
      raw: true,
    });

    if (!assigned) {
      return errorResponse(
        res,
        "This Parts Issue is not assigned to you."
      );
    }

    // Get Header

    const issue = await PartsIssue.findOne({
      where: {
        partsIssueId: Number(id),
        companyId,
        delete: 0,
      },
      raw: true,
    });

    if (!issue) {
      return errorResponse(
        res,
        "Parts Issue not found."
      );
    }

    // Get Items

    const items = await PartsIssueItem.findAll({
      where: {
        partsIssueId: Number(id),
        companyId,
        delete: 0,
      },
      order: [
        ["partsIssueItemId", "ASC"],
      ],
      raw: true,
    });

    // Get Job Card

    const jobCards = await selectWithJoins(
      "jobcard",
      [],
      {
        jobCardId: issue.jobCardId,
        companyId,
        delete: 0,
      },
      ["jobCardId", "jobCardNo"]
    );

    return successResponse(
      res,
      {
        ...issue,

        jobCardNo:
          jobCards[0]?.jobCardNo || "",

        items,
      },
      "Parts Issue details fetched successfully."
    );

  } catch (error) {
    console.error(
      "getAssignedPartsIssueDetail error:",
      error
    );

    return errorResponse(
      res,
      error.message || "Something Went Wrong",
      error
    );
  }
};


// ======================================================
// EXPORT CONTROLLERS
// ======================================================

module.exports = {
  getAssignedPartsIssues,
  getAssignedJobCards,
  getAssignedIssueNumbers,
  getAssignedPartsIssueDetail,
};