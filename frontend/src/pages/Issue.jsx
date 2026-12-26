import { useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import {
  writeContract, readContract, newSalt, computeHash, encryptFile, uploadIPFS, sealLink, readableError, refKeyOf,
} from "../lib/contract.js";
import { isEmail, sendQrMail, suggestDomain } from "../lib/mail.js";
import { t } from "../lib/i18n.js";
import { addJournal } from "../lib/journal.js";

const empty = { name: "", email: "", ref: "", program: "", title: "", degreeType: "Licence", otherDegree: "", date: "" };
const EMAIL_ERR = "Adresse e-mail invalide (exemple : nom@domaine.com).";

export default function Issue({ address }) {
  const [f, setF] = useState(empty);
  const [confirm, setConfirm] = useState("");
  const [file, setFile] = useState(null);
  const [state, setState] = useState({ s: "idle" });
  const [result, setResult] = useState(null);
  const [revokeHash, setRevokeHash] = useState("");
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
      const detail = err?.text || err?.message || "?";
      setMail({
        s: "err",
        m: `${t("L'e-mail n'a pas pu etre envoye")} (${detail}). ${t("L'attestation est bien emise : telechargez le QR code ou reessayez.")}`,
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
    if (await checkRef(f.ref)) return;
    try {
      const degree = f.degreeType === "Autre" ? f.otherDegree.trim() : f.degreeType;
      const data = { name: f.name, email: f.email, ref: f.ref, program: f.program, title: f.title, degree, date: f.date };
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
      addJournal(address, [{ hash, ref: data.ref, name: data.name, title: data.title, date: data.date, tx: tx.hash, at: Date.now() }]);
      const token = await sealLink({
        n: data.name, e: data.email, r: data.ref, p: data.program,
        h: data.title, d: data.degree, t: data.date, s: salt, k: keyHex,
      });
      const url = `${location.origin}${location.pathname}#/verifier?c=${token}`;
      setResult({ url, hash, tx: tx.hash });
      setState({ s: "ok" });
      deliver(url, data.email, data.name);
    } catch (err) {
      setState({ s: "err", m: readableError(err) });
    }
  }

  async function revoke() {
    try {
      setState({ s: "busy", m: t("Revocation en cours...") });
      const c = await writeContract();
      await (await c.revoke(revokeHash.trim())).wait();
      setState({ s: "ok", m: t("Attestation revoquee.") });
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

  const reset = () => {
    setF(empty); setConfirm(""); setFile(null); setResult(null); setState({ s: "idle" });
    setRefMsg(""); setEmailErr(""); setSuggest(""); setMail(null);
  };

  return (
    <div className="grid">
      <section className="panel">
        <h1>{t("Emettre une attestation")}</h1>
        {noWallet && (
          <p className="msg err" role="alert">
            {t("Sur telephone, ouvrez ce site dans l'application MetaMask :")} <a href={deepLink}>{t("Ouvrir dans MetaMask")}</a>
          </p>
        )}
        <p className="lead">
          {t("Reserve aux comptes disposant du role emetteur. Les informations ne quittent pas votre navigateur : seule leur empreinte est publiee.")}
        </p>
        <form onSubmit={submit}>
          <label>{t("Nom complet")}
            <input required value={f.name} onChange={set("name")} /></label>

          <label>{t("Email de l'etudiant")}
            <input required type="email" dir="ltr" value={f.email}
              onChange={(e) => { set("email")(e); setEmailErr(""); setSuggest(""); }}
              onBlur={(e) => {
                setEmailErr(isEmail(e.target.value) ? "" : EMAIL_ERR);
                setSuggest(suggestDomain(e.target.value) || "");
              }} /></label>
          {suggest && (
            <p className="msg busy">
              {t("Vouliez-vous dire")}{" "}
              <button type="button" className="link" onClick={() => { setF({ ...f, email: suggest }); setSuggest(""); }}>{suggest}</button> ?
            </p>
          )}
          <label>{t("Confirmez l'e-mail")}
            <input required type="email" dir="ltr" value={confirm}
              onChange={(e) => { setConfirm(e.target.value); setEmailErr(""); }}
              onPaste={(e) => e.preventDefault()} />
            {emailErr && <span className="msg err" role="alert">{t(emailErr)}</span>}
          </label>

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
          {f.degreeType === "Autre" && (
            <label>{t("Precisez le type de diplome")}
              <input required value={f.otherDegree} onChange={set("otherDegree")} /></label>
          )}

          <label>{t("Titre du diplome")}
            <input required value={f.title} onChange={set("title")} /></label>
          <label>{t("Date d'obtention")}
            <input required type="date" value={f.date} onChange={set("date")} /></label>
          <label>{t("Document PDF (facultatif, chiffre avant envoi)")}
            <input type="file" accept="application/pdf" onChange={(e) => setFile(e.target.files[0])} /></label>

          <button disabled={state.s === "busy" || !!refMsg || !!emailErr}>{t("Emettre l'attestation")}</button>
        </form>
        {state.m && <p className={`msg ${state.s}`}>{state.m}</p>}
      </section>

      <section className="panel">
        {result ? (
          <>
            <h2>{t("Attestation emise")}</h2>
            <div className="qr"><QRCodeCanvas id="qr" value={result.url} size={220} includeMargin /></div>
            <button onClick={download}>{t("Telecharger le QR code")}</button>
            <button onClick={reset}>{t("Nouvelle attestation")}</button>
            {mail && <p className={`msg ${mail.s}`} role="alert">{mail.m}</p>}
            {mail?.s === "err" && <button onClick={() => deliver(result.url, f.email, f.name)}>{t("Reessayer l'envoi")}</button>}
            <p className="mono">{t("Empreinte :")} {result.hash}</p>
            <a href={`https://sepolia.etherscan.io/tx/${result.tx}`} target="_blank" rel="noreferrer">{t("Voir la transaction")}</a>
          </>
        ) : (
          <>
            <h2>{t("Revoquer une attestation")}</h2>
            <p className="lead">{t("Collez l'empreinte de l'attestation a invalider.")}</p>
            <input dir="ltr" placeholder="0x..." value={revokeHash} onChange={(e) => setRevokeHash(e.target.value)} />
            <button className="danger" onClick={revoke} disabled={!revokeHash}>{t("Revoquer")}</button>
          </>
        )}
      </section>
    </div>
  );
}