const fmt = (n) =>
  Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

const line = (label, value) =>
  value ? `<b>${label}</b> ${esc(value)}<br/>` : "";

const ones = [
  "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten",
  "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen",
  "Eighteen", "Nineteen",
];
const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

const words = (n) => {
  if (n === 0) return "";
  if (n < 20) return ones[n] + " ";
  if (n < 100) return tens[Math.floor(n / 10)] + " " + ones[n % 10] + " ";
  if (n < 1000) return ones[Math.floor(n / 100)] + " Hundred " + words(n % 100);
  if (n < 100000) return words(Math.floor(n / 1000)) + "Thousand " + words(n % 1000);
  if (n < 10000000) return words(Math.floor(n / 100000)) + "Lakh " + words(n % 100000);
  return words(Math.floor(n / 10000000)) + "Crore " + words(n % 10000000);
};

const amountInWords = (amount) => {
  const total = Math.round(Number(amount || 0) * 100);
  const rupees = Math.floor(total / 100);
  const paise = total % 100;
  let out = words(rupees).trim() || "Zero";
  out += " Rupees";
  if (paise) out += " and " + words(paise).trim() + " Paise";
  return out + " Only.";
};

const fmtDate = (d) => {
  const x = new Date(d);
  if (isNaN(x)) return "";
  return `${String(x.getDate()).padStart(2, "0")}/${String(x.getMonth() + 1).padStart(2, "0")}/${x.getFullYear()}`;
};

/**
 * items: [{ type: "part" | "labour", itemCode, hsnCode, itemDescription,
 *           uom, qty, basicPrice, amount, taxableAmount, taxPct, taxAmount }]
 *        (parts me basicPrice / taxableAmount null ho sakta hai -> khali dikhega)
 * sale : { invoiceNo, invoiceDate, terms, narration, jobCardNo, vehicleNumber,
 *          vehicleModel, gstPct, partsAmount, labourAmount, taxableAmount,
 *          cgstAmount, sgstAmount, igstAmount, grandTotal }
 */
