const { expect } = require("chai");
const { ethers } = require("hardhat");

const H = (s) => ethers.keccak256(ethers.toUtf8Bytes(s));
const P = "Informatique";
const mk = (n) => {
  const h = [], r = [], c = [], p = [];
  for (let i = 0; i < n; i++) { h.push(H("h" + i)); r.push(H("r" + i)); c.push(""); p.push(P); }
  return [h, r, c, p];
};

describe("DiplomaRegistry", () => {
  let c, admin, issuer, other, h, rk;
  const I = (con, hash, ref, cid = "") => con.issue(hash, ref, cid, P);
  const RP = (old, nw, why, con = c) => con.replace(old, nw, why, "", P);

  beforeEach(async () => {
    [admin, issuer, other] = await ethers.getSigners();
    c = await (await ethers.getContractFactory("DiplomaRegistry")).deploy(admin.address);
    h = H("dipl|salt");
    rk = H("REF-001");
  });

  it("emet et verifie", async () => {
    await I(c, h, rk, "bafyCID");
    const r = await c.verify(h);
    expect(r.exists).to.be.true; expect(r.revoked).to.be.false;
  });
  it("publie la filiere dans l'evenement", async () => {
    await expect(c.issue(h, rk, "", "Genie Logiciel"))
      .to.emit(c, "DiplomaIssued").withArgs(h, admin.address, "", "Genie Logiciel");
  });
  it("refuse une filiere trop longue", async () => {
    await expect(c.issue(h, rk, "", "x".repeat(65))).to.be.revertedWithCustomError(c, "ProgramTooLong");
  });
  it("refuse un non-emetteur", async () => {
    await expect(I(c.connect(other), h, rk)).to.be.reverted;
  });
  it("refuse un doublon de hash", async () => {
    await I(c, h, rk);
    await expect(I(c, h, H("R2"))).to.be.revertedWithCustomError(c, "AlreadyIssued");
  });
  it("bloque une reference deja utilisee", async () => {
    await I(c, h, rk);
    await expect(I(c, H("autre"), rk)).to.be.revertedWithCustomError(c, "ReferenceAlreadyUsed");
    expect((await c.refStatus(rk)).used).to.be.true;
  });
  it("bloque aussi une reference dont l'attestation est revoquee", async () => {
    await I(c, h, rk);
    await c.revoke(h, "Erreur de saisie");
    await expect(I(c, H("autre"), rk)).to.be.revertedWithCustomError(c, "ReferenceAlreadyUsed");
    const s = await c.refStatus(rk);
    expect(s.used).to.be.true; expect(s.revoked).to.be.true;
  });
  it("gere les roles", async () => {
    await c.grantRole(await c.ISSUER_ROLE(), issuer.address);
    await I(c.connect(issuer), h, rk);
    await expect(c.connect(other).revoke(h, "x")).to.be.revertedWithCustomError(c, "NotAllowed");
  });
  it("revoque avec motif", async () => {
    await I(c, h, rk);
    await expect(c.revoke(h, "Faute de frappe"))
      .to.emit(c, "DiplomaRevoked").withArgs(h, admin.address, "Faute de frappe");
    const s = await c.statusOf(h);
    expect(s.revoked).to.be.true; expect(s.reason).to.equal("Faute de frappe");
    await expect(c.revoke(h, "x")).to.be.revertedWithCustomError(c, "AlreadyRevoked");
    await expect(c.revoke(H("zz"), "x")).to.be.revertedWithCustomError(c, "NotFound");
  });
  it("motif obligatoire et limite a 200 octets", async () => {
    await I(c, h, rk);
    await expect(c.revoke(h, "")).to.be.revertedWithCustomError(c, "ReasonRequired");
    await expect(c.revoke(h, "x".repeat(201))).to.be.revertedWithCustomError(c, "ReasonTooLong");
  });
  it("hash et reference inconnus", async () => {
    expect((await c.verify(ethers.ZeroHash)).exists).to.be.false;
    expect((await c.refStatus(rk)).used).to.be.false;
  });

  it("emet un lot", async () => {
    const [hs, rs, cs, ps] = mk(5);
    await c.issueBatch(hs, rs, cs, ps);
    for (const x of hs) expect((await c.verify(x)).exists).to.be.true;
  });
  it("lot atomique : une reference deja utilisee annule tout", async () => {
    const [hs, rs, cs, ps] = mk(3);
    await I(c, H("x"), rs[2]);
    await expect(c.issueBatch(hs, rs, cs, ps)).to.be.revertedWithCustomError(c, "ReferenceAlreadyUsed");
    expect((await c.verify(hs[0])).exists).to.be.false;
  });
  it("refuse lot vide, trop grand, incoherent ou non-emetteur", async () => {
    await expect(c.issueBatch([], [], [], [])).to.be.revertedWithCustomError(c, "EmptyBatch");
    const [hs, rs, cs, ps] = mk(51);
    await expect(c.issueBatch(hs, rs, cs, ps)).to.be.revertedWithCustomError(c, "BatchTooLarge");
    const [h2, r2] = mk(2);
    await expect(c.issueBatch(h2, r2, [""], [P, P])).to.be.revertedWithCustomError(c, "LengthMismatch");
    await expect(c.issueBatch(h2, r2, ["", ""], [P])).to.be.revertedWithCustomError(c, "LengthMismatch");
    const [h3, r3, c3, p3] = mk(1);
    await expect(c.connect(other).issueBatch(h3, r3, c3, p3)).to.be.reverted;
  });

  it("remplace : revoque l'ancienne et emet la nouvelle sur la meme reference", async () => {
    await I(c, h, rk);
    const h2 = H("corrige");
    await expect(RP(h, h2, "Faute sur le nom"))
      .to.emit(c, "DiplomaReplaced").withArgs(h, h2, admin.address, "Faute sur le nom");
    const o = await c.statusOf(h);
    expect(o.revoked).to.be.true;
    expect(o.replacedBy).to.equal(h2);
    expect(o.reason).to.equal("Faute sur le nom");
    const n = await c.verify(h2);
    expect(n.exists).to.be.true; expect(n.revoked).to.be.false;
    const s = await c.refStatus(rk);
    expect(s.used).to.be.true; expect(s.revoked).to.be.false;
    await expect(I(c, H("autre"), rk)).to.be.revertedWithCustomError(c, "ReferenceAlreadyUsed");
  });
  it("remplace aussi une attestation deja revoquee (motif d'origine conserve)", async () => {
    await I(c, h, rk);
    await c.revoke(h, "Erreur");
    await RP(h, H("corrige"), "Correction");
    expect((await c.statusOf(h)).reason).to.equal("Erreur");
    expect((await c.refStatus(rk)).revoked).to.be.false;
  });
  it("remplacer est reserve a l'admin", async () => {
    await c.grantRole(await c.ISSUER_ROLE(), issuer.address);
    await I(c.connect(issuer), h, rk);
    await expect(RP(h, H("n"), "Correction", c.connect(issuer))).to.be.reverted;
  });
  it("remplacer : garde-fous", async () => {
    await I(c, h, rk);
    await I(c, H("h3"), H("REF-003"));
    await expect(RP(H("zz"), H("n"), "x")).to.be.revertedWithCustomError(c, "NotFound");
    await expect(RP(h, H("n"), "")).to.be.revertedWithCustomError(c, "ReasonRequired");
    await expect(RP(h, H("h3"), "x")).to.be.revertedWithCustomError(c, "AlreadyIssued");
    await RP(h, H("n"), "Correction");
    await expect(RP(h, H("n2"), "Encore")).to.be.revertedWithCustomError(c, "AlreadyReplaced");
  });

  it("compteurs et liste des emetteurs", async () => {
    await I(c, h, rk);
    await c.revoke(h, "x");
    expect(await c.totalIssued()).to.equal(1n);
    expect(await c.totalRevoked()).to.equal(1n);
    const role = await c.ISSUER_ROLE();
    await c.grantRole(role, issuer.address);
    expect(await c.getRoleMemberCount(role)).to.equal(2n);
    expect(await c.getRoleMember(role, 1)).to.equal(issuer.address);
  });
  it("compteur de remplacements", async () => {
    await I(c, h, rk);
    await RP(h, H("n"), "Correction");
    expect(await c.totalIssued()).to.equal(2n);
    expect(await c.totalRevoked()).to.equal(1n);
    expect(await c.totalReplaced()).to.equal(1n);
  });
});