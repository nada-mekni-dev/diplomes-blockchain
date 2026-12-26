import { useEffect, useState } from "react";
import { Navigate, NavLink, Route, Routes, useLocation } from "react-router-dom";
import Batch from "./pages/Batch.jsx";
import History from "./pages/History.jsx";
import Issue from "./pages/Issue.jsx";
import Login from "./pages/Login.jsx";
import Verify from "./pages/Verify.jsx";
import { LANGS, getLang, setLang, t } from "./lib/i18n.js";

const KEY = "attestia-session";
const TTL = 30 * 60 * 1000;

function load() {
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY));
    return s && Date.now() - s.at < TTL ? s : null;
  } catch { return null; }
}

function Logo() {
  return (
    <svg width="30" height="30" viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="60" cy="60" r="56" fill="#22c1d6" stroke="#14213d" strokeWidth="6" />
      <path d="M60 32 22 50l38 18 38-18-38-18Z" fill="#fff" stroke="#14213d" strokeWidth="6" strokeLinejoin="round" />
      <path d="M38 62v14c0 6 10 12 22 12s22-6 22-12V62" fill="none" stroke="#14213d" strokeWidth="6" strokeLinecap="round" />
    </svg>
  );
}

export default function App() {
  const { pathname } = useLocation();
  const isVerify = pathname === "/verifier";
  const [session, setSession] = useState(load);
  const [resetKey, setResetKey] = useState(0);
  const [lang, setL] = useState(getLang());
  const [open, setOpen] = useState(false);

  const change = (l) => { setLang(l); setL(l); };
  const login = (s) => { try { sessionStorage.setItem(KEY, JSON.stringify(s)); } catch {} setSession(s); };
  const logout = () => { try { sessionStorage.removeItem(KEY); } catch {} setSession(null); setOpen(false); };

  useEffect(() => { setOpen(false); }, [pathname]);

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
  const showMenu = !isVerify && !!session;

  return (
    <>
      <header className="top">
        <NavLink to="/" className="brand" aria-label="Attestia">
          <Logo /><span>Attestia</span>
        </NavLink>

        {showMenu && (
          <nav id="main-menu" className={open ? "menu open" : "menu"} aria-label="Navigation">
            <NavLink to="/" end onClick={() => setResetKey((k) => k + 1)}>{t("Espace etablissement")}</NavLink>
            <NavLink to="/lot">{t("Emission en lot")}</NavLink>
            <NavLink to="/historique">{t("Historique")}</NavLink>
            <span className="who" title={session.address}>
              <i aria-hidden="true" />
              {t(session.role)} · <bdi dir="ltr">{short}</bdi>
            </span>
            <button type="button" className="out" onClick={logout}>{t("Deconnexion")}</button>
          </nav>
        )}

        <div className="right">
          <select className="lang" value={lang} onChange={(e) => change(e.target.value)} aria-label="Langue / Language / اللغة">
            {Object.entries(LANGS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          {showMenu && (
            <button
              type="button" className="burger" aria-label="Menu"
              aria-expanded={open} aria-controls="main-menu" onClick={() => setOpen((o) => !o)}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                {open ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
              </svg>
            </button>
          )}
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