const { DataTypes } = require('sequelize');
module.exports = sequelize => {
  const attributes = {
    complaintId: { type: DataTypes.INTEGER, allowNull: false, primaryKey: true, autoIncrement: true, field: "complaintId" },
    companyId: { type: DataTypes.INTEGER, allowNull: false, field: "companyId" },
    complaintName: { type: DataTypes.STRING(255), allowNull: false, field: "complaintName" },
    status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "active", field: "status" },
    createdBy: { type: DataTypes.INTEGER, allowNull: true, field: "createdBy" },
    createdType: { type: DataTypes.STRING(20), allowNull: true, field: "createdType" },
    created: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    delete: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0, field: "delete" },
  };
  const options = {
    tableName: "complaint",
    comment: "",
    indexes: [{ unique: true, fields: ["companyId", "complaintName"] }],
  };
  return sequelize.define("complaint", attributes, options);
};