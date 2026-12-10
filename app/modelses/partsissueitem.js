const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const attributes = {
    partsIssueItemId: { type: DataTypes.INTEGER, allowNull: false, primaryKey: true, autoIncrement: true },
    partsIssueId: { type: DataTypes.INTEGER, allowNull: false },
    companyId: { type: DataTypes.INTEGER, allowNull: false },
    itemId: { type: DataTypes.INTEGER, allowNull: false },
    itemCode: { type: DataTypes.STRING(100), allowNull: true },
    itemName: { type: DataTypes.STRING(255), allowNull: true },
    hsnCode: { type: DataTypes.STRING(50), allowNull: true },
    itemLocation: { type: DataTypes.STRING(100), allowNull: true },
    qty: { type: DataTypes.DECIMAL(15, 2), allowNull: false },
    unit: { type: DataTypes.STRING(50), allowNull: true },
    delete: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  };

  const options = {
    tableName: "partsissueitem",
    comment: "",
    indexes: [{ fields: ["partsIssueId"] }, { fields: ["companyId", "itemId"] }],
  };

  return sequelize.define("partsissueitem", attributes, options);
};