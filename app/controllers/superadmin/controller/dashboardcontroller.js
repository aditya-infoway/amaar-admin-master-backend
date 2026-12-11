const {
    successResponse,
    errorResponse,
    requiredmessage,
} = require("../../../helper/index.js");
const { getFinancialYearById } = require("../../../helper/financialYear.js");
const db = require("../../../modelses/index.js");

const { Op } = db.Sequelize;

const RECEIPT_VOUCHERS = ["CASH RECEIPT", "BANK RECEIPT"];
const PAYMENT_VOUCHERS = ["CASH PAYMENT", "BANK PAYMENT"];

// SUM can come back as null / string depending on dialect — always return a 2-decimal number
const toAmount = (v) => Number((Number(v) || 0).toFixed(2));

// ---------------- DASHBOARD OVERVIEW (company + FY wise) ----------------
const getOverview = async (req, res) => {
    try {
        const companyId = req.companyId;
        if (!companyId) return requiredmessage(res, "Unauthorized. Please login again.");

        const { financialYearId } = req.query;
        if (!financialYearId) {
            return errorResponse(res, "Financial Year not found in session. Please select a company year.");
        }

        // FY must belong to the logged-in company, otherwise nothing is shown
        const fy = await getFinancialYearById(financialYearId, companyId);
        if (!fy) return errorResponse(res, "Invalid Financial Year in session.");

        const base = {
            companyId,
            financialYearId: fy.financialYearId,
            delete: 0,
        };

        const [
            totalPurchase,
            totalSales,
            totalReceived,
            totalPayment,
            totalLead,
            totalQuotation,
            totalSalesOrder,
            totalWorkOrder,
        ] = await Promise.all([
            db.purchase.sum("grandTotal", { where: base }),
            db.sales.sum("grandTotal", { where: base }),
            db.payment.sum("amount", {
                where: { ...base, voucherType: { [Op.in]: RECEIPT_VOUCHERS } },
            }),
            db.payment.sum("amount", {
                where: { ...base, voucherType: { [Op.in]: PAYMENT_VOUCHERS } },
            }),
            db.lead.count({ where: base }),
            db.quotation.count({ where: base }),
            db.salesorder.count({ where: base }),
            db.workorder.count({ where: base }),
        ]);

        return successResponse(
            res,
            {
                financialYearId: fy.financialYearId,
                totalPurchase: toAmount(totalPurchase),
                totalSales: toAmount(totalSales),
                totalReceived: toAmount(totalReceived),
                totalPayment: toAmount(totalPayment),
                totalLead: Number(totalLead) || 0,
                totalQuotation: Number(totalQuotation) || 0,
                totalSalesOrder: Number(totalSalesOrder) || 0,
                totalWorkOrder: Number(totalWorkOrder) || 0,
            },
            "Dashboard overview fetched successfully"
        );
    } catch (error) {
        return errorResponse(res, error.message || "Something Went Wrong", error);
    }
};

module.exports = { getOverview };