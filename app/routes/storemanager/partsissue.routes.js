const partsIssue = require(
  "../../controllers/employee/storemanager/controller/partsissuecontroller.js"
);

const { employeeAuth } = require("../../helper/employeeAuth.js");

const routes = require("express").Router();

module.exports = (app) => {
  routes.use(employeeAuth);

  // 1. Assigned Job Cards
  routes.get(
    "/jobcards",
    partsIssue.getAssignedJobCards
  );

  // 2. Issue Numbers by Job Card
  routes.get(
    "/issue-numbers",
    partsIssue.getAssignedIssueNumbers
  );

  // 3. Assigned Parts Issue / Return List
  routes.get(
    "/list",
    partsIssue.getAssignedPartsIssues
  );

  // 4. Parts Issue / Return Details
  routes.get(
    "/:id",
    partsIssue.getAssignedPartsIssueDetail
  );

  app.use("/storemanager/partsissue", routes);
};