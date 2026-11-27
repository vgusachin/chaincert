const multer = require("multer");
const { ApiError } = require("../services/blockchain");

function notFound(req, res) {
  res.status(404).json({ success: false, error: `Route not found: ${req.method} ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, _req, res, _next) {
  if (err instanceof multer.MulterError) {
    const message =
      err.code === "LIMIT_FILE_SIZE"
        ? `File is too large. Maximum size is ${Number(process.env.MAX_UPLOAD_MB) || 5} MB.`
        : `Upload error: ${err.message}`;
    return res.status(400).json({ success: false, error: message, code: err.code });
  }
  if (err instanceof ApiError) {
    return res.status(err.status).json({ success: false, error: err.message, code: err.code });
  }
  if (err && err.type === "entity.parse.failed") {
    return res.status(400).json({ success: false, error: "Request body is not valid JSON." });
  }
  console.error("Unexpected error:", err);
  res.status(500).json({ success: false, error: "Unexpected server error." });
}

module.exports = { notFound, errorHandler };
