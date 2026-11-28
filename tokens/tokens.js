/*
 Token explorer: reads live computed values from the document and re-renders
 whenever the scheme, theme or language changes. Clicking a swatch copies its
 `var(--…)` reference.
*/

import { onShell } from "../shared/js/boot.js";

const COLOR_ROLES = [
  "primary", "on-primary", "primary-container", "on-primary-container",
  "secondary", "on-secondary", "secondary-container", "on-secondary-container",
  "tertiary", "on-tertiary", "tertiary-container", "on-tertiary-container",
  "error", "on-error", "error-container", "on-error-container",
  "background", "on-background", "surface", "on-surface",
  "surface-variant", "on-surface-variant",
  "surface-container-lowest", "surface-container-low", "surface-container",
  "surface-container-high", "surface-container-highest",
  "outline", "outline-variant", "inverse-surface", "inverse-on-surface", "inverse-primary",
];

const TONES = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 95, 99];
const TYPE_ROLES = [
  "display-large", "display-medium", "display-small",
  "headline-large", "headline-medium", "headline-small",
  "title-large", "title-medium", "title-small",
  "body-large", "body-medium", "body-small",
  "label-large", "label-medium", "label-small",
];
const SHAPES = ["extra-small", "small", "medium", "large", "extra-large", "full"];
const ELEVATIONS = [0, 1, 2, 3, 4, 5];
const MOTION = [
  ["short2", "100ms", "standard"],
  ["short4", "200ms", "standard"],
  ["medium2", "300ms", "emphasized"],
  ["medium4", "400ms", "emphasized"],
  ["long2", "500ms", "emphasized-decelerate"],
];
const STATE = ["hover", "focus", "pressed", "dragged"];

const cssVar = (name) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();

