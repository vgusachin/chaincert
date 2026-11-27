/**
 * Deploys CertificateRegistry to the local Hardhat node and writes
 * shared/deployment.json (address + ABI) so the backend knows where the contract lives.
 *
 * Run:  npm run deploy      (the local node must already be running: npm run node)
 */
const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

async function main() {
  const { ethers, network } = hre;
  const [deployer] = await ethers.getSigners();

  console.log(`Network:  ${network.name}`);
  console.log(`Deployer: ${deployer.address}`);

  const Registry = await ethers.getContractFactory("CertificateRegistry");
  const registry = await Registry.deploy();
  await registry.waitForDeployment();

  const address = await registry.getAddress();
  const tx = registry.deploymentTransaction();
  const chain = await ethers.provider.getNetwork();

  const deployment = {
    contractName: "CertificateRegistry",
    address,
    deployer: deployer.address,
    chainId: Number(chain.chainId),
    deploymentTxHash: tx ? tx.hash : null,
    deployedAt: new Date().toISOString(),
    abi: JSON.parse(Registry.interface.formatJson()),
  };

  const outDir = path.join(__dirname, "..", "shared");
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "deployment.json"), JSON.stringify(deployment, null, 2));

  console.log(`CertificateRegistry deployed to: ${address}`);
  console.log("Saved address + ABI to shared/deployment.json");
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
