import { BrowserProvider, JsonRpcProvider, Contract, keccak256, toUtf8Bytes, hexlify, randomBytes, ZeroHash } from "ethers";
import deployment from "./deployment.json";
import { t } from "./i18n.js";


export const ABI = [
  "function issue(bytes32 hash, bytes32 refKey, string cid)",
  "function refStatus(bytes32 refKey) view returns (bool used, bool revoked)",
  "error ReferenceAlreadyUsed()",
  "function revoke(bytes32 hash)",
  "function verify(bytes32 hash) view returns (bool exists, bool revoked, address issuer, uint64 issuedAt, string cid)",
  "function hasRole(bytes32 role, address account) view returns (bool)",
  "function ISSUER_ROLE() view returns (bytes32)",
  "error AlreadyIssued()",
  "error NotFound()",
  "error AlreadyRevoked()",
  "error NotAllowed()",
  "error AccessControlUnauthorizedAccount(address account, bytes32 neededRole)",
  "function issueBatch(bytes32[] hashes, bytes32[] refKeys, string[] cids)",
  "error LengthMismatch()",
  "error EmptyBatch()",
  "error BatchTooLarge()",
  "function revoke(bytes32 hash, string reason)",
  "function replace(bytes32 oldHash, bytes32 newHash, string reason, string cid)",
  "function statusOf(bytes32 hash) view returns (bool exists, bool revoked, bytes32 replacedBy, string reason)",
  "error ReasonRequired()",
  "error ReasonTooLong()",
  "error AlreadyReplaced()",
  "function totalIssued() view returns (uint256)",
  "function totalRevoked() view returns (uint256)",
  "function totalReplaced() view returns (uint256)",
  "function getRoleMemberCount(bytes32 role) view returns (uint256)",
  "function getRoleMember(bytes32 role, uint256 index) view returns (address)",
  "function grantRole(bytes32 role, address account)",
  "function revokeRole(bytes32 role, address account)",
  "event DiplomaIssued(bytes32 indexed hash, address indexed issuer, string cid)",
  "event DiplomaRevoked(bytes32 indexed hash, address indexed by, string reason)",
  "event DiplomaReplaced(bytes32 indexed oldHash, bytes32 indexed newHash, address indexed by, string reason)",
];
const RPC = import.meta.env.VITE_SEPOLIA_RPC || "https://ethereum-sepolia-rpc.publicnode.com";
export const SEPOLIA_ID = 11155111n;

export const readContract = () =>
  new Contract(deployment.address, ABI, new JsonRpcProvider(RPC, 11155111, { staticNetwork: true }));

export async function writeContract() {
  if (!window.ethereum) throw new Error("MetaMask est introuvable. Installez l'extension (ordinateur) ou ouvrez ce site dans l'application MetaMask (telephone).");
  const provider = new BrowserProvider(window.ethereum);
  await provider.send("eth_requestAccounts", []);
  const { chainId } = await provider.getNetwork();
  if (chainId !== SEPOLIA_ID) {
    await provider.send("wallet_switchEthereumChain", [{ chainId: "0xaa36a7" }]);
  }
  const signer = await new BrowserProvider(window.ethereum).getSigner();
  return new Contract(deployment.address, ABI, signer);
  if (!window.ethereum) throw new Error("MetaMask est introuvable. Installez l'extension (ordinateur) ou ouvrez ce site dans l'application MetaMask (telephone).");
}

// Hash = keccak256(donnees canoniques + sel). Le sel reste dans le QR/lien, jamais on-chain.
export const newSalt = () => hexlify(randomBytes(16));

export const canonical = (d) => {
  const base = [d.name, d.program, d.degree, d.date];
  const extra = d.email || d.ref || d.title ? [(d.email || "").toLowerCase(), d.ref, d.title] : [];
  const tail = d.expires ? [d.expires] : [];
  return [...base, ...extra, ...tail].map((s) => (s || "").trim()).join("|");
};
export const computeHash = (d, salt) => keccak256(toUtf8Bytes(canonical(d) + "|" + salt));

// Chiffrement AES-GCM du document avant envoi sur IPFS (la cle va dans le QR)
export async function encryptFile(file) {
  const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, await file.arrayBuffer());
  const raw = new Uint8Array(await crypto.subtle.exportKey("raw", key));
  const blob = new Blob([iv, new Uint8Array(data)]);
  return { blob, keyHex: hexlify(raw) };
}

// Upload IPFS via Pinata (JWT en variable d'environnement, PoC)
export async function uploadIPFS(blob) {
  const jwt = import.meta.env.VITE_PINATA_JWT;
  if (!jwt) return "";
  const fd = new FormData();
  fd.append("file", blob, "diploma.enc");
  const r = await fetch("https://api.pinata.cloud/pinning/pinFileToIPFS", {
    method: "POST", headers: { Authorization: `Bearer ${jwt}` }, body: fd,
  });
  if (!r.ok) throw new Error("Echec de l'envoi sur IPFS");
  return (await r.json()).IpfsHash;
}

