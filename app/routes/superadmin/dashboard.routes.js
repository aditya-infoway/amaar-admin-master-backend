const dashboard = require("../../controllers/superadmin/controller/dashboardcontroller.js");
const { superAdminAuth } = require("../../helper/superAdminAuth.js");

var routes = require("express").Router();

module.exports = (app) => {
    routes.use(superAdminAuth);

    routes.get("/overview", dashboard.getOverview);

    app.use("/dashboard", routes);
};