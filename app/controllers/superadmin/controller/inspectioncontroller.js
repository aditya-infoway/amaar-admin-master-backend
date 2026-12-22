const path = require("path");
const {
  successResponse,
  errorResponse,
  requiredmessage,
  saveModel,
  updateModel: updateModelHelper,
  selectWithJoins,
  toFullUrl,
} = require("../../../helper/index.js");
const { getFinancialYearById } = require("../../../helper/financialYear.js");
const { generateVoucherNo } = require("../../../helper/billNoGenerator.js");
const fs = require("fs");
const plain = (r) => (r && r.toJSON ? r.toJSON() : r);
const { Op } = require("sequelize");
const FIELDS = [
  "inspectionId", "companyId", "financialYearId", "inspectionNo", "gatePassNo",
  "inspectionDate", "inspectionTime", "customerName", "vehicleNumber",
  "vehicleModel", "kmReading", "engine", "gearbox", "brake", "hydraulicSystem",
  "suspension", "electricalSystem", "tyre", "bodyChassis", "oilLeakage",
  "existingDamage", "inspectionRemarks", "inspectionPhotos",
  "createdBy", "createdType", "created", "updated",
];

// ---------- photos helpers ----------
const getPhotoPaths = (files) =>
  ((files && files.inspectionPhotos) || []).map((f) =>
    path.join("Uploadimages/inspection", f.filename).replace(/\\/g, "/")
  );

const parsePhotos = (value) => {
  try {
    const arr = JSON.parse(value || "[]");
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    return [];
  }
};

const mapRow = (row) => ({
  ...row,
  inspectionPhotos: parsePhotos(row.inspectionPhotos).map(toFullUrl),
});

// ---------- Inspection No (FY wise: "26-27/001") ----------


// ---------- Inspection No (Labour jaisa generator, apna alag counter) ----------
const genInspectionNo = (companyId, financialYearId) =>
  generateVoucherNo({
    companyId,
    financialYearId,
    tableName: "inspection",
    idColumn: "inspectionId",
    prefixFor: "INSPECTION",
  });

