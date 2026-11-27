require("@nomicfoundation/hardhat-toolbox");

/**
 * Hardhat config for the ChainCert demo.
 * The "localhost" network points at the node started with `npm run node`.
 * (Kept at the project root so Hardhat finds contracts/, scripts/ and test/ automatically.)
 */
module.exports = {
  solidity: {
    version: "0.8.24",
    settings: {
      optimizer: { enabled: true, runs: 200 },
      // viaIR avoids "Stack too deep" errors for functions with many string parameters.
      viaIR: true,
      evmVersion: "paris",
    },
  },
  networks: {
    hardhat: { chainId: 31337 },
    localhost: { url: "http://127.0.0.1:8545", chainId: 31337 },
  },
  paths: {
    sources: "./contracts",
    tests: "./test",
    cache: "./cache",
    artifacts: "./artifacts",
  },
};
