// purchaseOrder controller ke saath wale folder me rakhein
const fs = require("fs");
const path = require("path");
const {
  errorResponse,
  requiredmessage,
  selectWithJoins,
} = require("../../../helper/index.js");
const { htmlToPdf } = require("../../../helper/pdfBrowser.js");
const { buildPurchaseOrderPrintHtml } = require("../../../helper/purchaseOrderPrintHtml.js");

const fileToDataUri = (relPath) => {
  try {
    if (!relPath) return "";
    const clean = String(relPath).replace(/^Uploadimages[\\/]/, "");
    const full = path.join(process.cwd(), "Uploadimages", clean);
    if (!fs.existsSync(full)) return "";
    let ext = path.extname(full).slice(1).toLowerCase();
    if (ext === "jpg") ext = "jpeg";
    if (ext === "svg") ext = "svg+xml";
    return `data:image/${ext};base64,${fs.readFileSync(full).toString("base64")}`;
  } catch {
    return "";
  }
};

// supplier + address
const getSupplier = async (id, companyId) => {
  if (!id) return {};
  const [acc = {}] = await selectWithJoins(
    "account",
    [],
    { id, companyId },
    [
      "accountName", "addressLine1", "addressLine2", "cityName",
      "stateName", "pincode", "mobileNo", "gstNo",
    ],
  );
  return {
    ...acc,
    address: [acc.addressLine1, acc.addressLine2, acc.cityName, acc.stateName, acc.pincode]
      .filter(Boolean).join(", "),
  };
};

const getCompany = async (companyId) => {
  const [c = {}] = await selectWithJoins(
    "companydetails",
    [],
    { companyId, delete: 0 },
    [
      "companyName", "addressLine1", "addressLine2", "city", "pinCode",
      "state", "mobile", "email", "gstNo", "panNo", "logo",
    ],
  );
  return {
    companyName: c.companyName || "",
    address: [c.addressLine1, c.addressLine2, c.city, c.state, c.pinCode].filter(Boolean).join(", "),
    mobileNo: c.mobile || "",
    email: c.email || "",
    gstNo: c.gstNo || "",
    panNo: c.panNo || "",
    logo: fileToDataUri(c.logo),
  };
};

// ---------------- SAVED PO KA PRINT ----------------
const printPurchaseOrder = async (req, res) => {
  try {
    const companyId = req.companyId;
    if (!companyId)
      return requiredmessage(res, "Unauthorized. Please login again.");
    const purchaseOrderId = Number(req.params.id);

    const [po] = await selectWithJoins(
      "purchaseorder",
      [],
      { purchaseOrderId, companyId, delete: 0 },
      ["poNumber", "poDate", "gstAmount", "discountAmount", "roundAmount"],
    );
    if (!po) return errorResponse(res, "Purchase order not found.");

    const items = await selectWithJoins(
      "purchaseorderdetails",
      [],
      { purchaseOrderId, companyId, delete: 0 },
      ["supplierId", "itemName", "uom", "qty", "rate", "taxable"],
      [["purchaseOrderDetailsId", "ASC"]],
    );

    const supplier = await getSupplier(items[0]?.supplierId, companyId);
    const company = await getCompany(companyId);
    const pdf = await htmlToPdf(buildPurchaseOrderPrintHtml({ company, supplier, po, items }));

    const safeName = String(po.poNumber || purchaseOrderId).replace(/[^\w.-]+/g, "-");
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Length", pdf.length);
    res.setHeader("Content-Disposition", `inline; filename="po-${safeName}.pdf"`);
    return res.end(pdf);
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

module.exports = { printPurchaseOrder };