const { DataTypes } = require('sequelize');
module.exports = sequelize => {
  const attributes = {
    inspectionId: { type: DataTypes.INTEGER, allowNull: false, primaryKey: true, autoIncrement: true, field: "inspectionId" },
    companyId: { type: DataTypes.INTEGER, allowNull: false, field: "companyId" },
    financialYearId: { type: DataTypes.INTEGER, allowNull: true, field: "financialYearId" },
    inspectionNo: { type: DataTypes.STRING(50), allowNull: true, field: "inspectionNo" },
    gatePassNo: { type: DataTypes.STRING(50), allowNull: true, field: "gatePassNo" },
    inspectionDate: { type: DataTypes.STRING(20), allowNull: false, field: "inspectionDate" },
    inspectionTime: { type: DataTypes.STRING(20), allowNull: false, field: "inspectionTime" },
    customerName: { type: DataTypes.STRING(150), allowNull: false, field: "customerName" },
    vehicleNumber: { type: DataTypes.STRING(30), allowNull: false, field: "vehicleNumber" },
    vehicleModel: { type: DataTypes.STRING(100), allowNull: true, field: "vehicleModel" },
    kmReading: { type: DataTypes.STRING(20), allowNull: true, field: "kmReading" },

    engine: { type: DataTypes.STRING(30), allowNull: true, field: "engine" },
    gearbox: { type: DataTypes.STRING(30), allowNull: true, field: "gearbox" },
    brake: { type: DataTypes.STRING(30), allowNull: true, field: "brake" },
    hydraulicSystem: { type: DataTypes.STRING(30), allowNull: true, field: "hydraulicSystem" },
    suspension: { type: DataTypes.STRING(30), allowNull: true, field: "suspension" },
    electricalSystem: { type: DataTypes.STRING(30), allowNull: true, field: "electricalSystem" },
    tyre: { type: DataTypes.STRING(30), allowNull: true, field: "tyre" },
    bodyChassis: { type: DataTypes.STRING(30), allowNull: true, field: "bodyChassis" },
    oilLeakage: { type: DataTypes.STRING(30), allowNull: true, field: "oilLeakage" },

    existingDamage: { type: DataTypes.TEXT, allowNull: true, field: "existingDamage" },
    inspectionRemarks: { type: DataTypes.TEXT, allowNull: true, field: "inspectionRemarks" },
    // JSON array string: ["Uploadimages/inspection/a.jpg", ...]
    inspectionPhotos: { type: DataTypes.TEXT, allowNull: true, field: "inspectionPhotos" },

    createdBy: { type: DataTypes.INTEGER, allowNull: true, field: "createdBy" },
    createdType: { type: DataTypes.STRING(20), allowNull: true, field: "createdType" },
    created: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    delete: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0, field: "delete" },
  };
  const options = {
    tableName: "inspection",
    comment: "",
    indexes: [
      { fields: ["companyId", "financialYearId"] },
      { unique: true, fields: ["companyId", "financialYearId", "inspectionNo"] },
    ],
  };
  return sequelize.define("inspection", attributes, options);
};