/*
 i18n runtime.
 - Dictionaries live in shared/i18n/{en,ru}.json (fetched once, cached).
 - Elements declare keys with data-i18n; attributes with data-i18n-attr="attr:key,attr2:key2".
 - Locale order: saved setting → navigator.language → en.
 - Missing keys fall back to English, then to the key name (visible, never blank).
*/

import { SHARED_JS } from "./paths.js";

export const SUPPORTED = ["en", "ru"];
const I18N_DIR = new URL("../i18n/", SHARED_JS);

const cache = new Map();
let dict = {};
let fallback = {};
let lang = "en";
const listeners = new Set();

async function loadDict(code) {
  if (cache.has(code)) return cache.get(code);
  const res = await fetch(new URL(`${code}.json`, I18N_DIR), { cache: "force-cache" });
  if (!res.ok) throw new Error(`i18n ${code} ${res.status}`);
  const json = await res.json();
  cache.set(code, json);
  return json;
}

/** Pick a locale from a setting or the browser. */
export function resolveLang(saved) {
  if (SUPPORTED.includes(saved)) return saved;
  const nav = (navigator.languages?.[0] || navigator.language || "en").toLowerCase();
  const short = nav.split("-")[0];
  return SUPPORTED.includes(short) ? short : "en";
}

export function t(key, vars) {
  const value = dict[key] ?? fallback[key] ?? key;
  if (!vars) return value;
  return value.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`));
}

/** Apply the current dictionary to a subtree (default: document). */
export function apply(root = document) {
  for (const el of root.querySelectorAll("[data-i18n]")) {
    const key = el.getAttribute("data-i18n");
    el.textContent = t(key);
  }
  for (const el of root.querySelectorAll("[data-i18n-attr]")) {
    for (const pair of el.getAttribute("data-i18n-attr").split(",")) {
      const [attr, key] = pair.split(":").map((s) => s.trim());
      if (attr && key) el.setAttribute(attr, t(key));
    }
  }
  for (const el of root.querySelectorAll("[data-i18n-html]")) {
    el.innerHTML = t(el.getAttribute("data-i18n-html"));
  }
}

/** Update <html lang>, <title> and the document description. */
function applyDocumentMeta() {
  document.documentElement.lang = lang;
  const titleKey = document.documentElement.dataset.titleKey;
  if (titleKey) document.title = t(titleKey);
  const descKey = document.documentElement.dataset.descKey;
  const meta = document.querySelector('meta[name="description"]');
  if (descKey && meta) meta.content = t(descKey);
  for (const link of document.querySelectorAll("link[rel='alternate'][hreflang]")) {
    link.setAttribute("aria-current", link.getAttribute("hreflang") === lang ? "true" : "false");
  }
}

export function getLang() {
  return lang;
}

export async function setLang(next, { persist } = {}) {
  const code = SUPPORTED.includes(next) ? next : "en";
  if (!fallback || Object.keys(fallback).length === 0) {
    [fallback] = await Promise.all([loadDict("en")]);
  }
  dict = code === "en" ? fallback : await loadDict(code);
  lang = code;
  document.documentElement.dir = "ltr";
  applyDocumentMeta();
  apply();
  if (persist) persist(code);
  for (const fn of listeners) fn(code);
  return code;
}

export function onLangChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Boot with a saved locale; safe to call before the shell renders. */
export async function initI18n(savedLang, persist) {
  const code = resolveLang(savedLang);
  await setLang(code, { persist: persist && savedLang !== code ? persist : undefined });
  return code;
}
