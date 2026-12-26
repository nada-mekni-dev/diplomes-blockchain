const { expect } = require("chai");
const { ethers } = require("hardhat");

const H = (s) => ethers.keccak256(ethers.toUtf8Bytes(s));
const mk = (n) => {
  const h = [], r = [], c = [];
  for (let i = 0; i < n; i++) { h.push(H("h" + i)); r.push(H("r" + i)); c.push(""); }
  return [h, r, c];
};

describe("DiplomaRegistry", () => {
  let c, admin, issuer, other, h, rk;
  beforeEach(async () => {
    [admin, issuer, other] = await ethers.getSigners();
    c = await (await ethers.getContractFactory("DiplomaRegistry")).deploy(admin.address);
    h = H("dipl|salt");
    rk = H("REF-001");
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
    await expect(c.issue(h, H("R2"), "x")).to.be.revertedWithCustomError(c, "AlreadyIssued");
  });
  it("bloque une reference deja utilisee", async () => {
    await c.issue(h, rk, "x");
    await expect(c.issue(H("autre"), rk, "x")).to.be.revertedWithCustomError(c, "ReferenceAlreadyUsed");
    expect((await c.refStatus(rk)).used).to.be.true;
  });
  it("bloque une reference dont l'attestation est revoquee", async () => {
    await c.issue(h, rk, "x");
    await c.revoke(h, "Erreur de saisie");
    await expect(c.issue(H("autre"), rk, "x")).to.be.revertedWithCustomError(c, "ReferenceAlreadyUsed");
    const s = await c.refStatus(rk);
    expect(s.used).to.be.true; expect(s.revoked).to.be.true;
  });
  it("gere les roles", async () => {
    await c.grantRole(await c.ISSUER_ROLE(), issuer.address);
    await c.connect(issuer).issue(h, rk, "x");
    await expect(c.connect(other).revoke(h, "x")).to.be.revertedWithCustomError(c, "NotAllowed");
  });
  it("revoque avec motif", async () => {
    await c.issue(h, rk, "x");
    await expect(c.revoke(h, "Faute de frappe"))
      .to.emit(c, "DiplomaRevoked").withArgs(h, admin.address, "Faute de frappe");
    const s = await c.statusOf(h);
    expect(s.revoked).to.be.true; expect(s.reason).to.equal("Faute de frappe");
    await expect(c.revoke(h, "x")).to.be.revertedWithCustomError(c, "AlreadyRevoked");
    await expect(c.revoke(H("zz"), "x")).to.be.revertedWithCustomError(c, "NotFound");
  });
  it("motif obligatoire et limite a 200 octets", async () => {
    await c.issue(h, rk, "");
    await expect(c.revoke(h, "")).to.be.revertedWithCustomError(c, "ReasonRequired");
    await expect(c.revoke(h, "x".repeat(201))).to.be.revertedWithCustomError(c, "ReasonTooLong");
  });
  it("hash et reference inconnus", async () => {
    expect((await c.verify(ethers.ZeroHash)).exists).to.be.false;
    expect((await c.refStatus(rk)).used).to.be.false;
  });

  it("emet un lot", async () => {
    const [hs, rs, cs] = mk(5);
    await c.issueBatch(hs, rs, cs);
    for (const x of hs) expect((await c.verify(x)).exists).to.be.true;
  });
  it("lot atomique : une reference deja utilisee annule tout", async () => {
    const [hs, rs, cs] = mk(3);
    await c.issue(H("x"), rs[2], "");
    await expect(c.issueBatch(hs, rs, cs)).to.be.revertedWithCustomError(c, "ReferenceAlreadyUsed");
    expect((await c.verify(hs[0])).exists).to.be.false;
  });
  it("refuse lot vide, trop grand, incoherent ou non-emetteur", async () => {
    await expect(c.issueBatch([], [], [])).to.be.revertedWithCustomError(c, "EmptyBatch");
    const [hs, rs, cs] = mk(51);
    await expect(c.issueBatch(hs, rs, cs)).to.be.revertedWithCustomError(c, "BatchTooLarge");
    const [h2, r2] = mk(2);
    await expect(c.issueBatch(h2, r2, [""])).to.be.revertedWithCustomError(c, "LengthMismatch");
    const [h3, r3, c3] = mk(1);
    await expect(c.connect(other).issueBatch(h3, r3, c3)).to.be.reverted;
  });

  it("remplace : revoque l'ancienne et emet la nouvelle sur la meme reference", async () => {
    await c.issue(h, rk, "");
    const h2 = H("corrige");
    await expect(c.replace(h, h2, "Faute sur le nom", ""))
      .to.emit(c, "DiplomaReplaced").withArgs(h, h2, admin.address, "Faute sur le nom");
    const o = await c.statusOf(h);
    expect(o.revoked).to.be.true;
    expect(o.replacedBy).to.equal(h2);
    expect(o.reason).to.equal("Faute sur le nom");
    const n = await c.verify(h2);
    expect(n.exists).to.be.true; expect(n.revoked).to.be.false;
    const s = await c.refStatus(rk);
    expect(s.used).to.be.true; expect(s.revoked).to.be.false;
    await expect(c.issue(H("autre"), rk, "")).to.be.revertedWithCustomError(c, "ReferenceAlreadyUsed");
  });
  it("remplace aussi une attestation deja revoquee (motif d'origine conserve)", async () => {
    await c.issue(h, rk, "");
    await c.revoke(h, "Erreur");
    await c.replace(h, H("corrige"), "Correction", "");
    expect((await c.statusOf(h)).reason).to.equal("Erreur");
    expect((await c.refStatus(rk)).revoked).to.be.false;
  });
  it("remplacer est reserve a l'admin", async () => {
    await c.grantRole(await c.ISSUER_ROLE(), issuer.address);
    await c.connect(issuer).issue(h, rk, "");
    await expect(c.connect(issuer).replace(h, H("n"), "Correction", "")).to.be.reverted;
  });
  it("remplacer : garde-fous", async () => {
    await c.issue(h, rk, "");
    await c.issue(H("h3"), H("REF-003"), "");
    await expect(c.replace(H("zz"), H("n"), "x", "")).to.be.revertedWithCustomError(c, "NotFound");
    await expect(c.replace(h, H("n"), "", "")).to.be.revertedWithCustomError(c, "ReasonRequired");
    await expect(c.replace(h, H("h3"), "x", "")).to.be.revertedWithCustomError(c, "AlreadyIssued");
    await c.replace(h, H("n"), "Correction", "");
    await expect(c.replace(h, H("n2"), "Encore", "")).to.be.revertedWithCustomError(c, "AlreadyReplaced");
  });

    it("compteurs et liste des emetteurs", async () => {
    await c.issue(h, rk, "");
    await c.revoke(h, "x");
    expect(await c.totalIssued()).to.equal(1n);
    expect(await c.totalRevoked()).to.equal(1n);
    const role = await c.ISSUER_ROLE();
    await c.grantRole(role, issuer.address);
    expect(await c.getRoleMemberCount(role)).to.equal(2n);
    expect(await c.getRoleMember(role, 1)).to.equal(issuer.address);
  });
  it("compteur de remplacements", async () => {
    await c.issue(h, rk, "");
    await c.replace(h, H("n"), "Correction", "");
    expect(await c.totalIssued()).to.equal(2n);
    expect(await c.totalRevoked()).to.equal(1n);
    expect(await c.totalReplaced()).to.equal(1n);
  });
});