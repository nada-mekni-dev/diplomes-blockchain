import { useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import {
  writeContract, readContract, newSalt, computeHash, encryptFile, uploadIPFS, sealLink, readableError, refKeyOf,
} from "../lib/contract.js";
import { isEmail, sendQrMail, suggestDomain } from "../lib/mail.js";
import { addJournal } from "../lib/journal.js";
import { t } from "../lib/i18n.js";
import { /* ...existants... */ INSTITUTION } from "../lib/contract.js";
import { makeCertificate } from "../lib/certificate.js";

const empty = { name: "", email: "", ref: "", program: "", title: "", degreeType: "Licence", otherDegree: "", date: "", expires: "" };
const EMAIL_ERR = "Adresse e-mail invalide (exemple : nom@domaine.com).";

function Avatar() {
  return (
    <svg className="avatar" viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="60" cy="60" r="56" fill="#22c1d6" stroke="#14213d" strokeWidth="3" />
      <path d="M60 32 22 50l38 18 38-18-38-18Z" fill="#fff" stroke="#14213d" strokeWidth="3" strokeLinejoin="round" />
      <path d="M38 62v14c0 6 10 12 22 12s22-6 22-12V62" fill="none" stroke="#14213d" strokeWidth="3" strokeLinecap="round" />
      <path d="M98 50v22" stroke="#14213d" strokeWidth="3" strokeLinecap="round" />
      <circle cx="98" cy="75" r="4" fill="#14213d" />
    </svg>
  );
}

function Scene() {
  return (
    <svg className="scene" viewBox="0 0 240 200" aria-hidden="true">
      <circle cx="96" cy="76" r="50" fill="#22c1d6" />
      <g stroke="#14213d" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M18 184h204" fill="none" />
        <path d="M60 184l8-44h44l8 44Z" fill="#fff" />
        <path d="M90 140V72" fill="none" />
        <path d="M90 140C90 112 70 98 52 94c4 22 18 36 38 46Z" fill="#22c1d6" />
        <path d="M90 140c0-28 20-44 40-46-4 24-18 38-40 46Z" fill="#fff" />
        <rect x="150" y="104" width="16" height="80" fill="#fff" />
        <rect x="170" y="116" width="14" height="68" fill="#22c1d6" />
        <rect x="188" y="98" width="16" height="86" fill="#fff" />
        <path d="M24 40l8 8m0-8-8 8M190 52l7 7m0-7-7 7" fill="none" />
      </g>
    </svg>
  );
}

export default function Issue({ address }) {
  const [f, setF] = useState(empty);
  const [confirm, setConfirm] = useState("");
  const [file, setFile] = useState(null);
  const [state, setState] = useState({ s: "idle" });
  const [result, setResult] = useState(null);
  const [refMsg, setRefMsg] = useState("");
  const [emailErr, setEmailErr] = useState("");
  const [suggest, setSuggest] = useState("");
  const [mail, setMail] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const isMobile = /Android|iPhone|iPad/i.test(navigator.userAgent);
  const noWallet = isMobile && !window.ethereum;
  const deepLink = "https://metamask.app.link/dapp/" + location.host + location.pathname;

  async function checkRef(ref) {
    if (!ref.trim()) { setRefMsg(""); return false; }
    try {
      const r = await readContract().refStatus(refKeyOf(ref));
      const msg = !r.used ? ""
        : r.revoked
          ? "Une attestation liee a cette reference a ete revoquee : nouvelle emission bloquee."
          : "Un QR code a deja ete genere pour cette reference : nouvelle emission bloquee.";
      setRefMsg(msg);
      return !!msg;
    } catch { setRefMsg(""); return false; }
  }

  async function deliver(url, to, name) {
    setMail({ s: "busy", m: t("Envoi de l'e-mail...") });
    try {
      await sendQrMail({ to, name, link: url });
      setMail({
        s: "ok",
        m: `${t("E-mail transmis a")} ${to}. ${t("Si l'adresse n'existe pas, un message d'echec arrivera dans la boite d'envoi. Verifiez aussi le dossier spam.")}`,
      });
    } catch (err) {
      console.error("EmailJS:", err);
      setMail({
        s: "err",
        m: `${t("L'e-mail n'a pas pu etre envoye")} (${err?.text || err?.message || "?"}). ${t("L'attestation est bien emise : telechargez le QR code ou reessayez.")}`,
      });
    }
  }

  async function submit(e) {
    e.preventDefault();
    if (!isEmail(f.email)) { setEmailErr(EMAIL_ERR); return; }
    if (f.email.trim().toLowerCase() !== confirm.trim().toLowerCase()) {
      setEmailErr("Les deux adresses e-mail ne correspondent pas.");
      return;
    }
    
    if (f.expires && f.expires <= f.date) {
      setState({ s: "err", m: t("La date d'expiration doit etre posterieure a la date d'obtention.") });
      return;
    }

    if (await checkRef(f.ref)) return;

    try {
      const degree = f.degreeType === "Autre" ? f.otherDegree.trim() : f.degreeType;
      const data = { name: f.name, email: f.email, ref: f.ref, program: f.program, title: f.title, degree, date: f.date, expires: f.expires };
      setState({ s: "busy", m: t("Connexion a MetaMask...") });
      const c = await writeContract();
      const salt = newSalt();
      const hash = computeHash(data, salt);
      let cid = "", keyHex = "";
      if (file) {
        setState({ s: "busy", m: t("Chiffrement et envoi IPFS...") });
        const enc = await encryptFile(file);
        keyHex = enc.keyHex;
        cid = await uploadIPFS(enc.blob);
      }
      setState({ s: "busy", m: t("Confirmez la transaction dans MetaMask...") });
      const tx = await c.issue(hash, refKeyOf(f.ref), cid);
      await tx.wait();
      const token = await sealLink({
        n: data.name, e: data.email, r: data.ref, p: data.program,
        h: data.title, d: data.degree, t: data.date, s: salt, k: keyHex, x: data.expires,
      });
      const url = `${location.origin}${location.pathname}#/verifier?c=${token}`;
            addJournal(address, [{ hash, ref: data.ref, name: data.name, email: data.email, program: data.program, degree: data.degree, title: data.title, date: data.date, expires: data.expires, url, tx: tx.hash, at: Date.now() }]);
      setResult({ url, hash, tx: tx.hash, data });
      setState({ s: "ok" });
      deliver(url, data.email, data.name);
    } catch (err) {
      setState({ s: "err", m: readableError(err) });
    }
  }

  const download = () => {
    const a = document.createElement("a");
    a.href = document.getElementById("qr").toDataURL("image/png");
    a.download = "attestation-qr.png";
    a.click();
  };

  const certificate = () => makeCertificate({ institution: INSTITUTION, ...result.data, url: result.url, hash: result.hash });

  const reset = () => {
    setF(empty); setConfirm(""); setFile(null); setResult(null); setState({ s: "idle" });
    setRefMsg(""); setEmailErr(""); setSuggest(""); setMail(null);
  };

  return (
    <div className={result ? "issue two" : "issue"}>
      <section className="card">
        <aside className="card-side">
          <Avatar />
          <p>{t("Chaque attestation est enregistree sous forme d'une empreinte infalsifiable. Aucune donnee personnelle n'est publiee sur la blockchain.")}</p>
          <Scene />
        </aside>

        <div className="card-main">
          <h1>{t("Emettre une attestation")}</h1>
          {noWallet && (
            <p className="msg err" role="alert">
              {t("Sur telephone, ouvrez ce site dans l'application MetaMask :")} <a href={deepLink}>{t("Ouvrir dans MetaMask")}</a>
            </p>
          )}

          <form className="uform" onSubmit={submit}>
            <label className="full">{t("Nom complet")}
              <input required value={f.name} onChange={set("name")} /></label>

            <label>{t("Email de l'etudiant")}
              <input required type="email" dir="ltr" value={f.email}
                onChange={(e) => { set("email")(e); setEmailErr(""); setSuggest(""); }}
                onBlur={(e) => {
                  setEmailErr(isEmail(e.target.value) ? "" : EMAIL_ERR);
                  setSuggest(suggestDomain(e.target.value) || "");
                }} /></label>

            <label>{t("Confirmez l'e-mail")}
              <input required type="email" dir="ltr" value={confirm}
                onChange={(e) => { setConfirm(e.target.value); setEmailErr(""); }}
                onPaste={(e) => e.preventDefault()} />
              {emailErr && <span className="msg err" role="alert">{t(emailErr)}</span>}
            </label>

            {suggest && (
              <p className="msg busy full">
                {t("Vouliez-vous dire")}{" "}
                <button type="button" className="link" onClick={() => { setF({ ...f, email: suggest }); setSuggest(""); }}>{suggest}</button> ?
              </p>
            )}

            <label>{t("Reference d'inscription")}
              <input required dir="ltr" value={f.ref}
                onChange={(e) => { set("ref")(e); setRefMsg(""); }}
                onBlur={(e) => checkRef(e.target.value)} />
              {refMsg && <span className="msg err" role="alert">{t(refMsg)}</span>}
            </label>

            <label>{t("Filiere")}
              <input required value={f.program} onChange={set("program")} /></label>

            <label>{t("Type de diplome")}
              <select value={f.degreeType} onChange={set("degreeType")}>
                <option value="Licence">{t("Licence")}</option>
                <option value="Ingénierie">{t("Ingénierie")}</option>
                <option value="Autre">{t("Autre")}</option>
              </select></label>

            <label>{t("Titre du diplome")}
              <input required value={f.title} onChange={set("title")} /></label>

            {f.degreeType === "Autre" && (
              <label className="full">{t("Precisez le type de diplome")}
                <input required value={f.otherDegree} onChange={set("otherDegree")} /></label>
            )}

            <label>{t("Date d'obtention")}
              <input required type="date" value={f.date} onChange={set("date")} /></label>

            <label>{t("Date d'expiration (facultatif)")}
              <input type="date" min={f.date || undefined} value={f.expires} onChange={set("expires")} /></label>

            <label>{t("Document PDF (facultatif, chiffre avant envoi)")}
              <input type="file" accept="application/pdf" onChange={(e) => setFile(e.target.files[0])} /></label>

            <button className="submit full" disabled={state.s === "busy" || !!refMsg || !!emailErr}>
              {t("Emettre l'attestation")}
            </button>
          </form>
          {state.m && <p className={`msg ${state.s}`}>{state.m}</p>}
        </div>
      </section>

      {result && (
        <section className="panel result">
          <h2>{t("Attestation emise")}</h2>
          <div className="qr"><QRCodeCanvas id="qr" value={result.url} size={220} includeMargin /></div>
          <button onClick={download}>{t("Telecharger le QR code")}</button>
          <button className="secondary" onClick={reset}>{t("Nouvelle attestation")}</button>
          <button type="button" onClick={certificate}>{t("Telecharger le certificat (PDF)")}</button>
          {mail && <p className={`msg ${mail.s}`} role="alert">{mail.m}</p>}
          {mail?.s === "err" && <button onClick={() => deliver(result.url, f.email, f.name)}>{t("Reessayer l'envoi")}</button>}
          <p className="mono">{t("Empreinte :")} {result.hash}</p>
          <a href={`https://sepolia.etherscan.io/tx/${result.tx}`} target="_blank" rel="noreferrer">{t("Voir la transaction")}</a>
        </section>
      )}
    </div>
  );
}