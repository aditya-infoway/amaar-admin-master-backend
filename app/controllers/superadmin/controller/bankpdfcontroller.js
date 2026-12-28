// controllers/superadmin/controller/bankpdfcontroller.js   (npm i pdfkit)
const fs = require("fs");
const path = require("path");
const PDFDocument = require("pdfkit");
const { successResponse, errorResponse, selectWithJoins } = require("../../../helper/index.js");

const S = 0.648; // sample image pixels -> PDF points

// Calibri files assets/fonts me rakhein, warna Helvetica use hoga
const FONT = path.join(process.cwd(), "assets/fonts/calibri.ttf");
const FONT_ITALIC = path.join(process.cwd(), "assets/fonts/calibrii.ttf");

const fmt = (n) => Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const dmy = (d) => String(d).slice(0, 10).split("-").reverse(); // [dd, mm, yyyy]

function words(num) {
    const a = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten",
        "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
    const b = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
    const w = (n) => {
        if (n < 20) return a[n];
        if (n < 100) return `${b[Math.floor(n / 10)]} ${a[n % 10]}`.trim();
        for (const [v, name] of [[10000000, "Crore"], [100000, "Lakh"], [1000, "Thousand"], [100, "Hundred"]]) {
            if (n >= v) return `${w(Math.floor(n / v))} ${name} ${w(n % v)}`.trim();
        }
    };
    const [rs, ps] = Number(num).toFixed(2).split(".").map(Number);
    return `${w(rs) || "Zero"}${ps ? ` and ${w(ps)} Paise` : ""} Only`;
}

const toBuffer = (doc) =>
    new Promise((resolve, reject) => {
        const chunks = [];
        doc.on("data", (c) => chunks.push(c));
        doc.on("end", () => resolve(Buffer.concat(chunks)));
        doc.on("error", reject);
        doc.end();
    });

