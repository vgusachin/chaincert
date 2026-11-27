const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const { createApp } = require("./app");

const port = Number(process.env.PORT) || 4000;

createApp().listen(port, "127.0.0.1", () => {
  console.log(`ChainCert API listening on http://127.0.0.1:${port}`);
  console.log(`Blockchain RPC: ${process.env.RPC_URL || "http://127.0.0.1:8545"}`);
  // The private key is intentionally never printed.
});