// ---------------- NEXT NO (form preview) ----------------
const getNextInspectionNo = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { financialYearId } = req.query;
    if (!financialYearId) {
      return errorResponse(res, "Financial Year not found. Please select a company year.");
    }
    const fy = await getFinancialYearById(financialYearId, companyId);
    if (!fy) return errorResponse(res, "Invalid Financial Year.");

    const { billNo, fyLabel } = await genInspectionNo(companyId, fy.financialYearId);
    return successResponse(
      res,
      { inspectionNo: billNo, fyLabel, financialYearId: fy.financialYearId },
      "Inspection number generated successfully",
    );
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// ---------------- GATE PASS OPTIONS (vehicle entry ka entryNo) ----------------
const getGatePassOptions = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { financialYearId } = req.query;
    const where = { companyId, status: "IN", delete: 0 };
    if (financialYearId) where.financialYearId = financialYearId;

    const list = await selectWithJoins(
      "vehicleentry", [], where,
      ["vehicleEntryId", "entryNo", "vehicleNumber", "vehicleType", "driverName", "mobileNumber", "company"],
      [["vehicleEntryId", "DESC"]]
    );

    const data = (list || [])
      .filter((v) => v.entryNo)
      .map((v) => ({
        id: String(v.vehicleEntryId),
        label: v.entryNo,
        entryNo: v.entryNo,
        vehicleNumber: v.vehicleNumber,
        driverName: v.driverName,
        mobileNumber: v.mobileNumber,
        company: v.company,
      }));

    return successResponse(res, data, "Gate pass list fetched successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- CREATE ----------------
const createInspection = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const b = req.body;

    const fy = await getFinancialYearById(b.financialYearId, companyId);
    if (!fy) return errorResponse(res, "Invalid Financial Year.");

    // inspectionNo save ke time hi generate hota hai (race ho to 3 baar retry)
    let created = null;
    for (let attempt = 0; attempt < 3 && !created; attempt++) {
      const { billNo } = await genInspectionNo(companyId, fy.financialYearId);
      try {
        created = await saveModel("inspection", {
          companyId,
          financialYearId: fy.financialYearId,
          inspectionNo: billNo,
          gatePassNo: b.gatePassNo || null,
          inspectionDate: b.inspectionDate,
          inspectionTime: b.inspectionTime,
          customerName: b.customerName,
          vehicleNumber: b.vehicleNumber,
          vehicleModel: b.vehicleModel || null,
          kmReading: b.kmReading || null,
          engine: b.engine || null,
          gearbox: b.gearbox || null,
          brake: b.brake || null,
          hydraulicSystem: b.hydraulicSystem || null,
          suspension: b.suspension || null,
          electricalSystem: b.electricalSystem || null,
          tyre: b.tyre || null,
          bodyChassis: b.bodyChassis || null,
          oilLeakage: b.oilLeakage || null,
          existingDamage: b.existingDamage || null,
          inspectionRemarks: b.inspectionRemarks || null,
          inspectionPhotos: JSON.stringify(getPhotoPaths(req.files)),
          createdBy: b.createdBy || null,
          createdType: b.createdType || null,
          delete: 0,
        });
      } catch (err) {
        if (err?.name !== "SequelizeUniqueConstraintError" || attempt === 2) throw err;
      }
    }

    return successResponse(res, mapRow(plain(created)), "Inspection created successfully");
  } catch (error) {
    if (error?.name === "SequelizeUniqueConstraintError") {
      return errorResponse(res, "This Inspection number already exists. Please try again.");
    }
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- LIST ----------------
// ---------------- LIST ----------------
const getInspectionList = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { financialYearId, excludeJobCard, jobCardId } = req.query;
    const where = { companyId, delete: 0 };
    if (financialYearId) where.financialYearId = financialYearId;

    // sirf Job Card form ke dropdown ke liye: jinka job card ban chuka hai wo hata do
    // (edit mode me current job card ka inspection list me rehna chahiye)
    if (excludeJobCard) {
      const jobCardWhere = { companyId, delete: 0 };
      if (jobCardId) jobCardWhere.jobCardId = { [Op.ne]: Number(jobCardId) };

      const jobCards = await selectWithJoins(
        "jobcard", [], jobCardWhere, ["inspectionId"]
      );
      const usedIds = [
        ...new Set((jobCards || []).map((j) => Number(plain(j).inspectionId)).filter(Boolean)),
      ];
      if (usedIds.length) where.inspectionId = { [Op.notIn]: usedIds };
    }

    const list = ((await selectWithJoins(
      "inspection", [], where, FIELDS, [["inspectionId", "DESC"]]
    )) || []).map(plain);

    // createdBy (id) -> company / employee ka naam
    const ids = [...new Set(list.map((i) => i.createdBy).filter(Boolean))];
    const creatorMap = {};
    if (ids.length) {
      const companies = await selectWithJoins("company", [], { companyId: ids, delete: 0 }, ["companyId", "companyName"]);
      (companies || []).forEach((c) => (creatorMap[String(c.companyId)] = c.companyName));
      const employees = await selectWithJoins("employee", [], { employeeId: ids, delete: 0 }, ["employeeId", "employeeName"]);
      (employees || []).forEach((e) => {
        if (!creatorMap[String(e.employeeId)]) creatorMap[String(e.employeeId)] = e.employeeName;
      });
    }

    const data = list.map((i) => ({
      ...mapRow(i),
      createdBy: creatorMap[String(i.createdBy)] || i.createdBy,
    }));

    return successResponse(res, data, "Inspection list fetched successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- GET BY ID ----------------
const getInspectionById = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { id } = req.params;
    const rows = await selectWithJoins(
      "inspection", [], { inspectionId: id, companyId, delete: 0 }, FIELDS
    );
    if (!rows || rows.length === 0) return requiredmessage(res, "Inspection not found");

    return successResponse(res, mapRow(plain(rows[0])), "Inspection fetched successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- UPDATE ----------------
// inspectionNo / financialYearId edit me change nahi hote. Nayi photos purani me add hoti hain.
const updateInspection = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const b = req.body;

    const existing = await selectWithJoins(
      "inspection", [], { inspectionId: b.inspectionId, companyId, delete: 0 },
      ["inspectionId", "inspectionPhotos"]
    );
    if (!existing || existing.length === 0) return requiredmessage(res, "Inspection not found");

    const payload = {
      gatePassNo: b.gatePassNo || null,
      inspectionDate: b.inspectionDate,
      inspectionTime: b.inspectionTime,
      customerName: b.customerName,
      vehicleNumber: b.vehicleNumber,
      vehicleModel: b.vehicleModel || null,
      kmReading: b.kmReading || null,
      engine: b.engine || null,
      gearbox: b.gearbox || null,
      brake: b.brake || null,
      hydraulicSystem: b.hydraulicSystem || null,
      suspension: b.suspension || null,
      electricalSystem: b.electricalSystem || null,
      tyre: b.tyre || null,
      bodyChassis: b.bodyChassis || null,
      oilLeakage: b.oilLeakage || null,
      existingDamage: b.existingDamage || null,
      inspectionRemarks: b.inspectionRemarks || null,
      updated: new Date(),
    };

    // frontend full URL bhejta hai, DB me relative path hai, dono ko same format me lao
    const toRel = (p) => {
      const s = String(p);
      const i = s.indexOf("Uploadimages/");
      return i >= 0 ? s.slice(i) : s;
    };

    let toRemove = [];
    try {
      const parsed = JSON.parse(b.removePhotos || "[]");
      toRemove = (Array.isArray(parsed) ? parsed : []).map(toRel);
    } catch (e) {
      toRemove = [];
    }

    const newPhotos = getPhotoPaths(req.files);
    const oldPhotos = parsePhotos(plain(existing[0]).inspectionPhotos);
    const keptPhotos = oldPhotos.filter((p) => !toRemove.includes(toRel(p)));

    if (newPhotos.length || toRemove.length) {
      payload.inspectionPhotos = JSON.stringify([...keptPhotos, ...newPhotos]);
    }

    await updateModelHelper("inspection", payload, { inspectionId: b.inspectionId, companyId });

    // DB update ke baad disk se removed files hatao (optional)
    oldPhotos
      .filter((p) => toRemove.includes(toRel(p)))
      .forEach((p) => {
        fs.unlink(path.join(process.cwd(), toRel(p)), () => {});
      });

    return successResponse(res, {}, "Inspection updated successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

// ---------------- DELETE (soft) ----------------
const deleteInspection = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

    const { inspectionId } = req.body;
    const existing = await selectWithJoins(
      "inspection", [], { inspectionId, companyId, delete: 0 }, ["inspectionId"]
    );
    if (!existing || existing.length === 0) return requiredmessage(res, "Inspection not found");

    await updateModelHelper(
      "inspection",
      { delete: 1, updated: new Date() },
      { inspectionId, companyId }
    );

    return successResponse(res, {}, "Inspection deleted successfully");
  } catch (error) {
    return errorResponse(res, "Something Went Wrong", error);
  }
};

module.exports = {
  getNextInspectionNo,
  getGatePassOptions,
  createInspection,
  getInspectionList,
  getInspectionById,
  updateInspection,
  deleteInspection,
};