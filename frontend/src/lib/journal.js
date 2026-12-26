const key = (addr) => `attestia-journal:${addr.toLowerCase()}`;

export function loadJournal(addr) {
  try { return JSON.parse(localStorage.getItem(key(addr))) || []; } catch { return []; }
}

export function addJournal(addr, entries) {
  try {
    const list = loadJournal(addr);
    const known = new Set(list.map((e) => e.hash));
    const fresh = entries.filter((e) => !known.has(e.hash));
    localStorage.setItem(key(addr), JSON.stringify([...fresh, ...list]));
  } catch { /* stockage indisponible : l'historique reste facultatif */ }
}

export function clearJournal(addr) {
  try { localStorage.removeItem(key(addr)); } catch { /* ignore */ }
}