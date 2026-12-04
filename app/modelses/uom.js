const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const attributes = {
    uomId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      primaryKey: true,
      autoIncrement: true,
      field: "uomId",
    },
    companyId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: "companyId",
    },
    uomName: {
      type: DataTypes.STRING(100),
      allowNull: false,
      field: "uomName",
    },
    status: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: "active",
      field: "status",
    },
    createdBy: { type: DataTypes.INTEGER, allowNull: true, field: "createdBy" },
    createdType: {
      type: DataTypes.STRING(20),
      allowNull: true,
      field: "createdType",
    },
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
    delete: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: "delete",
    },
  };

  const options = {
    tableName: "uom",
    comment: "",
    indexes: [
      {
        name: "uom_company_name_active_uq",
        unique: true,
        fields: ["companyId", "uomName"],
        where: { delete: 0 }, // sirf active rows par unique, delete ke baad same naam dobara ban sake
      },
    ],
  };

  const UomModel = sequelize.define("uom", attributes, options);
  return UomModel;
};