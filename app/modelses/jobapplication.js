const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
    const attributes = {
        applicationId: { type: DataTypes.INTEGER, allowNull: false, primaryKey: true, autoIncrement: true, field: "applicationId" },
        fullName: { type: DataTypes.STRING(100), allowNull: false, field: "fullName" },
        email: { type: DataTypes.STRING(150), allowNull: false, field: "email" },
        phone: { type: DataTypes.STRING(20), allowNull: false, field: "phone" },
        position: { type: DataTypes.STRING(150), allowNull: false, field: "position" },
        experience: { type: DataTypes.STRING(100), allowNull: false, field: "experience" },
        location: { type: DataTypes.STRING(150), allowNull: true, field: "location" },
        coverLetter: { type: DataTypes.TEXT, allowNull: true, field: "coverLetter" },
        resumeName: { type: DataTypes.STRING(255), allowNull: false, field: "resumeName" },
        resumePath: { type: DataTypes.STRING(255), allowNull: false, field: "resumePath" },
        status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "new", field: "status" },
        created: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
        updated: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
        delete: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0, field: "delete" },
    };

    const options = { tableName: "jobapplication", comment: "" };

    return sequelize.define("jobapplication", attributes, options);
};