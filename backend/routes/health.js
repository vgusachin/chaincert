const express = require("express");
const chain = require("../services/blockchain");

const router = express.Router();

// GET /api/health  - always answers 200 so the UI can show "backend up, chain down" clearly.
router.get("/health", async (_req, res) => {
  try {
    const status = await chain.getStatus();
    res.json({ success: true, backend: "ok", blockchain: status });
  } catch (err) {
    const e = chain.ApiError && err instanceof chain.ApiError ? err : null;
    res.json({
      success: true,
      backend: "ok",
      blockchain: { connected: false, error: e ? e.message : "Blockchain unavailable", code: e ? e.code : "CHAIN_ERROR" },
    });
  }
});

module.exports = router;
