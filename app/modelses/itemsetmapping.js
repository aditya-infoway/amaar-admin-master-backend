const { DataTypes } = require('sequelize');

module.exports = sequelize => {
  const attributes = {
    mappingId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      primaryKey: true,
      autoIncrement: true,
      field: "mappingId",
    },
    companyId: { type: DataTypes.INTEGER, allowNull: false, field: "companyId" },
    parentItemId: { type: DataTypes.INTEGER, allowNull: false, field: "parentItemId" },
    childItemId: { type: DataTypes.INTEGER, allowNull: false, field: "childItemId" },
    qty: { type: DataTypes.DECIMAL(12, 3), allowNull: false, defaultValue: 1, field: "qty" },
    status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "active", field: "status" },
    delete: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0, field: "delete" },
    created: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW, field: "created" },
    updated: { type: DataTypes.DATE, allowNull: true, field: "updated" },
  };

  const options = {
    tableName: "itemsetmapping",
    timestamps: false,
  };

  return sequelize.define("itemsetmapping", attributes, options);
};