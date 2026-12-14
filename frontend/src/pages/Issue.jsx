import { useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { writeContract, newSalt, computeHash, encryptFile, uploadIPFS, sealLink, readableError } from "../lib/contract.js";
const empty = { name: "", program: "", degree: "", date: "" };

export default function Issue() {
  const [f, setF] = useState(empty);
  const [file, setFile] = useState(null);
  const [state, setState] = useState({ s: "idle" });
  const [result, setResult] = useState(null);
  const [revokeHash, setRevokeHash] = useState("");
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    try {
      setState({ s: "busy", m: "Connexion a MetaMask..." });
      const c = await writeContract();
      const salt = newSalt();
      const hash = computeHash(f, salt);
      let cid = "", keyHex = "";
      if (file) {
        setState({ s: "busy", m: "Chiffrement et envoi IPFS..." });
        const enc = await encryptFile(file);
        keyHex = enc.keyHex;
        cid = await uploadIPFS(enc.blob);
      }
      setState({ s: "busy", m: "Confirmez la transaction dans MetaMask..." });
      const tx = await c.issue(hash, cid);
      await tx.wait();
      const token = await sealLink({ n: f.name, p: f.program, d: f.degree, t: f.date, s: salt, k: keyHex });
      const url = `${location.origin}${location.pathname}#/verifier?c=${token}`;      setResult({ url, hash, tx: tx.hash });
      setState({ s: "ok" });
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
    a.download = "attestation-qr.png"; a.click();
  };

  return (
    <div className="grid">
      <section className="panel">
        <h1>Emettre une attestation</h1>
        <p className="lead">Reserve aux comptes disposant du role emetteur. Les informations ne quittent pas votre navigateur : seul leur empreinte est publiee.</p>
        <form onSubmit={submit}>
          <label>Nom complet<input required value={f.name} onChange={set("name")} /></label>
          <label>Filiere<input required value={f.program} onChange={set("program")} /></label>
          <label>Diplome<input required value={f.degree} onChange={set("degree")} /></label>
          <label>Date d'obtention<input required type="date" value={f.date} onChange={set("date")} /></label>
          <label>Document PDF (facultatif, chiffre avant envoi)
            <input type="file" accept="application/pdf" onChange={(e) => setFile(e.target.files[0])} /></label>
          <button disabled={state.s === "busy"}>Emettre l'attestation</button>
        </form>
        {state.s !== "idle" && <p className={`msg ${state.s}`}>{state.m || (state.s === "ok" && !result ? "" : "")}</p>}
      </section>

      <section className="panel">
        {result ? (
          <>
            <h2>Attestation emise</h2>
            <div className="qr"><QRCodeCanvas id="qr" value={result.url} size={220} includeMargin /></div>
            <button onClick={download}>Telecharger le QR code</button>
            <button onClick={() => { setF(empty); setFile(null); setResult(null); setState({ s: "idle" }); }}>
              Nouvelle attestation
            </button>
            <p className="mono">Empreinte : {result.hash}</p>
            <a href={`https://sepolia.etherscan.io/tx/${result.tx}`} target="_blank" rel="noreferrer">Voir la transaction</a>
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
