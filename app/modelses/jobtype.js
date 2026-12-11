const { DataTypes } = require('sequelize');
module.exports = sequelize => {
  const attributes = {
    jobTypeId: { type: DataTypes.INTEGER, allowNull: false, primaryKey: true, autoIncrement: true, field: "jobTypeId" },
    companyId: { type: DataTypes.INTEGER, allowNull: false, field: "companyId" },
    jobTypeName: { type: DataTypes.STRING(100), allowNull: false, field: "jobTypeName" },
    status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "active", field: "status" },
    createdBy: { type: DataTypes.INTEGER, allowNull: true, field: "createdBy" },
    createdType: { type: DataTypes.STRING(20), allowNull: true, field: "createdType" },
    created: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    delete: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0, field: "delete" },
  };
  const options = {
    tableName: "jobtype",
    comment: "",
    indexes: [{ unique: true, fields: ["companyId", "jobTypeName"] }],
  };
  return sequelize.define("jobtype", attributes, options);
};