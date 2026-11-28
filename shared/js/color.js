/*
 Dynamic color: build MD3 tonal ramps from a seed colour.
 Uses a compact HCT-like model: hue + chroma from a seed in sRGB, tones in
 CIELAB lightness (≈ L* 0–100, close to Material's tone scale).
 Also exposes contrast helpers used for the WCAG AA check.
*/

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/* ---------------- hex ↔ rgb ---------------- */

export function hexToRgb(hex) {
  const h = hex.replace("#", "");
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

export function rgbToHex([r, g, b]) {
  return "#" + [r, g, b].map((c) => clamp(Math.round(c), 0, 255).toString(16).padStart(2, "0")).join("");
}

/* ---------------- sRGB ↔ linear ↔ xyz ↔ Lab ---------------- */

const srgbToLinear = (c) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};

const linearToSrgb = (v) => {
  const c = v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055;
  return clamp(c * 255, 0, 255);
};

function rgbToXyz([r, g, b]) {
  const R = srgbToLinear(r), G = srgbToLinear(g), B = srgbToLinear(b);
  return [
    R * 0.4124 + G * 0.3576 + B * 0.1805,
    R * 0.2126 + G * 0.7152 + B * 0.0722,
    R * 0.0193 + G * 0.1192 + B * 0.9505,
  ];
}

function xyzToRgb([x, y, z]) {
  const R = x * 3.2406 + y * -1.5372 + z * -0.4986;
  const G = x * -0.9689 + y * 1.8758 + z * 0.0415;
  const B = x * 0.0557 + y * -0.204 + z * 1.057;
  return [linearToSrgb(R), linearToSrgb(G), linearToSrgb(B)];
}

const WHITE = [0.95047, 1, 1.08883];

function labF(t) {
  return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
}

