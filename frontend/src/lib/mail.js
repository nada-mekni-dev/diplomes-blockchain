import emailjs from "@emailjs/browser";

// Au moins un point dans le domaine et une extension d'au moins 2 lettres
export const isEmail = (e) => /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[A-Za-z]{2,}$/.test((e || "").trim());

export async function sendQrMail({ to, name, link }) {
  const { VITE_EMAILJS_SERVICE: service, VITE_EMAILJS_TEMPLATE: template, VITE_EMAILJS_KEY: key } = import.meta.env;
  if (!service || !template || !key) throw new Error("Service e-mail non configure.");
  const qr = "https://api.qrserver.com/v1/create-qr-code/?size=300x300&margin=10&data=" + encodeURIComponent(link);
  await emailjs.send(service, template, { to_email: to.trim(), to_name: name, link, qr_image: qr }, { publicKey: key });
}

const DOMAINS = ["gmail.com", "yahoo.com", "yahoo.fr", "outlook.com", "hotmail.com", "hotmail.fr", "live.com", "icloud.com"];

function lev(a, b) {
  const m = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) m[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return m[a.length][b.length];
}

// Ex. "nada@gmial.com" -> "nada@gmail.com"
export function suggestDomain(email) {
  const [user, domain = ""] = (email || "").trim().toLowerCase().split("@");
  if (!user || !domain || DOMAINS.includes(domain)) return null;
  const best = DOMAINS.find((d) => lev(domain, d) <= 2);
  return best ? `${user}@${best}` : null;
}

export async function sendRevokeMail({ to, name, ref, reason }) {
  const { VITE_EMAILJS_SERVICE: service, VITE_EMAILJS_TEMPLATE_REVOKE: template, VITE_EMAILJS_KEY: key } = import.meta.env;
  if (!service || !template || !key) throw new Error("Modele e-mail de revocation non configure.");
  await emailjs.send(service, template, { to_email: to.trim(), to_name: name, ref, reason }, { publicKey: key });
}