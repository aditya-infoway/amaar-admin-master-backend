const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const attributes = {
    employeeInterviewId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      primaryKey: true,
      autoIncrement: true,
      field: "employeeInterviewId",
    },
    companyId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: "companyId",
    },
    employeeName: {
      type: DataTypes.STRING(100),
      allowNull: false,
      field: "employeeName",
    },
    mobileNumber: {
      type: DataTypes.STRING(15),
      allowNull: false,
      field: "mobileNumber",
    },
    email: {
      type: DataTypes.STRING(100),
      allowNull: false,
      field: "email",
    },
    address: {
      type: DataTypes.TEXT,
      allowNull: false,
      field: "address",
    },
    country: {
  type: DataTypes.STRING(100),
  allowNull: true,
  field: "country",
},
state: {
  type: DataTypes.STRING(100),
  allowNull: true,
  field: "state",
},
city: {
  type: DataTypes.STRING(100),
  allowNull: true,
  field: "city",
},
resume: {
  type: DataTypes.STRING(255),
  allowNull: true,
  field: "resume",
},
    status: {
      type: DataTypes.STRING(30),
      allowNull: false,
      defaultValue: "pending",
      field: "status",
    },
    createdBy: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: "createdBy",
    },
    createdType: {
      type: DataTypes.STRING(50),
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
    tableName: "employeeinterview",
    comment: "",
    indexes: [{ fields: ["companyId"] }],
  };

  return sequelize.define("employeeinterview", attributes, options);
};