function rgbToLab(rgb) {
  const xyz = rgbToXyz(rgb).map((v, i) => v / WHITE[i]);
  const [fx, fy, fz] = xyz.map(labF);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

function labToRgb([L, a, bb]) {
  const fy = (L + 16) / 116;
  const fx = a / 500 + fy;
  const fz = fy - bb / 200;
  const inv = (t) => (t ** 3 > 0.008856 ? t ** 3 : (t - 16 / 116) / 7.787);
  const xyz = [inv(fx) * WHITE[0], inv(fy), inv(fz) * WHITE[2]];
  return xyzToRgb(xyz);
}

/* ---------------- public helpers ---------------- */

/** Relative luminance (WCAG 2.1). */
export function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map(srgbToLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two colours (1–21). */
export function contrast(a, b) {
  const l1 = luminance(a), l2 = luminance(b);
  const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

/** Produce a colour at a given tone (0–100) preserving hue and scaled chroma. */
function atTone(lab, tone, chromaScale = 1) {
  const [L, a, b] = lab;
  const currentChroma = Math.hypot(a, b) || 1;
  const targetChroma = currentChroma * chromaScale;
  const scale = targetChroma / currentChroma;
  return rgbToHex(labToRgb([tone, a * scale, b * scale]));
}

/**
 * Tonal ramp for a hue family. `tone 40` is the seed tone, lighter tones keep
 * a reduced chroma so the ramp stays natural (Material does the same).
 */
export function ramp(seedHex, { chromaScale = 1, toneMap = {} } = {}) {
  const lab = rgbToLab(hexToRgb(seedHex));
  const tones = [0, 4, 6, 10, 12, 17, 20, 22, 24, 30, 40, 50, 60, 70, 80, 87, 90, 92, 94, 95, 96, 98, 99, 100];
  const out = {};
  for (const t of tones) {
    const s = toneMap[t] ?? chromaScale;
    out[t] = t === 0 ? "#000000" : t === 100 ? "#ffffff" : atTone(lab, t, s);
  }
  return out;
}

/** Keep `fg` readable on `bg`: darken toward tone 10 if contrast < ratio. */
export function ensureContrast(fg, bg, ratio = 4.5) {
  if (contrast(fg, bg) >= ratio) return fg;
  const lab = rgbToLab(hexToRgb(fg));
  const dark = bg ? luminance(bg) > 0.35 : false;
  for (let step = 0; step < 10; step++) {
    const target = dark ? 10 + step * 4 : 90 - step * 4;
    const candidate = atTone(lab, target, 1);
    if (contrast(candidate, bg) >= ratio) return candidate;
  }
  return dark ? "#000000" : "#ffffff";
}

const neutralize = (seed, amount) => {
  const [L, a, b] = rgbToLab(hexToRgb(seed));
  return rgbToHex(labToRgb([L, a * amount, b * amount]));
};

/** Neutral ramp with a hint of the seed hue (Material neutral tones). */
export function neutralRamp(seedHex, amount = 0.05) {
  return ramp(neutralize(seedHex, amount), { toneMap: { 40: 0.02, 50: 0.02, 30: 0.04, 20: 0.03, 10: 0.02 } });
}

/**
 * Build the full scheme (light + dark) from a seed.
 * Returns { light: {...vars}, dark: {...vars}, source }.
 */
export function buildScheme(seedHex) {
  const primary = ramp(seedHex);
  const secondary = ramp(neutralize(seedHex, 0.32), { toneMap: { 40: 0.25 } });
  const tertiarySeed = rotateHue(seedHex, 60);
  const tertiary = ramp(tertiarySeed);
  const neutral = neutralRamp(seedHex, 0.03);
  const neutralVariant = neutralRamp(seedHex, 0.12);

  const pairs = {
    light: {
      primary: [primary[40], "#ffffff", primary[90], primary[10]],
      secondary: [secondary[40], "#ffffff", secondary[90], secondary[10]],
      tertiary: [tertiary[40], "#ffffff", tertiary[90], tertiary[10]],
      error: ["#b3261e", "#ffffff", "#f9dedc", "#410e0b"],
      background: [neutral[99], neutral[10]],
      surface: [neutral[99], neutral[10]],
      surfaceVariant: [neutralVariant[90], neutralVariant[30]],
      surfaceContainer: [neutral[94], neutral[92], neutral[90]],
      outline: [neutralVariant[50], neutralVariant[80]],
      inverseSurface: [neutral[20], neutral[95], neutral[80]],
    },
    dark: {
      primary: [primary[80], primary[20], primary[30], primary[90]],
      secondary: [secondary[80], secondary[20], secondary[30], secondary[90]],
      tertiary: [tertiary[80], tertiary[20], tertiary[30], tertiary[90]],
      error: ["#f2b8b5", "#601410", "#8c1d18", "#f9dedc"],
      background: [neutral[6], neutral[90]],
      surface: [neutral[6], neutral[90]],
      surfaceVariant: [neutralVariant[30], neutralVariant[80]],
      surfaceContainer: [neutral[12], neutral[17], neutral[22]],
      outline: [neutralVariant[60], neutralVariant[30]],
      inverseSurface: [neutral[90], neutral[20], neutral[40]],
    },
  };

  const scheme = {};
  const refs = {};
  for (const [family, rampValues] of Object.entries({ primary, secondary, tertiary, neutral, neutralVariant })) {
    for (const [tone, hex] of Object.entries(rampValues)) {
      refs[`--md-ref-palette-${family}-${tone}`] = hex;
      refs[`--md-ref-palette-${family}${tone}`] = hex;
    }
  }
  for (const [mode, p] of Object.entries(pairs)) {
    const dark = mode === "dark";
    const on = dark ? 20 : 100;
    const onPrimary = p.primary[1];
    const onSecondary = p.secondary[1];
    const onTertiary = p.tertiary[1];
    const container = p.primary[2];
    scheme[mode] = {
      "--md-sys-color-primary": p.primary[0],
      "--md-sys-color-on-primary": onPrimary,
      "--md-sys-color-primary-container": p.primary[2],
      "--md-sys-color-on-primary-container": p.primary[3],
      "--md-sys-color-secondary": p.secondary[0],
      "--md-sys-color-on-secondary": onSecondary,
      "--md-sys-color-secondary-container": p.secondary[2],
      "--md-sys-color-on-secondary-container": p.secondary[3],
      "--md-sys-color-tertiary": p.tertiary[0],
      "--md-sys-color-on-tertiary": onTertiary,
      "--md-sys-color-tertiary-container": p.tertiary[2],
      "--md-sys-color-on-tertiary-container": p.tertiary[3],
      "--md-sys-color-error": p.error[0],
      "--md-sys-color-on-error": p.error[1],
      "--md-sys-color-error-container": p.error[2],
      "--md-sys-color-on-error-container": p.error[3],
      "--md-sys-color-background": p.background[0],
      "--md-sys-color-on-background": p.background[1],
      "--md-sys-color-surface": p.surface[0],
      "--md-sys-color-on-surface": p.surface[1],
      "--md-sys-color-surface-variant": p.surfaceVariant[0],
      "--md-sys-color-on-surface-variant": p.surfaceVariant[1],
      "--md-sys-color-surface-container-lowest": dark ? neutral[4] : neutral[100],
      "--md-sys-color-surface-container-low": p.surfaceContainer[0],
      "--md-sys-color-surface-container": p.surfaceContainer[0],
      "--md-sys-color-surface-container-high": p.surfaceContainer[1],
      "--md-sys-color-surface-container-highest": p.surfaceContainer[2],
      "--md-sys-color-outline": p.outline[0],
      "--md-sys-color-outline-variant": p.outline[1],
      "--md-sys-color-inverse-surface": p.inverseSurface[0],
      "--md-sys-color-inverse-on-surface": p.inverseSurface[1],
      "--md-sys-color-inverse-primary": p.inverseSurface[2],
      "--md-sys-color-shadow": "#000000",
      "--md-sys-color-scrim": "#000000",
      "--md-sys-color-surface-tint": p.primary[0],
      "--md-ref-palette-primary40": primary[40],
      "--md-ref-palette-primary80": primary[80],
      "--md-ref-palette-primary30": primary[30],
      "--md-ref-palette-primary90": primary[90],
    };
    // keep ARIA-critical text pairs AA on their own containers
    const check = (fgVar, bgVar, vars) =>
      (vars[fgVar] = ensureContrast(vars[fgVar], vars[bgVar], 4.5));
    for (const [fg, bg] of [
      ["--md-sys-color-on-primary", "--md-sys-color-primary"],
      ["--md-sys-color-on-secondary", "--md-sys-color-secondary"],
      ["--md-sys-color-on-tertiary", "--md-sys-color-tertiary"],
      ["--md-sys-color-on-primary-container", "--md-sys-color-primary-container"],
      ["--md-sys-color-on-secondary-container", "--md-sys-color-secondary-container"],
      ["--md-sys-color-on-surface", "--md-sys-color-surface"],
      ["--md-sys-color-on-surface-variant", "--md-sys-color-surface"],
    ]) {
      check(fg, bg, scheme[mode]);
    }
    // theme-color meta for the top bar uses the surface role
    scheme[mode].colorScheme = dark ? "dark" : "light";
    void on; void onPrimary; void onSecondary; void onTertiary; void container;
  }

  return { light: scheme.light, dark: scheme.dark, seed: seedHex.toLowerCase(), refs };
}

/** Shift the hue of a colour by `deg` degrees in CIELAB (approximate). */
export function rotateHue(hex, deg) {
  const [r, g, b] = hexToRgb(hex);
  // HSV rotation is stable and cheap enough for a UI, then clamp back to sRGB.
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  const s = max ? d / max : 0, v = max / 255;
  const nh = ((h + deg) % 360 + 360) % 360;
  const c = v * s;
  const x = c * (1 - Math.abs(((nh / 60) % 2) - 1));
  const m = v - c;
  const [rr, gg, bb] =
    nh < 60 ? [c, x, 0] : nh < 120 ? [x, c, 0] : nh < 180 ? [0, c, x] :
    nh < 240 ? [0, x, c] : nh < 300 ? [x, 0, c] : [c, 0, x];
  return rgbToHex([(rr + m) * 255, (gg + m) * 255, (bb + m) * 255]);
}

export const PRESETS = [
  { id: "purple", hex: "#6750A4" },
  { id: "blue", hex: "#00639B" },
  { id: "teal", hex: "#00696E" },
  { id: "green", hex: "#386A20" },
  { id: "orange", hex: "#8B5000" },
  { id: "red", hex: "#B3261E" },
  { id: "pink", hex: "#984061" },
  { id: "indigo", hex: "#4355B9" },
];
