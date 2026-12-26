import { useState } from "react";
import { writeContract, readContract, newSalt, computeHash, sealLink, readableError, refKeyOf, INSTITUTION } from "../lib/contract.js";
import { isEmail, sendQrMail } from "../lib/mail.js";
import { parseCSV } from "../lib/csv.js";
import { t } from "../lib/i18n.js";
import { addJournal } from "../lib/journal.js";
import Card from "../components/Card.jsx";
import { makeCertificate } from "../lib/certificate.js";

const MAX = 50;
const COLS = ["nom", "email", "reference", "filiere", "diplome", "titre", "date"];
const norm = (s) => s.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const validDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
const TEMPLATE =
  "nom;email;reference;filiere;diplome;titre;date;expiration\n" +
  "Nada Mekni;nada@example.com;REF-0001;Genie Logiciel;Ingénierie;Ingénierie en Génie Logiciel;2026-06-30;\n";

  function download(name, text) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\uFEFF" + text], { type: "text/csv;charset=utf-8" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export default function Batch({ address }) {
  const [rows, setRows] = useState(null);
  const [fileErr, setFileErr] = useState("");
  const [state, setState] = useState({ s: "idle" });
  const [done, setDone] = useState(null);
  const [k, setK] = useState(0);

  async function onFile(e) {
    const file = e.target.files[0];
    setRows(null); setDone(null); setFileErr(""); setState({ s: "idle" });
    if (!file) return;
    const table = parseCSV(await file.text());
    if (table.length < 2) return setFileErr(t("Fichier vide."));
    const head = table[0].map(norm);
    const idx = COLS.map((c) => head.indexOf(c));
    const ix = head.indexOf("expiration");
    const missing = COLS.filter((_, i) => idx[i] < 0);
    if (missing.length) return setFileErr(`${t("Colonnes manquantes :")} ${missing.join(", ")}`);
    if (table.length - 1 > MAX) return setFileErr(t("Maximum 50 lignes par lot."));

    const seen = new Set();
    const list = table.slice(1).map((r, n) => {
      const g = (c) => (r[idx[COLS.indexOf(c)]] || "").trim();
      const d = { name: g("nom"), email: g("email"), ref: g("reference"), program: g("filiere"), degree: g("diplome"), title: g("titre"), date: g("date"), expires: ix >= 0 ? (r[ix] || "").trim() : "" };
      let error = "";
      const { expires, ...req } = d;
      if (Object.values(req).some((v) => !v)) error = "Champ manquant";
      else if (!isEmail(d.email)) error = "E-mail invalide";
      else if (!validDate(d.date)) error = "Date invalide (AAAA-MM-JJ)";
      else if (expires && (!validDate(expires) || expires <= d.date)) error = "Date d'expiration invalide";
      else if (seen.has(d.ref.toLowerCase())) error = "Reference en double dans le fichier";
      if (d.ref) seen.add(d.ref.toLowerCase());
      return { line: n + 2, d, error };
    });

    const c = readContract();
    await Promise.all(list.map(async (row) => {
      if (row.error) return;
      try {
        const r = await c.refStatus(refKeyOf(row.d.ref));
        if (r.used) row.error = "Reference deja utilisee ou revoquee";
      } catch { /* le contrat reste la protection finale */ }
    }));
    setRows(list);
  }

  async function run() {
    const good = rows.filter((r) => !r.error);
    if (!good.length) return;
    try {
      setState({ s: "busy", m: "Confirmez la transaction dans MetaMask..." });
      const c = await writeContract();
      const items = good.map((r) => {
        const salt = newSalt();
        return { ...r, salt, hash: computeHash(r.d, salt), mail: "En attente" };
      });
      const tx = await c.issueBatch(
        items.map((i) => i.hash),
        items.map((i) => refKeyOf(i.d.ref)),
        items.map(() => "")
      );
      setState({ s: "busy", m: "Emission du lot en cours..." });
      await tx.wait();
      addJournal(address, items.map((i) => ({ hash: i.hash, ref: i.d.ref, name: i.d.name, email: i.d.email, program: i.d.program, degree: i.d.degree, title: i.d.title, date: i.d.date, tx: tx.hash, at: Date.now(), expires: i.d.expires })));
      for (const i of items) {
        const token = await sealLink({
          n: i.d.name, e: i.d.email, r: i.d.ref, p: i.d.program,
          h: i.d.title, d: i.d.degree, t: i.d.date, s: i.salt, k: "",
          x: i.d.expires,
        });
        i.url = `${location.origin}${location.pathname}#/verifier?c=${token}`;
      }
      setDone({ items: [...items], tx: tx.hash });
      setState({ s: "ok", m: "Attestations emises. Envoi des e-mails..." });
      for (const i of items) {
        try { await sendQrMail({ to: i.d.email, name: i.d.name, link: i.url }); i.mail = "E-mail envoye"; }
        catch { i.mail = "E-mail echoue"; }
        setDone((p) => ({ ...p, items: [...items] }));
        await sleep(1100); // limite EmailJS : 1 requete par seconde
      }
      setState({ s: "ok", m: "Termine." });
    } catch (err) {
      setState({ s: "err", m: readableError(err) });
    }
  }

  const reset = () => { setRows(null); setDone(null); setFileErr(""); setState({ s: "idle" }); setK((x) => x + 1); };
  const good = rows ? rows.filter((r) => !r.error) : [];
  const report = () => download("rapport-erreurs.csv",
    ["ligne;nom;reference;erreur", ...rows.filter((r) => r.error).map((r) => [r.line, r.d.name, r.d.ref, t(r.error)].map(cell).join(";"))].join("\n"));

  return (
  <div className="issue">
    <Card title={t("Emission en lot")} note={t("Une seule transaction emet toutes les attestations valides du fichier.")}>
      <p className="lead">
        {t("Importez un fichier CSV (50 lignes maximum). Colonnes : nom, email, reference, filiere, diplome, titre, date (AAAA-MM-JJ). Une seule transaction emet toutes les attestations valides.")}
      </p>
      <button type="button" className="secondary" onClick={() => download("modele-attestations.csv", TEMPLATE)}>
        {t("Telecharger le modele CSV")}
      </button>
      <label>{t("Fichier CSV")}
        <input key={k} type="file" accept=".csv,text/csv" onChange={onFile} disabled={state.s === "busy"} />
      </label>
      {fileErr && <p className="msg err" role="alert">{fileErr}</p>}

      {rows && !done && (
        <>
          <p className="lead">
            {good.length} {t("lignes valides")} · {rows.length - good.length} {t("lignes en erreur")}
          </p>
          {rows.length - good.length > 0 && (
            <button type="button" className="secondary small" onClick={report}>{t("Telecharger le rapport d'erreurs")}</button>
          )}
          <div className="table-wrap">
            <table>
              <thead><tr><th>#</th><th>{t("Nom complet")}</th><th>{t("Reference d'inscription")}</th><th>{t("Statut")}</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.line}>
                    <td>{r.line}</td><td>{r.d.name}</td><td>{r.d.ref}</td>
                    <td>{r.error ? <span className="bad">{t(r.error)}</span> : <span className="ok">{t("Valide")}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button onClick={run} disabled={!good.length || state.s === "busy"}>
            {t("Emettre le lot")} ({good.length})
          </button>
        </>
      )}

      {done && (
        <>
          <div className="table-wrap">
            <table>
              <thead><tr><th>{t("Nom complet")}</th><th>{t("Email de l'etudiant")}</th><th>{t("Statut")}</th><th></th></tr></thead>
              <tbody>
                {done.items.map((i) => (
                  <tr key={i.hash}>
                    <td>{i.d.name}</td><td dir="ltr">{i.d.email}</td>
                    <td className={i.mail === "E-mail echoue" ? "bad" : i.mail === "E-mail envoye" ? "ok" : ""}>{t(i.mail)}</td>
                    <td><button type="button" className="secondary small"
                      onClick={() => makeCertificate({ institution: INSTITUTION, ...i.d, url: i.url, hash: i.hash })}>PDF</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button onClick={() =>
            download("liens-attestations.csv",
              ["nom;email;reference;lien", ...done.items.map((i) => [i.d.name, i.d.email, i.d.ref, i.url].map(cell).join(";"))].join("\n"))}>
            {t("Telecharger les liens (CSV)")}
          </button>
          <button className="secondary" onClick={reset}>{t("Nouveau lot")}</button>
          <p className="lead">{t("Conservez ce fichier : chaque lien contient le secret necessaire a la verification.")}</p>
          <a href={`https://sepolia.etherscan.io/tx/${done.tx}`} target="_blank" rel="noreferrer">{t("Voir la transaction")}</a>
        </>
      )}
      {state.m && <p className={`msg ${state.s}`}>{t(state.m)}</p>}
    </Card>
  </div>
);
}