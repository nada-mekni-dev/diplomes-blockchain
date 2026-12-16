import { useEffect, useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { readContract, computeHash, openLink } from "../lib/contract.js";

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
          { name: d.n, email: d.e, ref: d.r, program: d.p, title: d.h, degree: d.d, date: d.t },
          d.s
        );
        const r = await readContract().verify(hash);
        if (!cancelled)
          setRes({ exists: r.exists, revoked: r.revoked, issuer: r.issuer, issuedAt: Number(r.issuedAt) });
      } catch { if (!cancelled) setState("net"); }
    })();
    return () => { cancelled = true; };
  }, [token]);

  if (!token) return <Navigate to="/" replace />;

  const status =
    state === "bad" ? "invalid" : state === "net" ? "invalid"
    : !res ? "wait" : !res.exists ? "invalid" : res.revoked ? "revoked" : "valid";
  const label = {
    wait: "Verification...",
    invalid: state === "net" ? "Verification impossible" : "Attestation non reconnue",
    revoked: "Attestation revoquee",
    valid: "Attestation authentique",
  }[status];

  return (
    <section className={`panel narrow verdict ${status}`}>
      <h1>{label}</h1>
      {state === "net" && <p className="msg err">Impossible de joindre le reseau Sepolia. Reessayez.</p>}
      {state === "bad" && <p className="lead">Le lien est invalide ou a ete modifie. Le document est peut-etre falsifie.</p>}
      {data && status !== "invalid" || (data && res && !res.exists) ? (
        <dl>
          <dt>Titulaire</dt><dd>{data.n}</dd>
          {data.e && <><dt>Email</dt><dd>{maskEmail(data.e)}</dd></>}
          {data.r && <><dt>Inscription</dt><dd>{data.r}</dd></>}
          <dt>Filiere</dt><dd>{data.p}</dd>
          <dt>Type</dt><dd>{data.d}</dd>
          {data.h && <><dt>Titre</dt><dd>{data.h}</dd></>}
          <dt>Date</dt><dd>{data.t}</dd>
          {res?.exists && (
            <>
              <dt>Emise le</dt><dd>{new Date(res.issuedAt * 1000).toLocaleDateString("fr-FR")}</dd>
              <dt>Emetteur</dt><dd className="mono">{res.issuer}</dd>
            </>
          )}
        </dl>
      ) : null}
      {res && !res.exists && <p className="lead">Ces informations ne correspondent a aucune attestation enregistree.</p>}
    </section>
  );
}