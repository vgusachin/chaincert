/**
 * One-command launcher for the whole demo (works on Windows, macOS, Linux):
 *   1. starts the local Hardhat blockchain
 *   2. deploys the smart contract
 *   3. starts the backend API
 *   4. issues the 3 sample certificates (first run only)
 *   5. starts the React frontend
 *
 * Run:  npm start       (press Ctrl+C once to stop everything)
 */
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const net = require("net");

const ROOT = path.join(__dirname, "..");
const isWin = process.platform === "win32";
const npm = isWin ? "npm.cmd" : "npm";
const children = [];

const log = (msg) => console.log(`\n\x1b[36m[ChainCert]\x1b[0m ${msg}`);

function run(name, args, opts = {}) {
  const child = spawn(npm, args, { cwd: ROOT, shell: isWin, stdio: ["ignore", "pipe", "pipe"], ...opts });
  const tag = `\x1b[35m[${name}]\x1b[0m `;
  const pipe = (stream) =>
    stream.on("data", (d) =>
      d
        .toString()
        .split(/\r?\n/)
        .filter(Boolean)
        .forEach((line) => console.log(tag + line))
    );
  pipe(child.stdout);
  pipe(child.stderr);
  children.push(child);
  return child;
}

function runToCompletion(name, args) {
  return new Promise((resolve, reject) => {
    const child = run(name, args);
    child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`${name} exited with code ${code}`))));
  });
}

function waitForPort(port, timeoutMs = 60000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const socket = net.connect(port, "127.0.0.1");
      socket.once("connect", () => {
        socket.destroy();
        resolve();
      });
      socket.once("error", () => {
        socket.destroy();
        if (Date.now() - start > timeoutMs) reject(new Error(`Timed out waiting for port ${port}`));
        else setTimeout(attempt, 500);
      });
    };
    attempt();
  });
}

function shutdown() {
  log("Stopping all services...");
  for (const c of children) {
    try {
      if (isWin) spawn("taskkill", ["/pid", String(c.pid), "/T", "/F"], { shell: true });
      else c.kill("SIGTERM");
    } catch (_) {
      /* already stopped */
    }
  }
  setTimeout(() => process.exit(0), 800);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

async function main() {
  // Create backend/.env from the example on first run (it only holds the public Hardhat test key).
  const envPath = path.join(ROOT, "backend", ".env");
  const examplePath = path.join(ROOT, "backend", ".env.example");
  if (!fs.existsSync(envPath)) {
    fs.copyFileSync(examplePath, envPath);
    log("Created backend/.env from .env.example (local Hardhat test account only).");
  }

  // Sample PDFs
  if (!fs.existsSync(path.join(ROOT, "sample-certificates", "samples.json"))) {
    log("Generating sample certificate PDFs...");
    await runToCompletion("samples", ["run", "samples"]);
  }

  log("1/5 Starting local Hardhat blockchain on http://127.0.0.1:8545 ...");
  run("chain", ["run", "node"]);
  await waitForPort(8545);

  log("2/5 Deploying CertificateRegistry smart contract ...");
  await runToCompletion("deploy", ["run", "deploy"]);

  log("3/5 Starting backend API on http://127.0.0.1:4000 ...");
  run("backend", ["run", "backend"]);
  await waitForPort(4000);

  log("4/5 Issuing sample certificates (skipped if already issued) ...");
  await runToCompletion("seed", ["run", "seed"]);

  log("5/5 Starting frontend ...");
  run("frontend", ["run", "frontend"]);
  await waitForPort(5173);

  log("READY!  Open  http://localhost:5173  in your browser.   (Ctrl+C stops everything)");
}

main().catch((err) => {
  console.error("\n\x1b[31m[ChainCert] Startup failed:\x1b[0m", err.message);
  shutdown();
});
