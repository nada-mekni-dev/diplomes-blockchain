import { useEffect, useState } from "react";
import { Navigate, NavLink, Route, Routes, useLocation } from "react-router-dom";
import Issue from "./pages/Issue.jsx";
import Login from "./pages/Login.jsx";
import Verify from "./pages/Verify.jsx";

const KEY = "attestia-session";
const TTL = 30 * 60 * 1000; // session de 30 minutes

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

  const login = (s) => {
    try { sessionStorage.setItem(KEY, JSON.stringify(s)); } catch {}
    setSession(s);
  };
  const logout = () => {
    try { sessionStorage.removeItem(KEY); } catch {}
    setSession(null);
  };

  // Deconnexion automatique : changement de compte MetaMask ou fin de session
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
        {!isVerify && session && (
          <nav>
            <NavLink to="/" onClick={() => setResetKey((k) => k + 1)}>Espace etablissement</NavLink>
            <span className="chip" title={session.address}>{session.role} · {short}</span>
            <button className="ghost" onClick={logout}>Deconnexion</button>
          </nav>
        )}
      </header>
      <main>
        <Routes>
          <Route path="/" element={session ? <Issue key={resetKey} /> : <Login onLogin={login} />} />
          <Route path="/verifier" element={<Verify />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <footer>Reseau Sepolia (test). Aucune donnee personnelle n'est stockee sur la blockchain.</footer>
    </>
  );
}