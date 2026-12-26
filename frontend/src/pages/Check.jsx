import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { t } from "../lib/i18n.js";
import Card from "../components/Card.jsx";

const extract = (s) =>
  (s.match(/[?&]c=([A-Za-z0-9_-]{20,})/) || [])[1] || (/^[A-Za-z0-9_-]{40,}$/.test(s.trim()) ? s.trim() : null);

export default function Check() {
  const nav = useNavigate();
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const [cam, setCam] = useState(false);
  const video = useRef(null);

  const go = (s) => {
    const c = extract(s);
    if (!c) { setErr(t("Lien ou jeton invalide.")); return; }
    nav(`/verifier?c=${c}`);
  };

  useEffect(() => {
    if (!cam) return;
    let stop = false, stream;
    (async () => {
      try {
        const jsQR = (await import("jsqr")).default;
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        const v = video.current;
        v.srcObject = stream;
        await v.play();
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        const tick = () => {
          if (stop) return;
          if (v.videoWidth) {
            canvas.width = v.videoWidth; canvas.height = v.videoHeight;
            ctx.drawImage(v, 0, 0);
            const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(img.data, img.width, img.height);
            if (code?.data && extract(code.data)) { go(code.data); return; }
          }
          requestAnimationFrame(tick);
        };
        tick();
      } catch {
        setErr(t("Camera indisponible ou acces refuse."));
        setCam(false);
      }
    })();
    return () => { stop = true; stream?.getTracks().forEach((x) => x.stop()); };
  }, [cam]);

  return (
    <div className="issue login">
      <Card title={t("Verifier une attestation")} note={t("La verification est publique : aucun compte ni portefeuille n'est necessaire.")}>
        <label>{t("Collez le lien de l'attestation (ou le contenu du QR code).")}
          <input dir="ltr" value={text} onChange={(e) => { setText(e.target.value); setErr(""); }} placeholder="https://..." />
        </label>
        <button type="button" disabled={!text.trim()} onClick={() => go(text)}>{t("Verifier")}</button>
        <button type="button" className="secondary" onClick={() => { setErr(""); setCam((c) => !c); }}>
          {cam ? t("Arreter la camera") : t("Scanner avec la camera")}
        </button>
        {cam && (
          <>
            <video ref={video} className="scanner" muted playsInline />
            <p className="lead">{t("Visez le QR code de l'attestation.")}</p>
          </>
        )}
        {err && <p className="msg err" role="alert">{err}</p>}
        <p className="lead"><Link to="/">{t("Espace etablissement")}</Link></p>
      </Card>
    </div>
  );
}