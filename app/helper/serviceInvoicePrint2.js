// PRINT 2: Tally style Tax Invoice (logo + QR)
const JOB_HSN = "9987";
const JOB_UNIT = "NOS";

const fmt = (n) =>
  Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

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

const inrWords = (amount) => {
  const total = Math.round(Number(amount || 0) * 100);
  const paise = total % 100;
  let out = "INR " + (words(Math.floor(total / 100)) || "Zero");
  if (paise) out += " and " + words(paise) + " Paise";
  return (out + " Only").replace(/\s+/g, " ");
};

// 22-Dec-26
const fmtDate = (d) => {
  const x = new Date(d);
  if (!d || isNaN(x)) return "";
  const m = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${x.getDate()}-${m[x.getMonth()]}-${String(x.getFullYear()).slice(-2)}`;
};

// GSTIN ke pehle 2 digit = state code (Gujarat = 24)
const stateLine = (name, gstNo, code) => {
  if (!name) return "";
  const c = /^\d{2}/.test(gstNo || "") ? gstNo.slice(0, 2) : code;
  return `<div>State Name : ${esc(name)}${c ? ", Code : " + esc(c) : ""}</div>`;
};

function buildServiceInvoiceHtml2({
  company = {},
  party = {},
  sale = {},
  isSameState,
  qr = "",
  shippingAddress = "",
}) {
  const taxable = Number(sale.taxableAmount) || 0;
  const cgst = Number(sale.cgstAmount) || 0;
  const sgst = Number(sale.sgstAmount) || 0;
  const igst = Number(sale.igstAmount) || 0;
  const totalTax = isSameState ? cgst + sgst : igst;
  const grand = Number(sale.grandTotal) || 0;
  const roundOff = Math.round((grand - taxable - totalTax) * 100) / 100;
  const pct = (tax) => (taxable ? +((tax * 100) / taxable).toFixed(2) + "%" : "");

  const taxes = isSameState
    ? [["CGST", cgst], ["SGST/UTGST", sgst]]
    : [["IGST", igst]];

  // har line alag row: 1st, 3rd, 5th... row pe background color
  const lines = [
    ["Job Card Income", taxable],
    ...taxes.map(([n, v]) => [`OUTWARD ${n.split("/")[0]}`, v]),
    ...(roundOff ? [["ROUND OFF", roundOff]] : []),
  ];

  const itemRows = lines
    .map(([label, amount], i) => {
      const first = i === 0;
      return `
    <tr class="${i % 2 === 0 ? "stripe" : ""}">
      <td class="c">${first ? "1" : ""}</td>
      <td class="r"><b><i>${label}</i></b></td>
      <td class="c">${first ? JOB_HSN : ""}</td>
      <td class="r">${first ? "1.00 " + JOB_UNIT : ""}</td>
      <td class="r">${first ? fmt(taxable) : ""}</td>
      <td class="c">${first ? JOB_UNIT : ""}</td>
      <td class="r"><b>${fmt(amount)}</b></td>
    </tr>`;
    })
    .join("");

  const partyBlock = (title, address) => `
    <div class="sec">
      <div>${title}</div>
      <div class="name">${esc(party.accountName)}</div>
      <div>${esc(address)}</div>
      ${party.gstNo ? `<div>GSTIN/UIN : ${esc(party.gstNo)}</div>` : ""}
      ${stateLine(party.stateName, party.gstNo, party.stateCode)}
    </div>`;

  const cell = (label, value = "") =>
    `<div class="cell"><div>${label}</div><b>${esc(value)}</b></div>`;

  const remarks = [
    sale.narration,
    sale.jobCardNo && `JOB CARD NO. ${sale.jobCardNo}`,
    sale.vehicleNumber && `VEHICLE NO. ${sale.vehicleNumber}`,
    sale.vehicleModel && `MODEL ${sale.vehicleModel}`,
  ].filter(Boolean).map(esc).join(" &nbsp; ");

  // apne company model ke field names se match kar lena
  const bank = [
    ["A/c Holder's Name", company.accountHolderName || company.companyName],
    ["Bank Name", company.bankName],
    ["A/c No.", company.accountNo],
    ["Branch & IFS Code", [company.branchName, company.ifscCode].filter(Boolean).join(" & ")],
  ].map(([l, v]) => `<div class="bank"><span>${l}</span><b>: ${esc(v)}</b></div>`).join("");

  return `<!doctype html><html><head><meta charset="utf-8"/><title>Invoice ${esc(sale.invoiceNo)}</title>
<style>
  @page { size: A4; margin: 8mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { font-family: Arial, sans-serif; font-size: 11.5px; line-height: 1.35; margin: 0; color: #000; }
  h1 { font-size: 15px; text-align: center; margin: 0 0 3px; }
  .box { border: 1px solid #000; }
  .flex { display: flex; }
  .col { width: 50%; min-width: 0; }
  .col + .col { border-left: 1px solid #000; }
  .sec { padding: 3px 5px; min-height: 70px; }
  .sec + .sec { border-top: 1px solid #000; }
  .name { font-weight: bold; font-size: 12.5px; }
  .co { display: flex; gap: 8px; align-items: center; }
  .co img { width: 80px; max-height: 80px; object-fit: contain; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; }
  .cell { border-bottom: 1px solid #000; padding: 2px 4px; min-height: 34px; overflow-wrap: anywhere; }
  .cell:nth-child(even) { border-left: 1px solid #000; }
  .terms { display: flex; justify-content: space-between; padding: 3px 5px; }
  .qr { text-align: center; font-size: 8px; }
  .qr img { width: 100px; height: 100px; display: block; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  td, th { border: 1px solid #000; padding: 2px 4px; vertical-align: top; overflow-wrap: anywhere; }
  th { font-weight: normal; }
  table.join { margin-top: -1px; }
  .r { text-align: right; } .c { text-align: center; }
  .items tbody td { border-top: 0; border-bottom: 0; }
  .items tr.stripe td { background: #eeeeee; }
  .items .fill td { height: 68mm; }
  .bank { display: flex; }
  .bank span { width: 105px; flex: none; }
  .avoid { break-inside: avoid; }
</style></head><body>
<h1>Tax Invoice</h1>

<div class="box flex">
  <div class="col">
    <div class="sec co">
      ${company.logo ? `<img src="${esc(company.logo)}" alt="logo"/>` : ""}
      <div>
        <div class="name">${esc(company.companyName)}</div>
        <div>${esc(company.address)}</div>
        ${company.mobileNo ? `<div>Mobile : ${esc(company.mobileNo)}</div>` : ""}
        ${company.email ? `<div>Email : ${esc(company.email)}</div>` : ""}
        ${company.gstNo ? `<div>GSTIN/UIN : ${esc(company.gstNo)}</div>` : ""}
        ${stateLine(company.state, company.gstNo, company.stateCode)}
      </div>
    </div>
    ${partyBlock("Consignee (Ship to)", shippingAddress || party.address)}
    ${partyBlock("Buyer (Bill to)", party.address)}
  </div>
  <div class="col">
    <div class="grid">
      ${cell("Invoice No.", sale.invoiceNo)}${cell("Dated", fmtDate(sale.invoiceDate))}
      ${cell("Delivery Note")}${cell("Mode/Terms of Payment", sale.terms)}
      ${cell("Reference No. &amp; Date.")}${cell("Other References")}
      ${cell("Buyer's Order No.")}${cell("Dated")}
      ${cell("Dispatch Doc No.")}${cell("Delivery Note Date")}
      ${cell("Dispatched through")}${cell("Destination")}
    </div>
    <div class="terms">
      <div>Terms of Delivery</div>
      ${qr ? `<div class="qr"><img src="${esc(qr)}" alt="QR"/>Scan to view invoice</div>` : ""}
    </div>
  </div>
</div>

<table class="items join">
  <colgroup><col style="width:5%"/><col/><col style="width:11%"/><col style="width:10%"/><col style="width:11%"/><col style="width:6%"/><col style="width:15%"/></colgroup>
  <thead><tr>
    <th>Sl<br/>No.</th><th>Description of<br/>Services</th><th>HSN/SAC</th><th>Quantity</th><th>Rate</th><th>per</th><th>Amount</th>
  </tr></thead>
  <tbody>
    ${itemRows}
    <tr class="fill"><td></td><td></td><td></td><td></td><td></td><td></td><td></td></tr>
  </tbody>
  <tfoot style="display:table-row-group"><tr>
    <td></td><td class="r">Total</td><td></td><td></td><td></td><td></td>
    <td class="r"><b style="font-size:13px">Rs. ${fmt(grand)}</b></td>
  </tr></tfoot>
</table>

<div class="box join avoid" style="border-top:0;padding:2px 5px">
  <div class="flex" style="justify-content:space-between"><span>Amount Chargeable (in words)</span><i>E. &amp; O.E</i></div>
  <div class="name">${inrWords(grand)}</div>
</div>

<table class="avoid join">
  <colgroup><col/><col style="width:13%"/>${taxes.map(() => '<col style="width:7%"/><col style="width:12%"/>').join("")}<col style="width:13%"/></colgroup>
  <tr>
    <th rowspan="2">HSN/SAC</th><th rowspan="2">Taxable<br/>Value</th>
    ${taxes.map(([n]) => `<th colspan="2">${n}</th>`).join("")}
    <th rowspan="2">Total<br/>Tax Amount</th>
  </tr>
  <tr>${taxes.map(() => "<th>Rate</th><th>Amount</th>").join("")}</tr>
  <tr>
    <td>${JOB_HSN}</td><td class="r">${fmt(taxable)}</td>
    ${taxes.map(([, v]) => `<td class="r">${pct(v)}</td><td class="r">${fmt(v)}</td>`).join("")}
    <td class="r">${fmt(totalTax)}</td>
  </tr>
  <tr style="font-weight:bold">
    <td class="r">Total</td><td class="r">${fmt(taxable)}</td>
    ${taxes.map(([, v]) => `<td></td><td class="r">${fmt(v)}</td>`).join("")}
    <td class="r">${fmt(totalTax)}</td>
  </tr>
</table>

<div class="box avoid" style="border-top:0">
  <div style="padding:4px 5px">Tax Amount (in words) : <b>${inrWords(totalTax)}</b></div>
  <div class="flex">
    <div style="width:50%;padding:3px 5px;align-self:flex-end">
      <i>Remarks:</i><div>${remarks}</div>
      <div style="margin-top:6px"><u>Declaration</u></div>
      We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.
    </div>
    <div style="width:50%">
      <div style="padding:3px 5px"><div>Company's Bank Details</div>${bank}</div>
      <div class="r" style="border-top:1px solid #000;border-left:1px solid #000;padding:2px 5px">
        <b>for ${esc(company.companyName)}</b><br/><br/><br/>Authorised Signatory
      </div>
    </div>
  </div>
</div>
<div class="c" style="margin-top:5px">This is a Computer Generated Invoice</div>
</body></html>`;
}

module.exports = { buildServiceInvoiceHtml2 };