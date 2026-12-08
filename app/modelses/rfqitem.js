const { DataTypes } = require("sequelize");

// Ek supplier ko bheji gayi har item ki row. Supplier submit kare to `rate` fill hota hai.
module.exports = (sequelize) => {
  const attributes = {
    rfqItemId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      primaryKey: true,
      autoIncrement: true,
    },
    rfqId: { type: DataTypes.INTEGER, allowNull: false },
    rfqSupplierId: { type: DataTypes.INTEGER, allowNull: false },
    companyId: { type: DataTypes.INTEGER, allowNull: false },
    supplierId: { type: DataTypes.INTEGER, allowNull: false },

    itemId: { type: DataTypes.INTEGER, allowNull: false },
    itemCode: { type: DataTypes.STRING(100), allowNull: true },
    itemName: { type: DataTypes.STRING(255), allowNull: false },
    hsnCode: { type: DataTypes.STRING(50), allowNull: true },
    unit: { type: DataTypes.STRING(50), allowNull: true },
    qty: { type: DataTypes.DECIMAL(15, 2), allowNull: false, defaultValue: 0 },
    gstPct: {
      type: DataTypes.DECIMAL(15, 2),
      allowNull: false,
      defaultValue: 0,
    },

    // Supplier ka quoted rate (submit hone tak null)
    rate: { type: DataTypes.DECIMAL(15, 2), allowNull: true },

    created: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    updated: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    delete: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  };

  const options = {
    tableName: "rfqitem",
    comment: "",
    indexes: [
      { unique: true, fields: ["rfqSupplierId", "itemId"] },
      { fields: ["companyId", "rfqId"] },
    ],
  };

  return sequelize.define("rfqitem", attributes, options);
};