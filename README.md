# ChainCert - Blockchain-Based Certificate Verification System

A college-level demonstration of issuing and verifying certificates with a **real smart contract on a local Ethereum
blockchain**. An issuer uploads a certificate PDF; the app computes its SHA-256 hash and stores the hash plus essential
details on-chain. Anyone can later verify a certificate by ID / QR code **and** by uploading the original PDF. If even
one byte of the PDF changes, verification fails (TAMPERED). The issuer can also revoke certificates.

> **Demo only.** This runs on a local Hardhat *development* blockchain on your own laptop. It is not a public network,
> has no real money, no user accounts and no production security. All names and institutions are fictional.

> **Status note (please read):** this project was written in an environment that could not download npm packages, so the
> Solidity contract, Hardhat tests, backend API tests and the React app were **not compiled or run** there. Only the
> JavaScript syntax of every file and the SHA-256 unit tests (`backend/test/hash.test.js`) were checked. Follow the
> setup steps on your own machine and run `npm test` first; if anything fails, see *Common errors* below. Treat the first
> run as the real verification.

---

## 1. Architecture

```
 Browser (React + Vite, :5173)
        |  REST (/api via Vite proxy)
        v
 Node.js + Express backend (:4000)  --- ethers.js v6 --->  Hardhat local blockchain (:8545)
   - validates input / PDF                                     |
   - SHA-256 hashes the PDF bytes                              v
   - signs transactions with the                    CertificateRegistry.sol (smart contract)
     local demo wallet (from .env)                   - certificate hash + metadata
                                                     - CertificateIssued / CertificateRevoked events
```

- **No database.** The blockchain is the source of truth. The certificate list and transaction history are read from
  the contract and its event logs.
- **PDFs are never stored.** They are hashed in memory and discarded. Only the 32-byte hash goes on-chain.
- Every issuance and revocation is a genuine smart-contract transaction (you get a transaction hash and block number).
- The backend refuses to report a verification result if the blockchain call fails (it returns an error instead).

### Folder structure

```
ChainCert/
  contracts/CertificateRegistry.sol   Solidity smart contract
  test/CertificateRegistry.test.js    Contract tests (Hardhat + Chai)
  scripts/
    deploy.js                         Deploys contract, writes shared/deployment.json (address + ABI)
    start-all.js                      One command: chain + deploy + backend + seed + frontend
    generate-samples.js               Creates fictional sample PDFs (+ a tampered copy)
    seed.js                           Issues the 3 sample certificates through the API
  hardhat.config.js                   Hardhat config (kept at the root so Hardhat finds contracts/test/scripts)
  shared/deployment.json              Generated: deployed address + ABI shared with the backend
  backend/
    server.js, app.js                 Express bootstrap
    routes/                           health, dashboard, certificates, blockchain
    services/blockchain.js            All ethers.js / contract logic
    services/hash.js                  SHA-256 helpers
    middleware/                       PDF upload rules, validation, error handling
    test/                             API tests (real local chain) + SHA-256 tests
    .env.example                      Backend configuration (copy to .env)
  frontend/src/
    pages/                            Dashboard, Issue, Verify, Records, Revoke, DemoGuide
    components/, services/, utils/
  sample-certificates/                Fictional sample PDFs
```

## 2. Technology in one paragraph each

- **SHA-256**: a hash function that turns any file into a 64-character fingerprint. The same file always gives the
  same fingerprint; changing even one character gives a completely different one. It cannot be reversed.
- **Smart contract**: a program that lives on the blockchain. `CertificateRegistry` stores certificate hashes, refuses
  duplicate IDs and empty fields, and lets only the issuer (contract owner) issue or revoke.
- **Ethereum / Hardhat**: Ethereum is a programmable blockchain. Hardhat gives us a private Ethereum network on
  `localhost:8545` with pre-funded fake accounts, ideal for development and demos.
- **Transaction**: a signed request that changes blockchain state (issue / revoke). It is included in a block and gets a
  unique transaction hash.
- **Block**: a batch of transactions that references the previous block's hash. This chaining is what makes history
  tamper-evident: altering old data would break every later block.
- **QR verification**: the QR code only contains a link `/verify?id=CERTIFICATE_ID`. Trust comes from comparing the
  uploaded PDF's hash with the blockchain record, not from the QR code itself.

