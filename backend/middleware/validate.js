const { ApiError } = require("../services/blockchain");

const MAX_LEN = 120;

/** Trim and validate a required text field. */
function requiredText(body, key, label) {
  const raw = body?.[key];
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value) throw new ApiError(400, `${label} is required.`, "VALIDATION");
  if (value.length > MAX_LEN) throw new ApiError(400, `${label} must be at most ${MAX_LEN} characters.`, "VALIDATION");
  // Reject control characters
  if (/[\u0000-\u001f\u007f]/.test(value)) throw new ApiError(400, `${label} contains invalid characters.`, "VALIDATION");
  return value;
}

function validateIssueBody(body) {
  const fields = {
    studentName: requiredText(body, "studentName", "Student name"),
    studentId: requiredText(body, "studentId", "Student ID"),
    courseName: requiredText(body, "courseName", "Course name"),
    institutionName: requiredText(body, "institutionName", "Institution name"),
    issueDate: requiredText(body, "issueDate", "Issue date"),
  };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fields.issueDate) || Number.isNaN(Date.parse(fields.issueDate))) {
    throw new ApiError(400, "Issue date must be a valid date in YYYY-MM-DD format.", "VALIDATION");
  }
  return fields;
}

/** Certificate IDs we generate look like CC-2026-1A2B3C4D, but accept any sane non-empty ID. */
function validateCertificateId(value) {
  const id = typeof value === "string" ? value.trim() : "";
  if (!id) throw new ApiError(400, "Certificate ID is required.", "VALIDATION");
  if (id.length > 64 || !/^[A-Za-z0-9._-]+$/.test(id)) {
    throw new ApiError(400, "Certificate ID may only contain letters, digits, '.', '_' and '-' (max 64).", "VALIDATION");
  }
  return id;
}

module.exports = { validateIssueBody, validateCertificateId };