function readableOn(color) {
  // Pick the text colour by WCAG contrast, not by feel: use the dark ink when
  // it beats 4.5:1 on the swatch, otherwise the light ink. Mid tones (50–60)
  // usually only reach that with the high-contrast ink.
  const m = color.match(/^#([0-9a-f]{6})$/i);
  if (!m) return "";
  const n = parseInt(m[1], 16);
  const channels = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const lum = (rgb) => {
    const [r, g, b] = rgb.map((c) => {
      const v = c / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const bg = lum(channels);
  const ratio = (ink) => {
    const t = lum(ink);
    return (Math.max(bg, t) + 0.05) / (Math.min(bg, t) + 0.05);
  };
  const dark = [0, 0, 0];
  const light = [255, 255, 255];
  return ratio(dark) >= ratio(light) ? "#000" : "#fff";
}

function init(K) {
  const $ = (id) => document.getElementById(id);

  const copy = async (value, label) => {
    if (await K.copyText(value)) K.toast(K.t("tokens.copied", { name: label }));
  };

  const renderColors = () => {
    const host = $("tokens-colors");
    host.replaceChildren(
      ...COLOR_ROLES.map((role) => {
        const name = `--md-sys-color-${role}`;
        const value = cssVar(name);
        const b = document.createElement("button");
        b.type = "button";
        b.className = "md-swatch";
        b.style.background = value;
        b.style.color = readableOn(value);
        b.innerHTML = `<span class="md-swatch__name"></span><span class="md-swatch__value"></span>`;
        b.firstChild.textContent = role;
        b.lastChild.textContent = value;
        b.setAttribute("aria-label", `${role}: ${value}`);
        b.addEventListener("click", () => copy(name, role));
        return b;
      })
    );
  };

  const renderPalette = () => {
    const host = $("tokens-palette");
    host.replaceChildren();
    const families = ["primary", "secondary", "tertiary", "neutral", "neutral-variant"];
    // Per-tone values come from a hidden probe per family.
    for (const family of families) {
      const row = document.createElement("div");
      const label = document.createElement("div");
      label.className = "md-body-small";
      label.textContent = family;
      const ramp = document.createElement("div");
      ramp.className = "md-ramp";
      for (const tone of TONES) {
        const cell = document.createElement("button");
        cell.type = "button";
        cell.className = "md-ramp__tone";
        const value = toneValue(family, tone);
        cell.style.background = value;
        cell.style.color = readableOn(value);
        cell.textContent = String(tone);
        cell.setAttribute("aria-label", `${family} ${tone}: ${value}`);
        cell.addEventListener("click", () => copy(value, `${family} ${tone}`));
        ramp.append(cell);
      }
      row.append(label, ramp);
      host.append(row);
    }
  };

  const renderType = () => {
    const host = $("tokens-type");
    host.replaceChildren(
      ...TYPE_ROLES.map((role) => {
        const row = document.createElement("div");
        row.className = "md-type-row";
        const sample = document.createElement("span");
        sample.className = `md-${role}`;
        sample.textContent = role;
        sample.style.overflow = "hidden";
        sample.style.textOverflow = "ellipsis";
        sample.style.whiteSpace = "nowrap";
        const size = cssVar(`--md-sys-typescale-${role}-size`);
        const lh = cssVar(`--md-sys-typescale-${role}-line-height`);
        const w = cssVar(`--md-sys-typescale-${role}-weight`);
        const meta = document.createElement("span");
        meta.className = "md-type-row__meta";
        meta.textContent = `${size} / ${lh} · ${w}`;
        row.append(sample, meta);
        return row;
      })
    );
  };

  const renderShape = () => {
    const host = $("tokens-shape");
    host.replaceChildren(
      ...SHAPES.map((shape) => {
        const el = document.createElement("div");
        el.className = "md-shape";
        el.style.borderRadius = `var(--md-sys-shape-${shape})`;
        el.textContent = shape.replace("extra-", "x-");
        el.title = `--md-sys-shape-${shape}`;
        return el;
      })
    );
  };

  const renderElevation = () => {
    const host = $("tokens-elevation");
    host.replaceChildren(
      ...ELEVATIONS.map((level) => {
        const el = document.createElement("div");
        el.className = "md-elevation";
        el.style.boxShadow = `var(--md-sys-elevation-level${level})`;
        el.textContent = `level ${level}`;
        return el;
      })
    );
  };

  const renderMotion = () => {
    const host = $("tokens-motion");
    host.replaceChildren(
      ...MOTION.map(([name, dur, ease]) => {
        const row = document.createElement("div");
        row.className = "md-stack";
        row.style.gap = "4px";
        const cap = document.createElement("span");
        cap.className = "md-type-row__meta";
        cap.textContent = `${name} · ${dur} · ${ease}`;
        const demo = document.createElement("div");
        demo.className = "md-motion-demo";
        demo.tabIndex = 0;
        demo.style.setProperty("--demo-dur", dur);
        demo.style.setProperty("--demo-ease", `var(--md-sys-motion-easing-${ease})`);
        row.append(cap, demo);
        return row;
      })
    );
  };

  const renderState = () => {
    const host = $("tokens-state");
    host.replaceChildren(
      ...STATE.map((state) => {
        const op = cssVar(`--md-sys-state-${state}-opacity`) || "0";
        const el = document.createElement("div");
        el.className = "md-state-swatch";
        el.style.setProperty("--layer", op);
        el.textContent = `${state} ${op}`;
        return el;
      })
    );
  };

  const renderAll = () => {
    renderColors();
    renderPalette();
    renderType();
    renderShape();
    renderElevation();
    renderMotion();
    renderState();
  };

  $("tokens-settings").addEventListener("click", () => K.openSettings());
  document.addEventListener("k:lang", renderAll);
  // Scheme changes fire through the settings subscription in the shell.
  K.subscribe(() => renderAll());
  renderAll();
}

/**
 * Tone value for a family/tone pair. The runtime scheme publishes every ramp
 * tone as --md-ref-palette-{family}{tone}; tokens.css (no-JS) does too for
 * primary/secondary/tertiary/neutral.
 */
function toneValue(family, tone) {
  return cssVar(`--md-ref-palette-${family}${tone}`) || "#888888";
}

export function mountExplorer(K) {
  init(K);
}

onShell((K) => {
  if (document.getElementById("tokens-colors")) init(K);
});
