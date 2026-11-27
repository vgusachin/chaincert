const express = require("express");
const chain = require("../services/blockchain");

const router = express.Router();

// GET /api/blockchain/transactions - issuance and revocation transactions read from contract events.
router.get("/transactions", async (_req, res, next) => {
  try {
    const transactions = await chain.getTransactions();
    res.json({ success: true, count: transactions.length, transactions });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