function buildServiceInvoiceHtml({
  company = {},
  party = {},
  sale = {},
  items = [],
  isSameState,
  qr = "",
  shippingAddress = "",
}) {
  const parts = items.filter((i) => i.type !== "labour");
  const labour = items.filter((i) => i.type === "labour");

  let sr = 0;
  const rowsFor = (list) =>
    list
      .map(
        (i) => `
    <tr class="item">
      <td class="c">${++sr}</td>
      <td>${esc(i.itemCode)}</td>
      <td>${esc(i.hsnCode)}</td>
      <td>${esc(i.itemDescription)}</td>
      <td class="c">${esc(i.uom)}</td>
      <td class="r">${Number(i.qty || 0).toFixed(2)}</td>
      <td class="r">${i.basicPrice == null ? "" : fmt(i.basicPrice)}</td>
      <td class="r">${i.taxableAmount == null ? "" : fmt(i.taxableAmount)}</td>
    </tr>`,
      )
      .join("");

  // total invoice me saved amount se aata hai (items ke sum se nahi)
  const sectionRows = (title, list, total) => {
    if (!list.length) return "";
    return `
    <tr class="section"><td colspan="8">${title}</td></tr>
    ${rowsFor(list)}
    <tr class="subtotal"><td colspan="7" class="r"><b>${title} Total</b></td><td class="r"><b>${fmt(total)}</b></td></tr>`;
  };

  const itemRows =
    sectionRows("PARTS", parts, sale.partsAmount) +
    sectionRows("LABOUR", labour, sale.labourAmount);

  // tax table invoice ke totals se (parts line me amount nahi hota)
  const taxRow = (name, tax) =>
    `<tr><td>${name}</td><td class="r">${fmt(sale.taxableAmount)}</td><td class="r">${fmt(tax)}</td></tr>`;

  const taxRows = isSameState
    ? taxRow("CGST", sale.cgstAmount) + taxRow("SGST", sale.sgstAmount)
    : taxRow("IGST", sale.igstAmount);

  const totalTax =
    Number(sale.cgstAmount || 0) +
    Number(sale.sgstAmount || 0) +
    Number(sale.igstAmount || 0);
  const grand = Number(sale.grandTotal || 0);

  const logoHtml = company.logo ? `<img src="${company.logo}" alt="logo"/>` : "";
  const qrCell = qr
    ? `<td class="qr-cell"><img src="${qr}" alt="QR"/><div class="qr-text">Scan to view invoice</div></td>`
    : "";

  return `<!doctype html><html><head><meta charset="utf-8"/><title>Invoice ${esc(sale.invoiceNo)}</title>
<style>
  @page { size: A4; margin: 8mm; }
  * { box-sizing: border-box; }
  body { font-family: Arial, sans-serif; font-size: 11.5px; color: #000; margin: 0; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 6px; }
  td, th { border: 1px solid #000; padding: 6px 7px; vertical-align: top; }
  th { background: #f2f2f2; text-align: center; }
  .r { text-align: right; } .c { text-align: center; }
  .half { width: 50%; } .muted { color: #444; }
  tr.item td { border-top: 0; border-bottom: 0; height: auto; padding: 5px 9px; }
  tr.section td { background: #e9e9e9; font-weight: bold; letter-spacing: 1px; padding: 7px; }
  tr.subtotal td { background: #fafafa; padding: 7px; }

  .sign { height: 110px; text-align: right; vertical-align: bottom; }
  .logo-cell { width: 20%; text-align: center; vertical-align: middle; height: 130px; }
  .logo-cell img { max-width: 100%; max-height: 100px; object-fit: contain; }
  .info-cell { width: 33%; vertical-align: middle; line-height: 1.6; }
  .co-cell { width: 31%; vertical-align: middle; line-height: 1.6; }
  .co-name { font-size: 14px; font-weight: bold; }
  .qr-cell { width: 16%; text-align: center; vertical-align: middle; }
  .qr-cell img { width: 110px; height: 110px; }
  .qr-text { font-size: 8px; margin-top: 3px; }
  .top { position: relative; text-align: center; font-size: 15px; margin-bottom: 6px; }
  .top .orig { position: absolute; right: 0; top: 3px; font-size: 9px; font-style: italic; }
</style></head><body>
<div class="top">
  TAX INVOICE
  <span class="orig">ORIGINAL FOR RECIPIENT</span>
</div>

<table>
  <tr>
    <td class="logo-cell">${logoHtml}</td>
    <td class="info-cell">
      <div class="co-name">${esc(company.companyName)}</div>
      ${company.address ? esc(company.address) + "<br/>" : ""}
      ${line("Mobile:", company.mobileNo)}
      ${line("Email:", company.email)}
    </td>
    <td class="co-cell">
      ${company.state ? "<b>State:</b> " + esc(company.state) + (company.stateCode ? " (Code: " + esc(company.stateCode) + ")" : "") + "<br/>" : ""}
      ${line("GSTIN:", company.gstNo)}
      ${line("PAN:", company.panNo)}
    </td>
    ${qrCell}
  </tr>
</table>

<table>
  <tr>
    <td class="half">
      <b>Billed to:</b><br/>
      <span class="muted">(Customer)</span><br/>
      <b>${esc(party.accountName)}</b><br/>
      ${party.address ? esc(party.address) + "<br/>" : ""}
      ${line("State:", party.stateName)}
      ${line("GSTIN:", party.gstNo)}
      ${line("PAN:", party.panNo)}
    </td>
    <td class="half">
      ${line("Invoice No:", sale.invoiceNo)}
      ${line("Invoice Date:", fmtDate(sale.invoiceDate))}
      ${line("Terms:", sale.terms)}
      ${line("Job Card No:", sale.jobCardNo)}
      ${line("Vehicle No:", sale.vehicleNumber)}
      ${line("Vehicle Model:", sale.vehicleModel)}
    </td>
  </tr>
</table>

<table>
  <thead><tr>
    <th style="width:4%">Sr.</th>
    <th style="width:12%">Item / Labour Code</th>
    <th style="width:10%">HSN / SAC</th>
    <th>Description</th>
    <th style="width:7%">Unit</th>
    <th style="width:8%">Qty.</th>
    <th style="width:11%">Rate (Rs)</th>
    <th style="width:13%">Amount (Rs.)</th>
  </tr></thead>
  <tbody>
    ${itemRows}
    
  </tbody>
</table>

<table>
  <tr>
    <td style="width:22%"><b>Parts Amount</b></td>
    <td style="width:28%" class="r">${fmt(sale.partsAmount)}</td>
    <td style="width:22%"><b>GST in words:</b></td>
    <td>${esc(amountInWords(totalTax))}</td>
  </tr>
  <tr>
    <td><b>Labour Amount</b></td>
    <td class="r">${fmt(sale.labourAmount)}</td>
    <td rowspan="2"><b>TOTAL INVOICE VALUE IN WORD:</b></td>
    <td rowspan="2">${esc(amountInWords(grand))}</td>
  </tr>
  <tr>
    <td><b>Total taxable value</b></td>
    <td class="r">${fmt(sale.taxableAmount)}</td>
  </tr>
  <tr>
    <td><b>Total GST</b></td>
    <td class="r">${fmt(totalTax)}</td>
    <td><b>TOTAL INVOICE VALUE (INR)</b></td>
    <td><b>${fmt(grand)}</b></td>
  </tr>
</table>

<table>
  <tr>
    <th>Taxes</th><th>Taxable value</th><th>Tax amount</th>
  </tr>
  ${taxRows}
  <tr><td colspan="2"><b>Total value of GST Rs.</b></td><td class="r">${fmt(totalTax)}</td></tr>
  <tr><td colspan="2"><b>Total Rs.</b></td><td class="r"><b>${fmt(grand)}</b></td></tr>
</table>

<table>
  <tr>
    <td style="width:60%">Certified that the particulars given above are true and the amount indicated represents the price actually charged and that there is no flow of additional consideration directly or indirectly from the buyer.</td>
    <td class="sign">
      <b>FOR ${esc(company.companyName)}</b><br/><br/><br/>
      <b>AUTHORISED SIGNATORY</b><br/>(Name &amp; Designation of Signatory)
    </td>
  </tr>
</table>

</body></html>`;
}
// ============================================================
// PRINT 2: Job Card Income + Rate (Parts/Labour table nahi)
// ============================================================
// function buildServiceInvoiceHtml2({
//   company = {},
//   party = {},
//   sale = {},
//   items = [],
//   isSameState,
//   qr = "",
// }) {
//   // Print 2 me items sab "jobcard" type ke hain
//  // Print 2: sirf ek row, fixed HSN/Unit, Qty 1
// const jobQty = 1;
// const jobRate = Number(sale.taxableAmount) || 0; // GST se pehle ka total
// const itemRows = `
//   <tr class="item">
//     <td class="c">1</td>
//     <td>Job Card Income</td>
//     <td class="c">${JOB_HSN}</td>
//     <td class="c">${JOB_UNIT}</td>
//     <td class="r">${jobQty.toFixed(2)}</td>
//     <td class="r">${fmt(jobRate)}</td>
//     <td class="r">${fmt(jobQty * jobRate)}</td>
//   </tr>`;

