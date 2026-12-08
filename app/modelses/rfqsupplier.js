const { DataTypes } = require("sequelize");

// Ek RFQ me jitne supplier, utni rows. Har supplier ka apna secure link hota hai.
module.exports = (sequelize) => {
  const attributes = {
    rfqSupplierId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      primaryKey: true,
      autoIncrement: true,
    },
    rfqId: { type: DataTypes.INTEGER, allowNull: false },
    companyId: { type: DataTypes.INTEGER, allowNull: false },
    supplierId: { type: DataTypes.INTEGER, allowNull: false },

    // Link token ka sirf SHA-256 hash save hota hai (raw token sirf email me jata hai)
    accessTokenHash: { type: DataTypes.STRING(64), allowNull: false },
    linkExpiresAt: { type: DataTypes.DATE, allowNull: true },

    // Email verification
    verifyAttempts: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    verifiedAt: { type: DataTypes.DATE, allowNull: true },
    sessionTokenHash: { type: DataTypes.STRING(64), allowNull: true },
    sessionExpiresAt: { type: DataTypes.DATE, allowNull: true },

    // Mail + quotation status
    mailStatus: { type: DataTypes.STRING(10), allowNull: true }, // sent | failed | no_email
    mailSentAt: { type: DataTypes.DATE, allowNull: true },
    quoteStatus: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: "Pending",
    }, // Pending | Submitted
    submittedAt: { type: DataTypes.DATE, allowNull: true },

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
    tableName: "rfqsupplier",
    comment: "",
    indexes: [
      { unique: true, fields: ["accessTokenHash"] },
      { unique: true, fields: ["rfqId", "supplierId"] },
      { fields: ["companyId", "rfqId"] },
    ],
  };

  return sequelize.define("rfqsupplier", attributes, options);
};