const { selectWithJoins } = require("./index.js");
const { generateVoucherNo } = require("./billNoGenerator.js");

// "VHI/26-27/003" ya "26-27/003" -> 3
const getSeq = (no) => {
  const n = parseInt(String(no || "").split("/").pop(), 10);
  return Number.isNaN(n) ? 0 : n;
};

const maxSeq = async (table, companyId, financialYearId) => {
  const rows = await selectWithJoins(
    table,
    [],
    { companyId, financialYearId, delete: 0 },
    ["entryNo"],
  );
  return rows.reduce((m, r) => Math.max(m, getSeq(r.entryNo)), 0);
};

// prefixFor = prefix settings ka "Prefix For" (jaise "VEHICLE ENTRY", "VISITOR ENTRY")
// Vehicle + Visitor ka sequence shared, prefix alag-alag
const generateGateEntryNo = async (
  companyId,
  financialYearId,
  { tableName = "vehicleentry", idColumn = "vehicleEntryId", prefixFor = "VEHICLE ENTRY" } = {},
) => {
  // result se prefix aur fyLabel lete hain
  const result = await generateVoucherNo({
    companyId,
    financialYearId,
    tableName,
    idColumn,
    prefixFor,
  });
  const fyLabel = result.fyLabel;

  // prefix nikalo: billNo "VHI/26-27/001" me se "/fyLabel/" se pehle ka hissa
  const full = String(result.billNo || result.voucherNo || "");
  const idx = full.indexOf(`${fyLabel}/`);
  const prefix = idx > 0 ? full.slice(0, idx) : "";

  const [v, vis] = await Promise.all([
    maxSeq("vehicleentry", companyId, financialYearId),
    maxSeq("visitorentry", companyId, financialYearId),
  ]);

  const next = Math.max(v, vis) + 1;
  return {
    entryNo: `${prefix}${fyLabel}/${String(next).padStart(3, "0")}`,
    fyLabel,
  };
};

module.exports = { generateGateEntryNo };