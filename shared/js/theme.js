/*
 Theme runtime: turns the saved theme + seed into CSS custom properties.

 - Applies an inline <style id="md3-scheme"> so the whole document (including the
   no-JS fallback look before JS runs) uses the generated ramps.
 - Updates <meta name="theme-color"> to the active surface role.
 - Listens to prefers-color-scheme so "system" follows the OS live.
*/

import { buildScheme, PRESETS } from "./color.js";
import { load, save, subscribe } from "./settings.js";

const STYLE_ID = "md3-scheme";
const metaQuery = "(prefers-color-scheme: dark)";
const media = typeof matchMedia === "function" ? matchMedia(metaQuery) : null;

function schemeStyle(scheme) {
  const decls = (vars) =>
    Object.entries(vars)
      .filter(([k]) => k.startsWith("--"))
      .map(([k, v]) => `${k}:${v};`)
      .join("");
  return `:root{${decls(scheme.light)}}` +
    `:root[data-theme="dark"]{${decls(scheme.dark)}}` +
    `:root{${decls(scheme.refs || {})}}` +
    `:root[data-theme="light"]{color-scheme:light}` +
    `:root[data-theme="dark"]{color-scheme:dark}`;
}

function ensureStyle() {
  let el = document.getElementById(STYLE_ID);
  if (!el) {
    el = document.createElement("style");
    el.id = STYLE_ID;
    document.head.append(el);
  }
  return el;
}

/** The mode that is actually painted: "light" or "dark". */
export function resolvedMode(theme = load().theme) {
  if (theme === "light" || theme === "dark") return theme;
  return media?.matches ? "dark" : "light";
}

function updateMeta(scheme, mode) {
  const colour = scheme[mode]["--md-sys-color-surface"];

  // The unscoped tag is what browsers read; media-scoped ones are optional.
  let meta = document.querySelector('meta[name="theme-color"]:not([media])');
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "theme-color";
    document.head.append(meta);
  }
  meta.content = colour;

  document.querySelectorAll('meta[name="theme-color"][media]').forEach((m) => {
    const isDark = /dark/.test(m.getAttribute("media") || "");
    m.content = scheme[isDark ? "dark" : "light"]["--md-sys-color-surface"];
  });
}

let current = null;

/** Apply (and cache) the scheme for the given settings. */
export function applyScheme(settings = load()) {
  const mode = resolvedMode(settings.theme);
  current = buildScheme(settings.seed);
  ensureStyle().textContent = schemeStyle(current);
  document.documentElement.dataset.theme = mode;
  updateMeta(current, mode);
  return { scheme: current, mode };
}

/** Persist a theme/seed patch and repaint. */
export function setTheme(patch) {
  const next = save(patch);
  applyScheme(next);
  return next;
}

/** Seed hex for a preset id, or null. */
export function presetHex(id) {
  return PRESETS.find((p) => p.id === id)?.hex ?? null;
}

/** Boot: honest no-flash means the placeholder inline script already set
 *  data-theme; here we just install the generated scheme and listeners. */
export function initTheme() {
  applyScheme();
  subscribe((s) => applyScheme(s));
  media?.addEventListener?.("change", () => {
    if (load().theme === "system") applyScheme();
  });
  return current;
}

export function currentScheme() {
  return current;
}
