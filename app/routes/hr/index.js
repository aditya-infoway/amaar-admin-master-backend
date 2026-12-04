module.exports = (app) => {
    require("./employee.routes")(app);
  require("./attendance.routes")(app);
  require("./employeeregister.routes")(app);
  require("./employeeinterview.routes")(app);
};