import { useState } from "react";
import { signIn } from "../lib/contract.js";

export default function Login({ onLogin }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const isMobile = /Android|iPhone|iPad/i.test(navigator.userAgent);
  const noWallet = isMobile && !window.ethereum;
  const deepLink = "https://metamask.app.link/dapp/" + location.host + location.pathname;

  async function connect() {
    setErr(""); setBusy(true);
    try {
      onLogin(await signIn());
    } catch (e) {
      setErr(
        e?.code === "ACTION_REJECTED" || e?.code === 4001
          ? "Signature annulee dans MetaMask."
          : e?.code === "NOT_ISSUER"
            ? e.message + " Contactez l'administrateur de l'etablissement."
            : e?.shortMessage || e?.message || "Connexion impossible."
      );
    } finally { setBusy(false); }
  }

  return (
    <section className="panel narrow">
      <h1>Espace etablissement</h1>
      <p className="lead">
        Acces reserve aux comptes autorises (role emetteur). Connectez votre portefeuille et signez
        le message de connexion : aucun mot de passe, aucun frais.
      </p>
      <button onClick={connect} disabled={busy}>
        {busy ? "Connexion en cours..." : "Se connecter avec MetaMask"}
      </button>
      {noWallet && (
        <p className="lead">
          Sur telephone, ouvrez ce site dans l'application MetaMask :{" "}
          <a href={deepLink}>Ouvrir dans MetaMask</a>
        </p>
      )}
      {err && <p className="msg err" role="alert">{err}</p>}
    </section>
  );
}