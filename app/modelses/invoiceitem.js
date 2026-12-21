const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const attributes = {
    invoiceItemId: { type: DataTypes.INTEGER, allowNull: false, primaryKey: true, autoIncrement: true },
    companyId: { type: DataTypes.INTEGER, allowNull: false },
    invoiceId: { type: DataTypes.INTEGER, allowNull: false },
    itemId: { type: DataTypes.INTEGER, allowNull: false },
    itemCode: { type: DataTypes.STRING(100), allowNull: true },
    itemName: { type: DataTypes.STRING(255), allowNull: true },
    hsnCode: { type: DataTypes.STRING(50), allowNull: true },
    unit: { type: DataTypes.STRING(50), allowNull: true },
    qty: { type: DataTypes.DECIMAL(12, 3), allowNull: false, defaultValue: 0 },
    rate: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    taxPct: { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 0 },
taxAmount: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },

    created: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    delete: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  };

  return sequelize.define("invoiceitem", attributes, {
    tableName: "invoiceitem",
    indexes: [{ fields: ["companyId", "invoiceId"] }],
  });
};