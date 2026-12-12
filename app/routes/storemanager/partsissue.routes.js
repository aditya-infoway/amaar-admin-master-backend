const partsIssue = require(
  "../../controllers/employee/storemanager/controller/partsissuecontroller.js"
);
const itemRequest = require(
  "../../controllers/superadmin/controller/itemrequestcontroller.js"
);

const { employeeAuth } = require("../../helper/employeeAuth.js");

const routes = require("express").Router();

module.exports = (app) => {
  routes.use(employeeAuth);

  // 1. Assigned Job Cards
  routes.get("/jobcards", partsIssue.getAssignedJobCards);

  // 2. Issue Numbers by Job Card
  routes.get("/issue-numbers", partsIssue.getAssignedIssueNumbers);

  // 3. Assigned Parts Issue / Return List
  routes.get("/list", partsIssue.getAssignedPartsIssues);

  // 4. Next Issue / Return No (same ISS series as work order flow)
  routes.get("/next-issue-no", itemRequest.getNextStoreIssueNo);

  // 5. Issue / Return one line
  routes.post("/issue", partsIssue.issuePartsIssueItem);
routes.get("/history", partsIssue.getStoreIssueHistory);
  // 6. Parts Issue / Return Details (hamesha sabse last me)
  routes.get("/:id", partsIssue.getAssignedPartsIssueDetail);

  app.use("/storemanager/partsissue", routes);
};