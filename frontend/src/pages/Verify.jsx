import { useEffect, useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { readContract, computeHash, openLink } from "../lib/contract.js";
import { t, locale } from "../lib/i18n.js";
import { ZeroHash } from "ethers";

const maskEmail = (e) => {
  const [u, d] = e.split("@");
  return `${u.slice(0, 2)}***@${d}`;
};

export default function Verify() {
  const [q] = useSearchParams();
  const token = q.get("c");
  const [data, setData] = useState(null);
  const [res, setRes] = useState(null);
  const [state, setState] = useState("wait"); // wait | bad | net

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setData(null); setRes(null); setState("wait");
    (async () => {
      let d;
      try { d = await openLink(token); }
      catch { if (!cancelled) setState("bad"); return; }
      if (cancelled) return;
      setData(d);
      try {
        const hash = computeHash(
          { name: d.n, email: d.e, ref: d.r, program: d.p, title: d.h, degree: d.d, date: d.t }, d.s);
        const c = readContract();
        const [r, s] = await Promise.all([c.verify(hash), c.statusOf(hash)]);
        if (!cancelled) setRes({
          exists: r.exists, revoked: r.revoked, issuer: r.issuer, issuedAt: Number(r.issuedAt),
          reason: s.reason, replaced: s.replacedBy !== ZeroHash,
        });
        } catch (e) { console.error(e); if (!cancelled) setState("net"); }
    })();
    return () => { cancelled = true; };
  }, [token]);

  if (!token) return <Navigate to="/" replace />;

  const status =
    state === "bad" || state === "net" ? "invalid"
    : !res ? "wait" : !res.exists ? "invalid" : res.revoked ? "revoked" : "valid";
  const label = {
    wait: "Verification...",
    invalid: state === "net" ? "Verification impossible" : "Attestation non reconnue",
    revoked: "Attestation revoquee",
    valid: "Attestation authentique",
  }[status];

  return (
    <section className={`panel narrow verdict ${status}`}>
      <h1>{t(status === "revoked" && res?.replaced ? "Attestation remplacee" : label)}</h1>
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
          {res?.exists && (
            <>
              <dt>{t("Emise le")}</dt><dd>{new Date(res.issuedAt * 1000).toLocaleDateString(locale())}</dd>
              <dt>{t("Emetteur")}</dt><dd className="mono">{res.issuer}</dd>
              {res.revoked && res.reason && <><dt>{t("Motif")}</dt><dd>{res.reason}</dd></>}
              {res?.replaced && <p className="lead">{t("Cette attestation a ete remplacee par une version corrigee. Demandez la nouvelle version a l'etablissement.")}</p>}
            </>
          )}
        </dl>
      )}
      {res && !res.exists && <p className="lead">{t("Ces informations ne correspondent a aucune attestation enregistree.")}</p>}
    </section>
  );
}