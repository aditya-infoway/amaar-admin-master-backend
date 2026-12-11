const { DataTypes } = require('sequelize');
module.exports = sequelize => {
  const attributes = {
    serviceTypeId: { type: DataTypes.INTEGER, allowNull: false, primaryKey: true, autoIncrement: true, field: "serviceTypeId" },
    companyId: { type: DataTypes.INTEGER, allowNull: false, field: "companyId" },
    serviceTypeName: { type: DataTypes.STRING(100), allowNull: false, field: "serviceTypeName" },
    status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "active", field: "status" },
    createdBy: { type: DataTypes.INTEGER, allowNull: true, field: "createdBy" },
    createdType: { type: DataTypes.STRING(20), allowNull: true, field: "createdType" },
    created: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    delete: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0, field: "delete" },
  };
  const options = {
    tableName: "servicetype",
    comment: "",
    indexes: [{ unique: true, fields: ["companyId", "serviceTypeName"] }],
  };
  return sequelize.define("servicetype", attributes, options);
};