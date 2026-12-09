const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const attributes = {
    jobCardComplaintId: { type: DataTypes.INTEGER, allowNull: false, primaryKey: true, autoIncrement: true },
    jobCardId: { type: DataTypes.INTEGER, allowNull: false },
    companyId: { type: DataTypes.INTEGER, allowNull: false },
    complaintId: { type: DataTypes.INTEGER, allowNull: false },
    delete: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  };

  const options = {
    tableName: "jobcardcomplaint",
    comment: "",
    indexes: [{ fields: ["jobCardId"] }],
  };

  return sequelize.define("jobcardcomplaint", attributes, options);
};