// ---- Lien QR chiffre (AES-GCM) ----
const b64u = (u8) => btoa(String.fromCharCode(...u8)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function linkKey() {
  const secret = import.meta.env.VITE_LINK_SECRET || "pds031-attestia";
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return crypto.subtle.importKey("raw", h, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function sealLink(obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await linkKey(), new TextEncoder().encode(JSON.stringify(obj)))
  );
  const out = new Uint8Array(12 + ct.length);
  out.set(iv); out.set(ct, 12);
  return b64u(out);
}

export async function openLink(token) {
  const raw = unb64u(token);
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: raw.slice(0, 12) }, await linkKey(), raw.slice(12));
  return JSON.parse(new TextDecoder().decode(pt));
}

export function readableError(err) {
  if (err?.code === "ACTION_REJECTED") return t("Transaction annulee dans MetaMask.");
  const map = {
    AlreadyIssued: "Cette attestation est deja enregistree.",
    NotFound: "Empreinte inconnue : aucune attestation ne correspond.",
    AlreadyRevoked: "Cette attestation est deja revoquee.",
    NotAllowed: "Ce compte ne peut pas revoquer cette attestation (emetteur d'origine ou admin requis).",
    AccessControlUnauthorizedAccount: "Ce compte n'a pas le role emetteur.",
    ReferenceAlreadyUsed: "Une attestation existe deja pour cette reference d'inscription (generee ou revoquee).",
    EmptyBatch: "Le lot est vide.",
    BatchTooLarge: "Maximum 50 lignes par lot.",
    LengthMismatch: "Les listes du lot sont incoherentes.",
    ReasonRequired: "Motif obligatoire.",
    ReasonTooLong: "Motif manquant ou trop long (200 caracteres maximum).",
    AlreadyReplaced: "Cette attestation a deja ete remplacee.",
  };
  const k = map[err?.revert?.name];
  return k ? t(k) : err?.shortMessage || err?.message || t("Erreur inconnue.");
}

// Cle de reference : empreinte de la reference d'inscription (jamais la reference en clair)
export const refKeyOf = (ref) =>
  keccak256(toUtf8Bytes(ref.trim().toLowerCase() + "|" + (import.meta.env.VITE_REF_PEPPER || "pds031-ref")));

export async function signIn() {
  const signer = await writeSigner();
  const address = await signer.getAddress();
  const c = readContract();
  const [isIssuer, isAdmin] = await Promise.all([
    c.hasRole(await c.ISSUER_ROLE(), address),
    c.hasRole(ZeroHash, address),
  ]);
  if (!isIssuer && !isAdmin) {
    throw Object.assign(new Error("NOT_ISSUER"), { code: "NOT_ISSUER", address });
  }
  const msg =
    `Attestia - connexion a l'espace etablissement\nAdresse : ${address}\n` +
    `Nonce : ${hexlify(randomBytes(8))}\nDate : ${new Date().toISOString()}`;
  await signer.signMessage(msg);
  return { address, role: isAdmin ? "Administrateur" : "Emetteur", at: Date.now() };
}

async function writeSigner() {
  if (!window.ethereum) throw new Error("MetaMask est introuvable. Installez l'extension (ordinateur) ou ouvrez ce site dans l'application MetaMask (telephone).");
  const provider = new BrowserProvider(window.ethereum);
  await provider.send("eth_requestAccounts", []);
  const { chainId } = await provider.getNetwork();
  if (chainId !== SEPOLIA_ID) await provider.send("wallet_switchEthereumChain", [{ chainId: "0xaa36a7" }]);
  return new BrowserProvider(window.ethereum).getSigner();
}

export const INSTITUTION = import.meta.env.VITE_INSTITUTION_NAME || "Attestia";
export const DEPLOY = { address: deployment.address, block: deployment.block || 0 };

const LOGS_URLS = [
  import.meta.env.VITE_LOGS_RPC,
  "https://ethereum-sepolia-rpc.publicnode.com",
  "https://sepolia.gateway.tenderly.co",
  "https://public.1rpc.io/sepolia",
  "https://eth-sepolia.api.onfinality.io/public",
].filter(Boolean);
export { LOGS_URLS };

export const logsContractAt = (url) =>
  new Contract(deployment.address, ABI, new JsonRpcProvider(url, 11155111, { staticNetwork: true }));

// Telecharge le document chiffre depuis IPFS et le dechiffre (cle contenue dans le lien du QR)
export async function fetchDecrypt(cid, keyHex) {
  let buf = null;
  for (const gw of ["https://gateway.pinata.cloud/ipfs/", "https://ipfs.io/ipfs/"]) {
    try {
      const r = await fetch(gw + cid);
      if (r.ok) { buf = new Uint8Array(await r.arrayBuffer()); break; }
    } catch { /* passerelle suivante */ }
  }
  if (!buf) throw new Error("ipfs");
  const key = await crypto.subtle.importKey("raw", getBytes(keyHex), "AES-GCM", false, ["decrypt"]);
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: buf.slice(0, 12) }, key, buf.slice(12));
  return new Blob([pt], { type: "application/pdf" });
}