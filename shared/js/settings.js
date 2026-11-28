/*
 Single settings store. One localStorage key holding versioned JSON, with
 migrations, validation and an in-memory fallback when storage is unavailable.

 Storage key: "k:settings" (shared with the classic-site banner, see banner.js).
 Shape: { v: 2, theme, seed, lang, version, bannerDismissed, seedIndex, scheme }
*/

const STORAGE_KEY = "k:settings";
const VERSION = 2;

export const DEFAULTS = Object.freeze({
  v: VERSION,
  theme: "system", // "system" | "light" | "dark"
  seed: "#6750A4",
  seedIndex: 0,
  lang: null, // null → derive from navigator.language
  version: null, // "md3" | "classic" | null (unused by ktools)
  bannerDismissed: false,
});

const THEMES = new Set(["system", "light", "dark"]);
const VERSIONS = new Set(["md3", "classic"]);
const HEX = /^#[0-9a-f]{6}$/i;

/** In-memory copy used whenever localStorage throws (private mode, file://, CSP). */
let memory = { ...DEFAULTS };
let storageOk = true;

function readRaw() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    storageOk = false;
    return null;
  }
}

function writeRaw(value) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch {
    storageOk = false;
  }
}

/** Coerce arbitrary input into a valid settings object. */
export function sanitize(input) {
  const src = input && typeof input === "object" ? input : {};
  const out = { ...DEFAULTS };

  if (THEMES.has(src.theme)) out.theme = src.theme;
  if (typeof src.seed === "string" && HEX.test(src.seed)) out.seed = src.seed.toLowerCase();
  if (Number.isInteger(src.seedIndex) && src.seedIndex >= 0) out.seedIndex = src.seedIndex;
  if (src.lang === "ru" || src.lang === "en") out.lang = src.lang;
  if (VERSIONS.has(src.version)) out.version = src.version;
  if (typeof src.bannerDismissed === "boolean") out.bannerDismissed = src.bannerDismissed;

  return out;
}

/** Apply forward migrations from any older shape. */
function migrate(raw) {
  if (!raw || typeof raw !== "object") return { ...DEFAULTS };
  let s = raw;

  // v1 (previous ktools attempt) used separate keys with different names.
  if (!("v" in s)) {
    s = {
      ...s,
      v: 1,
      theme: s.theme === "light" || s.theme === "dark" ? s.theme : "system",
      lang: s.lang === "ru" || s.lang === "en" ? s.lang : (s.locale === "ru" ? "ru" : null),
      seed: typeof s.primary === "string" ? s.primary : undefined,
    };
  }

  if (s.v < 2) {
    s = { ...s, v: 2, seedIndex: Number.isInteger(s.seedIndex) ? s.seedIndex : 0 };
  }

  return s;
}

/** Read the current settings, applying migrations once. */
export function load() {
  const raw = readRaw();
  if (raw === null) {
    // First run: adopt the old ktools keys if present, ignore failures.
    try {
      const legacyTheme = localStorage.getItem("md3-theme");
      const legacyLang = localStorage.getItem("md3-lang");
      if (legacyTheme || legacyLang) {
        memory = sanitize({ theme: legacyTheme || "system", lang: legacyLang || null });
        writeRaw(memory);
        return { ...memory };
      }
    } catch {
      /* ignore */
    }
    return { ...memory };
  }
  const migrated = migrate(raw);
  memory = sanitize(migrated);
  return { ...memory };
}

/** Persist a partial patch and return the resulting full settings. */
export function save(patch) {
  const next = sanitize({ ...load(), ...patch });
  memory = next;
  writeRaw(next);
  for (const fn of listeners) fn({ ...next });
  return { ...next };
}

/** Reset to defaults but keep the chosen site version. */
export function reset({ keepVersion = true } = {}) {
  const current = load();
  const next = sanitize({ ...DEFAULTS, version: keepVersion ? current.version : DEFAULTS.version });
  memory = next;
  writeRaw(next);
  for (const fn of listeners) fn({ ...next });
  return { ...next };
}

/** Subscribe to local changes. Returns an unsubscribe function. */
const listeners = new Set();

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Cross-tab sync: re-read on `storage` for our key. */
export function watchOtherTabs() {
  window.addEventListener("storage", (e) => {
    if (e.key !== STORAGE_KEY) return;
    const migrated = migrate(e.newValue ? JSON.parse(e.newValue) : null);
    memory = sanitize(migrated);
    for (const fn of listeners) fn({ ...memory });
  });
}

export function storageAvailable() {
  return storageOk;
}

export { STORAGE_KEY };