## 3. Install (Windows 10/11, VS Code + PowerShell)

Prerequisite: **Node.js 18 or newer** (LTS recommended) from <https://nodejs.org>. Check in PowerShell:

```powershell
node -v
npm -v
```

Open the project folder in VS Code (`File > Open Folder > ChainCert`), open a terminal (`Ctrl+` `` ` ``), then:

```powershell
npm run setup
```

This installs the root, backend and frontend dependencies, compiles the smart contract (Hardhat downloads the Solidity
compiler the first time, so internet is needed once), and generates the sample PDFs.

If PowerShell blocks scripts ("running scripts is disabled"), run this once and retry:

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

## 4. Run the demo

### Option A - everything with one command (recommended)

```powershell
npm start
```

It starts the local blockchain, deploys the contract, starts the backend, issues the 3 sample certificates (fresh each
start because the local chain resets), starts the frontend, then prints **READY**. Open <http://localhost:5173>.
Press `Ctrl+C` once to stop everything. On the first run it also creates `backend/.env` from `.env.example`.

### Option B - four terminals (to show each part)

```powershell
# Terminal 1 - local blockchain (keep running). It prints 20 test accounts and their private keys.
npm run node

# Terminal 2 - deploy the smart contract (writes shared/deployment.json)
npm run deploy

# Terminal 3 - backend API (first time: Copy-Item backend\.env.example backend\.env)
npm run backend

# Terminal 4 - frontend, then open http://localhost:5173
npm run frontend
```

Optional: `npm run seed` issues the 3 sample certificates (needs the backend running).

> The local chain **resets whenever you restart `npm run node`**. After restarting it you must run `npm run deploy`
> again, and previously issued certificates are gone.

### The demo wallet / private key

The backend signs transactions with a funded **local Hardhat test account** configured in `backend/.env`:

```
PRIVATE_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
```

This is Hardhat's well-known account #0 - its key is public, it exists only on your local chain and holds fake ETH. You
can see it in the terminal when you run `npm run node` (`Account #0 ... Private Key: 0xac09...`). **Never put a real
wallet key in this project, and never commit `.env`** (it is in `.gitignore`).

## 5. How to use it

**Issue a certificate** - *Issue Certificate*: fill in student name, student ID, course, institution, date; choose a
PDF (from `sample-certificates/`, or press *Generate PDF from these details*); press *Issue on blockchain*. You see the
certificate ID, SHA-256 hash, transaction hash, block number, status, issuer wallet and a QR code. You can download the
QR (PNG), a verification slip (PDF) or print the page. Keep the original PDF unchanged.

**Verify / scan a QR code** - *Verify Certificate*: type an ID, or press *Scan QR* and allow camera access. Opening a
link such as `http://localhost:5173/verify?id=CC-2026-XXXXXXXX` also looks up the record. If there is no camera or
permission is denied, type the ID instead. Camera access works on `localhost`; to scan from a phone you must open the
app over HTTPS or use a QR-scanner app on the phone and open the link on the same machine.

**Verification results**

| Result | Meaning |
|--------|---------|
| VALID | Certificate exists, is not revoked, and the uploaded PDF hash matches |
| TAMPERED | Certificate exists but the uploaded PDF hash differs from the blockchain |
| REVOKED | The issuer revoked it |
| NOT FOUND | No such certificate ID on the blockchain |
| DOCUMENT NOT PROVIDED | Record exists, but no PDF was uploaded, so the document is **not** verified |

An ID alone never gives VALID - the file hash must be compared.

**Demonstrate tampering** - Issue `certificate-aarav-mehta.pdf` (done automatically by `npm start`). On *Verify*, enter
its ID and upload the original: **VALID**. Now upload `TAMPERED-certificate-aarav-mehta.pdf` (only the result line was
edited) or any other PDF: **TAMPERED**, showing both hashes with differing characters highlighted.

**Revoke a certificate** - *Revoke*: enter the ID, *Find certificate*, *Revoke*, confirm. You get the revocation
transaction hash. Verifying now returns **REVOKED**; the original record is still readable.

## 6. 5-minute presentation script

The same sequence is in the app under **Demo Guide**.

1. Explain the problem of fake certificates (a PDF alone proves nothing).
2. Issue a new certificate.
3. Show its transaction hash and block number.
4. Scan its QR code (or paste the ID).
5. Verify the original PDF -> VALID.
6. Verify a modified PDF -> TAMPERED (point at the red hash differences).
7. Revoke the certificate -> REVOKED.
8. Explain why blockchain makes the record tamper-evident (hash-linked blocks, append-only history, many nodes on a
   real network) - and be upfront that this demo uses one local node.

## 7. Tests

```powershell
npm run test:contract   # Solidity contract tests (Hardhat in-memory chain)
npm run test:backend    # compiles, then API tests against a real temporary local chain on port 8546
npm test                # both
```

Contract tests cover: successful issuance, duplicate rejection, retrieval, unknown ID, revocation, unauthorized
issuance and revocation, double revocation and invalid inputs (empty fields, zero hash). Backend tests cover the full
lifecycle (issue -> VALID -> TAMPERED -> DOCUMENT NOT PROVIDED -> revoke -> REVOKED), validation, file-type/size limits,
dashboard data and the chain-offline case, plus SHA-256 mismatch unit tests.

## 8. REST API

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/health` | Backend + blockchain status |
| GET | `/api/dashboard` | Totals, recent certificates, network, wallet, latest transaction |
| POST | `/api/certificates/issue` | multipart: `studentName, studentId, courseName, institutionName, issueDate (YYYY-MM-DD), file (PDF)` |
| GET | `/api/certificates` | All certificates (newest first) |
| GET | `/api/certificates/:id` | One certificate record |
| POST | `/api/certificates/verify` | `certificateId` + optional PDF `file` |
| POST | `/api/certificates/revoke` | JSON `{ "certificateId": "..." }` |
| GET | `/api/blockchain/transactions` | Issue/revoke transactions from contract events |

Responses are JSON with `success: true|false`. Uploads must be PDFs (checked by extension, MIME type and the `%PDF-`
header) up to 5 MB (`MAX_UPLOAD_MB`). Files are processed in memory, never written to disk. Private keys are never
returned by any endpoint.

## 9. Common errors and solutions

| Problem | Fix |
|---------|-----|
| `Cannot reach the local blockchain` | Start the node: `npm run node` (or use `npm start`). |
| `Smart contract is not deployed yet` / `The contract did not respond as expected` | Run `npm run deploy` (always needed after restarting the node). |
| `PRIVATE_KEY is missing` | `Copy-Item backend\.env.example backend\.env` |
| `EADDRINUSE` on 8545 / 4000 / 5173 | Another copy is running. Close old terminals, or in PowerShell: `Get-NetTCPConnection -LocalPort 8545 | Select OwningProcess` then `Stop-Process -Id <pid>`. |
| Hardhat cannot download the compiler | Needs internet once; retry `npm run compile`. Behind a proxy/firewall, allow `binaries.soliditylang.org`. |
| `Cannot find module` | Run `npm run setup` again (it installs all three package folders). |
| PowerShell "running scripts is disabled" | `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned` |
| Camera does not start | Allow camera permission in the browser, use `localhost`, or type the certificate ID manually. |
| Everything shows 0 certificates after restart | The local chain resets on restart; `npm start` re-issues the samples. |
| Verification says TAMPERED for the "right" file | Any byte difference counts, including re-saving the PDF in another program. Use the exact original file. Re-running `npm run samples` regenerates different bytes. |
| `npm run test:backend` fails to start the node | Port 8546 busy, or run `npm run compile` first. |

## 10. Limitations of this local demo

- One local node: no decentralisation, no real consensus. The chain resets on restart. On a public network, the
  tamper-evidence comes from thousands of independent nodes holding the same ledger.
- The issuer key is a public test key in `.env`; there is no login or role management. Anyone who can reach the backend
  can issue or revoke. A real system would use proper authentication and key management (e.g. hardware wallets / HSM).
- Student names and IDs are stored in plain text on-chain, which is unsuitable for real personal data (privacy law,
  immutability). A real design would store only hashes or use off-chain storage with access control.
- A hash proves a file is *identical* to what the issuer registered, not that the content is truthful.
- The QR link points to `localhost`, so it only works on the demo machine unless you change the origin.
- Not audited, no gas optimisation, no production deployment, no database or backups.
