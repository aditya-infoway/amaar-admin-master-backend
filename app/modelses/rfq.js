const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const attributes = {
    rfqId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      primaryKey: true,
      autoIncrement: true,
    },
    companyId: { type: DataTypes.INTEGER, allowNull: false },
    financialYearId: { type: DataTypes.INTEGER, allowNull: false },
    rfqNo: { type: DataTypes.STRING(50), allowNull: false },
    rfqDate: { type: DataTypes.DATEONLY, allowNull: false },
    indentId: { type: DataTypes.INTEGER, allowNull: false },
    createdBy: { type: DataTypes.INTEGER, allowNull: true },
    createdType: { type: DataTypes.STRING(20), allowNull: true },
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
    tableName: "rfq",
    comment: "",
    indexes: [
      { unique: true, fields: ["companyId", "financialYearId", "rfqNo"] },
      { fields: ["companyId", "indentId"] },
    ],
  };

  return sequelize.define("rfq", attributes, options);
};