const express = require("express");
const chain = require("../services/blockchain");
const { sha256Hex } = require("../services/hash");
const { pdfUpload } = require("../middleware/upload");
const { validateIssueBody, validateCertificateId } = require("../middleware/validate");

const router = express.Router();

// POST /api/certificates/issue   (multipart: text fields + "file" PDF)
router.post("/issue", pdfUpload({ required: true }), async (req, res, next) => {
  try {
    const fields = validateIssueBody(req.body);
    const documentHash = sha256Hex(req.file.buffer); // hash of the exact PDF bytes
    const result = await chain.issueCertificate(fields, documentHash);
    res.status(201).json({
      success: true,
      message: "Certificate issued and recorded on the blockchain.",
      certificate: result.certificate,
      transaction: result.transaction,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/certificates/verify   (multipart or JSON: certificateId + optional "file")
router.post("/verify", pdfUpload({ required: false }), async (req, res, next) => {
  try {
    const certificateId = validateCertificateId(req.body?.certificateId);
    const uploadedHash = req.file ? sha256Hex(req.file.buffer) : null;

    // If this call fails an error is returned - we never fake a verification result.
    const onChain = await chain.verifyOnChain(certificateId, uploadedHash);

    if (!onChain.exists) {
      return res.json({
        success: true,
        status: "NOT_FOUND",
        certificateId,
        documentChecked: Boolean(uploadedHash),
        uploadedHash,
        onChainHash: null,
        hashMatches: null,
        message: "No certificate with this ID exists on the blockchain.",
      });
    }

    const record = await chain.getCertificate(certificateId);
    const base = {
      success: true,
      certificateId,
      certificate: record,
      documentChecked: Boolean(uploadedHash),
      uploadedHash,
      onChainHash: record.documentHash,
      hashMatches: uploadedHash ? onChain.hashMatches : null,
    };

    if (onChain.isRevoked) {
      return res.json({
        ...base,
        status: "REVOKED",
        message: "This certificate was revoked by the issuer. It is no longer valid.",
      });
    }
    if (!uploadedHash) {
      return res.json({
        ...base,
        status: "DOCUMENT_NOT_PROVIDED",
        message:
          "The certificate record exists on the blockchain, but no PDF was uploaded, so the document itself has NOT been verified.",
      });
    }
    if (onChain.hashMatches) {
      return res.json({
        ...base,
        status: "VALID",
        message: "The uploaded PDF matches the hash stored on the blockchain and the certificate is not revoked.",
      });
    }
    return res.json({
      ...base,
      status: "TAMPERED",
      message:
        "The certificate exists, but the uploaded PDF's SHA-256 hash does NOT match the blockchain record. The file was modified or is a different document.",
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/certificates/revoke   (JSON: { certificateId })
router.post("/revoke", async (req, res, next) => {
  try {
    const certificateId = validateCertificateId(req.body?.certificateId);
    const transaction = await chain.revokeCertificate(certificateId);
    res.json({
      success: true,
      message: "Certificate revoked on the blockchain. The original record is kept.",
      certificateId,
      transaction,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/certificates
router.get("/", async (_req, res, next) => {
  try {
    const certificates = await chain.listCertificates();
    res.json({ success: true, count: certificates.length, certificates });
  } catch (err) {
    next(err);
  }
});

// GET /api/certificates/:id
router.get("/:id", async (req, res, next) => {
  try {
    const certificateId = validateCertificateId(req.params.id);
    const certificate = await chain.getCertificate(certificateId);
    res.json({ success: true, certificate });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
