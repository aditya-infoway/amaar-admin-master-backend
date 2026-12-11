const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const attributes = {
    labourCodeId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      primaryKey: true,
      autoIncrement: true,
    },
    companyId: { type: DataTypes.INTEGER, allowNull: false },
    financialYearId: { type: DataTypes.INTEGER, allowNull: false },
    labourId: { type: DataTypes.STRING(50), allowNull: false }, // auto: 26-27/001
    labourCode: { type: DataTypes.STRING(100), allowNull: false },
    labourName: { type: DataTypes.STRING(200), allowNull: false },
    hsnCode: { type: DataTypes.STRING(20), allowNull: true }, // purani rows ke liye null allowed
    labourCategory: { type: DataTypes.STRING(100), allowNull: false },
    department: { type: DataTypes.STRING(100), allowNull: false },
    vehicleTypes: { type: DataTypes.STRING(255), allowNull: false }, // comma separated
    labourUnit: { type: DataTypes.STRING(50), allowNull: false },
    rateType: { type: DataTypes.STRING(50), allowNull: false },
    labourCharge: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    taxPercent: { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 0 },
    status: { type: DataTypes.STRING(20), allowNull: false },
    createdBy: { type: DataTypes.INTEGER, allowNull: true },
    createdType: { type: DataTypes.STRING(20), allowNull: true },
    created: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    delete: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  };

  const options = {
    tableName: "labourcode",
    comment: "",
    indexes: [
      { unique: true, fields: ["companyId", "financialYearId", "labourId"] },
      { fields: ["companyId", "labourCode"] },
    ],
  };

  return sequelize.define("labourcode", attributes, options);
};