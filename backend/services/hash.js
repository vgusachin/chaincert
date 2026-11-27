const crypto = require("crypto");

/** SHA-256 of the exact bytes, as 64 lowercase hex characters (no 0x prefix). */
function sha256Hex(buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

/** Format a 64-char hex SHA-256 as the 0x-prefixed bytes32 value the contract expects. */
function toBytes32(hex) {
  return "0x" + hex.toLowerCase();
}

/** Compare two hashes regardless of "0x" prefix or letter case. */
function hashesMatch(a, b) {
  const norm = (h) => String(h).toLowerCase().replace(/^0x/, "");
  return norm(a) === norm(b);
}

/** True if the buffer starts with the PDF magic number "%PDF-". */
function looksLikePdf(buffer) {
  return Buffer.isBuffer(buffer) && buffer.length > 5 && buffer.subarray(0, 5).toString("latin1") === "%PDF-";
}

module.exports = { sha256Hex, toBytes32, hashesMatch, looksLikePdf };
