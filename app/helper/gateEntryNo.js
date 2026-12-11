const { selectWithJoins } = require("./index.js");
const { generateVoucherNo } = require("./billNoGenerator.js");

// "26-27/003" -> 3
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

// Vehicle + Visitor dono ka shared counter
const generateGateEntryNo = async (companyId, financialYearId) => {
  // fyLabel (jaise "26-27") purane generator se lete hain
  const { fyLabel } = await generateVoucherNo({
    companyId,
    financialYearId,
    tableName: "vehicleentry",
    idColumn: "vehicleEntryId",
    prefixFor: "VEHICLE ENTRY",
  });

  const [v, vis] = await Promise.all([
    maxSeq("vehicleentry", companyId, financialYearId),
    maxSeq("visitorentry", companyId, financialYearId),
  ]);

  const next = Math.max(v, vis) + 1;
  return { entryNo: `${fyLabel}/${String(next).padStart(3, "0")}`, fyLabel };
};

module.exports = { generateGateEntryNo };