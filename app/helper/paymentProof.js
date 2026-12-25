const fs = require("fs");
const path = require("path");

// DB me relative path save hoga (Windows ke "\" ko "/" kar diya)
const getProofPath = (req) =>
  req.file ? path.relative(process.cwd(), req.file.path).replace(/\\/g, "/") : null;

// Validation ya controller fail ho jaye to uploaded file delete kar do
const cleanupProof = (req, res, next) => {
  res.on("finish", () => {
    if (req.file && !res.locals.proofSaved) fs.unlink(req.file.path, () => {});
  });
  next();
};

module.exports = { getProofPath, cleanupProof };