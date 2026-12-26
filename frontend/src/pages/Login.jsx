import { useState } from "react";
import { signIn } from "../lib/contract.js";
import { t } from "../lib/i18n.js";
import Card from "../components/Card.jsx";
import { Link } from "react-router-dom";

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
          ? t("Signature annulee dans MetaMask.")
          : e?.code === "NOT_ISSUER"
            ? `${t("Ce compte n'a pas le role emetteur.")} (${e.address}) ${t("Contactez l'administrateur de l'etablissement.")}`
            : e?.shortMessage || e?.message || t("Connexion impossible.")
      );
    } finally { setBusy(false); }
  }

  return (
    <div className="issue login">
      <Card title={t("Espace etablissement")} note={t("Connexion securisee par signature : aucun mot de passe n'est stocke.")}>
        <p className="lead">
          {t("Acces reserve aux comptes autorises (role emetteur). Connectez votre portefeuille et signez le message de connexion : aucun mot de passe, aucun frais.")}
        </p>
        <button onClick={connect} disabled={busy}>
          {busy ? t("Connexion en cours...") : t("Se connecter avec MetaMask")}
        </button>
        <p className="lead"><Link to="/controle">{t("Verifier une attestation")}</Link></p>
        {noWallet && (
          <p className="lead">{t("Sur telephone, ouvrez ce site dans l'application MetaMask :")} <a href={deepLink}>{t("Ouvrir dans MetaMask")}</a></p>
        )}
        {err && <p className="msg err" role="alert">{err}</p>}
      </Card>
    </div>
  );
}