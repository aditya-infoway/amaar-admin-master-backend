const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const attributes = {
    employeeRegisterId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      primaryKey: true,
      autoIncrement: true,
      field: "employeeRegisterId",
    },
    companyId: { type: DataTypes.INTEGER, allowNull: false, field: "companyId" },
    // master employee table ka employeeId
    employeeId: { type: DataTypes.INTEGER, allowNull: false, field: "employeeId" },
    financialYearId: { type: DataTypes.INTEGER, allowNull: true, field: "financialYearId" },
    employeeCode: { type: DataTypes.STRING(100), allowNull: true, field: "employeeCode" },

    // ---- Personal Details ----
    firstName: { type: DataTypes.STRING(150), allowNull: true, field: "firstName" },
    lastName: { type: DataTypes.STRING(150), allowNull: true, field: "lastName" },
    middleName: { type: DataTypes.STRING(150), allowNull: true, field: "middleName" },
    dateOfBirth: { type: DataTypes.DATEONLY, allowNull: true, field: "dateOfBirth" },
    gender: { type: DataTypes.STRING(30), allowNull: true, field: "gender" },
    maritalStatus: { type: DataTypes.STRING(30), allowNull: true, field: "maritalStatus" },
    bloodGroup: { type: DataTypes.STRING(10), allowNull: true, field: "bloodGroup" },
    personalMobileNo: { type: DataTypes.STRING(30), allowNull: true, field: "personalMobileNo" },
    personalEmail: { type: DataTypes.STRING(200), allowNull: true, field: "personalEmail" },
// ---- Nominee Information ----
nomineeName: { type: DataTypes.STRING(150), allowNull: true, field: "nomineeName" },
nomineeMobile: { type: DataTypes.STRING(15), allowNull: true, field: "nomineeMobile" },
nomineeEmail: { type: DataTypes.STRING(200), allowNull: true, field: "nomineeEmail" },
nomineeAddress: { type: DataTypes.TEXT, allowNull: true, field: "nomineeAddress" },
    // ---- Identity & KYC ----
    employeePhoto: { type: DataTypes.TEXT, allowNull: true, field: "employeePhoto" },
    aadharNumber: { type: DataTypes.STRING(50), allowNull: true, field: "aadharNumber" },
    aadharCardUpload: { type: DataTypes.TEXT, allowNull: true, field: "aadharCardUpload" },
    drivingLicenceNumber: { type: DataTypes.STRING(50), allowNull: true, field: "drivingLicenceNumber" },
    drivingLicenceUpload: { type: DataTypes.TEXT, allowNull: true, field: "drivingLicenceUpload" },
    panNumber: { type: DataTypes.STRING(50), allowNull: true, field: "panNumber" },
    panUpload: { type: DataTypes.TEXT, allowNull: true, field: "panUpload" },
    voterIdNumber: { type: DataTypes.STRING(50), allowNull: true, field: "voterIdNumber" },
    voterIdUpload: { type: DataTypes.TEXT, allowNull: true, field: "voterIdUpload" },

    // ---- Current Address ----
    address: { type: DataTypes.TEXT, allowNull: true, field: "address" },
    country: { type: DataTypes.STRING(150), allowNull: true, field: "country" },
    state: { type: DataTypes.STRING(150), allowNull: true, field: "state" },
    city: { type: DataTypes.STRING(150), allowNull: true, field: "city" },
    pincode: { type: DataTypes.STRING(20), allowNull: true, field: "pincode" },

    // ---- Permanent Address ----
    sameAsPermanentAddress: {
      type: DataTypes.BOOLEAN,
      allowNull: true,
      defaultValue: true,
      field: "sameAsPermanentAddress",
    },
    permanentAddress: { type: DataTypes.TEXT, allowNull: true, field: "permanentAddress" },
    permanentCountry: { type: DataTypes.STRING(150), allowNull: true, field: "permanentCountry" },
    permanentState: { type: DataTypes.STRING(150), allowNull: true, field: "permanentState" },
    permanentCity: { type: DataTypes.STRING(150), allowNull: true, field: "permanentCity" },
    permanentPincode: { type: DataTypes.STRING(20), allowNull: true, field: "permanentPincode" },

    // ---- Employee Details ----
    joiningDate: { type: DataTypes.DATEONLY, allowNull: true, field: "joiningDate" },
    employeeType: { type: DataTypes.STRING(30), allowNull: true, field: "employeeType" },
    designation: { type: DataTypes.STRING(150), allowNull: true, field: "designation" },
    branchLocation: { type: DataTypes.STRING(150), allowNull: true, field: "branchLocation" },
    employeeStatus: { type: DataTypes.STRING(30), allowNull: true, field: "employeeStatus" },
    noticePeriod: { type: DataTypes.STRING(50), allowNull: true, field: "noticePeriod" },
    // ---- Bank Details ----
    bankHolderName: { type: DataTypes.STRING(150), allowNull: true, field: "bankHolderName" },
    bankName: { type: DataTypes.STRING(150), allowNull: true, field: "bankName" },
    bankAccountNo: { type: DataTypes.STRING(30), allowNull: true, field: "bankAccountNo" },
    ifscCode: { type: DataTypes.STRING(20), allowNull: true, field: "ifscCode" },
    bankBranchName: { type: DataTypes.STRING(150), allowNull: true, field: "bankBranchName" },

    // ---- Assets (comma separated itemIds) ----
    assetItemIds: { type: DataTypes.TEXT, allowNull: true, field: "assetItemIds" },
    // ---- Work Information ----
    workingDays: { type: DataTypes.STRING(200), allowNull: true, field: "workingDays" },
    weeklyOff: { type: DataTypes.STRING(30), allowNull: true, field: "weeklyOff" },
    workingHoursFrom: { type: DataTypes.STRING(10), allowNull: true, field: "workingHoursFrom" },
    workingHoursTo: { type: DataTypes.STRING(10), allowNull: true, field: "workingHoursTo" },
    workingShift: { type: DataTypes.STRING(30), allowNull: true, field: "workingShift" },

    created: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    delete: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0, field: "delete" },
  };

  const options = {
    tableName: "employeeregister",
    comment: "",
    indexes: [
      { fields: ["companyId", "employeeId"] },
      { fields: ["companyId", "employeeCode"] },
    ],
  };

  return sequelize.define("employeeregister", attributes, options);
};