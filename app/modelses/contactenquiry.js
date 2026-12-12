const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
    const attributes = {
        enquiryId: { type: DataTypes.INTEGER, allowNull: false, primaryKey: true, autoIncrement: true, field: "enquiryId" },
        name: { type: DataTypes.STRING(100), allowNull: false, field: "name" },
        company: { type: DataTypes.STRING(150), allowNull: true, field: "company" },
        email: { type: DataTypes.STRING(150), allowNull: false, field: "email" },
        phone: { type: DataTypes.STRING(20), allowNull: false, field: "phone" },
        subject: { type: DataTypes.STRING(200), allowNull: false, field: "subject" },
        message: { type: DataTypes.TEXT, allowNull: false, field: "message" },
        status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "new", field: "status" },
        created: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
        updated: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
        delete: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0, field: "delete" },
    };

    const options = { tableName: "contactenquiry", comment: "" };

    return sequelize.define("contactenquiry", attributes, options);
};