//    const taxRow = (name, tax) =>
//     `<tr><td>${name}</td><td class="r">${fmt(sale.taxableAmount)}</td><td class="r">${fmt(tax)}</td></tr>`;

//   const taxRows = isSameState
//     ? taxRow("CGST", sale.cgstAmount) + taxRow("SGST", sale.sgstAmount)
//     : taxRow("IGST", sale.igstAmount);

//   const totalTax =
//     Number(sale.cgstAmount || 0) +
//     Number(sale.sgstAmount || 0) +
//     Number(sale.igstAmount || 0);
//   const grand = Number(sale.grandTotal || 0);

//   const logoHtml = company.logo ? `<img src="${company.logo}" alt="logo"/>` : "";
//   const qrCell = qr
//     ? `<td class="qr-cell"><img src="${qr}" alt="QR"/><div class="qr-text">Scan to view invoice</div></td>`
//     : "";

//   return `<!doctype html><html><head><meta charset="utf-8"/><title>Invoice ${esc(sale.invoiceNo)}</title>
// <style>
//   @page { size: A4; margin: 8mm; }
//   * { box-sizing: border-box; }
//   body { font-family: Arial, sans-serif; font-size: 11.5px; color: #000; margin: 0; }
//   table { width: 100%; border-collapse: collapse; margin-bottom: 6px; }
//   td, th { border: 1px solid #000; padding: 6px 7px; vertical-align: top; }
//   th { background: #f2f2f2; text-align: center; }
//   .r { text-align: right; } .c { text-align: center; }
//   .half { width: 50%; } .muted { color: #444; }
//   tr.item td { border-top: 0; border-bottom: 0; height: auto; padding: 5px 9px; }
//   .sign { height: 110px; text-align: right; vertical-align: bottom; }
//   .logo-cell { width: 20%; text-align: center; vertical-align: middle; height: 130px; }
//   .logo-cell img { max-width: 100%; max-height: 100px; object-fit: contain; }
//   .info-cell { width: 33%; vertical-align: middle; line-height: 1.6; }
//   .co-cell { width: 31%; vertical-align: middle; line-height: 1.6; }
//   .co-name { font-size: 14px; font-weight: bold; }
//   .qr-cell { width: 16%; text-align: center; vertical-align: middle; }
//   .qr-cell img { width: 110px; height: 110px; }
//   .qr-text { font-size: 8px; margin-top: 3px; }
//   .top { position: relative; text-align: center; font-size: 15px; margin-bottom: 6px; }
//   .top .orig { position: absolute; right: 0; top: 3px; font-size: 9px; font-style: italic; }
// </style></head><body>
// <div class="top">
//   TAX INVOICE
//   <span class="orig">ORIGINAL FOR RECIPIENT</span>
// </div>

