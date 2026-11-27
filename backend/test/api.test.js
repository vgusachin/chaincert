/**
 * End-to-end API tests against a REAL local Hardhat blockchain.
 * The test starts its own node on port 8546 (so it never clashes with your demo node on 8545),
 * deploys the contract, then exercises every endpoint with supertest.
 *
 * Prerequisite: the contract must be compiled once:  npm run compile   (from the project root)
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const request = require("supertest");
const { ethers } = require("ethers");

const ROOT = path.join(__dirname, "..", "..");
const PORT = 8546;
const RPC_URL = `http://127.0.0.1:${PORT}`;
// Hardhat's public, well-known test account #0 (fake ETH, local only).
const PRIVATE_KEY = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";

let node;
let app;
let chain;
let tmpDir;

// Minimal but valid-looking PDFs (they only need the %PDF- header for our checks).
const originalPdf = Buffer.from("%PDF-1.4\n% ChainCert test certificate for Test Student A\n%%EOF\n");
const tamperedPdf = Buffer.from("%PDF-1.4\n% ChainCert test certificate for Test Student B\n%%EOF\n");

const fields = {
  studentName: "Test Student A",
  studentId: "TST-0001",
  courseName: "Test Course",
  institutionName: "Fictional Test Institute",
  issueDate: "2026-01-15",
};

function startNode() {
  const hardhatPkg = require(path.join(ROOT, "node_modules", "hardhat", "package.json"));
  const bin = path.join(ROOT, "node_modules", "hardhat", typeof hardhatPkg.bin === "string" ? hardhatPkg.bin : hardhatPkg.bin.hardhat);
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [bin, "node", "--port", String(PORT)], { cwd: ROOT });
    const timer = setTimeout(() => reject(new Error("Hardhat node did not start in time")), 60000);
    child.stdout.on("data", (d) => {
      if (d.toString().includes("Started HTTP and WebSocket JSON-RPC server")) {
        clearTimeout(timer);
        resolve(child);
      }
    });
    child.on("error", reject);
    child.on("exit", (code) => reject(new Error(`Hardhat node exited early (code ${code})`)));
  });
}

async function deployContract() {
  const artifactPath = path.join(
    ROOT,
    "artifacts",
    "contracts",
    "CertificateRegistry.sol",
    "CertificateRegistry.json"
  );
  if (!fs.existsSync(artifactPath)) {
    throw new Error("Contract not compiled. Run `npm run compile` in the project root first.");
  }
  const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf8"));
  const provider = new ethers.JsonRpcProvider(RPC_URL);
  const wallet = new ethers.Wallet(PRIVATE_KEY, provider);
  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, wallet);
  const contract = await factory.deploy();
  await contract.waitForDeployment();
  const address = await contract.getAddress();
  provider.destroy();

  const file = path.join(tmpDir, "deployment.json");
  fs.writeFileSync(file, JSON.stringify({ address, abi: artifact.abi, chainId: 31337 }));
  return file;
}

test.before(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "chaincert-test-"));
  node = await startNode();
  const deploymentFile = await deployContract();

  process.env.RPC_URL = RPC_URL;
  process.env.PRIVATE_KEY = PRIVATE_KEY;
  process.env.DEPLOYMENT_FILE = deploymentFile;
  delete process.env.CONTRACT_ADDRESS;

  chain = require("../services/blockchain");
  chain.reset();
  app = require("../app").createApp();
});

test.after(() => {
  if (chain) chain.reset();
  if (node) {
    node.removeAllListeners("exit");
    node.kill();
  }
  if (tmpDir) fs.rmSync(tmpDir, { recursive: true, force: true });
});

function issue(pdf = originalPdf, overrides = {}) {
  let req = request(app).post("/api/certificates/issue");
  for (const [k, v] of Object.entries({ ...fields, ...overrides })) req = req.field(k, v);
  return req.attach("file", pdf, { filename: "cert.pdf", contentType: "application/pdf" });
}

function verify(id, pdf) {
  let req = request(app).post("/api/certificates/verify").field("certificateId", id);
  if (pdf) req = req.attach("file", pdf, { filename: "check.pdf", contentType: "application/pdf" });
  return req;
}

test("GET /api/health reports a connected blockchain and never leaks the private key", async () => {
  const res = await request(app).get("/api/health");
  assert.equal(res.status, 200);
  assert.equal(res.body.blockchain.connected, true);
  assert.equal(res.body.blockchain.chainId, 31337);
  assert.ok(!JSON.stringify(res.body).includes(PRIVATE_KEY.slice(2)));
});

test("full lifecycle: issue -> VALID -> TAMPERED -> metadata only -> revoke -> REVOKED", async () => {
  // Issue (real transaction)
  const issued = await issue();
  assert.equal(issued.status, 201, JSON.stringify(issued.body));
  const id = issued.body.certificate.certificateId;
  assert.match(id, /^CC-\d{4}-[0-9A-F]{8}$/);
  assert.match(issued.body.certificate.documentHash, /^[0-9a-f]{64}$/);
  assert.match(issued.body.transaction.hash, /^0x[0-9a-f]{64}$/);
  assert.ok(issued.body.transaction.blockNumber >= 1);
  assert.equal(issued.body.transaction.status, "confirmed");

  // Original PDF -> VALID
  const ok = await verify(id, originalPdf);
  assert.equal(ok.body.status, "VALID");
  assert.equal(ok.body.hashMatches, true);

  // Different PDF -> TAMPERED, with both hashes shown and different
  const bad = await verify(id, tamperedPdf);
  assert.equal(bad.body.status, "TAMPERED");
  assert.equal(bad.body.hashMatches, false);
  assert.notEqual(bad.body.uploadedHash, bad.body.onChainHash);
  assert.equal(bad.body.onChainHash, issued.body.certificate.documentHash);

  // ID only -> must NOT claim the document is verified
  const metaOnly = await verify(id);
  assert.equal(metaOnly.body.status, "DOCUMENT_NOT_PROVIDED");
  assert.equal(metaOnly.body.documentChecked, false);
  assert.equal(metaOnly.body.hashMatches, null);

  // Revoke (real transaction)
  const revoked = await request(app).post("/api/certificates/revoke").send({ certificateId: id });
  assert.equal(revoked.status, 200, JSON.stringify(revoked.body));
  assert.match(revoked.body.transaction.hash, /^0x[0-9a-f]{64}$/);

  // Now REVOKED, even with the original file; record still readable
  const afterRevoke = await verify(id, originalPdf);
  assert.equal(afterRevoke.body.status, "REVOKED");
  const record = await request(app).get(`/api/certificates/${id}`);
  assert.equal(record.status, 200);
  assert.equal(record.body.certificate.isRevoked, true);
  assert.equal(record.body.certificate.studentName, fields.studentName);

  // Revoking twice is rejected
  const again = await request(app).post("/api/certificates/revoke").send({ certificateId: id });
  assert.equal(again.status, 409);
});

test("unknown certificate ID -> NOT_FOUND (verify) and 404 (get/revoke)", async () => {
  const v = await verify("CC-2026-DEADBEEF", originalPdf);
  assert.equal(v.status, 200);
  assert.equal(v.body.status, "NOT_FOUND");
  const g = await request(app).get("/api/certificates/CC-2026-DEADBEEF");
  assert.equal(g.status, 404);
  const r = await request(app).post("/api/certificates/revoke").send({ certificateId: "CC-2026-DEADBEEF" });
  assert.equal(r.status, 404);
});

test("issue validation: missing fields, bad date, missing file, non-PDF, fake PDF", async () => {
  const noName = await issue(originalPdf, { studentName: "  " });
  assert.equal(noName.status, 400);

  const badDate = await issue(originalPdf, { issueDate: "30/05/2026" });
  assert.equal(badDate.status, 400);

  let req = request(app).post("/api/certificates/issue");
  for (const [k, v] of Object.entries(fields)) req = req.field(k, v);
  const noFile = await req;
  assert.equal(noFile.status, 400);

  let req2 = request(app).post("/api/certificates/issue");
  for (const [k, v] of Object.entries(fields)) req2 = req2.field(k, v);
  const txt = await req2.attach("file", Buffer.from("hello"), { filename: "notes.txt", contentType: "text/plain" });
  assert.equal(txt.status, 400);

  let req3 = request(app).post("/api/certificates/issue");
  for (const [k, v] of Object.entries(fields)) req3 = req3.field(k, v);
  const fake = await req3.attach("file", Buffer.from("not really a pdf"), {
    filename: "fake.pdf",
    contentType: "application/pdf",
  });
  assert.equal(fake.status, 400);
});

test("oversized upload is rejected", async () => {
  const big = Buffer.concat([Buffer.from("%PDF-1.4\n"), Buffer.alloc(6 * 1024 * 1024, 65)]);
  const res = await issue(big);
  assert.equal(res.status, 400);
  assert.match(res.body.error, /too large/i);
});

test("verify rejects a malformed certificate ID", async () => {
  const res = await request(app).post("/api/certificates/verify").send({ certificateId: "../etc/passwd" });
  assert.equal(res.status, 400);
});

test("dashboard, list and transactions reflect real contract data", async () => {
  const dash = await request(app).get("/api/dashboard");
  assert.equal(dash.status, 200);
  assert.equal(dash.body.stats.total, dash.body.stats.valid + dash.body.stats.revoked);
  assert.ok(dash.body.stats.total >= 1);
  assert.ok(dash.body.stats.revoked >= 1);
  assert.ok(dash.body.latestTransaction);

  const list = await request(app).get("/api/certificates");
  assert.equal(list.body.count, dash.body.stats.total);
  assert.ok(list.body.certificates.every((c) => /^0x[0-9a-f]{64}$/.test(c.transactionHash)));

  const txs = await request(app).get("/api/blockchain/transactions");
  assert.equal(txs.status, 200);
  const types = new Set(txs.body.transactions.map((t) => t.type));
  assert.ok(types.has("ISSUED") && types.has("REVOKED"));
});

test("when the blockchain is unreachable the API returns 503 and never a verification result", async () => {
  chain.reset();
  const goodRpc = process.env.RPC_URL;
  process.env.RPC_URL = "http://127.0.0.1:1"; // nothing listens here
  try {
    const res = await verify("CC-2026-DEADBEEF", originalPdf);
    assert.equal(res.status, 503);
    assert.equal(res.body.success, false);
    assert.equal(res.body.status, undefined);
  } finally {
    process.env.RPC_URL = goodRpc;
    chain.reset();
  }
});
