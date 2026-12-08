const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );

const fmtDate = (d) => {
  if (!d) return "";
  const [y, m, day] = String(d).slice(0, 10).split("-");
  return `${day}/${m}/${y}`;
};

// items: [{ itemCode, itemName, qty, unit }]
const buildRfqMail = ({
  company,
  supplier,
  rfqNo,
  rfqDate,
  link,
  items,
  validHours,
}) => {
  const companyName = company?.companyName || "Our Company";
  const subject = `Request for Quotation ${rfqNo} - ${companyName}`;

  const rows = items
    .map(
      (i, idx) => `
      <tr>
        <td style="padding:8px;border:1px solid #e5e7eb;text-align:center">${idx + 1}</td>
        <td style="padding:8px;border:1px solid #e5e7eb">${esc(i.itemCode)}</td>
        <td style="padding:8px;border:1px solid #e5e7eb">${esc(i.itemName)}</td>
        <td style="padding:8px;border:1px solid #e5e7eb;text-align:right">${esc(i.qty)}</td>
        <td style="padding:8px;border:1px solid #e5e7eb">${esc(i.unit)}</td>
      </tr>`,
    )
    .join("");

  const html = `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:640px;margin:0 auto;color:#1f2937">
    <h2 style="margin-bottom:4px">Request for Quotation</h2>
    <p style="margin-top:0;color:#6b7280">${esc(rfqNo)} &middot; ${esc(fmtDate(rfqDate))}</p>

    <p>Dear ${esc(supplier?.accountName || "Supplier")},</p>
    <p><b>${esc(companyName)}</b> invites you to submit your quotation for the items below.</p>

    <table style="border-collapse:collapse;width:100%;font-size:13px;margin:12px 0">
      <thead>
        <tr style="background:#f3f4f6">
          <th style="padding:8px;border:1px solid #e5e7eb">#</th>
          <th style="padding:8px;border:1px solid #e5e7eb;text-align:left">Item Code</th>
          <th style="padding:8px;border:1px solid #e5e7eb;text-align:left">Item Name</th>
          <th style="padding:8px;border:1px solid #e5e7eb;text-align:right">Qty</th>
          <th style="padding:8px;border:1px solid #e5e7eb;text-align:left">Unit</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>

    <p>Please click the button below, verify your registered email address and enter your rate for each item.</p>
    <p style="margin:20px 0">
      <a href="${esc(link)}"
         style="background:#7c3aed;color:#ffffff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:bold">
        Submit Quotation
      </a>
    </p>
    <p style="font-size:12px;color:#6b7280">
      If the button does not work, copy this link into your browser:<br/>
      <span style="word-break:break-all">${esc(link)}</span>
    </p>
    <p style="font-size:12px;color:#6b7280">This link is valid for ${esc(validHours)} hours and can be used to submit the quotation only once.</p>
    <p>Regards,<br/>${esc(companyName)}</p>
  </div>`;

  return { subject, html };
};

module.exports = { buildRfqMail };