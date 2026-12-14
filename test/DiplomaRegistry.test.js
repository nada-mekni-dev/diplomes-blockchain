const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("DiplomaRegistry", () => {
  let c, admin, issuer, other, h;
  beforeEach(async () => {
    [admin, issuer, other] = await ethers.getSigners();
    c = await (await ethers.getContractFactory("DiplomaRegistry")).deploy(admin.address);
    h = ethers.keccak256(ethers.toUtf8Bytes("dipl|salt"));
  });
  it("emet et verifie", async () => {
    await c.issue(h, "bafyCID");
    const r = await c.verify(h);
    expect(r.exists).to.be.true; expect(r.revoked).to.be.false;
  });
  it("refuse un non-emetteur", async () => {
    await expect(c.connect(other).issue(h, "x")).to.be.reverted;
  });
  it("refuse un doublon", async () => {
    await c.issue(h, "x");
    await expect(c.issue(h, "x")).to.be.revertedWithCustomError(c, "AlreadyIssued");
  });
  it("gere les roles", async () => {
    await c.grantRole(await c.ISSUER_ROLE(), issuer.address);
    await c.connect(issuer).issue(h, "x");
    await expect(c.connect(other).revoke(h)).to.be.revertedWithCustomError(c, "NotAllowed");
  });
  it("revoque", async () => {
    await c.issue(h, "x");
    await expect(c.revoke(h)).to.emit(c, "DiplomaRevoked");
    expect((await c.verify(h)).revoked).to.be.true;
    await expect(c.revoke(h)).to.be.revertedWithCustomError(c, "AlreadyRevoked");
  });
  it("hash inconnu", async () => {
    expect((await c.verify(ethers.ZeroHash)).exists).to.be.false;
  });
});
