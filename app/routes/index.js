module.exports = (app) => {
    require("./master")(app);
    require("./superadmin")(app);
    require("./website")(app);
    require("./security")(app);
    require("./saleexecutive")(app);
    require("./hr")(app);
    require("./storemanager")(app);
    require("./contractor")(app);
    require("./employeereusable.routes.js")(app);
    require("./cutting")(app);
};