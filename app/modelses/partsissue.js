const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const attributes = {
    partsIssueId: { type: DataTypes.INTEGER, allowNull: false, primaryKey: true, autoIncrement: true },
    companyId: { type: DataTypes.INTEGER, allowNull: false },
    financialYearId: { type: DataTypes.INTEGER, allowNull: false },
    requestType: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "Issue" }, // Issue / Return
    issueNo: { type: DataTypes.STRING(50), allowNull: false },
    issueDate: { type: DataTypes.DATEONLY, allowNull: false },
    jobCardId: { type: DataTypes.INTEGER, allowNull: false },
    createdBy: { type: DataTypes.INTEGER, allowNull: true },
    createdType: { type: DataTypes.STRING(20), allowNull: true },
    created: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    delete: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  };

  const options = {
    tableName: "partsissue",
    comment: "",
    indexes: [
      { unique: true, fields: ["companyId", "financialYearId", "requestType", "issueNo"] },
      { fields: ["companyId", "jobCardId"] },
    ],
  };

  return sequelize.define("partsissue", attributes, options);
};