// <table>
//   <tr>
//     <td class="logo-cell">${logoHtml}</td>
//     <td class="info-cell">
//       <div class="co-name">${esc(company.companyName)}</div>
//       ${company.address ? esc(company.address) + "<br/>" : ""}
//       ${line("Mobile:", company.mobileNo)}
//       ${line("Email:", company.email)}
//     </td>
//     <td class="co-cell">
//       ${company.state ? "<b>State:</b> " + esc(company.state) + (company.stateCode ? " (Code: " + esc(company.stateCode) + ")" : "") + "<br/>" : ""}
//       ${line("GSTIN:", company.gstNo)}
//       ${line("PAN:", company.panNo)}
//     </td>
//     ${qrCell}
//   </tr>
// </table>

// <table>
//   <tr>
//     <td class="half">
//       <b>Billed to:</b><br/>
//       <span class="muted">(Customer)</span><br/>
//       <b>${esc(party.accountName)}</b><br/>
//       ${party.address ? esc(party.address) + "<br/>" : ""}
//       ${line("State:", party.stateName)}
//       ${line("GSTIN:", party.gstNo)}
//       ${line("PAN:", party.panNo)}
//     </td>
//     <td class="half">
//       ${line("Invoice No:", sale.invoiceNo)}
//       ${line("Invoice Date:", fmtDate(sale.invoiceDate))}
//       ${line("Terms:", sale.terms)}
//       ${line("Job Card No:", sale.jobCardNo)}
//       ${line("Vehicle No:", sale.vehicleNumber)}
//       ${line("Vehicle Model:", sale.vehicleModel)}
//     </td>
//   </tr>
// </table>

// <table>
//   <thead><tr>
//     <th style="width:6%">Sr.</th>
//     <th>Description</th>
//     <th style="width:12%">HSN / SAC</th>
//     <th style="width:9%">Unit</th>
//     <th style="width:9%">Qty.</th>
//     <th style="width:15%">Rate (Rs)</th>
//     <th style="width:15%">Net Amount (Rs)</th>
//   </tr></thead>
//   <tbody>
//     ${itemRows}
//   </tbody>
// </table>

// <table>
//   <tr>
//     <td style="width:22%"><b>Job Card Income</b></td>
//     <td style="width:28%" class="r">${fmt(sale.taxableAmount)}</td>
//     <td style="width:22%"><b>GST in words:</b></td>
//     <td>${esc(amountInWords(totalTax))}</td>
//   </tr>
//   <tr>
//     <td><b>Total GST</b></td>
//     <td class="r">${fmt(totalTax)}</td>
//     <td><b>TOTAL INVOICE VALUE IN WORD:</b></td>
//     <td>${esc(amountInWords(grand))}</td>
//   </tr>
//   <tr>
//     <td colspan="2"></td>
//     <td><b>TOTAL INVOICE VALUE (INR)</b></td>
//     <td><b>${fmt(grand)}</b></td>
//   </tr>
// </table>

// <table>
//   <tr>
//     <th>Taxes</th><th>Taxable value</th><th>Tax amount</th>
//   </tr>
//   ${taxRows}
//   <tr><td colspan="2"><b>Total value of GST Rs.</b></td><td class="r">${fmt(totalTax)}</td></tr>
//   <tr><td colspan="2"><b>Total Rs.</b></td><td class="r"><b>${fmt(grand)}</b></td></tr>
// </table>

// <table>
//   <tr>
//     <td style="width:60%">Certified that the particulars given above are true and the amount indicated represents the price actually charged and that there is no flow of additional consideration directly or indirectly from the buyer.</td>
//     <td class="sign">
//       <b>FOR ${esc(company.companyName)}</b><br/><br/><br/>
//       <b>AUTHORISED SIGNATORY</b><br/>(Name &amp; Designation of Signatory)
//     </td>
//   </tr>
// </table>

// </body></html>`;
// }
const { buildServiceInvoiceHtml2 } = require("./serviceInvoicePrint2");
module.exports = { buildServiceInvoiceHtml, buildServiceInvoiceHtml2 };