const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const attributes = {
    partsIssueManagerId: { type: DataTypes.INTEGER, allowNull: false, primaryKey: true, autoIncrement: true },
    partsIssueId: { type: DataTypes.INTEGER, allowNull: false },
    companyId: { type: DataTypes.INTEGER, allowNull: false },
    employeeId: { type: DataTypes.INTEGER, allowNull: false },
    delete: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  };

  const options = {
    tableName: "partsissuemanager",
    comment: "",
    indexes: [{ fields: ["partsIssueId"] }],
  };

  return sequelize.define("partsissuemanager", attributes, options);
};