const multer = require("multer");
const { ApiError } = require("../services/blockchain");
const { looksLikePdf } = require("../services/hash");

const maxMb = Number(process.env.MAX_UPLOAD_MB) || 5;

/**
 * PDFs are kept in memory only (multer memoryStorage): they are hashed and then discarded.
 * Nothing is written to disk, so there are no temporary files to clean up or leak.
 */
const uploader = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxMb * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const isPdfName = /\.pdf$/i.test(file.originalname || "");
    if (file.mimetype !== "application/pdf" || !isPdfName) {
      return cb(new ApiError(400, "Only PDF files (.pdf) are accepted.", "NOT_PDF"));
    }
    cb(null, true);
  },
});

/** Accepts one optional/required "file" field and checks the real PDF signature. */
function pdfUpload({ required }) {
  const single = uploader.single("file");
  return (req, res, next) => {
    single(req, res, (err) => {
      if (err) return next(err);
      if (!req.file) {
        if (required) return next(new ApiError(400, "A PDF file is required (form field \"file\").", "FILE_REQUIRED"));
        return next();
      }
      if (!looksLikePdf(req.file.buffer)) {
        return next(new ApiError(400, "The uploaded file is not a valid PDF (missing %PDF header).", "NOT_PDF"));
      }
      next();
    });
  };
}

module.exports = { pdfUpload, maxMb };
