const express = require("express");
const chain = require("../services/blockchain");

const router = express.Router();

// GET /api/dashboard - every number comes straight from the smart contract.
router.get("/dashboard", async (_req, res, next) => {
  try {
    const [status, totals, certificates, transactions] = await Promise.all([
      chain.getStatus(),
      chain.getTotals(),
      chain.listCertificates(),
      chain.getTransactions(),
    ]);
    res.json({
      success: true,
      stats: totals,
      network: status,
      recentCertificates: certificates.slice(0, 5),
      latestTransaction: transactions[0] || null,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
