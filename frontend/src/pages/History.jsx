import { useCallback, useEffect, useMemo, useState } from "react";
import { ZeroHash } from "ethers";
import { QRCodeCanvas } from "qrcode.react";
import { readContract, writeContract, readableError, newSalt, computeHash, sealLink, INSTITUTION } from "../lib/contract.js";
import { makeCertificate } from "../lib/certificate.js";
import { loadJournal, addJournal, clearJournal } from "../lib/journal.js";
import { isEmail, sendQrMail, sendRevokeMail } from "../lib/mail.js";
import { t, locale } from "../lib/i18n.js";
import Card from "../components/Card.jsx";

const HASH_RE = /^0x[0-9a-fA-F]{64}$/;
const LABEL = { valid: "Valide", revoked: "Revoquee", replaced: "Remplacee", unknown: "Inconnue", error: "Lecture impossible" };
const CLS = { valid: "ok", revoked: "warn", replaced: "warn" };
const DEG = ["Licence", "Ingénierie"];

const toForm = (e) => ({
  name: e.name || "", email: e.email || "", ref: e.ref || "", program: e.program || "", expires: e.expires || "",
  title: e.title || "", date: e.date || "",
  degreeType: !e.degree ? "Licence" : DEG.includes(e.degree) ? e.degree : "Autre",
  otherDegree: e.degree && !DEG.includes(e.degree) ? e.degree : "",
});

