require("@nomicfoundation/hardhat-toolbox");
require("dotenv").config();

const { SEPOLIA_RPC_URL, DEPLOYER_PRIVATE_KEY, ETHERSCAN_API_KEY } = process.env;

module.exports = {
  solidity: {
    version: "0.8.24",
    settings: {
      evmVersion: "cancun",
      optimizer: { enabled: true, runs: 200 },
      // viaIR: true,   // a activer seulement si la compilation repond "Stack too deep"
    },
  },
  networks: SEPOLIA_RPC_URL && DEPLOYER_PRIVATE_KEY
    ? { sepolia: { url: SEPOLIA_RPC_URL, accounts: [DEPLOYER_PRIVATE_KEY] } }
    : {},
  etherscan: { apiKey: ETHERSCAN_API_KEY || "" },
};