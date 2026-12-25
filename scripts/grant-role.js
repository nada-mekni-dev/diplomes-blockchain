const { ethers } = require("hardhat");
const fs = require("fs");

async function main() {
  const target = process.env.NEW_ISSUER;
  if (!ethers.isAddress(target)) throw new Error("Definissez NEW_ISSUER=0x...");
  const { address } = JSON.parse(fs.readFileSync("frontend/src/lib/deployment.json", "utf8"));
  const c = await ethers.getContractAt("DiplomaRegistry", address);
  await (await c.grantRole(await c.ISSUER_ROLE(), target)).wait();
  console.log("Role emetteur accorde a", target);
}
main().catch((e) => { console.error(e); process.exit(1); });