const {
  successResponse,
  errorResponse,
  requiredmessage,
  selectWithJoins,
} = require("../../../helper/index.js");
const { getFinancialYearById } = require("../../../helper/financialYear.js");
const { generateVoucherNo } = require("../../../helper/billNoGenerator.js");

const db = require("../../../modelses");
const JobCard = db.jobcard;
const JobCardComplaint = db.jobcardcomplaint;
const sequelize = db.sequelize;
const { Op } = db.Sequelize;
const PartsIssueLabour = db.partsissuelabour;

// Service advisor static (frontend ke advisorOptions se same id rakho)
const ADVISORS = { 1: "Advisor A" };

const genJobCardNo = (companyId, financialYearId) =>
  generateVoucherNo({
    companyId,
    financialYearId,
    tableName: "jobcard",
    idColumn: "jobCardId",
    prefixFor: "JOBCARD",
  });

const toInt = (v) => (v === "" || v === null || v === undefined ? null : Number(v));
const toDate = (v) => (v ? v : null);
const toJson = (v) => (v ? JSON.stringify(v) : null);
const fromJson = (v) => {
  try {
    return v ? JSON.parse(v) : { ops: [] };
  } catch (e) {
    return { ops: [] };
  }
};

// inspection se gate pass / customer / vehicle backend khud lega
const getInspection = async (inspectionId, companyId) => {
  const rows = await selectWithJoins(
    "inspection",
    [],
    { inspectionId, companyId, delete: 0 },
    ["inspectionId", "gatePassNo", "customerName", "vehicleNumber", "vehicleModel"],
  );
  return rows[0] || null;
};

const buildFields = (body, insp) => ({
  jobCardDate: body.jobCardDate,
  jobCardTime: body.jobCardTime,
  inspectionId: insp.inspectionId,
  gatePassNo: insp.gatePassNo || null,
  customerName: insp.customerName || null,
  vehicleNumber: insp.vehicleNumber || null,
  vehicleModel: insp.vehicleModel || null,
  jobTypeId: toInt(body.jobType),
  serviceTypeId: toInt(body.serviceType),
  technicalDiagnosis: toJson(body.technicalDiagnosis),
  priority: body.priority,
  estimatedDeliveryDate: toDate(body.estimatedDeliveryDate),
  serviceAdvisorId: toInt(body.serviceAdvisor),
  jobCardRemarks: body.jobCardRemarks ? String(body.jobCardRemarks).trim() : null,
  jobCardStatus: body.jobCardStatus,
});

// same complaint dobara aaye to ek hi rakho
const uniqueComplaintIds = (complaints) => [
  ...new Set(complaints.map((c) => Number(c.value))),
];

const saveComplaints = (jobCardId, companyId, complaints, t) =>
  JobCardComplaint.bulkCreate(
    uniqueComplaintIds(complaints).map((complaintId) => ({
      jobCardId,
      companyId,
      complaintId,
      delete: 0,
    })),
    { transaction: t },
  );

