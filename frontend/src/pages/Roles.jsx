import { useCallback, useEffect, useState } from "react";
import { ZeroHash, getAddress, isAddress } from "ethers";
import { readContract, writeContract, readableError } from "../lib/contract.js";
import { t } from "../lib/i18n.js";
import Card from "../components/Card.jsx";

async function members(c, role) {
  const n = Number(await c.getRoleMemberCount(role));
  return Promise.all(Array.from({ length: n }, (_, i) => c.getRoleMember(role, i)));
}

export default function Roles({ address, role }) {
  const isAdmin = role === "Administrateur";
  const [issuers, setIssuers] = useState(null);
  const [admins, setAdmins] = useState([]);
  const [addr, setAddr] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const load = useCallback(async () => {
    try {
      const c = readContract();
      const [i, a] = await Promise.all([members(c, await c.ISSUER_ROLE()), members(c, ZeroHash)]);
      setIssuers(i); setAdmins(a);
    } catch (e) { console.error(e); setIssuers([]); setMsg({ s: "err", m: t("Impossible de joindre le reseau Sepolia. Reessayez.") }); }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function act(kind, account) {
    setBusy(true); setMsg(null);
    try {
      const c = await writeContract();
      const r = await c.ISSUER_ROLE();
      await (await (kind === "grant" ? c.grantRole(r, account) : c.revokeRole(r, account))).wait();
      setMsg({ s: "ok", m: t(kind === "grant" ? "Role accorde." : "Role retire.") });
      setAddr(""); setConfirm("");
      await load();
    } catch (err) { setMsg({ s: "err", m: readableError(err) }); }
    finally { setBusy(false); }
  }

  function add(e) {
    e.preventDefault();
    if (!isAddress(addr.trim())) return setMsg({ s: "err", m: t("Adresse invalide.") });
    act("grant", getAddress(addr.trim()));
  }

  const same = (a, b) => a.toLowerCase() === b.toLowerCase();

  return (
    <div className="issue">
      <Card title={t("Gestion des roles")} note={t("Seuls les comptes emetteurs peuvent creer des attestations.")}>
        {!isAdmin && <p className="msg err">{t("Seul un administrateur peut modifier les roles.")}</p>}
        {msg && <p className={`msg ${msg.s}`} role="alert">{msg.m}</p>}

        <h2>{t("Emetteurs autorises")}</h2>
        {issuers === null ? <p className="lead">{t("Chargement...")}</p> : (
          <div className="table-wrap">
            <table>
              <tbody>
                {issuers.map((a) => (
                  <tr key={a}>
                    <td className="hash">{a}{same(a, address) && <small className="why"> ({t("vous")})</small>}</td>
                    <td>
                      {isAdmin && (confirm === a ? (
                        <>
                          {same(a, address) && <small className="why">{t("Vous retirez votre propre acces emetteur.")}</small>}
                          <button type="button" className="danger small" disabled={busy} onClick={() => act("revoke", a)}>{t("Confirmer")}</button>{" "}
                          <button type="button" className="secondary small" onClick={() => setConfirm("")}>{t("Annuler")}</button>
                        </>
                      ) : (
                        <button type="button" className="danger small" onClick={() => setConfirm(a)}>{t("Retirer")}</button>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {isAdmin && (
          <form onSubmit={add}>
            <h2>{t("Ajouter un emetteur")}</h2>
            <label>{t("Adresse du compte (0x...)")}
              <input dir="ltr" value={addr} onChange={(e) => setAddr(e.target.value)} placeholder="0x..." />
            </label>
            <button disabled={!addr.trim() || busy}>{t("Ajouter")}</button>
          </form>
        )}

        <h2>{t("Administrateurs")}</h2>
        <div className="table-wrap">
          <table><tbody>{admins.map((a) => <tr key={a}><td className="hash">{a}</td></tr>)}</tbody></table>
        </div>
      </Card>
    </div>
  );
}