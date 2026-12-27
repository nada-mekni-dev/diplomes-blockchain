import { useEffect, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { ZeroHash } from "ethers";
import { readContract, computeHash, openLink, fetchDecrypt, INSTITUTION, DEPLOY } from "../lib/contract.js";
import { t, locale } from "../lib/i18n.js";
import { makeCertificate } from "../lib/certificate.js";

const maskEmail = (e) => { const [u, d] = e.split("@"); return `${u.slice(0, 2)}***@${d}`; };
const today = () => new Date().toISOString().slice(0, 10);
const scan = (path) => `https://sepolia.etherscan.io/${path}`;

export default function Verify() {
  const [q] = useSearchParams();
  const token = q.get("c");
  const [data, setData] = useState(null);
  const [res, setRes] = useState(null);
  const [state, setState] = useState("wait");
  const [docS, setDocS] = useState("idle");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setData(null); setRes(null); setState("wait"); setDocS("idle");
    (async () => {
      let d;
      try { d = await openLink(token); }
      catch { if (!cancelled) setState("bad"); return; }
      if (cancelled) return;
      setData(d);
      try {
        const hash = computeHash(
          { name: d.n, email: d.e, ref: d.r, program: d.p, title: d.h, degree: d.d, date: d.t, expires: d.x }, d.s);
        const c = readContract();
        const [r, s] = await Promise.all([c.verify(hash), c.statusOf(hash)]);
        if (!cancelled) setRes({
          exists: r.exists, revoked: r.revoked, issuer: r.issuer, issuedAt: Number(r.issuedAt), cid: r.cid,
          reason: s.reason, replaced: s.replacedBy !== ZeroHash, hash,
        });
      } catch (e) { console.error(e); if (!cancelled) setState("net"); }
    })();
    return () => { cancelled = true; };
  }, [token]);

  if (!token) return <Navigate to="/controle" replace />;

  const expired = !!(data?.x && data.x < today());
  const status =
    state === "bad" || state === "net" ? "invalid"
    : !res ? "wait" : !res.exists ? "invalid" : res.revoked ? "revoked" : expired ? "expired" : "valid";
  const label = {
    wait: "Verification...",
    invalid: state === "net" ? "Verification impossible" : "Attestation non reconnue",
    revoked: res?.replaced ? "Attestation remplacee" : "Attestation revoquee",
    expired: "Attestation expiree",
    valid: "Attestation authentique",
  }[status];

  async function download() {
    setDocS("busy");
    try {
      const blob = await fetchDecrypt(res.cid, data.k);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `attestation-${data.r || "document"}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      setDocS("idle");
    } catch { setDocS("err"); }
  }

  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: "Attestia", url: location.href });
      else { await navigator.clipboard.writeText(location.href); setCopied(true); setTimeout(() => setCopied(false), 1800); }
    } catch { /* partage annule */ }
  }
  
  const certificate = () => makeCertificate({
    institution: INSTITUTION, name: data.n, program: data.p, degree: data.d, title: data.h,
    date: data.t, expires: data.x, ref: data.r, hash: res.hash, url: location.href,
  });

  return (
    <section className={`panel narrow verdict ${status}`}>
      <h1>{t(label)}</h1>
      {state === "net" && <p className="msg err">{t("Impossible de joindre le reseau Sepolia. Reessayez.")}</p>}
      {state === "bad" && <p className="lead">{t("Le lien est invalide ou a ete modifie. Le document est peut-etre falsifie.")}</p>}

      {data && state === "wait" && (
        <dl>
          <dt>{t("Titulaire")}</dt><dd>{data.n}</dd>
          {data.e && <><dt>{t("Email")}</dt><dd dir="ltr">{maskEmail(data.e)}</dd></>}
          {data.r && <><dt>{t("Inscription")}</dt><dd dir="ltr">{data.r}</dd></>}
          <dt>{t("Filiere")}</dt><dd>{data.p}</dd>
          <dt>{t("Type")}</dt><dd>{t(data.d)}</dd>
          {data.h && <><dt>{t("Titre")}</dt><dd>{data.h}</dd></>}
          <dt>{t("Date")}</dt><dd>{data.t}</dd>
          {data.x && <><dt>{t("Valable jusqu'au")}</dt><dd>{data.x}</dd></>}
          {res?.exists && (
            <>
              <dt>{t("Emise le")}</dt><dd>{new Date(res.issuedAt * 1000).toLocaleDateString(locale())}</dd>
              <dt>{t("Etablissement")}</dt><dd>{INSTITUTION}</dd>
              <dt>{t("Emetteur")}</dt>
              <dd className="mono"><a href={scan(`address/${res.issuer}`)} target="_blank" rel="noreferrer">{res.issuer}</a></dd>
              <dt>{t("Contrat")}</dt>
              <dd className="mono"><a href={scan(`address/${DEPLOY.address}`)} target="_blank" rel="noreferrer">{DEPLOY.address}</a></dd>
              {res.revoked && res.reason && <><dt>{t("Motif")}</dt><dd>{res.reason}</dd></>}
            </>
          )}
        </dl>
      )}

      {res && !res.exists && <p className="lead">{t("Ces informations ne correspondent a aucune attestation enregistree.")}</p>}
      {res?.replaced && (
        <p className="lead">{t("Cette attestation a ete remplacee par une version corrigee. Demandez la nouvelle version a l'etablissement.")}</p>
      )}

      {res?.exists && (
        <div className="vactions">
          {status === "valid" && (
            <button type="button" onClick={certificate}>{t("Telecharger le certificat (PDF)")}</button>
          )}
          {!res.revoked && res.cid && data?.k && (
            <button type="button" onClick={download} disabled={docS === "busy"}>{t("Telecharger le document")}</button>
          )}
          <button type="button" className="secondary" onClick={share}>{copied ? t("Lien copie !") : t("Partager")}</button>
        </div>
      )}
      {docS === "err" && <p className="msg err" role="alert">{t("Document indisponible (verifiez le lien ou reessayez plus tard).")}</p>}
      {res?.exists && <p className="lead small">{t("Le lien contient les informations de l'attestation : ne le partagez qu'avec des personnes de confiance.")}</p>}
      <p className="lead small"><Link to="/controle">{t("Verifier une autre attestation")}</Link></p>
    </section>
  );
}