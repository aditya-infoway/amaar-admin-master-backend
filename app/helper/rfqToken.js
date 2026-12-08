const crypto = require("crypto");

// 256-bit random token (64 hex chars) - link aur session dono ke liye
const newToken = () => crypto.randomBytes(32).toString("hex");

// DB me sirf hash save hota hai, raw token sirf email me jata hai
const hashToken = (token) =>
  crypto.createHash("sha256").update(String(token)).digest("hex");

const isValidToken = (token) =>
  typeof token === "string" && /^[a-f0-9]{64}$/.test(token);

const addDays = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);
const addHours = (hours) => new Date(Date.now() + hours * 60 * 60 * 1000);

module.exports = { newToken, hashToken, isValidToken, addDays, addHours };