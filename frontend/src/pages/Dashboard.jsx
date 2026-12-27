import { useEffect, useMemo, useState } from "react";
import { readContract, logsContractAt, LOGS_URLS, DEPLOY } from "../lib/contract.js";
import { loadJournal } from "../lib/journal.js";
import { t } from "../lib/i18n.js";
import Card from "../components/Card.jsx";

// Lit les evenements par tranches de blocs, en reduisant la tranche si le fournisseur la refuse
async function fetchLogs(c, filter, from, to) {
  const out = [];
  let step = 5000;
  for (let a = from; a <= to; ) {
    const b = Math.min(a + step - 1, to);
    try { out.push(...(await c.queryFilter(filter, a, b))); a = b + 1; }
    catch (e) { if (step <= 500) throw e; step = Math.floor(step / 5); }
  }
  return out;
}

async function readEvents() {
  let last;
  for (const url of LOGS_URLS) {
    try {
      const lc = logsContractAt(url);
      const prov = lc.runner;
      const latest = await prov.getBlockNumber();
      const from = DEPLOY.block > latest ? 0 : Math.max(0, Number(DEPLOY.block) - 2000);
      const [iss, rev] = await Promise.all([
        fetchLogs(lc, lc.filters.DiplomaIssued(), from, latest),
        fetchLogs(lc, lc.filters.DiplomaRevoked(), from, latest),
      ]);
      const blocks = [...new Set([...iss, ...rev].map((l) => l.blockNumber))];
      const ts = {};
      for (let k = 0; k < blocks.length; k += 10)
        await Promise.all(blocks.slice(k, k + 10).map(async (n) => { ts[n] = (await prov.getBlock(n)).timestamp; }));
      return {
        issued: iss.map((l) => ts[l.blockNumber]),
        revoked: rev.map((l) => ({ ts: ts[l.blockNumber], reason: l.args.reason })),
        from, to: latest, via: new URL(url).host,
      };
    } catch (e) {
      console.warn("Dashboard logs, noeud refuse :", url, e);
      last = e;
    }
  }
  throw last;
}

const bucket = (ts, by) => {
  const d = new Date(ts * 1000);
  return by === "year" ? String(d.getFullYear()) : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

export default function Dashboard({ address }) {
  const [tot, setTot] = useState(null);
  const [ev, setEv] = useState(null);
  const [err, setErr] = useState("");
  const [by, setBy] = useState("month");
  const journal = useMemo(() => loadJournal(address), [address]);

  useEffect(() => {
    (async () => {
      try {
        const c = readContract();
        const [i, r, p] = await Promise.all([c.totalIssued(), c.totalRevoked(), c.totalReplaced()]);
        setTot({ issued: Number(i), revoked: Number(r), replaced: Number(p) });
      } catch { setErr(t("Impossible de joindre le reseau Sepolia. Reessayez.")); }
      try {
        setEv(await readEvents());
      } catch (e) {
        console.error("Dashboard logs:", e);
        setEv({
          issued: loadJournal(address).map((j) => Math.floor(j.at / 1000)),
          revoked: [], failed: true,
          why: String(e?.shortMessage || e?.message || e).slice(0, 160),
        });
      }
    })();
  }, []);

  const rows = useMemo(() => {
    if (!ev) return [];
    const m = {};
    ev.issued.forEach((s) => { const k = bucket(s, by); (m[k] ||= [0, 0])[0]++; });
    ev.revoked.forEach((r) => { const k = bucket(r.ts, by); (m[k] ||= [0, 0])[1]++; });
    return Object.entries(m).sort(([a], [b]) => a.localeCompare(b)).slice(-12);
  }, [ev, by]);
  const max = Math.max(1, ...rows.map(([, v]) => Math.max(v[0], v[1])));

  const programs = useMemo(() => {
    const m = {};
    journal.forEach((e) => { const k = e.program || "—"; m[k] = (m[k] || 0) + 1; });
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  }, [journal]);
  const pmax = Math.max(1, ...programs.map(([, n]) => n));
  const lastRev = ev ? [...ev.revoked].sort((a, b) => b.ts - a.ts).slice(0, 5) : [];
  const missing = !!(tot && ev && !ev.failed && ev.issued.length < tot.issued);

  return (
    <div className="issue">
      <Card title={t("Tableau de bord")} note={t("Les totaux sont lus sur la blockchain.")}>
        {err && <p className="msg err" role="alert">{err}</p>}
        {tot && (
          <div className="stats">
            <div><b>{tot.issued}</b><span>{t("Emises")}</span></div>
            <div><b>{tot.issued - tot.revoked}</b><span>{t("Valides")}</span></div>
            <div><b>{tot.revoked}</b><span>{t("Revoquees")}</span></div>
            <div><b>{tot.replaced}</b><span>{t("Remplacees")}</span></div>
          </div>
        )}

        <h2>{by === "year" ? t("Par annee") : t("Par mois")}</h2>
        <button type="button" className="secondary small" onClick={() => setBy(by === "year" ? "month" : "year")}>
          {by === "year" ? t("Par mois") : t("Par annee")}
        </button>
        {ev?.failed && <p className="msg err">{t("Evenements de la blockchain indisponibles : la courbe repose sur l'historique de ce navigateur (revocations non comptees).")}</p>}
        {ev?.failed && ev.why && <p className="lead small" dir="ltr">{ev.why}</p>}
        {ev && rows.length === 0 && <p className="lead">{t("Aucune donnee.")}</p>}        
        {ev && !ev.failed && tot && (
          <p className={missing ? "msg err" : "lead small"} dir="ltr">
            {t("Evenements lus :")} {ev.issued.length} / {tot.issued} ({t("blocs")} {ev.from} → {ev.to}) · {ev.via}
          </p>
      )}
        {missing && (
          <p className="lead small">
            {t("Il manque des evenements : verifiez le champ « block » de deployment.json (il doit etre inferieur ou egal au bloc de creation du contrat) ou definissez VITE_LOGS_RPC.")}
          </p>
        )}
        <div className="bars">
          {rows.map(([k, [a, r]]) => (
            <div className="bar-row" key={k}>
              <span dir="ltr">{k}</span>
              <div>
                <div className="bar"><i style={{ width: `${(a / max) * 100}%` }} /></div>
                <div className="bar rev"><i style={{ width: `${(r / max) * 100}%` }} /></div>
              </div>
              <b>{a} / {r}</b>
            </div>
          ))}
        </div>
        <p className="lead small">{t("Emises / revoquees")}</p>

        <h2>{t("Par filiere (ce navigateur)")}</h2>
        {programs.length === 0 ? <p className="lead">{t("Aucune donnee.")}</p> : (
          <div className="bars">
            {programs.map(([k, n]) => (
              <div className="bar-row" key={k}>
                <span>{k}</span>
                <div className="bar"><i style={{ width: `${(n / pmax) * 100}%` }} /></div>
                <b>{n}</b>
              </div>
            ))}
          </div>
        )}
        <p className="lead small">{t("La filiere n'est jamais publiee sur la blockchain : elle provient de l'historique local.")}</p>

        {lastRev.length > 0 && (
          <>
            <h2>{t("Dernieres revocations")}</h2>
            <div className="table-wrap">
              <table><tbody>
                {lastRev.map((r, i) => (
                  <tr key={i}><td dir="ltr">{new Date(r.ts * 1000).toLocaleDateString()}</td><td>{r.reason}</td></tr>
                ))}
              </tbody></table>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}