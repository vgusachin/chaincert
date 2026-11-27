const express = require("express");
const cors = require("cors");
const { notFound, errorHandler } = require("./middleware/errorHandler");

/** Builds the Express app (separate from server.js so tests can import it without listening). */
function createApp() {
  const app = express();

  const allowed = (process.env.FRONTEND_URL || "http://localhost:5173")
    .split(",")
    .map((s) => s.trim())
    .concat(["http://127.0.0.1:5173"]);
  app.use(cors({ origin: allowed }));
  app.use(express.json({ limit: "100kb" }));

  app.use("/api", require("./routes/health"));
  app.use("/api", require("./routes/dashboard"));
  app.use("/api/certificates", require("./routes/certificates"));
  app.use("/api/blockchain", require("./routes/blockchain"));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