function chequePdf({ mode, date, payee, amount }) {
    const doc = new PDFDocument({ size: "A4", margin: 0 });
    doc.scale(S).font("Times-Bold").fontSize(15.5);
    const digits = dmy(date).join("");
    [708, 725, 747, 769, 796, 818, 840, 862].forEach((x, i) =>
        doc.text(digits[i], x - 4, 14, { lineBreak: false }));
  const label = `Your self for ${mode} - `;
    const party = payee.toUpperCase();
    doc.text(label, 154, 80, { lineBreak: false });
    const px = 154 + doc.widthOfString(label);
    doc.text(party, px, 80, { lineBreak: false });
    doc.moveTo(px, 95).lineTo(px + doc.widthOfString(party), 95).lineWidth(1).stroke();
    doc.text(words(amount), 123, 115, { width: 700 });
    const amt = `***${Number(amount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;
    doc.text(amt, 836 - doc.widthOfString(amt), 150, { lineBreak: false });
    doc.save().rotate(-11, { origin: [385, 250] }).fontSize(20)
        .text("A/C Payee Only", 308, 240, { lineBreak: false }).restore();
    return toBuffer(doc);
}

function rtgsPdf({ mode, date, chequeNo, amount, self, holder, mobile, ben, logo }) {
    const doc = new PDFDocument({ size: "A4", layout: "landscape", margin: 0 });
    const hasFont = fs.existsSync(FONT);
    const F = hasFont ? FONT : "Helvetica";
    // calibri hai par italic file nahi, to normal calibri (Helvetica me ₹ nahi hota)
    const I = hasFont ? (fs.existsSync(FONT_ITALIC) ? FONT_ITALIC : FONT) : "Helvetica-Oblique";
    const R = hasFont ? "₹" : "Rs.";
    doc.page.margins.bottom = -600; // scaled layout par auto page-break rokne ke liye
    doc.scale(S).lineWidth(1).strokeColor("#555555").fillColor("#222222");

    const t = (s, x, y, w, size = 11, align = "left", font = F) =>
        doc.font(font).fontSize(size).text(String(s ?? ""), x, y, { width: w, align });
    // y1 aur y2 ke beech vertically center
    const mid = (s, x, y1, y2, w, align = "center", font = F, size = 11) => {
        const h = doc.font(font).fontSize(size).heightOfString(String(s ?? "") || " ", { width: w });
        t(s, x, y1 + (y2 - y1 - h) / 2 + 1, w, size, align, font);
    };
    const line = (x1, y1, x2, y2) => doc.moveTo(x1, y1).lineTo(x2, y2).stroke();
    const grid = (xs, ys) => {
        ys.forEach((y) => line(xs[0], y, xs[xs.length - 1], y));
        xs.forEach((x) => line(x, ys[0], x, ys[ys.length - 1]));
    };
    const box = (x, y, label, on) => {
        doc.save().strokeColor("#888888");
        doc.rect(x, y, 12, 12).stroke();
        if (on) doc.moveTo(x + 2, y + 6).lineTo(x + 5, y + 9).lineTo(x + 10, y + 3).stroke();
        doc.restore();
        t(label, x + 17, y, 140);
    };

    if (logo) {
        try { doc.image(logo, 37, 16, { fit: [250, 56], valign: "center" }); }
        catch (e) { console.error("Bank logo not drawn:", e.message); }
    }
    const day = new Date(`${String(date).slice(0, 10)}T00:00:00`)
        .toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

    t("Application cum Debit Authority form for RTGS/ NEFT/ IMPS Transfer", 379, 39, 420);
    t(self.branchName, 822, 39, 126, 11, "center"); line(822, 55, 948, 55);
    t("Branch", 950, 39, 60, 11, "left", I); t("Date", 1077, 39, 40, 11, "left", I);
    t(day, 1138, 39, 127, 11, "center"); line(1138, 55, 1265, 55);

    // Section 1-5
    grid([34, 60, 250, 1011, 1265], [82, 143]);
    grid([34, 60, 250, 1265], [143, 179, 216, 252, 289]);
    mid("1", 45, 82, 143, 12, "left");
    mid("Payment Type & Customer Type\n(Please tick appropriate type)", 62, 82, 143, 186);
    box(306, 101, "RTGS* OR", mode === "RTGS");
    box(443, 101, "NEFT  OR", mode === "NEFT");
    box(598, 101, "IMPS**", false);
    box(732, 101, "CUSTOMER", false);
    box(891, 99, "NON CUSTOMER", false);
    mid(`*Minimum value per RTGS transaction is ${R} 2 lacs\n**Maximum value per IMPS transaction is ${R} 2\nlacs (Subject to change)`, 1015, 82, 143, 250, "left", I, 10.5);

    [["2", "Debit Account Number", self.bankAccountNo, 143, 179],
    ["3", "Name of Account Holder/Non\nCustomer", holder, 179, 216],
    ["4", "Mobile No./ Email ID of the Non\nCustomer", mobile, 216, 252],
    ["5", "Cheque No./Cash", chequeNo, 252, 289]].forEach(([n, label, val, y1, y2]) => {
        mid(n, 45, y1, y2, 12, "left");
        mid(label, 62, y1, y2, 186, "left");
        mid(val, 253, y1, y2, 700, "left");
    });

    t("Kindly furnish the credit instruction details in Part A or B as per requirement :", 37, 293, 600);
    t("Part A - For local RTGS / NEFT / IMPS Remittance :", 37, 314, 500);

    // Part A
    const xs = [34, 250, 440, 631, 821, 1011, 1138, 1265];
    grid(xs, [330, 362, 409, 438, 466]);
    grid([34, 250, 440, 1265], [466, 494]);
    const cell = (i, s, y1, y2) => mid(s, xs[i] + 3, y1, y2, xs[i + 1] - xs[i] - 6);
    ["Beneficiary Bank Name", "Beneficiary Bank Branch", "Beneficiary Branch IFSC Code",
        "Beneficiary Account Number#", "Re-confirm Beneficiary Acc. No.", "Beneficiary Name",
        `${R} Amount (in figures)`].forEach((h, i) => cell(i, h, 330, 362));
    [ben.bankName, ben.branchName, ben.ifscCode, ben.bankAccountNo, ben.bankAccountNo, ben.name, fmt(amount)]
        .forEach((v, i) => cell(i, v, 362, 409));
    cell(1, ben.city, 409, 438);
    mid(`Total Amount ${R} (in figures and words)`, 37, 466, 494, 210);
    mid(fmt(amount), 253, 466, 494, 184);
    mid(`Rupees ${words(amount)}`, 443, 466, 494, 815, "left");

    // Part B
    grid([34, 1265], [494, 515]);
    grid(xs, [515, 543, 572]);
    grid([34, 250, 440, 1265], [572, 600]);
    mid(`Part B - For Indo Nepal Remittance only (Amount should not exceed ${R} 50,000/- inclusive of commission) :`, 37, 494, 515, 800, "left");
    ["Beneficiary Account Number", "Beneficiary Bank Name", "Beneficiary Name", "Beneficiary Address",
        "Beneficiary Citizenship /PAN Card /\nPassport Number", "Beneficiary Mobile\n/Landline Number",
        `${R} Amount (in figures)`].forEach((h, i) => cell(i, h, 515, 543));
    mid(`Total Amount ${R} (in figures and words)`, 37, 572, 600, 210);

    t("* RTGS / NEFT / IMPS credits will be executed solely on the basis of beneficiary account number/s provided. Beneficiary name will not be validated for processing credit instruction/s", 37, 608, 1100, 11, "left", I);
    t("Remit the amount (s) as per above details, by debiting my/ our account for the above mentioned amount\n(s). We confirm having read the Terms of remittance on the reverse/ attached herewith.", 37, 637, 650);
    line(1074, 651, 1265, 651); t("Authorized Signatory/ies / Seal", 1074, 658, 191, 11, "center");
    line(34, 677, 1265, 677);
    t("Customer Acknowledgement Form", 500, 687, 300, 11, "center");

    // Acknowledgement
    grid([34, 440, 884, 1074, 1265], [710, 747, 762, 777, 818]);
    line(250, 747, 250, 762); line(631, 747, 631, 762);
    t("Payment Type", 37, 722, 200);
    box(520, 725, "RTGS* OR", mode === "RTGS");
    box(641, 725, "NEFT OR", mode === "NEFT");
    box(761, 725, "IMPS **", false);
    t("ECN No. & Signature", 887, 722, 184, 11, "center", I);
    t("Branch Seal", 1077, 722, 185, 11, "center", I);
    t("Date :", 37, 749, 200); t(day, 253, 749, 180); t("Time /", 443, 749, 100);
    t("Cheque No./Cash /", 37, 764, 200); t(chequeNo, 443, 764, 200);
    t(`Total Amount Remitted (in figures) ${R}`, 37, 791, 300); t(Math.round(amount * 100) / 100, 443, 791, 200);
    return toBuffer(doc);
}

// Logo files yahan save hoti hain: <project>/Uploadimages/account_kyc/
const findLogo = (p) => {
    if (!p) return null;
    const file = path.join(process.cwd(), "Uploadimages", "account_kyc", path.basename(p));
    if (!fs.existsSync(file)) {
        console.warn("LOGO: file not found:", file);
        return null;
    }
    // pdfkit sirf PNG / JPG support karta hai
    const head = fs.readFileSync(file).subarray(0, 4).toString("hex");
    if (head !== "89504e47" && !head.startsWith("ffd8")) {
        console.warn("LOGO: not a PNG/JPG file:", file);
        return null;
    }
    return file;
};

const getBankPdfs = async (req, res) => {
    try {
        const companyId = req.companyId;
        const [pay] = await selectWithJoins("payment", [],
            { paymentId: req.params.id, companyId, voucherType: "BANK PAYMENT", delete: 0 }, ["*"]);
        if (!pay) return errorResponse(res, "Payment not found.");
        const mode = String(pay.paymentMode || "").toUpperCase();
        if (!["NEFT", "RTGS"].includes(mode)) return errorResponse(res, "PDF is only for NEFT / RTGS payments.");

        const fields = ["id", "accountName", "printName", "bankName", "branchName", "ifscCode",
            "bankAccountNo", "cityName", "mobileNo", "bankLogo"];
        const getAcc = async (id) =>
            (await selectWithJoins("account", [], { id, companyId, delete: 0 }, fields))[0];
        const [self, opp] = await Promise.all([getAcc(pay.selfAccountId), getAcc(pay.accountId)]);
        if (!self || !opp) return errorResponse(res, "Account not found.");
       

        const date = (mode === "NEFT" ? pay.neftDate : pay.rtgsDate) || pay.date;
        const amount = Number(pay.amount);
        const name = opp.printName || opp.accountName;

        const [cheque, rtgs] = await Promise.all([
            chequePdf({ mode, date, payee: name, amount }),
            rtgsPdf({
                mode, date, amount, self,
                chequeNo: (mode === "NEFT" ? pay.neftNo : pay.rtgsNo) || "",
                holder: self.printName || self.accountName,
                mobile: self.mobileNo || "",
                ben: { ...(opp.toJSON ? opp.toJSON() : opp), name, city: opp.cityName },
                logo: findLogo(self.bankLogo),
            }),
        ]);

        return successResponse(res, {
            voucherNo: pay.voucherNo,
            cheque: cheque.toString("base64"),
            rtgs: rtgs.toString("base64"),
        }, "PDF generated successfully");
    } catch (error) {
        return errorResponse(res, error.message || "Something Went Wrong", error);
    }
};

module.exports = { getBankPdfs, chequePdf, rtgsPdf };