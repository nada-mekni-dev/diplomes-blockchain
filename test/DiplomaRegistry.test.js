const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("DiplomaRegistry", () => {
  let c, admin, issuer, other, h, rk;
  beforeEach(async () => {
    [admin, issuer, other] = await ethers.getSigners();
    c = await (await ethers.getContractFactory("DiplomaRegistry")).deploy(admin.address);
    h = ethers.keccak256(ethers.toUtf8Bytes("dipl|salt"));
    rk = ethers.keccak256(ethers.toUtf8Bytes("REF-001"));
  });
  it("emet et verifie", async () => {
    await c.issue(h, rk, "bafyCID");
    const r = await c.verify(h);
    expect(r.exists).to.be.true; expect(r.revoked).to.be.false;
  });
  it("refuse un non-emetteur", async () => {
    await expect(c.connect(other).issue(h, rk, "x")).to.be.reverted;
  });
  it("refuse un doublon de hash", async () => {
    await c.issue(h, rk, "x");
    const h2 = ethers.keccak256(ethers.toUtf8Bytes("autre"));
    await expect(c.issue(h, ethers.keccak256(ethers.toUtf8Bytes("R2")), "x"))
      .to.be.revertedWithCustomError(c, "AlreadyIssued");
    expect(h2).to.not.equal(h);
  });
  it("bloque une reference deja utilisee", async () => {
    await c.issue(h, rk, "x");
    const h2 = ethers.keccak256(ethers.toUtf8Bytes("autre"));
    await expect(c.issue(h2, rk, "x")).to.be.revertedWithCustomError(c, "ReferenceAlreadyUsed");
    expect((await c.refStatus(rk)).used).to.be.true;
  });
  it("bloque aussi une reference dont l'attestation est revoquee", async () => {
    await c.issue(h, rk, "x");
    await c.revoke(h);
    const h2 = ethers.keccak256(ethers.toUtf8Bytes("autre"));
    await expect(c.issue(h2, rk, "x")).to.be.revertedWithCustomError(c, "ReferenceAlreadyUsed");
    const s = await c.refStatus(rk);
    expect(s.used).to.be.true; expect(s.revoked).to.be.true;
  });
  it("gere les roles", async () => {
    await c.grantRole(await c.ISSUER_ROLE(), issuer.address);
    await c.connect(issuer).issue(h, rk, "x");
    await expect(c.connect(other).revoke(h)).to.be.revertedWithCustomError(c, "NotAllowed");
  });
  it("revoque", async () => {
    await c.issue(h, rk, "x");
    await expect(c.revoke(h)).to.emit(c, "DiplomaRevoked");
    expect((await c.verify(h)).revoked).to.be.true;
    await expect(c.revoke(h)).to.be.revertedWithCustomError(c, "AlreadyRevoked");
  });
  it("hash et reference inconnus", async () => {
    expect((await c.verify(ethers.ZeroHash)).exists).to.be.false;
    expect((await c.refStatus(rk)).used).to.be.false;
  });
});