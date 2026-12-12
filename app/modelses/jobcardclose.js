const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const attributes = {
    jobCardCloseId: { type: DataTypes.INTEGER, allowNull: false, primaryKey: true, autoIncrement: true },
    companyId: { type: DataTypes.INTEGER, allowNull: false },
    financialYearId: { type: DataTypes.INTEGER, allowNull: false },
    closeDate: { type: DataTypes.DATEONLY, allowNull: false },
    jobCardId: { type: DataTypes.INTEGER, allowNull: false },
    remarks: { type: DataTypes.TEXT, allowNull: true },
    partsNetQty: { type: DataTypes.DECIMAL(15, 2), allowNull: false, defaultValue: 0 },
    labourTotal: { type: DataTypes.DECIMAL(15, 2), allowNull: false, defaultValue: 0 },
    createdBy: { type: DataTypes.INTEGER, allowNull: true },
    createdType: { type: DataTypes.STRING(20), allowNull: true },
    created: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    delete: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  };

  const options = {
    tableName: "jobcardclose",
    comment: "",
    indexes: [{ fields: ["companyId", "jobCardId"] }],
  };

  return sequelize.define("jobcardclose", attributes, options);
};