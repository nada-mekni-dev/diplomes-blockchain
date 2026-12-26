import { useCallback, useEffect, useMemo, useState } from "react";
import { readContract, writeContract, readableError } from "../lib/contract.js";
import { loadJournal, clearJournal } from "../lib/journal.js";
import { t, locale } from "../lib/i18n.js";
import Card from "../components/Card.jsx";

const HASH_RE = /^0x[0-9a-fA-F]{64}$/;
const LABEL = { valid: "Valide", revoked: "Revoquee", unknown: "Inconnue", error: "Lecture impossible" };

export default function History({ address }) {
  const [list, setList] = useState(() => loadJournal(address));
  const [status, setStatus] = useState({});
  const [q, setQ] = useState("");
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState(null);
  const [copied, setCopied] = useState("");
  const [manual, setManual] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);

  const refresh = useCallback(async (items) => {
    const c = readContract();
    const next = {};
    await Promise.all(items.map(async (e) => {
      try {
        const r = await c.verify(e.hash);
        next[e.hash] = !r.exists ? "unknown" : r.revoked ? "revoked" : "valid";
      } catch { next[e.hash] = "error"; }
    }));
    setStatus((s) => ({ ...s, ...next }));
  }, []);

  useEffect(() => { refresh(list); }, [list, refresh]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return list;
    return list.filter((e) => [e.name, e.ref, e.title, e.hash].some((v) => (v || "").toLowerCase().includes(s)));
  }, [list, q]);

  async function revoke(hash) {
    setBusy(hash); setMsg(null);
    try {
      const c = await writeContract();
      await (await c.revoke(hash)).wait();
      setStatus((s) => ({ ...s, [hash]: "revoked" }));
      setMsg({ s: "ok", m: t("Attestation revoquee.") });
    } catch (err) {
      setMsg({ s: "err", m: readableError(err) });
    } finally { setBusy(""); setPending(null); }
  }

  async function revokeManual() {
    const h = manual.trim();
    if (!HASH_RE.test(h)) return setMsg({ s: "err", m: t("Empreinte invalide.") });
    await revoke(h);
    setManual("");
  }

  async function copy(hash) {
    try { await navigator.clipboard.writeText(hash); setCopied(hash); setTimeout(() => setCopied(""), 1500); } catch { /* ignore */ }
  }

  const short = (h) => `${h.slice(0, 10)}...${h.slice(-8)}`;

  return (
  <div className="issue">
    <Card title={t("Historique")} note={t("Le statut de chaque attestation est lu en direct sur la blockchain.")}>
      <p className="lead">
        {t("Attestations emises depuis ce navigateur avec ce compte. Le statut est lu en direct sur la blockchain. Une revocation est definitive.")}
      </p>

      <div className="toolbar">
        <input type="search" placeholder={t("Rechercher (nom, reference, empreinte)")} value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="button" className="secondary small" onClick={() => refresh(list)}>{t("Actualiser")}</button>
      </div>

      {msg && <p className={`msg ${msg.s}`} role="alert">{msg.m}</p>}

      {shown.length === 0 ? (
        <p className="lead">{t("Aucune attestation enregistree dans ce navigateur.")}</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t("Nom complet")}</th><th>{t("Reference d'inscription")}</th><th>{t("Emise le")}</th>
                <th>{t("Empreinte")}</th><th>{t("Statut")}</th><th></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((e) => {
                const st = status[e.hash];
                return (
                  <tr key={e.hash}>
                    <td>{e.name}</td>
                    <td dir="ltr">{e.ref}</td>
                    <td>{new Date(e.at).toLocaleDateString(locale())}</td>
                    <td className="hash" title={e.hash}>
                      {short(e.hash)}{" "}
                      <button type="button" className="link" onClick={() => copy(e.hash)}>
                        {copied === e.hash ? t("Copie !") : t("Copier")}
                      </button>
                    </td>
                    <td className={st === "valid" ? "ok" : st === "revoked" ? "warn" : st ? "bad" : ""}>
                      {st ? t(LABEL[st]) : t("Verification...")}
                    </td>
                    <td>
                      {st === "valid" && (
                        pending === e.hash ? (
                          <>
                            <button type="button" className="danger small" disabled={busy === e.hash} onClick={() => revoke(e.hash)}>
                              {busy === e.hash ? t("Revocation en cours...") : t("Confirmer la revocation")}
                            </button>{" "}
                            <button type="button" className="secondary small" onClick={() => setPending(null)}>{t("Annuler")}</button>
                          </>
                        ) : (
                          <button type="button" className="danger small" onClick={() => setPending(e.hash)}>{t("Revoquer")}</button>
                        )
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <h2>{t("Revoquer par empreinte")}</h2>
      <p className="lead">{t("Pour une attestation absente de la liste (emise depuis un autre navigateur ou avant cette mise a jour).")}</p>
      <input dir="ltr" placeholder="0x..." value={manual} onChange={(e) => setManual(e.target.value)} />
      <button type="button" className="danger" disabled={!manual || !!busy} onClick={revokeManual}>{t("Revoquer")}</button>

      {list.length > 0 && (
        <p>
          {confirmClear ? (
            <>
              <button type="button" className="danger small" onClick={() => { clearJournal(address); setList([]); setConfirmClear(false); }}>
                {t("Confirmer")}
              </button>{" "}
              <button type="button" className="secondary small" onClick={() => setConfirmClear(false)}>{t("Annuler")}</button>
            </>
          ) : (
            <button type="button" className="secondary small" onClick={() => setConfirmClear(true)}>{t("Vider l'historique")}</button>
          )}
        </p>
      )}
    </Card>
  </div>
);
}