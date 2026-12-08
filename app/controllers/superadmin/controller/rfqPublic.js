// PUBLIC controller - login (verifyToken) ke bina chalta hai.
// Security: 256-bit link token (DB me hash), email verification, 5 galat attempt par lock,
// 2 ghante ka session, aur quotation sirf ek baar submit hoti hai.

const {
  successResponse,
  errorResponse,
  selectWithJoins,
} = require("../../../helper/index.js");
const { getCompanyForMail } = require("../../../helper/purchaseOrderMail.js");
const {
  newToken,
  hashToken,
  isValidToken,
  addHours,
} = require("../../../helper/rfqToken.js");

const db = require("../../../modelses");
const Rfq = db.rfq;
const RfqSupplier = db.rfqsupplier;
const RfqItem = db.rfqitem;
const sequelize = db.sequelize;

const MAX_ATTEMPTS = 5;
const SESSION_HOURS = 2;

const loadByToken = async (token) => {
  if (!isValidToken(token)) return null;
  return RfqSupplier.findOne({
    where: { accessTokenHash: hashToken(token), delete: 0 },
  });
};

const isExpired = (rs) =>
  rs.linkExpiresAt && new Date(rs.linkExpiresAt) < new Date();

const getSupplierAccount = async (rs) => {
  const rows = await selectWithJoins(
    "account",
    [],
    { id: rs.supplierId, companyId: rs.companyId, delete: 0 },
    ["id", "accountName", "email"],
  );
  return rows[0] || null;
};

// a***@gmail.com
const maskEmail = (email) => {
  if (!email || !email.includes("@")) return "";
  const [name, domain] = email.split("@");
  return `${name.charAt(0)}***@${domain}`;
};

// Verified session check. Fail par response bhej deta hai aur null return karta hai.
const requireSession = async (req, res) => {
  const rs = await loadByToken(req.params.token);
  if (!rs) {
    errorResponse(res, "This link is invalid.");
    return null;
  }
  if (isExpired(rs)) {
    errorResponse(
      res,
      "This link has expired. Please contact the company for a new link.",
    );
    return null;
  }
  const session = req.headers["x-rfq-session"];
  if (
    !isValidToken(session) ||
    !rs.sessionTokenHash ||
    hashToken(session) !== rs.sessionTokenHash ||
    !rs.sessionExpiresAt ||
    new Date(rs.sessionExpiresAt) < new Date()
  ) {
    errorResponse(res, "Session expired. Please verify your email again.");
    return null;
  }
  return rs;
};

