import { useEffect, useState } from "react";
import { Navigate, NavLink, Route, Routes, useLocation } from "react-router-dom";
import Batch from "./pages/Batch.jsx";
import Issue from "./pages/Issue.jsx";
import Login from "./pages/Login.jsx";
import Verify from "./pages/Verify.jsx";
import { LANGS, getLang, setLang, t } from "./lib/i18n.js";
import History from "./pages/History.jsx";

const KEY = "attestia-session";
const TTL = 30 * 60 * 1000;

function load() {
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY));
    return s && Date.now() - s.at < TTL ? s : null;
  } catch { return null; }
}

export default function App() {
  const { pathname } = useLocation();
  const isVerify = pathname === "/verifier";
  const [session, setSession] = useState(load);
  const [resetKey, setResetKey] = useState(0);
  const [lang, setL] = useState(getLang());

  const change = (l) => { setLang(l); setL(l); };
  const login = (s) => { try { sessionStorage.setItem(KEY, JSON.stringify(s)); } catch {} setSession(s); };
  const logout = () => { try { sessionStorage.removeItem(KEY); } catch {} setSession(null); };

  useEffect(() => {
    if (!session) return;
    const onAccounts = (accs) => {
      if (!accs.length || accs[0].toLowerCase() !== session.address.toLowerCase()) logout();
    };
    window.ethereum?.on?.("accountsChanged", onAccounts);
    const timer = setTimeout(logout, Math.max(0, TTL - (Date.now() - session.at)));
    return () => {
      window.ethereum?.removeListener?.("accountsChanged", onAccounts);
      clearTimeout(timer);
    };
  }, [session]);

  const short = session ? `${session.address.slice(0, 6)}...${session.address.slice(-4)}` : "";

  return (
    <>
      <header className="top">
        <span className="brand">Attestia</span>
        <div className="right">
          {!isVerify && session && (
            <nav>
              <NavLink to="/" onClick={() => setResetKey((k) => k + 1)}>{t("Espace etablissement")}</NavLink>
              <NavLink to="/lot">{t("Emission en lot")}</NavLink>
              <NavLink to="/historique">{t("Historique")}</NavLink>
              <span className="chip" title={session.address}>{t(session.role)} · {short}</span>
              <button className="ghost" onClick={logout}>{t("Deconnexion")}</button>
            </nav>
          )}
          <select className="lang" value={lang} onChange={(e) => change(e.target.value)} aria-label="Langue / Language / اللغة">
            {Object.entries(LANGS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
      </header>
      <main>
        <Routes>
          <Route path="/" element={session ? <Issue key={resetKey} address={session.address} /> : <Login onLogin={login} />} />
          <Route path="/lot" element={session ? <Batch address={session.address} /> : <Navigate to="/" replace />} />
          <Route path="/historique" element={session ? <History address={session.address} /> : <Navigate to="/" replace />} />
          <Route path="/verifier" element={<Verify />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <footer>{t("Reseau Sepolia (test). Aucune donnee personnelle n'est stockee sur la blockchain.")}</footer>
    </>
  );
}