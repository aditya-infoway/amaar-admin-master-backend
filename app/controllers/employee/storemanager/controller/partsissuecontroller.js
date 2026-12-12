const {
  successResponse,
  errorResponse,
  requiredmessage,
  selectWithJoins,
  saveModel,
} = require("../../../../helper/index.js");

const db = require("../../../../modelses");

const PartsIssue = db.partsissue;
const PartsIssueItem = db.partsissueitem;
const PartsIssueManager = db.partsissuemanager;

// ======================================================
// COMMON FUNCTION: GET ASSIGNED ISSUE IDS
// ======================================================
// ======================================================
// COMMON: sirf wahi issues jinme koi line abhi pending hai
// ======================================================
const filterPendingIssues = async (companyId, issues) => {
  if (!issues.length) return [];

  const issueIds = issues.map((i) => i.partsIssueId);

  const [lines, issuedRows, returnedRows] = await Promise.all([
    PartsIssueItem.findAll({
      where: { partsIssueId: issueIds, companyId, delete: 0 },
      attributes: ["partsIssueId", "partsIssueItemId", "qty"],
      raw: true,
    }),
    selectWithJoins("itemissue", [], { partsIssueId: issueIds, companyId, delete: 0 },
      ["partsIssueItemId", "qty"]),
    selectWithJoins("itemreturn", [], { partsIssueId: issueIds, companyId, delete: 0 },
      ["partsIssueItemId", "qty"]),
  ]);

  const sumByLine = (rows) => {
    const m = {};
    rows.forEach((r) => {
      m[r.partsIssueItemId] = (m[r.partsIssueItemId] || 0) + (Number(r.qty) || 0);
    });
    return m;
  };
  const issuedByLine = sumByLine(issuedRows);
  const returnedByLine = sumByLine(returnedRows);

  const typeById = {};
  issues.forEach((i) => { typeById[i.partsIssueId] = i.requestType; });

  const pending = new Set();
  lines.forEach((l) => {
    const done =
      typeById[l.partsIssueId] === "Return"
        ? returnedByLine[l.partsIssueItemId] || 0
        : issuedByLine[l.partsIssueItemId] || 0;
    if ((Number(l.qty) || 0) > done) pending.add(Number(l.partsIssueId));
  });

  return issues.filter((i) => pending.has(Number(i.partsIssueId)));
};
const getManagerAssignedIssueIds = async (companyId, employeeId) => {
  const assigned = await PartsIssueManager.findAll({
    where: { companyId, employeeId, delete: 0 },
    attributes: ["partsIssueId"],
    raw: true,
  });
  return [...new Set(assigned.map((r) => Number(r.partsIssueId)))];
};

