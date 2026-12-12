const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const attributes = {
    jobCardId: { type: DataTypes.INTEGER, allowNull: false, primaryKey: true, autoIncrement: true },
    companyId: { type: DataTypes.INTEGER, allowNull: false },
    financialYearId: { type: DataTypes.INTEGER, allowNull: false },
    jobCardNo: { type: DataTypes.STRING(50), allowNull: false },
    jobCardDate: { type: DataTypes.DATEONLY, allowNull: false },
    jobCardTime: { type: DataTypes.STRING(5), allowNull: false }, // HH:mm
    inspectionId: { type: DataTypes.INTEGER, allowNull: false },
    gatePassNo: { type: DataTypes.STRING(100), allowNull: true },
    customerName: { type: DataTypes.STRING(200), allowNull: true },
    vehicleNumber: { type: DataTypes.STRING(50), allowNull: true },
    vehicleModel: { type: DataTypes.STRING(100), allowNull: true },
    jobTypeId: { type: DataTypes.INTEGER, allowNull: true },
    serviceTypeId: { type: DataTypes.INTEGER, allowNull: true },
    technicalDiagnosis: { type: DataTypes.TEXT("long"), allowNull: true }, // Delta JSON
    priority: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "Normal" },
    estimatedDeliveryDate: { type: DataTypes.DATEONLY, allowNull: true },
    serviceAdvisorId: { type: DataTypes.INTEGER, allowNull: true },
    jobCardRemarks: { type: DataTypes.TEXT, allowNull: true },
    jobCardStatus: { type: DataTypes.STRING(30), allowNull: false, defaultValue: "Open" },
        closeDate: { type: DataTypes.DATEONLY, allowNull: true },
    closeRemarks: { type: DataTypes.TEXT, allowNull: true },
    closedBy: { type: DataTypes.INTEGER, allowNull: true },
    createdBy: { type: DataTypes.INTEGER, allowNull: true },
    createdType: { type: DataTypes.STRING(20), allowNull: true },
    created: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    delete: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  };

  const options = {
    tableName: "jobcard",
    comment: "",
    indexes: [
      { unique: true, fields: ["companyId", "financialYearId", "jobCardNo"] },
      { fields: ["companyId", "inspectionId"] },
    ],
  };

  return sequelize.define("jobcard", attributes, options);
};