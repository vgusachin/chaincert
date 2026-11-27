const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { ethers } = require("ethers");
const { toBytes32 } = require("./hash");

/**
 * All communication with the blockchain lives here.
 * Config is read lazily (on first use) from environment variables so tests can set them first.
 *
 *   RPC_URL           JSON-RPC endpoint of the local Hardhat node
 *   PRIVATE_KEY       issuer wallet (local Hardhat test account) - never returned by the API
 *   CONTRACT_ADDRESS  optional override; otherwise shared/deployment.json is used
 *   DEPLOYMENT_FILE   optional path override for deployment.json
 */

class ApiError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

let ctx = null; // { provider, wallet, contract, address, chainId }

function loadDeployment() {
  const file = process.env.DEPLOYMENT_FILE || path.join(__dirname, "..", "..", "shared", "deployment.json");
  if (!fs.existsSync(file)) {
    throw new ApiError(
      503,
      "Smart contract is not deployed yet. Start the local node (npm run node) and run: npm run deploy",
      "NOT_DEPLOYED"
    );
  }
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function init() {
  if (ctx) return ctx;

  const rpcUrl = process.env.RPC_URL || "http://127.0.0.1:8545";
  const privateKey = process.env.PRIVATE_KEY;
  if (!privateKey) {
    throw new ApiError(
      500,
      "PRIVATE_KEY is missing. Copy backend/.env.example to backend/.env (local Hardhat test account).",
      "NO_PRIVATE_KEY"
    );
  }

  const deployment = loadDeployment();
  const address = process.env.CONTRACT_ADDRESS || deployment.address;

  // Passing the chain ID + staticNetwork stops ethers from endlessly probing/retrying network
  // detection, so an unreachable node fails fast with a clear error.
  const provider = new ethers.JsonRpcProvider(rpcUrl, deployment.chainId || 31337, { staticNetwork: true });
  const wallet = new ethers.Wallet(privateKey, provider);
  const contract = new ethers.Contract(address, deployment.abi, wallet);

  ctx = { provider, wallet, contract, address, chainId: deployment.chainId };
  return ctx;
}

/** For tests: forget cached connection so env changes take effect. */
function reset() {
  if (ctx) ctx.provider.destroy();
  ctx = null;
}

/** Translate ethers / contract / network errors into clean API errors. */
function mapError(err) {
  if (err instanceof ApiError) return err;

  const name = err?.revert?.name;
  const args = err?.revert?.args || [];
  switch (name) {
    case "DuplicateCertificate":
      return new ApiError(409, `Certificate ID "${args[0]}" already exists on the blockchain.`, "DUPLICATE");
    case "CertificateNotFound":
      return new ApiError(404, `Certificate "${args[0]}" was not found on the blockchain.`, "NOT_FOUND");
    case "AlreadyRevoked":
      return new ApiError(409, `Certificate "${args[0]}" is already revoked.`, "ALREADY_REVOKED");
    case "EmptyField":
      return new ApiError(400, `Field "${args[0]}" must not be empty.`, "EMPTY_FIELD");
    case "InvalidHash":
      return new ApiError(400, "Document hash is invalid.", "INVALID_HASH");
    case "NotOwner":
      return new ApiError(403, "This wallet is not authorised to issue or revoke certificates.", "NOT_OWNER");
    default:
  }

  const text = `${err?.code || ""} ${err?.shortMessage || ""} ${err?.message || ""}`;
  if (
    /ECONNREFUSED|ECONNRESET|NETWORK_ERROR|could not detect network|failed to detect|ENOTFOUND|SERVER_ERROR|UNKNOWN_ERROR|TIMEOUT|fetch failed|request failed|bad response/i.test(
      text
    )
  ) {
    return new ApiError(
      503,
      "Cannot reach the local blockchain. Make sure the Hardhat node is running (npm run node).",
      "CHAIN_UNREACHABLE"
    );
  }
  if (/BAD_DATA|CALL_EXCEPTION/i.test(text)) {
    return new ApiError(
      503,
      "The contract did not respond as expected. If you restarted the Hardhat node, run: npm run deploy",
      "CONTRACT_UNAVAILABLE"
    );
  }
  return new ApiError(500, err?.shortMessage || err?.message || "Unexpected blockchain error", "CHAIN_ERROR");
}

/** Wrap any async blockchain operation so errors are always mapped. */
async function guard(fn) {
  try {
    return await fn();
  } catch (err) {
    throw mapError(err);
  }
}

function generateCertificateId() {
  const year = new Date().getFullYear();
  const rand = crypto.randomBytes(4).toString("hex").toUpperCase(); // 8 hex chars
  return `CC-${year}-${rand}`;
}

function normalizeCertificate(c) {
  return {
    certificateId: c.certificateId,
    studentName: c.studentName,
    studentId: c.studentId,
    courseName: c.courseName,
    institutionName: c.institutionName,
    issueDate: c.issueDate,
    documentHash: c.documentHash.replace(/^0x/, ""),
    issuerAddress: c.issuerAddress,
    isRevoked: c.isRevoked,
    exists: c.exists,
  };
}

/* ------------------------------ public operations ------------------------------ */

async function getStatus() {
  return guard(async () => {
    const { provider, wallet, contract, address } = init();
    const [network, blockNumber, balance, owner] = await Promise.all([
      provider.getNetwork(),
      provider.getBlockNumber(),
      provider.getBalance(wallet.address),
      contract.owner(),
    ]);
    return {
      connected: true,
      networkName: "Hardhat local development network",
      chainId: Number(network.chainId),
      blockNumber,
      issuerAddress: wallet.address,
      issuerBalanceEth: ethers.formatEther(balance),
      contractAddress: address,
      contractOwner: owner,
      issuerIsOwner: owner.toLowerCase() === wallet.address.toLowerCase(),
    };
  });
}

async function issueCertificate(fields, documentHashHex) {
  return guard(async () => {
    const { contract, wallet } = init();
    const certificateId = generateCertificateId();

    const tx = await contract.issueCertificate(
      certificateId,
      fields.studentName,
      fields.studentId,
      fields.courseName,
      fields.institutionName,
      fields.issueDate,
      toBytes32(documentHashHex)
    );
    const receipt = await tx.wait();
    if (!receipt || receipt.status !== 1) {
      throw new ApiError(500, "The issuance transaction failed on the blockchain.", "TX_FAILED");
    }
    const block = await receipt.getBlock();

    return {
      certificate: { certificateId, ...fields, documentHash: documentHashHex, issuerAddress: wallet.address },
      transaction: {
        hash: receipt.hash,
        blockNumber: receipt.blockNumber,
        blockHash: receipt.blockHash,
        status: "confirmed",
        gasUsed: receipt.gasUsed.toString(),
        timestamp: block ? block.timestamp : null,
      },
    };
  });
}

async function getCertificate(certificateId) {
  return guard(async () => {
    const { contract } = init();
    const c = await contract.getCertificate(certificateId);
    return normalizeCertificate(c);
  });
}

/**
 * Asks the contract to compare a hash with the stored one.
 * Returns { exists, isRevoked, hashMatches }. If the chain call fails an ApiError is thrown -
 * we never report a verification result we did not actually obtain from the blockchain.
 */
async function verifyOnChain(certificateId, documentHashHex) {
  return guard(async () => {
    const { contract } = init();
    // When no document was provided we pass a zero hash; hashMatches is then ignored by the caller.
    const hashArg = documentHashHex ? toBytes32(documentHashHex) : ethers.ZeroHash;
    const [exists, isRevoked, hashMatches] = await contract.verifyCertificate(certificateId, hashArg);
    return { exists, isRevoked, hashMatches };
  });
}

async function revokeCertificate(certificateId) {
  return guard(async () => {
    const { contract } = init();
    const tx = await contract.revokeCertificate(certificateId);
    const receipt = await tx.wait();
    if (!receipt || receipt.status !== 1) {
      throw new ApiError(500, "The revocation transaction failed on the blockchain.", "TX_FAILED");
    }
    const block = await receipt.getBlock();
    return {
      hash: receipt.hash,
      blockNumber: receipt.blockNumber,
      status: "confirmed",
      timestamp: block ? block.timestamp : null,
    };
  });
}

/** All blockchain transactions made by this app (issuances + revocations), newest first. */
async function getTransactions() {
  return guard(async () => {
    const { contract, provider } = init();
    const [issued, revoked] = await Promise.all([
      contract.queryFilter(contract.filters.CertificateIssued(), 0, "latest"),
      contract.queryFilter(contract.filters.CertificateRevoked(), 0, "latest"),
    ]);

    const toRow = async (log, type) => {
      const block = await provider.getBlock(log.blockNumber);
      return {
        type,
        certificateId: log.args.certificateId,
        transactionHash: log.transactionHash,
        blockNumber: log.blockNumber,
        timestamp: block ? block.timestamp : null,
        status: "confirmed",
      };
    };

    const rows = await Promise.all([
      ...issued.map((l) => toRow(l, "ISSUED")),
      ...revoked.map((l) => toRow(l, "REVOKED")),
    ]);
    rows.sort((a, b) => b.blockNumber - a.blockNumber); // newest block first
    return rows;
  });
}

/** All certificates (newest first), each enriched with its issuance transaction. */
async function listCertificates() {
  return guard(async () => {
    const { contract } = init();
    const total = Number(await contract.getTotalCertificates());
    const ids = await Promise.all(Array.from({ length: total }, (_, i) => contract.getCertificateIdAt(i)));
    const records = await Promise.all(ids.map((id) => contract.getCertificate(id)));

    const issuedLogs = await contract.queryFilter(contract.filters.CertificateIssued(), 0, "latest");
    const txById = new Map(issuedLogs.map((l) => [l.args.certificateId, l]));

    return records
      .map((c) => {
        const cert = normalizeCertificate(c);
        const log = txById.get(cert.certificateId);
        return {
          ...cert,
          transactionHash: log ? log.transactionHash : null,
          blockNumber: log ? log.blockNumber : null,
        };
      })
      .reverse();
  });
}

async function getTotals() {
  return guard(async () => {
    const { contract } = init();
    const [total, revoked] = await Promise.all([contract.getTotalCertificates(), contract.getTotalRevoked()]);
    return { total: Number(total), revoked: Number(revoked), valid: Number(total) - Number(revoked) };
  });
}

module.exports = {
  ApiError,
  init,
  reset,
  getStatus,
  issueCertificate,
  getCertificate,
  verifyOnChain,
  revokeCertificate,
  getTransactions,
  listCertificates,
  getTotals,
};
