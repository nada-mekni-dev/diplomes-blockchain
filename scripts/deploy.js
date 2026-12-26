const { ethers } = require("hardhat");
const fs = require("fs");
async function main() {
  const [deployer] = await ethers.getSigners();
  const c = await (await ethers.getContractFactory("DiplomaRegistry")).deploy(deployer.address);
  await c.waitForDeployment();
  const address = await c.getAddress();
  console.log("DiplomaRegistry deployed:", address);
  const rc = await c.deploymentTransaction().wait();
  fs.writeFileSync("frontend/src/lib/deployment.json", JSON.stringify({ address, block: rc.blockNumber }, null, 2));
}
main().catch((e) => { console.error(e); process.exit(1); });
