import { useState } from "react";
import { Navigate, NavLink, Route, Routes, useLocation } from "react-router-dom";
import Issue from "./pages/Issue.jsx";
import Verify from "./pages/Verify.jsx";

export default function App() {
  const { pathname } = useLocation();
  const isVerify = pathname === "/verifier";
  const [resetKey, setResetKey] = useState(0);

  return (
    <>
      <header className="top">
        <span className="brand">Attestia</span>
        {!isVerify && (
          <nav>
            <NavLink to="/" onClick={() => setResetKey((k) => k + 1)}>
              Espace etablissement
            </NavLink>
          </nav>
        )}
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Issue key={resetKey} />} />
          <Route path="/verifier" element={<Verify />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <footer>Reseau Sepolia (test). Aucune donnee personnelle n'est stockee sur la blockchain.</footer>
    </>
  );
}