// ---------------- STEP 1: link kholte hi basic info (email verify screen ke liye) ----------------
const getPortalInfo = async (req, res) => {
  try {
    const rs = await loadByToken(req.params.token);
    if (!rs) return errorResponse(res, "This link is invalid.");

    const rfq = await Rfq.findOne({
      where: { rfqId: rs.rfqId, delete: 0 },
      raw: true,
    });
    if (!rfq) return errorResponse(res, "This link is invalid.");

    const company = await getCompanyForMail(rs.companyId);
    const supplier = await getSupplierAccount(rs);

    return successResponse(
      res,
      {
        companyName: company?.companyName || "",
        rfqNumber: rfq.rfqNo,
        rfqDate: rfq.rfqDate,
        quoteStatus: rs.quoteStatus,
        expired: Boolean(isExpired(rs)),
        locked: rs.verifyAttempts >= MAX_ATTEMPTS,
        emailHint: maskEmail(supplier?.email),
      },
      "RFQ link info fetched successfully",
    );
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// ---------------- STEP 2: email verify -> session token ----------------
const verifyEmail = async (req, res) => {
  try {
    const rs = await loadByToken(req.params.token);
    if (!rs) return errorResponse(res, "This link is invalid.");
    if (isExpired(rs))
      return errorResponse(
        res,
        "This link has expired. Please contact the company for a new link.",
      );
    if (rs.quoteStatus === "Submitted")
      return errorResponse(res, "Quotation has already been submitted.");
    if (rs.verifyAttempts >= MAX_ATTEMPTS)
      return errorResponse(
        res,
        "Too many incorrect attempts. This link is locked. Please contact the company.",
      );

    const supplier = await getSupplierAccount(rs);
    const supplierEmail = String(supplier?.email || "")
      .trim()
      .toLowerCase();
    const entered = String(req.body.email || "")
      .trim()
      .toLowerCase();

    if (!supplierEmail || entered !== supplierEmail) {
      await rs.update({ verifyAttempts: rs.verifyAttempts + 1 });
      const left = Math.max(MAX_ATTEMPTS - rs.verifyAttempts, 0);
      return errorResponse(
        res,
        left > 0
          ? `Email does not match. ${left} attempt(s) left.`
          : "Too many incorrect attempts. This link is locked. Please contact the company.",
      );
    }

    const sessionToken = newToken();
    await rs.update({
      verifyAttempts: 0,
      verifiedAt: new Date(),
      sessionTokenHash: hashToken(sessionToken),
      sessionExpiresAt: addHours(SESSION_HOURS),
    });

    return successResponse(
      res,
      { sessionToken, expiresInHours: SESSION_HOURS },
      "Email verified successfully",
    );
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// ---------------- STEP 3: verified supplier ko form data (RFQ + saari items) ----------------
const getQuotationForm = async (req, res) => {
  try {
    const rs = await requireSession(req, res);
    if (!rs) return;
    if (rs.quoteStatus === "Submitted")
      return errorResponse(res, "Quotation has already been submitted.");

    const rfq = await Rfq.findOne({
      where: { rfqId: rs.rfqId, delete: 0 },
      raw: true,
    });
    if (!rfq) return errorResponse(res, "RFQ not found.");

    const company = await getCompanyForMail(rs.companyId);
    const supplier = await getSupplierAccount(rs);

    const items = await RfqItem.findAll({
      where: { rfqSupplierId: rs.rfqSupplierId, delete: 0 },
      attributes: [
        "rfqItemId",
        "itemCode",
        "itemName",
        "hsnCode",
        "unit",
        "qty",
        "gstPct",
        "rate",
      ],
      order: [["rfqItemId", "ASC"]],
      raw: true,
    });

    return successResponse(
      res,
      {
        companyName: company?.companyName || "",
        rfqNumber: rfq.rfqNo,
        rfqDate: rfq.rfqDate,
        supplierName: supplier?.accountName || "",
        quoteStatus: rs.quoteStatus,
        items,
      },
      "Quotation form fetched successfully",
    );
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

// ---------------- STEP 4: saari items ke rate submit (sirf ek baar) ----------------
const submitQuotation = async (req, res) => {
  try {
    const rs = await requireSession(req, res);
    if (!rs) return;
    if (rs.quoteStatus === "Submitted")
      return errorResponse(res, "Quotation has already been submitted.");

    const { items } = req.body;

    const rows = await RfqItem.findAll({
      where: { rfqSupplierId: rs.rfqSupplierId, delete: 0 },
      raw: true,
    });

    const rateMap = new Map();
    for (const it of items || []) {
      const rate = Number(it.rate);
      if (!Number.isFinite(rate) || rate <= 0)
        return errorResponse(res, "Rate must be greater than 0 for every item.");
      rateMap.set(Number(it.rfqItemId), Number(rate.toFixed(2)));
    }

    // Saari items ka rate zaroori hai, aur koi extra/ghalat item nahi
    if (
      rateMap.size !== rows.length ||
      rows.some((r) => !rateMap.has(Number(r.rfqItemId)))
    )
      return errorResponse(res, "Please enter the rate for all items.");

    const t = await sequelize.transaction();
    try {
      // double-submit se bachne ke liye: sirf Pending wali row hi Submitted banegi
      const [updated] = await RfqSupplier.update(
        {
          quoteStatus: "Submitted",
          submittedAt: new Date(),
          sessionTokenHash: null,
          sessionExpiresAt: null,
        },
        {
          where: { rfqSupplierId: rs.rfqSupplierId, quoteStatus: "Pending" },
          transaction: t,
        },
      );
      if (!updated) {
        await t.rollback();
        return errorResponse(res, "Quotation has already been submitted.");
      }

      for (const r of rows) {
        await RfqItem.update(
          { rate: rateMap.get(Number(r.rfqItemId)) },
          { where: { rfqItemId: r.rfqItemId }, transaction: t },
        );
      }

      await t.commit();
    } catch (err) {
      await t.rollback();
      throw err;
    }

    return successResponse(res, {}, "Quotation submitted successfully");
  } catch (error) {
    return errorResponse(res, error.message || "Something Went Wrong", error);
  }
};

module.exports = {
  getPortalInfo,
  verifyEmail,
  getQuotationForm,
  submitQuotation,
};