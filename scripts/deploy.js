const { ethers } = require("hardhat");
const fs = require("fs");
async function main() {
  const [deployer] = await ethers.getSigners();
  const c = await (await ethers.getContractFactory("DiplomaRegistry")).deploy(deployer.address);
  await c.waitForDeployment();
  const address = await c.getAddress();
  console.log("DiplomaRegistry deployed:", address);
  fs.writeFileSync("frontend/src/lib/deployment.json", JSON.stringify({ address }, null, 2));
}
main().catch((e) => { console.error(e); process.exit(1); });