export default function History({ address, role }) {
  const isAdmin = role === "Administrateur";
  const [list, setList] = useState(() => loadJournal(address));
  const [status, setStatus] = useState({});
  const [q, setQ] = useState("");
  const [action, setAction] = useState(null);
  const [reason, setReason] = useState("");
  const [fix, setFix] = useState(null);
  const [fixed, setFixed] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [copied, setCopied] = useState("");
  const [manual, setManual] = useState("");
  const [manualReason, setManualReason] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);

  const refresh = useCallback(async (items) => {
    const c = readContract();
    const next = {};
    await Promise.all(items.map(async (e) => {
      try {
        const r = await c.statusOf(e.hash);
        next[e.hash] = !r.exists ? { st: "unknown" }
          : r.replacedBy !== ZeroHash ? { st: "replaced", reason: r.reason }
          : r.revoked ? { st: "revoked", reason: r.reason }
          : { st: "valid" };
      } catch { next[e.hash] = { st: "error" }; }
    }));
    setStatus((s) => ({ ...s, ...next }));
  }, []);

  useEffect(() => { refresh(list); }, [list, refresh]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return list;
    return list.filter((e) => [e.name, e.ref, e.title, e.hash].some((v) => (v || "").toLowerCase().includes(s)));
  }, [list, q]);

  async function revoke(hash, why) {
    if (!why.trim()) return setMsg({ s: "err", m: t("Motif obligatoire.") });
    setBusy(true); setMsg(null);
    try {
      const c = await writeContract();
      await (await c.revoke(hash, why.trim())).wait();
      const entry = list.find((x) => x.hash === hash);
      let note = "";
      if (entry?.email) {
        try {
          await sendRevokeMail({ to: entry.email, name: entry.name, ref: entry.ref, reason: why.trim() });
          note = ` ${t("E-mail d'information envoye a l'etudiant.")}`;
        } catch { note = ` ${t("L'e-mail d'information n'a pas pu etre envoye.")}`; }
      }
      setMsg({ s: "ok", m: t("Attestation revoquee.") + note });
      setAction(null); setReason(""); setManual(""); setManualReason("");
      refresh(list);
    } catch (err) {
      setMsg({ s: "err", m: readableError(err) });
    } finally { setBusy(false); }
  }

  async function revokeManual() {
    if (!HASH_RE.test(manual.trim())) return setMsg({ s: "err", m: t("Empreinte invalide.") });
    await revoke(manual.trim(), manualReason);
  }

  function openFix(entry) {
    setAction({ type: "fix", entry }); setFix(toForm(entry)); setReason(""); setFixed(null); setMsg(null);
  }
  const setF = (k) => (e) => setFix({ ...fix, [k]: e.target.value });

  async function submitFix(e) {
    e.preventDefault();
    setMsg(null);
    if (!reason.trim()) return setMsg({ s: "err", m: t("Motif obligatoire.") });
    if (!isEmail(fix.email)) return setMsg({ s: "err", m: t("Adresse e-mail invalide (exemple : nom@domaine.com).") });
    const degree = fix.degreeType === "Autre" ? fix.otherDegree.trim() : fix.degreeType;
    const data = { name: fix.name, email: fix.email, ref: fix.ref, program: fix.program, title: fix.title, degree, date: fix.date, expires: fix.expires };
    setBusy(true);
    try {
      const c = await writeContract();
      const salt = newSalt();
      const hash = computeHash(data, salt);
      const tx = await c.replace(action.entry.hash, hash, reason.trim(), "");
      await tx.wait();
      const token = await sealLink({ n: data.name, e: data.email, r: data.ref, p: data.program, h: data.title, d: degree, t: data.date, s: salt, k: "", x: data.expires });
      const url = `${location.origin}${location.pathname}#/verifier?c=${token}`;
      addJournal(address, [{ hash, ref: data.ref, name: data.name, email: data.email, program: data.program, degree, title: data.title, date: data.date, expires: data.expires, url, tx: tx.hash, at: Date.now() }]);
      setList(loadJournal(address));
      setFixed({ url, hash, tx: tx.hash, mail: { s: "busy", m: t("Envoi de l'e-mail...") } });
      setAction(null); setFix(null); setReason("");
      setMsg({ s: "ok", m: t("Correction enregistree. La reference est conservee.") });
      try {
        await sendQrMail({ to: data.email, name: data.name, link: url });
        setFixed((f) => ({ ...f, mail: { s: "ok", m: `${t("E-mail transmis a")} ${data.email}.` } }));
      } catch {
        setFixed((f) => ({ ...f, mail: { s: "err", m: t("L'e-mail n'a pas pu etre envoye") } }));
      }
    } catch (err) {
      setMsg({ s: "err", m: readableError(err) });
    } finally { setBusy(false); }
  }

  const download = () => {
    const a = document.createElement("a");
    a.href = document.getElementById("qr-fix").toDataURL("image/png");
    a.download = "attestation-corrigee-qr.png";
    a.click();
  };
  async function copy(hash) {
    try { await navigator.clipboard.writeText(hash); setCopied(hash); setTimeout(() => setCopied(""), 1500); } catch { /* ignore */ }
  }
  const short = (h) => `${h.slice(0, 10)}...${h.slice(-8)}`;

  return (
      <div className="issue wide">
        <Card full title={t("Historique")} note={t("Le statut de chaque attestation est lu en direct sur la blockchain.")}>
        <p className="lead">
          {t("Attestations emises depuis ce navigateur avec ce compte. Le statut est lu en direct sur la blockchain. Une revocation est definitive.")}
        </p>

        <div className="toolbar">
          <input type="search" placeholder={t("Rechercher (nom, reference, empreinte)")} value={q} onChange={(e) => setQ(e.target.value)} />
          <button type="button" className="secondary small" onClick={() => refresh(list)}>{t("Actualiser")}</button>
        </div>

        {msg && <p className={`msg ${msg.s}`} role="alert">{msg.m}</p>}

        {fixed && (
          <div className="action-box">
            <h2>{t("Attestation emise")}</h2>
            <div className="qr"><QRCodeCanvas id="qr-fix" value={fixed.url} size={200} includeMargin /></div>
            <button type="button" onClick={download}>{t("Telecharger le QR code")}</button>
            <button type="button" className="secondary" onClick={() => setFixed(null)}>{t("Fermer")}</button>
            <p className={`msg ${fixed.mail.s}`} role="alert">{fixed.mail.m}</p>
            <p className="mono">{t("Empreinte :")} {fixed.hash}</p>
          </div>
        )}

        {action?.type === "revoke" && (
          <div className="action-box">
            <h2>{t("Revoquer")} · <bdi dir="ltr">{action.entry.ref}</bdi></h2>
            <label>{t("Motif (obligatoire)")}
              <input value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} />
            </label>
            <p className="lead">{t("Le motif est public : n'y mettez aucune donnee personnelle.")}</p>
            <button type="button" className="danger" disabled={busy} onClick={() => revoke(action.entry.hash, reason)}>
              {busy ? t("Revocation en cours...") : t("Confirmer la revocation")}
            </button>
            <button type="button" className="secondary" onClick={() => setAction(null)}>{t("Annuler")}</button>
          </div>
        )}

        {action?.type === "fix" && fix && (
          <form className="action-box" onSubmit={submitFix}>
            <h2>{t("Corriger une attestation")} · <bdi dir="ltr">{fix.ref}</bdi></h2>
            <p className="lead">{t("L'ancienne attestation sera revoquee et remplacee par la version corrigee, sur la meme reference d'inscription.")}</p>
            <div className="cols2">
              <label>{t("Nom complet")}<input required value={fix.name} onChange={setF("name")} /></label>
              <label>{t("Email de l'etudiant")}<input required type="email" dir="ltr" value={fix.email} onChange={setF("email")} /></label>
              <label>{t("Reference d'inscription")}<input readOnly dir="ltr" value={fix.ref} /></label>
              <label>{t("Filiere")}<input required value={fix.program} onChange={setF("program")} /></label>
              <label>{t("Type de diplome")}
                <select value={fix.degreeType} onChange={setF("degreeType")}>
                  <option value="Licence">{t("Licence")}</option>
                  <option value="Ingénierie">{t("Ingénierie")}</option>
                  <option value="Autre">{t("Autre")}</option>
                </select></label>
              {fix.degreeType === "Autre" && (
                <label>{t("Precisez le type de diplome")}<input required value={fix.otherDegree} onChange={setF("otherDegree")} /></label>
              )}
              <label>{t("Titre du diplome")}<input required value={fix.title} onChange={setF("title")} /></label>
              <label>{t("Date d'obtention")}<input required type="date" value={fix.date} onChange={setF("date")} /></label>
              <label>{t("Date d'expiration (facultatif)")}<input type="date" value={fix.expires} onChange={setF("expires")} /></label>
            </div>
            <label>{t("Motif (obligatoire)")}
              <input required maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} />
            </label>
            <p className="lead">{t("Le motif est public : n'y mettez aucune donnee personnelle.")}</p>
            <button disabled={busy}>{busy ? t("Connexion en cours...") : t("Emettre la version corrigee")}</button>
            <button type="button" className="secondary" onClick={() => { setAction(null); setFix(null); }}>{t("Annuler")}</button>
          </form>
        )}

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
                  const s = status[e.hash];
                  const st = s?.st;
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
                      <td className={CLS[st] || (st ? "bad" : "")} title={s?.reason || ""}>
                        {st ? t(LABEL[st]) : t("Verification...")}
                        {s?.reason && <small className="why">{s.reason}</small>}
                      </td>
                      <td>
                        <div className="acts">
                          {st === "valid" && e.url && (
                            <button type="button" className="secondary small"
                              onClick={() => makeCertificate({
                                institution: INSTITUTION, name: e.name, program: e.program, degree: e.degree,
                                title: e.title, date: e.date, expires: e.expires, ref: e.ref, hash: e.hash, url: e.url,
                              })}>
                              {t("Certificat PDF")}
                            </button>
                          )}
                          {st === "valid" && (
                            <button type="button" className="danger small"
                              onClick={() => { setAction({ type: "revoke", entry: e }); setReason(""); setMsg(null); setFixed(null); }}>
                              {t("Revoquer")}
                            </button>
                          )}
                          {isAdmin && (st === "valid" || st === "revoked") && (
                            <button type="button" className="secondary small" onClick={() => openFix(e)}>{t("Corriger")}</button>
                          )}
                        </div>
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
        <label>{t("Motif (obligatoire)")}
          <input value={manualReason} maxLength={200} onChange={(e) => setManualReason(e.target.value)} />
        </label>
        <button type="button" className="danger" disabled={!manual || busy} onClick={revokeManual}>{t("Revoquer")}</button>

        {list.length > 0 && (
          <p>
            {confirmClear ? (
              <>
                <button type="button" className="danger small" onClick={() => { clearJournal(address); setList([]); setConfirmClear(false); }}>{t("Confirmer")}</button>{" "}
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