// ---------------- NEXT NO (preview) ----------------
const getNextJobCardNo = async (req, res) => {
  try {
    const companyId = req.companyId;
    const { financialYearId } = req.query;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");
    if (!financialYearId)
      return errorResponse(res, "Financial Year not found. Please select a company year.");

    const fy = await getFinancialYearById(financialYearId, companyId);
    if (!fy) return errorResponse(res, "Invalid Financial Year.");

    const { billNo, fyLabel } = await genJobCardNo(companyId, fy.financialYearId);
    return successResponse(
      res,
      { jobCardNo: billNo, fyLabel, financialYearId: fy.financialYearId },
      "Job card number generated successfully",
    );
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// ---------------- CREATE ----------------
const createJobCard = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { financialYearId, inspectionId, complaints, createdBy, createdType } = req.body;

    const fy = await getFinancialYearById(financialYearId, companyId);
    if (!fy) return errorResponse(res, "Invalid Financial Year.");

    const insp = await getInspection(inspectionId, companyId);
    if (!insp) return errorResponse(res, "Selected inspection was not found.");

    // ek inspection ka ek hi job card
    const existing = await JobCard.findOne({
      where: { inspectionId, companyId, delete: 0 },
      attributes: ["jobCardNo"],
      raw: true,
    });
    if (existing)
      return errorResponse(
        res,
        `Job card already created for this inspection (${existing.jobCardNo}).`,
      );

    // jobCardNo save ke time hi generate, race ho to 3 baar retry
    let row = null;
    for (let attempt = 0; attempt < 3 && !row; attempt++) {
      const { billNo } = await genJobCardNo(companyId, fy.financialYearId);
      const t = await sequelize.transaction();
      try {
        row = await JobCard.create(
          {
            companyId,
            financialYearId: fy.financialYearId,
            jobCardNo: billNo,
            ...buildFields(req.body, insp),
            createdBy: createdBy || null,
            createdType: createdType || null,
            delete: 0,
          },
          { transaction: t },
        );
        await saveComplaints(row.jobCardId, companyId, complaints, t);
        await t.commit();
      } catch (err) {
        await t.rollback();
        row = null;
        if (err?.name !== "SequelizeUniqueConstraintError" || attempt === 2) throw err;
      }
    }

    return successResponse(
      res,
      { jobCardId: row.jobCardId, jobCardNo: row.jobCardNo },
      "Job card created successfully",
    );
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// ---------------- LIST ----------------
const getJobCardList = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { financialYearId, jobCardStatus, excludeStatus } = req.query;
    const where = { companyId, delete: 0 };
    if (financialYearId) where.financialYearId = financialYearId;
    if (jobCardStatus) where.jobCardStatus = jobCardStatus;
    if (excludeStatus) where.jobCardStatus = { [Op.ne]: excludeStatus };

    const rows = await selectWithJoins(
      "jobcard",
      [],
      where,
      [
        "jobCardId", "jobCardNo", "financialYearId", "jobCardDate", "jobCardTime",
        "inspectionId", "gatePassNo", "customerName", "vehicleNumber", "vehicleModel",
        "priority", "serviceAdvisorId", "jobCardStatus", "createdBy", "createdType", "created",
      ],
      [["jobCardId", "DESC"]],
    );

    // createdBy (id) -> company / employee ka naam
    const ids = [...new Set(rows.map((r) => r.createdBy).filter(Boolean))];
    const creatorMap = {};
    if (ids.length) {
      const companies = await selectWithJoins("company", [], { companyId: ids, delete: 0 }, ["companyId", "companyName"]);
      (companies || []).forEach((c) => (creatorMap[String(c.companyId)] = c.companyName));
      const employees = await selectWithJoins("employee", [], { employeeId: ids, delete: 0 }, ["employeeId", "employeeName"]);
      (employees || []).forEach((e) => {
        if (!creatorMap[String(e.employeeId)]) creatorMap[String(e.employeeId)] = e.employeeName;
      });
    }

    const data = rows.map((r) => ({
      ...r,
      registrationNumber: r.vehicleNumber, // list column "Reg. No." ke liye
      serviceAdvisor: ADVISORS[r.serviceAdvisorId] || "",
      createdBy: creatorMap[String(r.createdBy)] || r.createdBy,
      createdType: r.createdType || "",
    }));

    return successResponse(res, data, "Job card list fetched successfully");
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// ---------------- GET BY ID ----------------
// ---------------- GET BY ID ----------------
const getJobCardById = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { id } = req.params;
    const row = await JobCard.findOne({
      where: { jobCardId: id, companyId, delete: 0 },
      raw: true,
    });
    if (!row) return errorResponse(res, "Job card not found.");

    const comps = await JobCardComplaint.findAll({
      where: { jobCardId: id, companyId, delete: 0 },
      order: [["jobCardComplaintId", "ASC"]],
      attributes: ["complaintId"],
      raw: true,
    });

    // 👇 Names resolve karein
    const [jobTypeRows, serviceTypeRows, complaintRows, inspectionRows] = await Promise.all([
      row.jobTypeId
        ? selectWithJoins("jobtype", [], { jobTypeId: row.jobTypeId, companyId, delete: 0 }, ["jobTypeId", "jobTypeName"])
        : [],
      row.serviceTypeId
        ? selectWithJoins("servicetype", [], { serviceTypeId: row.serviceTypeId, companyId, delete: 0 }, ["serviceTypeId", "serviceTypeName"])
        : [],
      comps.length
        ? selectWithJoins("complaint", [], { complaintId: comps.map((c) => c.complaintId), companyId, delete: 0 }, ["complaintId", "complaintName"])
        : [],
      row.inspectionId
        ? selectWithJoins("inspection", [], { inspectionId: row.inspectionId, companyId, delete: 0 }, ["inspectionId", "inspectionNo"])
        : [],
    ]);

    const complaintMap = new Map(complaintRows.map((c) => [Number(c.complaintId), c.complaintName]));
    const advisorName = ADVISORS[row.serviceAdvisorId] || "";

    return successResponse(
      res,
      {
        ...row,
        id: String(row.jobCardId),
        inspectionId: String(row.inspectionId),
        inspectionNo: inspectionRows[0]?.inspectionNo || "",
        jobType: row.jobTypeId ? String(row.jobTypeId) : "",
        jobTypeName: jobTypeRows[0]?.jobTypeName || "",
        serviceType: row.serviceTypeId ? String(row.serviceTypeId) : "",
        serviceTypeName: serviceTypeRows[0]?.serviceTypeName || "",
        serviceAdvisor: row.serviceAdvisorId ? String(row.serviceAdvisorId) : "",
        serviceAdvisorName: advisorName,
        technicalDiagnosis: fromJson(row.technicalDiagnosis),
        estimatedDeliveryDate: row.estimatedDeliveryDate || "",
        complaints: comps.length
          ? comps.map((c) => ({
              value: String(c.complaintId),
              complaintName: complaintMap.get(Number(c.complaintId)) || "",
            }))
          : [{ value: "", complaintName: "" }],
      },
      "Job card fetched successfully",
    );
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// ---------------- UPDATE (jobCardNo / FY change nahi hota) ----------------
const updateJobCard = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { id, inspectionId, complaints } = req.body;

    const row = await JobCard.findOne({ where: { jobCardId: id, companyId, delete: 0 } });
    if (!row) return errorResponse(res, "Job card not found.");

    const insp = await getInspection(inspectionId, companyId);
    if (!insp) return errorResponse(res, "Selected inspection was not found.");

    // inspection badli hai to us inspection ka job card pehle se na ho
    const clash = await JobCard.findOne({
      where: { inspectionId, companyId, delete: 0, jobCardId: { [Op.ne]: id } },
      attributes: ["jobCardNo"],
      raw: true,
    });
    if (clash)
      return errorResponse(
        res,
        `Job card already created for this inspection (${clash.jobCardNo}).`,
      );

    const t = await sequelize.transaction();
    try {
      await row.update({ ...buildFields(req.body, insp), updated: new Date() }, { transaction: t });
      await JobCardComplaint.update(
        { delete: 1 },
        { where: { jobCardId: id, companyId }, transaction: t },
      );
      await saveComplaints(row.jobCardId, companyId, complaints, t);
      await t.commit();
    } catch (err) {
      await t.rollback();
      throw err;
    }

    return successResponse(res, { jobCardId: row.jobCardId }, "Job card updated successfully");
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// ---------------- DELETE (soft) ----------------
const deleteJobCard = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const id = req.body?.id ?? req.query?.id;
    if (!id) return errorResponse(res, "Job card id is required.");

    const row = await JobCard.findOne({ where: { jobCardId: id, companyId, delete: 0 } });
    if (!row) return errorResponse(res, "Job card not found.");

    await row.update({ delete: 1, updated: new Date() });
    await JobCardComplaint.update({ delete: 1 }, { where: { jobCardId: id, companyId } });
    return successResponse(res, {}, "Job card deleted successfully");
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};
// store manager ne jo actually issue / return kiya, wahi qty
const getActualPartLines = async (companyId, heads) => {
  if (!heads.length) return [];

  const where = { partsIssueId: heads.map((h) => h.partsIssueId), companyId, delete: 0 };

  const [lines, issuedRows, returnedRows] = await Promise.all([
    selectWithJoins("partsissueitem", [], where,
      ["partsIssueItemId", "partsIssueId", "itemId", "itemCode", "itemName", "hsnCode", "unit"]),
    selectWithJoins("itemissue", [], where, ["partsIssueItemId", "qty"]),
    selectWithJoins("itemreturn", [], where, ["partsIssueItemId", "qty"]),
  ]);

  const sumByLine = (rows) => {
    const m = {};
    rows.forEach((r) => {
      m[r.partsIssueItemId] = (m[r.partsIssueItemId] || 0) + (Number(r.qty) || 0);
    });
    return m;
  };
  const issued = sumByLine(issuedRows);
  const returned = sumByLine(returnedRows);
  const typeById = new Map(heads.map((h) => [Number(h.partsIssueId), h.requestType]));

  return lines
    .map((l) => ({
      ...l,
      qty:
        (typeById.get(Number(l.partsIssueId)) === "Return" ? returned : issued)[l.partsIssueItemId] || 0,
    }))
    .filter((l) => l.qty > 0); // jo issue nahi hua wo hata do
};
// ---------------- CLOSE DETAILS (parts net + labour) ----------------
const getJobCardCloseDetails = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");
    const jobCardId = Number(req.query.jobCardId);
    if (!jobCardId) return errorResponse(res, "Job card id is required.");

    // parts
    const heads = await selectWithJoins(
      "partsissue", [], { companyId, jobCardId, delete: 0 }, ["partsIssueId", "requestType"],
    );
    const typeById = {};
    heads.forEach((h) => (typeById[h.partsIssueId] = h.requestType));

    let parts = [];
    if (heads.length) {
          const lines = await getActualPartLines(companyId, heads);
      const byItem = new Map();
      lines.forEach((l) => {
        const q = Number(l.qty) || 0;
        const cur = byItem.get(l.itemId) || {
          itemId: Number(l.itemId), itemCode: l.itemCode || "", itemName: l.itemName || "",
          hsnCode: l.hsnCode || "", unit: l.unit || "", issuedQty: 0, returnedQty: 0,
        };
        if (typeById[l.partsIssueId] === "Return") cur.returnedQty += q;
        else cur.issuedQty += q;
        byItem.set(l.itemId, cur);
      });
      parts = [...byItem.values()].map((p) => ({ ...p, netQty: p.issuedQty - p.returnedQty }));
    }

    // labour
    const labRows = await PartsIssueLabour.findAll({
      where: { companyId, jobCardId, delete: 0 },
      order: [["partsIssueLabourId", "ASC"]],
      raw: true,
    });
    const ids = [...new Set(labRows.map((r) => r.labourCodeId))];
    const masters = ids.length
      ? await db.labourcode.findAll({
          where: { companyId, labourCodeId: { [Op.in]: ids } },
          attributes: ["labourCodeId", "labourCode", "labourName"],
          raw: true,
        })
      : [];
    const mById = new Map(masters.map((m) => [Number(m.labourCodeId), m]));
    const labour = labRows.map((r) => {
      const m = mById.get(Number(r.labourCodeId)) || {};
      return {
        id: r.partsIssueLabourId,
        labourCode: m.labourCode || "",
        labourName: m.labourName || "",
        amount: Number(r.total) || 0,
      };
    });

    return successResponse(res, { parts, labour }, "Job card details fetched successfully");
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// ---------------- CLOSE ----------------
const closeJobCard = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { jobCardId, closeDate, remarks, createdBy } = req.body;
    if (!jobCardId) return errorResponse(res, "Job Card is required");
    if (!closeDate) return errorResponse(res, "Close date is required");

    const row = await JobCard.findOne({ where: { jobCardId, companyId, delete: 0 } });
    if (!row) return errorResponse(res, "Job card not found.");
    if (row.jobCardStatus === "Closed")
      return errorResponse(res, "This job card is already closed.");

    await row.update({
      jobCardStatus: "Closed",
      closeDate,
      closeRemarks: remarks || null,
      closedBy: createdBy || null,
      updated: new Date(),
    });

    return successResponse(res, { jobCardId: row.jobCardId }, "Job card closed successfully");
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// ---------------- CLOSED LIST ----------------
const getJobCardCloseList = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { financialYearId, excludeInvoiced } = req.query;

    const where = {
      companyId,
      delete: 0,
      jobCardStatus: "Closed",
    };
    if (financialYearId) where.financialYearId = financialYearId;

    // sirf Create Invoice page ke liye: jinka invoice ban chuka hai wo hata do
    // (financialYearId jaan-boojh ke nahi lagaya, kisi bhi year ka invoice ho to hat jaye)
    if (excludeInvoiced) {
      const invoiced = await selectWithJoins(
        "invoice", [], { companyId, delete: 0 }, ["jobCardId"],
      );
      const invoicedIds = [
        ...new Set(invoiced.map((i) => Number(i.jobCardId)).filter(Boolean)),
      ];
      if (invoicedIds.length) {
        where.jobCardId = { [Op.notIn]: invoicedIds };
      }
    }

    const rows = await selectWithJoins(
      "jobcard",
      [],
      where,
      [
        "jobCardId", "jobCardNo", "financialYearId", "jobCardDate", "jobCardTime",
        "inspectionId", "gatePassNo", "customerName", "vehicleNumber", "vehicleModel",
        "priority", "serviceAdvisorId", "jobCardStatus",
        "closeDate", "closeRemarks", "closedBy",
        "createdBy", "createdType", "created",
      ],
      [["jobCardId", "DESC"]],
    );

    if (!rows.length) {
      return successResponse(res, [], "Job card close list fetched successfully");
    }

    const jobCardIds = rows.map((r) => r.jobCardId);

    // ---------- PARTS SUMMARY ----------
    const heads = await selectWithJoins(
      "partsissue",
      [],
      { companyId, jobCardId: jobCardIds, delete: 0 },
      ["partsIssueId", "jobCardId", "requestType"],
    );

    const typeById = {};
    heads.forEach((h) => {
      typeById[h.partsIssueId] = h.requestType;
    });

    const partsLines = await getActualPartLines(companyId, heads);

    // jobCardId -> { totalItems (unique), totalQty (net) }
    const partsSummary = {};
    jobCardIds.forEach((id) => {
      partsSummary[id] = { totalItems: 0, totalQty: 0 };
    });

    const headById = new Map(heads.map((h) => [h.partsIssueId, h]));
    const byJobItem = {}; // key = `${jobCardId}_${itemId}`
    partsLines.forEach((l) => {
      const head = headById.get(l.partsIssueId);
      if (!head) return;

      const jobCardId = head.jobCardId;
      const key = `${jobCardId}_${l.itemId}`;
      if (!byJobItem[key]) {
        byJobItem[key] = { jobCardId, itemId: l.itemId, issued: 0, returned: 0 };
      }
      const q = Number(l.qty) || 0;
      if (typeById[l.partsIssueId] === "Return") {
        byJobItem[key].returned += q;
      } else {
        byJobItem[key].issued += q;
      }
    });

    Object.values(byJobItem).forEach((item) => {
      const net = item.issued - item.returned;
      if (net > 0) {
        partsSummary[item.jobCardId].totalItems += 1;
        partsSummary[item.jobCardId].totalQty += net;
      }
    });

    // ---------- LABOUR SUMMARY ----------
    const labRows = await PartsIssueLabour.findAll({
      where: { companyId, jobCardId: { [Op.in]: jobCardIds }, delete: 0 },
      attributes: ["jobCardId", "total"],
      raw: true,
    });

    const labourSummary = {};
    jobCardIds.forEach((id) => (labourSummary[id] = 0));
    labRows.forEach((r) => {
      labourSummary[r.jobCardId] = (labourSummary[r.jobCardId] || 0) + (Number(r.total) || 0);
    });

    // ---------- NAME MAPPING ----------
    const ids = [...new Set(rows.map((r) => r.createdBy).filter(Boolean))];
    const creatorMap = {};
    if (ids.length) {
      const companies = await selectWithJoins(
        "company",
        [],
        { companyId: ids, delete: 0 },
        ["companyId", "companyName"],
      );
      (companies || []).forEach((c) => (creatorMap[String(c.companyId)] = c.companyName));

      const employees = await selectWithJoins(
        "employee",
        [],
        { employeeId: ids, delete: 0 },
        ["employeeId", "employeeName"],
      );
      (employees || []).forEach((e) => {
        if (!creatorMap[String(e.employeeId)]) {
          creatorMap[String(e.employeeId)] = e.employeeName;
        }
      });
    }

    // ---------- FINAL DATA ----------
    const data = rows.map((r) => {
      const p = partsSummary[r.jobCardId] || { totalItems: 0, totalQty: 0 };
      return {
        id: String(r.jobCardId),
        jobCardCloseId: r.jobCardId,
        jobCardId: r.jobCardId,
        jobCardNo: r.jobCardNo,
        closeDate: r.closeDate,
        closeRemarks: r.closeRemarks,
        jobCardStatus: r.jobCardStatus,
        customerName: r.customerName,
        vehicleNumber: r.vehicleNumber,
        registrationNumber: r.vehicleNumber,
        vehicleModel: r.vehicleModel,
        gatePassNo: r.gatePassNo,
        priority: r.priority,
        serviceAdvisor: ADVISORS[r.serviceAdvisorId] || "",
        totalItems: p.totalItems,
        totalQty: p.totalQty,
        labourTotal: labourSummary[r.jobCardId] || 0,
        createdBy: creatorMap[String(r.createdBy)] || r.createdBy,
        createdType: r.createdType || "",
        created: r.created,
      };
    });

    return successResponse(res, data, "Job card close list fetched successfully");
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

module.exports = {
  getNextJobCardNo,
  createJobCard,
  getJobCardList,
  getJobCardById,
  updateJobCard,
  deleteJobCard,
  getJobCardCloseDetails,
  getJobCardCloseList,
  closeJobCard,
};