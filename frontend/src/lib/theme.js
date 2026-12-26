const KEY = "theme";

export function getTheme() {
  try {
    const s = localStorage.getItem(KEY);
    if (s === "light" || s === "dark") return s;
  } catch { /* stockage indisponible */ }
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function setTheme(th) {
  try { localStorage.setItem(KEY, th); } catch { /* ignore */ }
  document.documentElement.dataset.theme = th;
  document.documentElement.style.colorScheme = th;
}