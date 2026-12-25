import { useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import {
  writeContract, readContract, newSalt, computeHash, encryptFile, uploadIPFS, sealLink, readableError, refKeyOf,
} from "../lib/contract.js";
import { isEmail, sendQrMail, suggestDomain } from "../lib/mail.js";

const empty = { name: "", email: "", ref: "", program: "", title: "", degreeType: "Licence", otherDegree: "", date: "" };

export default function Issue() {
  const [f, setF] = useState(empty);
  const [file, setFile] = useState(null);
  const [state, setState] = useState({ s: "idle" });
  const [result, setResult] = useState(null);
  const [revokeHash, setRevokeHash] = useState("");
  const [refMsg, setRefMsg] = useState("");
  const [mail, setMail] = useState(null);
  const [emailErr, setEmailErr] = useState("");
  const [confirm, setConfirm] = useState("");
  const [suggest, setSuggest] = useState("");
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
    setMail({ s: "busy", m: "Envoi de l'e-mail..." });
    try {
      await sendQrMail({ to, name, link: url });
      setMail({
        s: "ok",
        m: `E-mail transmis a ${to}. Si l'adresse n'existe pas, un message d'echec arrivera dans la boite d'envoi. Verifiez aussi le dossier spam.`,
      });
    } catch (err) {
      console.error("EmailJS:", err);
      const detail = err?.text || err?.message || "erreur inconnue";
      setMail({
        s: "err",
        m: `L'e-mail n'a pas pu etre envoye (${detail}). L'attestation est bien emise : telechargez le QR code ou reessayez.`,
      });
    }
  }

  async function submit(e) {
    e.preventDefault();
    if (!isEmail(f.email)) {
      setEmailErr("Adresse e-mail invalide (exemple : nom@domaine.com).");
      return;
    }

    if (f.email.trim().toLowerCase() !== confirm.trim().toLowerCase()) {
      setEmailErr("Les deux adresses e-mail ne correspondent pas.");
      return;
    }
    try {
      if (await checkRef(f.ref)) return;
      const degree = f.degreeType === "Autre" ? f.otherDegree.trim() : f.degreeType;
      const data = {
        name: f.name, email: f.email, ref: f.ref, program: f.program,
        title: f.title, degree, date: f.date,
      };
      setState({ s: "busy", m: "Connexion a MetaMask..." });
      const c = await writeContract();
      const salt = newSalt();
      const hash = computeHash(data, salt);
      let cid = "", keyHex = "";
      if (file) {
        setState({ s: "busy", m: "Chiffrement et envoi IPFS..." });
        const enc = await encryptFile(file);
        keyHex = enc.keyHex;
        cid = await uploadIPFS(enc.blob);
      }
      setState({ s: "busy", m: "Confirmez la transaction dans MetaMask..." });
      const tx = await c.issue(hash, refKeyOf(f.ref), cid);
      await tx.wait();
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
      setState({ s: "busy", m: "Revocation en cours..." });
      const c = await writeContract();
      await (await c.revoke(revokeHash.trim())).wait();
      setState({ s: "ok", m: "Attestation revoquee." });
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
    setF(empty); setFile(null); setResult(null); setState({ s: "idle" }); setConfirm(""); setSuggest("");
  };

  return (
    <div className="grid">
      <section className="panel">
        <h1>Emettre une attestation</h1>
        <p className="lead">
          Reserve aux comptes disposant du role emetteur. Les informations ne quittent pas votre
          navigateur : seule leur empreinte est publiee.
        </p>
        <form onSubmit={submit}>
          <label>Nom complet
            <input required value={f.name} onChange={set("name")} /></label>
          <label>Email de l'etudiant
            <input required type="email" value={f.email}
              onChange={(e) => { set("email")(e); setEmailErr(""); setSuggest(""); }}
              onBlur={(e) => {
                setEmailErr(isEmail(e.target.value) ? "" : "Adresse e-mail invalide (exemple : nom@domaine.com).");
                setSuggest(suggestDomain(e.target.value) || "");
              }} />
          </label>
          {suggest && (
            <p className="msg busy">
              Vouliez-vous dire{" "}
              <button type="button" className="link" onClick={() => { setF({ ...f, email: suggest }); setSuggest(""); }}>
                {suggest}
              </button> ?
            </p>
          )}
          <label>Confirmez l'e-mail
            <input required type="email" value={confirm}
              onChange={(e) => { setConfirm(e.target.value); setEmailErr(""); }}
              onPaste={(e) => e.preventDefault()} />
            {emailErr && <span className="msg err" role="alert">{emailErr}</span>}
          </label>
          <label>Reference d'inscription
            <input required value={f.ref}
              onChange={(e) => { set("ref")(e); setRefMsg(""); }}
              onBlur={(e) => checkRef(e.target.value)} />
            {refMsg && <span className="msg err" role="alert">{refMsg}</span>}
          </label>
          <label>Filiere
            <input required value={f.program} onChange={set("program")} /></label>
          <label>Type de diplome
            <select value={f.degreeType} onChange={set("degreeType")}>
              <option>Licence</option>
              <option>Ingénierie</option>
              <option>Autre</option>
            </select></label>
          {f.degreeType === "Autre" && (
            <label>Precisez le type de diplome
              <input required value={f.otherDegree} onChange={set("otherDegree")} /></label>
          )}
          <label>Titre du diplome
            <input required value={f.title} onChange={set("title")} /></label>
          <label>Date d'obtention
            <input required type="date" value={f.date} onChange={set("date")} /></label>
          <label>Document PDF (facultatif, chiffre avant envoi)
            <input type="file" accept="application/pdf" onChange={(e) => setFile(e.target.files[0])} /></label>
          <button disabled={state.s === "busy" || !!refMsg || !!emailErr}>Emettre l'attestation</button>
          {noWallet && (
            <div className="msg err" role="alert">
              <p>Pour emettre une attestation depuis un telephone, ouvrez ce site dans l'application MetaMask.</p>
              <a href={deepLink}><button type="button">Ouvrir dans MetaMask</button></a>
            </div>
          )}
        </form>
        {state.m && <p className={`msg ${state.s}`}>{state.m}</p>}
      </section>

      <section className="panel">
        {result ? (
          <>
            <h2>Attestation emise</h2>
            <div className="qr"><QRCodeCanvas id="qr" value={result.url} size={220} includeMargin /></div>
            <button onClick={download}>Telecharger le QR code</button>
            <button onClick={reset}>Nouvelle attestation</button>
            {mail && <p className={`msg ${mail.s}`} role="alert">{mail.m}</p>}
            {mail?.s === "err" && (
              <button onClick={() => deliver(result.url, f.email, f.name)}>Reessayer l'envoi</button>
            )}
            <p className="mono">Empreinte : {result.hash}</p>
            <a href={`https://sepolia.etherscan.io/tx/${result.tx}`} target="_blank" rel="noreferrer">
              Voir la transaction
            </a>
          </>
        ) : (
          <>
            <h2>Revoquer une attestation</h2>
            <p className="lead">Collez l'empreinte de l'attestation a invalider.</p>
            <input placeholder="0x..." value={revokeHash} onChange={(e) => setRevokeHash(e.target.value)} />
            <button className="danger" onClick={revoke} disabled={!revokeHash}>Revoquer</button>
          </>
        )}
      </section>
    </div>
  );
}
