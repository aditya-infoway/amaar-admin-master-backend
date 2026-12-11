const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const attributes = {
    partsIssueLabourId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      primaryKey: true,
      autoIncrement: true,
    },
    companyId: { type: DataTypes.INTEGER, allowNull: false },
    financialYearId: { type: DataTypes.INTEGER, allowNull: false },
    jobCardId: { type: DataTypes.INTEGER, allowNull: false },
    labourCodeId: { type: DataTypes.INTEGER, allowNull: false },
    qty: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    rate: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    taxPercent: { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 0 },
    amount: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    total: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    createdBy: { type: DataTypes.INTEGER, allowNull: true },
    createdType: { type: DataTypes.STRING(20), allowNull: true },
    created: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    delete: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  };

  const options = {
    tableName: "partsissuelabour",
    comment: "",
    indexes: [
      { fields: ["companyId", "jobCardId"] },
      { fields: ["companyId", "labourCodeId"] },
    ],
  };

  return sequelize.define("partsissuelabour", attributes, options);
};