const Sequelize = require("sequelize");
const process = require("process");
const config = require("../config/db-config.js");
const invoice = require("./invoice.js");
const db = {};

let sequelize;

if (config.use_env_variable) {
  sequelize = new Sequelize(process.env[config.use_env_variable], config);
} else {
  sequelize = new Sequelize(config.DB, config.USER, config.PASSWORD, config);
}

db.admin = require("./admin.js")(sequelize, Sequelize);
db.group = require("./group.js")(sequelize, Sequelize);
db.company = require("./company.js")(sequelize, Sequelize);
db.companydetails = require("./companydetails.js")(sequelize, Sequelize);
db.financialyear = require("./financialyear.js")(sequelize, Sequelize);
db.companyprefix = require("./companyprefix.js")(sequelize, Sequelize);
db.category = require("./category.js")(sequelize, Sequelize);
db.productseries = require("./productseries.js")(sequelize, Sequelize);
db.model = require("./model.js")(sequelize, Sequelize);
db.variant = require("./variant.js")(sequelize, Sequelize);
db.variantstructure = require("./variantstructure.js")(sequelize, Sequelize);
db.enquirytype = require("./enquirytype.js")(sequelize, Sequelize);
db.enquirysource = require("./enquirysource.js")(sequelize, Sequelize);
db.profession = require("./profession.js")(sequelize, Sequelize);
db.enquirystatus = require("./enquirystatus.js")(sequelize, Sequelize);
db.bodytype = require("./bodytype.js")(sequelize, Sequelize);
db.axlebrand = require("./axlebrand.js")(sequelize, Sequelize);
db.hydraulicbrand = require("./hydraulicbrand.js")(sequelize, Sequelize);
db.tyrebrand = require("./tyrebrand.js")(sequelize, Sequelize);
db.account = require("./account.js")(sequelize, Sequelize);
db.accountopeningbalance = require("./accountopeningbalance.js")(
  sequelize,
  Sequelize,
);
db.itemcategory = require("./itemcategory.js")(sequelize, Sequelize);
db.itemgroup = require("./itemgroup.js")(sequelize, Sequelize);
db.itemmaster = require("./itemmaster.js")(sequelize, Sequelize);
db.purchase = require("./purchase.js")(sequelize, Sequelize);
db.purchasedetails = require("./purchasedetails.js")(sequelize, Sequelize);
db.role = require("./role.js")(sequelize, Sequelize);
db.employee = require("./employee.js")(sequelize, Sequelize);
db.vehicleentry = require("./vehicleentry.js")(sequelize, Sequelize);
db.visitorentry = require("./visitorentry.js")(sequelize, Sequelize);
db.payment = require("./payment.js")(sequelize, Sequelize);
db.purchaseorder = require("./purchaseorder.js")(sequelize, Sequelize);
db.purchaseorderdetails = require("./purchaseorderdetails.js")(
  sequelize,
  Sequelize,
);
db.lead = require("./lead.js")(sequelize, Sequelize);
db.followup = require("./followup.js")(sequelize, Sequelize);
db.createmaster = require("./createmaster.js")(sequelize, Sequelize);
db.quotation = require("./quotation.js")(sequelize, Sequelize);
db.bom = require("./bom.js")(sequelize, Sequelize);
db.bomItem = require("./bomItem.js")(sequelize, Sequelize);
db.createpricing = require("./createpricing.js")(sequelize, Sequelize);
db.salesorder = require("./salesorder.js")(sequelize, Sequelize);
db.location = require("./location.js")(sequelize, Sequelize);

db.workorder = require("./workorder.js")(sequelize, Sequelize);
db.workorderstage = require("./workorderstage.js")(sequelize, Sequelize);
db.indent = require("./indent.js")(sequelize, Sequelize);
db.indentitem = require("./indentitem.js")(sequelize, Sequelize);
db.attendance = require("./attendance.js")(sequelize, Sequelize);
db.grr = require("./grr.js")(sequelize, Sequelize);
db.grritem = require("./grritem.js")(sequelize, Sequelize);
db.contractoremployee = require("./contractoremployee.js")(
  sequelize,
  Sequelize,
);
db.itemrequest = require("./itemrequest.js")(sequelize, Sequelize);
db.itemrequestdetail = require("./itemrequestdetail.js")(sequelize, Sequelize);
db.itemissue = require("./itemissue.js")(sequelize, Sequelize.DataTypes);
db.qc = require("./qc.js")(sequelize, Sequelize.DataTypes);
db.qcitem = require("./qcitem.js")(sequelize, Sequelize.DataTypes);
db.debitnote = require("./debitnote")(sequelize);
db.debitnoteitem = require("./debitnoteitem.js")(sequelize);
db.accountgroup = require("./accountgroup.js")(sequelize);
db.employeecontractortype = require("./employeecontractortype.js")(sequelize);
db.itemcategorystage = require("./itemcategorystage.js")(sequelize);
db.sales = require("./salesregister.js")(sequelize);
db.salesdetails = require("./salesregisterdetails.js")(sequelize);
db.bodyregister = require("./bodyregister.js")(sequelize);
db.main_process = require("./mainprocess.js")(sequelize);
db.main_process_detail = require("./mainprocessdetail.js")(sequelize);
db.sub_process = require("./subprocess.js")(sequelize);
db.workorderassignment = require("./workorderassignment.js")(sequelize, Sequelize);
db.itemreturn = require("./itemreturn.js")(sequelize, Sequelize);
db.subgroup = require("./subgroup.js")(sequelize, Sequelize);
db.modelprice = require("./modelprice.js")(sequelize);
db.modelpriceitem = require("./modelpriceitem.js")(sequelize);
db.uom = require("./uom.js")(sequelize, Sequelize);
db.employeeregister = require("./employeeregister.js")(sequelize, Sequelize);
db.employeeinterview = require("./employeeinterview.js")(sequelize, Sequelize);
db.rfq = require("./rfq.js")(sequelize, Sequelize);
db.rfqsupplier = require("./rfqsupplier.js")(sequelize, Sequelize);
db.rfqitem = require("./rfqitem.js")(sequelize, Sequelize);
db.jobtype = require("./jobtype.js")(sequelize, Sequelize);
db.servicetype = require("./servicetype.js")(sequelize, Sequelize);
db.labourcode = require("./labourcode.js")(sequelize, Sequelize);
db.inspection = require("./inspection.js")(sequelize, Sequelize);

db.complaint = require("./complaint.js")(sequelize, Sequelize);
db.jobcard = require("./jobcard.js")(sequelize, Sequelize);
db.jobcardcomplaint = require("./jobcardcomplaint.js")(sequelize, Sequelize);
db.partsissue = require("./partsissue")(sequelize);
db.partsissueitem = require("./partsissueitem")(sequelize);
db.partsissuemanager = require("./partsissuemanager")(sequelize);
db.partsissuelabour = require("./partsissuelabour.model")(sequelize);

db.contactenquiry = require("./contactenquiry.js")(sequelize);
db.jobapplication = require("./jobapplication.js")(sequelize);
db.jobcardclose = require ("./jobcardclose.js")(sequelize);
db.invoice = require ("./invoice.js")(sequelize);
db.invoiceitem = require ("./invoiceitem.js")(sequelize);
db.itemsetmapping = require ("./itemsetmapping.js")(sequelize);
db.sequelize = sequelize;
db.Sequelize = Sequelize;

module.exports = db;
