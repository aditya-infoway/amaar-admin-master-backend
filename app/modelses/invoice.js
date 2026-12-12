const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const money = () => ({ type: DataTypes.DECIMAL(15, 2), allowNull: false, defaultValue: 0 });
  const optional = (type) => ({ type, allowNull: true });

  const attributes = {
    invoiceId: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    companyId: { type: DataTypes.INTEGER, allowNull: false },
    financialYearId: { type: DataTypes.INTEGER, allowNull: false },
    date: { type: DataTypes.DATEONLY, allowNull: false },
    invoiceNo: { type: DataTypes.STRING(50), allowNull: false },
    invoiceDate: { type: DataTypes.DATEONLY, allowNull: false },
    jobCardId: { type: DataTypes.INTEGER, allowNull: false },
    terms: { type: DataTypes.STRING(20), allowNull: false }, // Cash, Credit, Bank
    partyId: { type: DataTypes.INTEGER, allowNull: false },
    dueDate: optional(DataTypes.DATEONLY),
    narration: optional(DataTypes.TEXT),

    labourAmount: money(),
    partsAmount: money(),
    taxableValue: money(),
    gstPct: { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 18 },
    gstAmount: money(),
    cgstAmount: money(),
    sgstAmount: money(),
    igstAmount: money(),
    grandTotal: money(),

    cashAccountId: optional(DataTypes.INTEGER),
    bankAccountId: optional(DataTypes.INTEGER),
    paymentMode: optional(DataTypes.STRING(20)),
    chequeNo: optional(DataTypes.STRING(50)),
    chequeDate: optional(DataTypes.DATEONLY),
    chequeClearDate: optional(DataTypes.DATEONLY),
    bankNarration: optional(DataTypes.TEXT),

    createdBy: optional(DataTypes.INTEGER),
    createdType: optional(DataTypes.STRING(20)),
    created: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    delete: { type: DataTypes.INTEGER, defaultValue: 0 },
  };

  return sequelize.define("invoice", attributes, {
    tableName: "invoice",
    indexes: [{ unique: true, fields: ["companyId", "financialYearId", "invoiceNo"] }],
  });
};