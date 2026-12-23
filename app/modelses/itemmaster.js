const { DataTypes } = require('sequelize');
module.exports = sequelize => {
  const attributes = {
    itemId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      primaryKey: true,
      autoIncrement: true,
      field: "itemId"
    },
    companyId: { type: DataTypes.INTEGER, allowNull: false, field: "companyId" },
    itemCode: { type: DataTypes.STRING(30), allowNull: false, field: "itemCode" },
    itemName: { type: DataTypes.STRING(150), allowNull: false, field: "itemName" },
    shortName: { type: DataTypes.STRING(50), allowNull: false, field: "shortName" },
       hsnCode: { type: DataTypes.STRING(24), allowNull: false, field: "hsnCode" },
    itemLocation: { type: DataTypes.STRING(150), allowNull: true, field: "itemLocation" },
    itemCategoryId: { type: DataTypes.INTEGER, allowNull: false, field: "itemCategoryId" },
    groupId: { type: DataTypes.INTEGER, allowNull: false, field: "groupId" },
        subGroupId: { type: DataTypes.INTEGER, allowNull: true, defaultValue: null, field: "subGroupId" },
    unit: { type: DataTypes.STRING(50), allowNull: false, field: "unit" },
    unitId: { type: DataTypes.INTEGER, allowNull: true, defaultValue: null, field: "unitId" },
    thickness: { type: DataTypes.DECIMAL(12, 3), allowNull: true, defaultValue: 0, field: "thickness" },
    length: { type: DataTypes.DECIMAL(12, 3), allowNull: true, defaultValue: 0, field: "length" },
    width: { type: DataTypes.DECIMAL(12, 3), allowNull: true, defaultValue: 0, field: "width" },
    weight: { type: DataTypes.DECIMAL(12, 3), allowNull: true, field: "weight" },
    taxSlab: { type: DataTypes.STRING(50), allowNull: false, field: "taxSlab" },
    openingStock: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0, field: "openingStock" },
    stockValue: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0, field: "stockValue" },
    stockMapping: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false, field: "stockMapping" },
    minQty: { type: DataTypes.DECIMAL(12, 2), allowNull: true, field: "minQty" },
    maxQty: { type: DataTypes.DECIMAL(12, 2), allowNull: true, field: "maxQty" },
    // purchasePrice: { type: DataTypes.DECIMAL(12, 2), allowNull: false, field: "purchasePrice" },
    // actualPurchasePrice: { type: DataTypes.DECIMAL(12, 2), allowNull: false, field: "actualPurchasePrice" },
    // salesPrice: { type: DataTypes.DECIMAL(12, 2), allowNull: false, field: "salesPrice" },
    // mrp: { type: DataTypes.DECIMAL(12, 2), allowNull: false, field: "mrp" },
    // itemmaster model attributes me add karein
itemType: {
  type: DataTypes.STRING(20),
  allowNull: false,
  defaultValue: "normal", // "normal" | "set"
  field: "itemType",
},
    barcodeType: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "manual", field: "barcodeType" },
    barcode: { type: DataTypes.STRING(30), allowNull: true, field: "barcode" },
    status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "active", field: "status" },
    createdBy: { type: DataTypes.INTEGER, allowNull: true, field: "createdBy" },
    createdType: { type: DataTypes.STRING(20), allowNull: true, field: "createdType" },
    created: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    delete: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0, field: "delete" },
  };
  const options = {
    tableName: "itemmaster",
    comment: "",
    indexes: [
      { unique: true, fields: ["companyId", "itemCode"] },
      { unique: true, fields: ["companyId", "barcode"] },
    ]
  };
  const ItemMasterModel = sequelize.define("itemmaster", attributes, options);
  return ItemMasterModel;
};