// ======================================================
// 1. GET ASSIGNED PARTS ISSUE / RETURN LIST
// ======================================================
const getAssignedPartsIssues = async (req, res) => {
  try {
    const companyId = req.companyId;
    const employeeId = req.employeeId;
    if (!companyId || !employeeId)
      return requiredmessage(res, "Unauthorized. Please login again.");

    const { financialYearId, requestType, pendingOnly } = req.query;

    const partsIssueIds = await getManagerAssignedIssueIds(companyId, employeeId);
    if (!partsIssueIds.length)
      return successResponse(res, [], "No assigned parts issue found.");

    const where = { partsIssueId: partsIssueIds, companyId, delete: 0 };
    if (financialYearId) where.financialYearId = Number(financialYearId);
    if (requestType) where.requestType = requestType;

    let rows = await PartsIssue.findAll({
      where,
      order: [["partsIssueId", "DESC"]],
      raw: true,
    });

    // dropdown ke liye: poora issue/return ho chuka to mat dikhao
    if (pendingOnly === "1") {
      rows = await filterPendingIssues(companyId, rows);
    }

    if (!rows.length)
      return successResponse(res, [], "No assigned parts issue found.");

    const jobCardIds = [...new Set(rows.map((r) => Number(r.jobCardId)))];

    // status bhi lao taaki closed filter kar saken
    const jobCards = await selectWithJoins(
      "jobcard",
      [],
      { jobCardId: jobCardIds, companyId, delete: 0 },
      ["jobCardId", "jobCardNo", "jobCardStatus"],
    );

    const jobCardMap = {};
    const closedJobCardIds = new Set();

    jobCards.forEach((j) => {
      jobCardMap[j.jobCardId] = j.jobCardNo;
      if (String(j.jobCardStatus || "").toLowerCase() === "closed") {
        closedJobCardIds.add(Number(j.jobCardId));
      }
    });

    // Closed job cards ke issues hata do
    rows = rows.filter((r) => !closedJobCardIds.has(Number(r.jobCardId)));

    if (!rows.length)
      return successResponse(res, [], "No assigned parts issue found.");

    const issueIds = rows.map((r) => r.partsIssueId);

    const items = await PartsIssueItem.findAll({
      where: { partsIssueId: issueIds, companyId, delete: 0 },
      raw: true,
    });

    const itemSummary = {};
    items.forEach((item) => {
      if (!itemSummary[item.partsIssueId])
        itemSummary[item.partsIssueId] = { totalItems: 0, totalQty: 0 };
      itemSummary[item.partsIssueId].totalItems += 1;
      itemSummary[item.partsIssueId].totalQty += Number(item.qty) || 0;
    });

    const data = rows.map((row) => ({
      ...row,
      jobCardNo: jobCardMap[row.jobCardId] || "",
      totalItems: itemSummary[row.partsIssueId]?.totalItems || 0,
      totalQty: itemSummary[row.partsIssueId]?.totalQty || 0,
    }));

    return successResponse(res, data, "Assigned parts issue list fetched successfully.");
  } catch (error) {
    console.error("getAssignedPartsIssues error:", error);
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// ======================================================
// 2. GET ASSIGNED JOBCARDS DROPDOWN
// ======================================================
const getAssignedJobCards = async (req, res) => {
  try {
    const companyId = req.companyId;
    const employeeId = req.employeeId;
    if (!companyId || !employeeId)
      return requiredmessage(res, "Unauthorized. Please login again.");

    const { requestType, financialYearId } = req.query;

    const partsIssueIds = await getManagerAssignedIssueIds(companyId, employeeId);
    if (!partsIssueIds.length)
      return successResponse(res, [], "No assigned job cards found.");

    const where = { partsIssueId: partsIssueIds, companyId, delete: 0 };
    if (requestType) where.requestType = requestType;
    if (financialYearId) where.financialYearId = Number(financialYearId);

    const issues = await PartsIssue.findAll({
      where,
      attributes: ["partsIssueId", "issueNo", "requestType", "jobCardId", "issueDate"],
      order: [["partsIssueId", "DESC"]],
      raw: true,
    });

    // pending wale hi
    const visibleIssues = await filterPendingIssues(companyId, issues);
    if (!visibleIssues.length)
      return successResponse(res, [], "No assigned job cards found.");

    const jobCardIds = [...new Set(visibleIssues.map((r) => Number(r.jobCardId)))];

    const jobCards = await selectWithJoins(
      "jobcard",
      [],
      { jobCardId: jobCardIds, companyId, delete: 0 },
      ["jobCardId", "jobCardNo", "jobCardStatus"],
    );

    const jobCardMap = {};
    const openJobCardIds = new Set();

    jobCards.forEach((j) => {
      jobCardMap[j.jobCardId] = j.jobCardNo;
      if (String(j.jobCardStatus || "").toLowerCase() !== "closed") {
        openJobCardIds.add(Number(j.jobCardId));
      }
    });

    // sirf open job cards wali issues
    const finalIssues = visibleIssues.filter((issue) =>
      openJobCardIds.has(Number(issue.jobCardId)),
    );

    const data = finalIssues.map((issue) => ({
      id: issue.jobCardId,
      jobCardId: issue.jobCardId,
      jobCardNo: jobCardMap[issue.jobCardId] || "",
      partsIssueId: issue.partsIssueId,
      issueNo: issue.issueNo,
      requestType: issue.requestType,
      issueDate: issue.issueDate,
    }));

    return successResponse(res, data, "Assigned job cards fetched successfully.");
  } catch (error) {
    console.error("getAssignedJobCards error:", error);
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// ======================================================
// 3. GET ASSIGNED ISSUE NUMBERS BY JOBCARD
// ======================================================
const getAssignedIssueNumbers = async (req, res) => {
  try {
    const companyId = req.companyId;
    const employeeId = req.employeeId;
    const { jobCardId, requestType, financialYearId } = req.query;

    if (!companyId || !employeeId)
      return requiredmessage(res, "Unauthorized. Please login again.");
    if (!jobCardId) return errorResponse(res, "Job Card is required.");

    const partsIssueIds = await getManagerAssignedIssueIds(companyId, employeeId);

    if (!partsIssueIds.length)
      return successResponse(res, [], "No assigned issue numbers found.");

    const where = {
      partsIssueId: partsIssueIds,
      companyId,
      jobCardId: Number(jobCardId),
      delete: 0,
    };
    if (requestType) where.requestType = requestType;
    if (financialYearId) where.financialYearId = Number(financialYearId);

    const issues = await PartsIssue.findAll({
      where,
      attributes: ["partsIssueId", "issueNo", "requestType", "jobCardId", "issueDate"],
      order: [["partsIssueId", "DESC"]],
      raw: true,
    });

    // ✅ sirf wahi issues jinme qty pending hai
    const visibleIssues = await filterPendingIssues(companyId, issues);

    return successResponse(res, visibleIssues, "Assigned issue numbers fetched successfully.");
  } catch (error) {
    console.error("getAssignedIssueNumbers error:", error);
    return errorResponse(res, error.message || "Something Went Wrong", error);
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

    if (!companyId || !employeeId)
      return requiredmessage(res, "Unauthorized. Please login again.");
    if (!id || isNaN(Number(id)))
      return errorResponse(res, "Valid Parts Issue ID is required.");

    const assigned = await PartsIssueManager.findOne({
      where: { partsIssueId: Number(id), companyId, employeeId, delete: 0 },
      raw: true,
    });
    if (!assigned)
      return errorResponse(res, "This Parts Issue is not assigned to you.");

    const issue = await PartsIssue.findOne({
      where: { partsIssueId: Number(id), companyId, delete: 0 },
      raw: true,
    });
    if (!issue) return errorResponse(res, "Parts Issue not found.");

    const items = await PartsIssueItem.findAll({
      where: { partsIssueId: Number(id), companyId, delete: 0 },
      order: [["partsIssueItemId", "ASC"]],
      raw: true,
    });

    const jobCards = await selectWithJoins(
      "jobcard",
      [],
      { jobCardId: issue.jobCardId, companyId, delete: 0 },
      ["jobCardId", "jobCardNo"],
    );

    // ---- map items to page format ----
    const itemIds = [...new Set(items.map((i) => Number(i.itemId)))];
    const doneTable = issue.requestType === "Return" ? "itemreturn" : "itemissue";

    let mappedItems = [];
    if (itemIds.length) {
      const [masters, purchases, allIssues, allReturns, doneRows] =
        await Promise.all([
          selectWithJoins("itemmaster", [], { itemId: itemIds, companyId, delete: 0 },
            ["itemId", "openingStock", "itemCategoryId"]),
          selectWithJoins("purchasedetails", [], { itemId: itemIds, companyId, delete: 0 },
            ["itemId", "qty"]),
          selectWithJoins("itemissue", [], { itemId: itemIds, companyId, delete: 0 },
            ["itemId", "qty"]),
          selectWithJoins("itemreturn", [], { itemId: itemIds, companyId, delete: 0 },
            ["itemId", "qty"]),
          selectWithJoins(doneTable, [], { partsIssueId: Number(id), companyId, delete: 0 },
            ["partsIssueItemId", "qty"]),
        ]);

      const sumBy = (rows, key) => {
        const m = {};
        rows.forEach((r) => (m[r[key]] = (m[r[key]] || 0) + (Number(r.qty) || 0)));
        return m;
      };
      const purchased = sumBy(purchases, "itemId");
      const issuedAll = sumBy(allIssues, "itemId");
      const returnedAll = sumBy(allReturns, "itemId");
      const doneByLine = sumBy(doneRows, "partsIssueItemId");

      const masterById = {};
      masters.forEach((m) => (masterById[String(m.itemId)] = m));

      const locIds = [
        ...new Set(
          items
            .map((i) => i.itemLocation)
            .filter((v) => v && /^\d+$/.test(String(v)))
            .map(Number),
        ),
      ];
      const catIds = [
        ...new Set(masters.map((m) => m.itemCategoryId).filter(Boolean).map(Number)),
      ];
      const locRows = locIds.length
        ? await selectWithJoins("location", [], { locationId: locIds, companyId, delete: 0 },
            ["locationId", "locationName"])
        : [];
      const catRows = catIds.length
        ? await selectWithJoins("itemcategory", [], { itemCategoryId: catIds, companyId, delete: 0 },
            ["itemCategoryId", "categoryName"])
        : [];
      const locName = {};
      locRows.forEach((l) => (locName[String(l.locationId)] = l.locationName));
      const catName = {};
      catRows.forEach((c) => (catName[String(c.itemCategoryId)] = c.categoryName));

      mappedItems = items.map((i) => {
        const m = masterById[String(i.itemId)] || {};
        const available =
          (Number(m.openingStock) || 0) +
          (purchased[i.itemId] || 0) -
          (issuedAll[i.itemId] || 0) +
          (returnedAll[i.itemId] || 0);
        return {
          id: i.partsIssueItemId,
          itemId: Number(i.itemId),
          itemCode: i.itemCode || "",
          itemName: i.itemName || "",
          hsnCode: i.hsnCode || "",
          unit: i.unit || "",
          itemLocation: locName[String(i.itemLocation)] || i.itemLocation || "",
          itemCategory: catName[String(m.itemCategoryId)] || "",
          orderQty: Number(i.qty) || 0,
          issuedQty: doneByLine[i.partsIssueItemId] || 0,
          availableQty: available,
        };
      });
    }

    return successResponse(
      res,
      {
        ...issue,
        jobCardNo: jobCards[0]?.jobCardNo || "",
        items: mappedItems,
      },
      "Parts Issue details fetched successfully.",
    );
  } catch (error) {
    console.error("getAssignedPartsIssueDetail error:", error);
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// ======================================================
// 5. ISSUE / RETURN ONE LINE (store manager)
// ======================================================
const issuePartsIssueItem = async (req, res) => {
  try {
    const companyId = req.companyId;
    const employeeId = req.employeeId;
    if (!companyId || !employeeId)
      return requiredmessage(res, "Unauthorized. Please login again.");

    const { partsIssueItemId, qty, issueNo, issueDate, financialYearId } = req.body;
    const doQty = Number(qty);
    if (!partsIssueItemId)
      return errorResponse(res, "Parts issue item id is required");
    if (!doQty || doQty <= 0)
      return errorResponse(res, "Qty must be greater than 0");

    const line = await PartsIssueItem.findOne({
      where: { partsIssueItemId, companyId, delete: 0 },
      raw: true,
    });
    if (!line) return errorResponse(res, "Parts issue line not found");

    const assigned = await PartsIssueManager.findOne({
      where: { partsIssueId: line.partsIssueId, companyId, employeeId, delete: 0 },
      raw: true,
    });
    if (!assigned)
      return errorResponse(res, "This Parts Issue is not assigned to you.");

    const head = await PartsIssue.findOne({
      where: { partsIssueId: line.partsIssueId, companyId, delete: 0 },
      raw: true,
    });
    if (!head) return errorResponse(res, "Parts Issue not found.");

    const isReturn = head.requestType === "Return";
    const doneTable = isReturn ? "itemreturn" : "itemissue";
    const verb = isReturn ? "returned" : "issued";

    const prior = await selectWithJoins(
      doneTable, [], { partsIssueItemId, companyId, delete: 0 }, ["qty"],
    );
    const alreadyDone = prior.reduce((s, r) => s + (Number(r.qty) || 0), 0);
    const orderQty = Number(line.qty) || 0;
    const remaining = orderQty - alreadyDone;

    if (remaining <= 0)
      return errorResponse(res, `The full quantity (${orderQty}) for this item has already been ${verb}.`);
    if (doQty > remaining)
      return errorResponse(res, `Only ${remaining} left (Requested: ${orderQty}, Already ${verb}: ${alreadyDone}).`);

    if (!isReturn) {
      const [m] = await selectWithJoins(
        "itemmaster", [], { itemId: line.itemId, companyId, delete: 0 }, ["openingStock"],
      );
      const sum = async (t) =>
        (await selectWithJoins(t, [], { itemId: line.itemId, companyId, delete: 0 }, ["qty"]))
          .reduce((s, r) => s + (Number(r.qty) || 0), 0);
      const available =
        (Number(m?.openingStock) || 0) +
        (await sum("purchasedetails")) -
        (await sum("itemissue")) +
        (await sum("itemreturn"));
      if (doQty > available)
        return errorResponse(res, `Not enough stock available. Only ${available} in stock right now.`);
    }

    const common = {
      companyId,
      financialYearId: financialYearId || null,
      partsIssueId: line.partsIssueId,
      partsIssueItemId: line.partsIssueItemId,
      jobCardId: head.jobCardId,
      itemId: line.itemId,
      qty: doQty,
      delete: 0,
    };

    if (isReturn) {
      await saveModel("itemreturn", {
        ...common,
        returnNo: issueNo || null,
        returnDate: issueDate || new Date(),
        receivedBy: employeeId,
      });
    } else {
      await saveModel("itemissue", {
        ...common,
        issueNo: issueNo || null,
        issueDate: issueDate || new Date(),
        issuedBy: employeeId,
        billNo: null,
      });
    }

    return successResponse(
      res,
      { issued: doQty },
      isReturn ? "Item return accepted successfully" : "Item issued successfully",
    );
  } catch (error) {
    console.error("issuePartsIssueItem error:", error);
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};
// ======================================================
// STORE MANAGER REGISTER: jo issue/return actually save hua, wahi
// ======================================================
const getStoreIssueHistory = async (req, res) => {
  try {
    const companyId = req.companyId;
    const employeeId = req.employeeId;
    if (!companyId || !employeeId)
      return requiredmessage(res, "Unauthorized. Please login again.");

    const { financialYearId } = req.query;

    const partsIssueIds = await getManagerAssignedIssueIds(companyId, employeeId);
    if (!partsIssueIds.length)
      return successResponse(res, [], "No entries found.");

    const where = { partsIssueId: partsIssueIds, companyId, delete: 0 };
    if (financialYearId) where.financialYearId = Number(financialYearId);

    const [issued, returned] = await Promise.all([
      selectWithJoins("itemissue", [], where, [
        "itemIssueId", "partsIssueId", "jobCardId", "qty",
        "issueNo", "issueDate", "issuedBy", "created",
      ]),
      selectWithJoins("itemreturn", [], where, [
        "itemReturnId", "partsIssueId", "jobCardId", "qty",
        "returnNo", "returnDate", "receivedBy", "created",
      ]),
    ]);

    // issueNo + type ke hisaab se group (ek save = ek row)
    const groups = {};
    const add = (type, r, no, date, by, id) => {
      const key = `${type}_${no}_${r.partsIssueId}`;
      if (!groups[key]) {
        groups[key] = {
          id,
          partsIssueId: Number(r.partsIssueId),
          requestType: type,
          issueNo: no || "",
          issueDate: date,
          jobCardId: Number(r.jobCardId),
          managerId: by,
          totalItems: 0,
          totalQty: 0,
          created: r.created,
        };
      }
      groups[key].totalItems += 1;
      groups[key].totalQty += Number(r.qty) || 0;
    };
    issued.forEach((r) => add("Issue", r, r.issueNo, r.issueDate, r.issuedBy, r.itemIssueId));
    returned.forEach((r) => add("Return", r, r.returnNo, r.returnDate, r.receivedBy, r.itemReturnId));

    const rows = Object.values(groups).sort(
      (a, b) => new Date(b.created) - new Date(a.created),
    );
    if (!rows.length) return successResponse(res, [], "No entries found.");

    const jobCardIds = [...new Set(rows.map((r) => r.jobCardId).filter(Boolean))];
    const jobCards = jobCardIds.length
      ? await selectWithJoins("jobcard", [], { jobCardId: jobCardIds, companyId, delete: 0 },
          ["jobCardId", "jobCardNo"])
      : [];
    const jobCardMap = {};
    jobCards.forEach((j) => (jobCardMap[j.jobCardId] = j.jobCardNo));

    const empIds = [...new Set(rows.map((r) => r.managerId).filter(Boolean))];
    const emps = empIds.length
      ? await selectWithJoins("employee", [], { employeeId: empIds, companyId, delete: 0 },
          ["employeeId", "employeeName"])
      : [];
    const empMap = {};
    emps.forEach((e) => (empMap[e.employeeId] = e.employeeName));

    const data = rows.map((r) => ({
      ...r,
      jobCardNo: jobCardMap[r.jobCardId] || "",
      requestedBy: empMap[r.managerId] || "",
    }));

    return successResponse(res, data, "Store issue history fetched successfully.");
  } catch (error) {
    console.error("getStoreIssueHistory error:", error);
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};
module.exports = {
  getAssignedPartsIssues,
  getStoreIssueHistory,
  getAssignedJobCards,
  getAssignedIssueNumbers,
  getAssignedPartsIssueDetail,
  issuePartsIssueItem,
};