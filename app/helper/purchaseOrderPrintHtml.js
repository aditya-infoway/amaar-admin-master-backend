// helper/purchaseOrderPrintHtml.js
const DOC = { no: "QR 7.07", rev: "0", revDate: "01-07-2026", effDate: "01-07-2026" };
const MIN_ROWS = 16;

const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

const fmt = (n) =>
  Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const fmtDate = (d) => {
  const x = new Date(d);
  if (!d || isNaN(x)) return "-";
  const p = (n) => String(n).padStart(2, "0");
  return `${p(x.getDate())}-${p(x.getMonth() + 1)}-${x.getFullYear()}`;
};

function buildPurchaseOrderPrintHtml({ company = {}, supplier = {}, po = {}, items = [] }) {
  const rows = items.map(
    (i, idx) => `<tr class="row">
      <td class="c">${idx + 1}</td>
      <td>${esc(i.itemName)}</td>
      <td class="c">${Number(i.qty || 0)} ${esc(i.uom)}</td>
      <td class="r">${fmt(i.rate)}</td>
      <td class="r">${fmt(i.taxable)}</td>
    </tr>`,
  );
  while (rows.length < MIN_ROWS)
    rows.push(`<tr class="row"><td></td><td></td><td></td><td></td><td></td></tr>`);

  const total = items.reduce((s, i) => s + Number(i.taxable || 0), 0);
  const gst = Number(po.gstAmount || 0);
  const discount = Number(po.discountAmount || 0);
  const roundOff = Number(po.roundAmount || 0);
  const landed = total + gst - discount + roundOff;

  const footRow = (label, value) =>
    `<tr class="row"><td colspan="3"></td><td class="r b">${label}</td><td class="r b">${fmt(value)}</td></tr>`;

  return `<!doctype html><html><head><meta charset="utf-8"/><title>${esc(po.poNumber)}</title>
<style>
  @page { size: A4; margin: 10mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: Arial, sans-serif; font-size: 11px; color: #000; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  td, th { border: 1px solid #000; padding: 3px 5px; vertical-align: middle; word-wrap: break-word; }
  .c { text-align: center; } .r { text-align: right; } .b { font-weight: bold; }
  .head { margin-bottom: 12px; }
  .head td { height: 22px; text-align: center; font-weight: bold; }
  .head .title { background: #fff2cc; font-size: 17px; }
  .head img { max-width: 100%; max-height: 75px; }
  .party { vertical-align: top; height: 170px; padding: 6px 8px; line-height: 1.5; }
  .row td { height: 20px; }
  tr { page-break-inside: avoid; }
  .terms { border: 1px solid #000; border-top: 0; height: 190px; padding: 55px 6px 6px; }
</style></head><body>

<table class="head">
  <colgroup><col style="width:14%"/><col style="width:54%"/><col style="width:16%"/><col style="width:16%"/></colgroup>
  <tr>
    <td rowspan="4">${company.logo ? `<img src="${company.logo}" alt="logo"/>` : ""}</td>
    <td rowspan="2" class="title">${esc(company.companyName)}</td>
    <td>Doc. No.</td><td>${DOC.no}</td>
  </tr>
  <tr><td>Rev. No</td><td>${DOC.rev}</td></tr>
  <tr><td rowspan="2" class="title">Purchase Order</td><td>Date of Rev.</td><td>${DOC.revDate}</td></tr>
  <tr><td>Eff.Date.</td><td>${DOC.effDate}</td></tr>
</table>

<table>
  <colgroup><col style="width:5%"/><col style="width:52%"/><col style="width:11%"/><col style="width:16%"/><col style="width:16%"/></colgroup>
  <tr><td colspan="3"></td><td class="r b">PO. NO.</td><td class="c b">${esc(po.poNumber)}</td></tr>
  <tr><td colspan="3"></td><td class="r b">DATE</td><td class="c b">${fmtDate(po.poDate)}</td></tr>
  <tr>
    <td colspan="2" class="party">
      Bill &amp; Ship To,<br/>
      <b>M/S. ${esc(String(company.companyName || "").toUpperCase())}</b><br/>
      ${esc(company.address)}<br/><br/>
      PAN No.: ${esc(company.panNo)}<br/>
      GSTN No.: ${esc(company.gstNo)}<br/><br/>
      Contact Person: <br/>
      Contact Details: ${esc([company.mobileNo, company.email].filter(Boolean).join(", "))}
    </td>
    <td colspan="3" class="party">
      To,<br/><br/>
      <b>${esc(String(supplier.accountName || "-").toUpperCase())}</b><br/>
      ${esc(supplier.address)}<br/><br/><br/>
      CONTACT NO. ${esc(supplier.mobileNo)}<br/>
      GST NO. ${esc(supplier.gstNo)}
    </td>
  </tr>
  <tr class="row b c"><td>SR.</td><td>ITEM DESCRIPTION</td><td>QTY.</td><td>RATE</td><td>TOTAL COST</td></tr>
  ${rows.join("")}
  ${footRow("TOTAL", total)}
  ${footRow("GST", gst)}
  ${discount ? footRow("DISCOUNT", discount) : ""}
  ${roundOff ? footRow("ROUND OFF", roundOff) : ""}
  ${footRow("LANDED COST", landed)}
</table>
<div class="terms"><b><u>PAYMENT TERMS:</u></b></div>

</body></html>`;
}

module.exports = { buildPurchaseOrderPrintHtml };