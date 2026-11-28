/*
 The page shell.

 Every page ends with:
   <script type="module" src="<depth>/shared/js/shell.js"></script>
 and carries <body data-page="pgen"> plus data-title-key / data-desc-key on <html>.

 shell.js:
   1. loads settings, applies the scheme (theme.js) and the locale (i18n.js)
   2. inserts the navigation, top app bar, footer and settings dialog
   3. exposes window.K for page scripts (t(), toast(), copyText(), scheme())
*/

import { SITE_ROOT, currentPageKey } from "./paths.js";
import { load, save, reset, subscribe, watchOtherTabs, storageAvailable } from "./settings.js";
import { initTheme, applyScheme, setTheme, resolvedMode } from "./theme.js";
import { initI18n, setLang, t, apply, getLang, onLangChange } from "./i18n.js";
import { PRESETS } from "./color.js";
import { icon, toast, copyText, bindDialog, esc } from "./ui.js";

const NAV_PAGES = [
  { id: "home", path: "", icon: "i-home", label: "nav.home" },
  { id: "about", path: "about/", icon: "i-info", label: "nav.about" },
  { id: "projects", path: "projects/", icon: "i-apps", label: "nav.projects" },
  { id: "contact", path: "contact/", icon: "i-mail", label: "nav.contact" },
  { id: "pgen", path: "pgen/", icon: "i-key", label: "nav.pgen" },
  { id: "uuid", path: "uuid/", icon: "i-tag", label: "nav.uuid" },
  { id: "base64", path: "base64/", icon: "i-code", label: "nav.base64" },
  { id: "binclock", path: "binclock/", icon: "i-clock", label: "nav.clock" },
  { id: "hello", path: "hello/", icon: "i-wave", label: "nav.hello" },
  { id: "settings", path: "settings/", icon: "i-settings", label: "nav.settings" },
];

const page = document.body.dataset.page || "home";

const current = () => NAV_PAGES.find((p) => p.id === page) || NAV_PAGES[0];

/* ------------------------------------------------------------------ */
/* markup                                                              */
/* ------------------------------------------------------------------ */

function urlFor(path) {
  return new URL(path, SITE_ROOT).href;
}

function navMarkup() {
  const items = NAV_PAGES.map((p) => {
    const active = p.id === page;
    return `<li><a class="md-nav-item" href="${urlFor(p.path)}"
        data-kind="${p.id}" data-i18n-attr="data-short:${p.label},aria-label:${p.label}"
        ${active ? 'aria-current="page"' : ""}>
        ${icon(p.icon, "md-nav-item__icon")}
        <span class="md-nav-item__label" data-i18n="${p.label}"></span>
      </a></li>`;
  }).join("");

  return `<nav class="md-nav" id="md-nav" aria-labelledby="md-nav-label">
    <p class="md-visually-hidden" id="md-nav-label" data-i18n="nav.mainNav"></p>
    <div class="md-nav__drawer-head">
      <a class="md-nav__logo" href="${urlFor("")}" aria-label="ktools">kt</a>
      <div class="md-nav__drawer-title">
        <div class="md-title-medium">ktools</div>
        <div class="md-body-small" data-i18n="app.tagline"></div>
      </div>
    </div>
    <ul class="md-nav__list">${items}</ul>
  </nav>`;
}

function appBarMarkup() {
  const back = page !== "home";
  return `<header class="md-top-app-bar">
    ${back ? `<a class="md-icon-button md-top-app-bar__back" href="${urlFor("")}"
         data-i18n-attr="aria-label:nav.back">${icon("i-arrow-back", "md-icon-button__icon")}</a>` : ""}
    <div class="md-top-app-bar__title" data-i18n="${current().label}" data-title-role="bar"></div>
    <div class="md-top-app-bar__actions">
      <div class="md-anchor" id="md-theme-anchor">
        <button type="button" class="md-icon-button" id="md-theme-toggle"
          aria-haspopup="menu" aria-expanded="false" aria-controls="md-theme-menu"
          data-i18n-attr="aria-label:shell.theme" data-tip="shell.theme">${icon("i-dark", "md-icon-button__icon")}</button>
        <div class="md-menu" id="md-theme-menu" role="menu" hidden
          data-i18n-attr="aria-label:shell.theme">
          ${["system", "light", "dark"].map((id) => `
            <button type="button" class="md-menu__item" role="menuitemradio" data-menu-theme="${id}"
              aria-checked="false"><span data-i18n="shell.theme.${id}"></span>
              ${icon("i-check", "md-menu__item-icon md-menu__item-check")}</button>`).join("")}
        </div>
      </div>
      <button type="button" class="md-icon-button" id="md-open-settings"
        data-i18n-attr="aria-label:settings.title" data-tip="settings.title">${icon("i-settings", "md-icon-button__icon")}</button>
    </div>
  </header>`;
}

function footerMarkup() {
  return `<footer class="md-footer">
    <div class="md-container md-footer__row">
      <span data-i18n="footer.version"></span>
      <button type="button" class="md-button md-button--text" id="md-back-classic"
        data-i18n="settings.backToClassic"></button>
      <a href="https://github.com/sdwrmxx/k" rel="noopener noreferrer" target="_blank"
        data-i18n="footer.source"></a>
      <span style="margin-inline-start:auto" aria-hidden="true">k · ktools</span>
    </div>
  </footer>`;
}

function settingsMarkup() {
  const themes = ["system", "light", "dark"].map((id) => `
    <label class="md-segment">
      <input type="radio" name="md-theme" value="${id}" class="md-visually-hidden">
      <span data-i18n="shell.theme.${id}"></span>
    </label>`).join("");

  const seeds = PRESETS.map((p, i) => `
    <button type="button" class="md-seed" data-seed="${p.hex}" data-index="${i}"
      style="--seed:${p.hex}" data-i18n-attr="aria-label:settings.preset.${p.id}"
      aria-pressed="false"></button>`).join("");

  return `<dialog class="md-dialog" id="md-settings-dialog" aria-labelledby="md-settings-title">
    <h2 class="md-dialog__title" id="md-settings-title" data-i18n="settings.title"></h2>

    <section class="md-settings__group">
      <h3 class="md-settings__heading" data-i18n="settings.theme"></h3>
      <div class="md-segment-group" role="radiogroup" data-i18n-attr="aria-label:settings.theme">
        ${themes}
      </div>
      <div class="md-inline" style="gap:8px">
        <span class="md-body-small" data-i18n="settings.accentCurrent"
          style="color:var(--md-sys-color-on-surface-variant)"></span>
        <span class="md-accent-chip" id="md-accent-chip" aria-hidden="true"></span>
        <code class="md-body-small md-mono" id="md-accent-hex"></code>
      </div>
    </section>

    <section class="md-settings__group">
      <h3 class="md-settings__heading" data-i18n="settings.seed"></h3>
      <div class="md-seed-row">${seeds}</div>
      <label class="md-field md-settings__custom">
        <span class="md-field__label" data-i18n="settings.seedCustom"></span>
        <input type="color" class="md-field__input md-field__input--color" id="md-seed-input" value="#6750a4">
      </label>
    </section>

    <section class="md-settings__group">
      <h3 class="md-settings__heading" data-i18n="settings.language"></h3>
      <label class="md-field">
        <span class="md-field__label" data-i18n="settings.langHint"></span>
        <select class="md-select" id="md-lang-select">
          <option value="en">English</option>
          <option value="ru">Русский</option>
        </select>
      </label>
    </section>

    <section class="md-settings__group">
      <h3 class="md-settings__heading" data-i18n="settings.version"></h3>
      <button type="button" class="md-button md-button--outlined" id="md-dialog-classic"
        data-i18n="settings.backToClassic"></button>
    </section>

    <section class="md-settings__group">
      <h3 class="md-settings__heading" data-i18n="settings.data"></h3>
      <div class="md-chip-row">
        <button type="button" class="md-button md-button--text" id="md-export" data-i18n="settings.export"></button>
        <label class="md-button md-button--text" style="cursor:pointer">
          <span data-i18n="settings.import"></span>
          <input type="file" accept="application/json,.json" class="md-visually-hidden" id="md-import">
        </label>
        <button type="button" class="md-button md-button--text" id="md-reset" data-i18n="settings.reset"></button>
      </div>
      <p class="md-body-small" id="md-storage-note" hidden data-i18n="settings.storageOff"></p>
    </section>

    <div class="md-dialog__actions">
      <button type="button" class="md-button md-button--filled" id="md-settings-close"
        data-i18n="settings.close"></button>
    </div>
  </dialog>`;
}

/* ------------------------------------------------------------------ */
/* behaviour                                                           */
/* ------------------------------------------------------------------ */

let dialogApi = null;

function openSettings() {
  if (!document.getElementById("md-settings-dialog")) return;
  syncSettingsUI();
  dialogApi.open();
}

function syncSettingsUI() {
  const s = load();
  document.querySelectorAll('input[name="md-theme"]').forEach((r) => {
    r.checked = r.value === s.theme;
    r.closest(".md-segment")?.setAttribute("aria-checked", String(r.checked));
  });
  const seedInput = document.getElementById("md-seed-input");
  if (seedInput) seedInput.value = s.seed;
  const chip = document.getElementById("md-accent-chip");
  if (chip) chip.style.background = s.seed;
  const hex = document.getElementById("md-accent-hex");
  if (hex) hex.textContent = s.seed;
  document.querySelectorAll(".md-seed").forEach((b) => {
    const on = b.dataset.seed.toLowerCase() === s.seed;
    b.setAttribute("aria-pressed", String(on));
  });
  const lang = document.getElementById("md-lang-select");
  if (lang) lang.value = getLang();
  const note = document.getElementById("md-storage-note");
  if (note) note.hidden = storageAvailable();
}

function updateThemeToggle() {
  const btn = document.getElementById("md-theme-toggle");
  if (!btn) return;
  const mode = resolvedMode();
  const saved = load().theme;
  const name = { system: "i-auto", light: "i-light", dark: "i-dark" }[saved] || "i-auto";
  btn.innerHTML = icon(name, "md-icon-button__icon");
  btn.setAttribute("aria-pressed", String(saved === "dark"));
  btn.dataset.state = saved;
  document.querySelectorAll("[data-menu-theme]").forEach((item) => {
    item.setAttribute("aria-checked", String(item.dataset.menuTheme === saved));
  });
  void mode;
}

function goClassic() {
  // The classic site is a separate repository (sdwrmxx/k), published next to
  // this one on GitHub Pages, so the link is root-absolute by design.
  const key = currentPageKey();
  const path = key === "" || key === "404.html" ? "home/" : key;
  location.href = `/k/${path}`;
}

function wireSettings() {
  const dialog = document.getElementById("md-settings-dialog");
  dialogApi = bindDialog(dialog);

  document.getElementById("md-open-settings")?.addEventListener("click", openSettings);
  document.getElementById("md-settings-close")?.addEventListener("click", () => dialog.close());

  dialog.querySelectorAll('input[name="md-theme"]').forEach((r) => {
    r.addEventListener("change", () => {
      if (!r.checked) return;
      setTheme({ theme: r.value });
      syncSettingsUI();
      updateThemeToggle();
    });
  });

  dialog.querySelectorAll(".md-seed").forEach((b) => {
    b.addEventListener("click", () => {
      setTheme({ seed: b.dataset.seed, seedIndex: Number(b.dataset.index) });
      syncSettingsUI();
    });
  });

  const seedInput = document.getElementById("md-seed-input");
  seedInput?.addEventListener("input", () => {
    setTheme({ seed: seedInput.value, seedIndex: -1 });
    document.querySelectorAll(".md-seed").forEach((b) => b.setAttribute("aria-pressed", "false"));
  });

  const langSelect = document.getElementById("md-lang-select");
  langSelect?.addEventListener("change", async () => {
    await setLang(langSelect.value, { persist: (code) => save({ lang: code }) });
    relabel();
    syncSettingsUI();
  });

  document.getElementById("md-dialog-classic")?.addEventListener("click", goClassic);
  document.getElementById("md-back-classic")?.addEventListener("click", goClassic);

  document.getElementById("md-export")?.addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(load(), null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "k-settings.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast(t("settings.exported"));
  });

  document.getElementById("md-import")?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      const next = save(data);
      applyScheme(next);
      await setLang(next.lang || getLang(), {});
      relabel();
      syncSettingsUI();
      toast(t("settings.imported", { n: Object.keys(data).length }));
    } catch {
      toast(t("settings.importFailed"));
    } finally {
      e.target.value = "";
    }
  });

  document.getElementById("md-reset")?.addEventListener("click", async () => {
    const next = reset({ keepVersion: true });
    applyScheme(next);
    save({ lang: null });
    const code = await initI18n(null, null);
    void code;
    relabel();
    syncSettingsUI();
    toast(t("settings.resetDone"));
  });

  const toggle = document.getElementById("md-theme-toggle");
  const menu = document.getElementById("md-theme-menu");
  const setMenu = (open) => {
    menu.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    if (open) (menu.querySelector('[aria-checked="true"]') || menu.firstElementChild)?.focus();
  };
  toggle?.addEventListener("click", (e) => {
    e.stopPropagation();
    setMenu(menu.hidden);
  });
  menu?.querySelectorAll("[data-menu-theme]").forEach((item) => {
    item.addEventListener("click", () => {
      setTheme({ theme: item.dataset.menuTheme });
      updateThemeToggle();
      syncSettingsUI();
      setMenu(false);
      toggle.focus();
    });
  });
  const closeMenu = (e) => {
    if (!menu || menu.hidden) return;
    if (e.type === "keydown" && e.key !== "Escape") return;
    setMenu(false);
  };
  document.addEventListener("click", closeMenu);
  document.addEventListener("keydown", closeMenu);
}

/** Re-apply dictionary to static markup and to per-page generated parts. */
function relabel() {
  apply(document);
  applyToolText();

  // Keep exactly one <h1>: either the page's hero title or the app bar title.
  const hero = document.querySelector("main h1");
  const bar = document.querySelector("[data-title-role='bar']");
  if (hero && bar) {
    bar.setAttribute("role", "text");
    bar.removeAttribute("data-i18n");
    bar.removeAttribute("aria-level");
  }

  updateThemeToggle();
  updateFooterVersion();
  document.dispatchEvent(new CustomEvent("k:lang", { detail: { lang: getLang() } }));
}

/** Translate data-tip / data-tip-aria to tooltips and accessible names. */
function applyToolText() {
  for (const el of document.querySelectorAll("[data-tip]:not([data-tip-bound])")) {
    const key = el.getAttribute("data-tip");
    el.setAttribute("title", t(key));
    if (!el.hasAttribute("aria-label") && !el.textContent.trim()) {
      el.setAttribute("aria-label", t(key));
    }
    el.setAttribute("data-tip-bound", "");
  }
  for (const el of document.querySelectorAll("[data-live-tip]")) {
    el.setAttribute("title", t(el.getAttribute("data-live-tip")));
  }
  for (const el of document.querySelectorAll("[data-i18n-aria]")) {
    el.setAttribute("aria-label", t(el.getAttribute("data-i18n-aria")));
  }
}

export { applyToolText };

function updateFooterVersion() {
  const el = document.querySelector(".md-footer__row > span[data-i18n='footer.version']");
  if (el) el.textContent = t("footer.version");
}

/* ------------------------------------------------------------------ */
/* boot                                                                */
/* ------------------------------------------------------------------ */

export async function boot() {
  const settings = load();

  // ?lang=ru|en overrides the saved locale for this visit (hreflang targets).
  const urlLang = new URLSearchParams(location.search).get("lang");
  if (urlLang === "ru" || urlLang === "en") save({ lang: urlLang });

  // Pre-paint script already set data-theme; now install generated ramps.
  initTheme();
  watchOtherTabs();
  subscribe((s) => {
    applyScheme(s);
    updateThemeToggle();
  });
  updateThemeToggle();

  // Build chrome before i18n so data-i18n nodes exist when the dict loads.
  // (The skip link and the no-JS nav are in the static markup.)
  const page0 = document.querySelector(".md-page") || document.body;

  if (!document.getElementById("md-nav")) {
    page0.insertAdjacentHTML("afterbegin", navMarkup());
  }
  if (!document.querySelector(".md-top-app-bar")) {
    page0.insertAdjacentHTML("afterbegin", appBarMarkup());
  }
  if (!document.querySelector(".md-footer")) {
    page0.insertAdjacentHTML("beforeend", footerMarkup());
  }
  if (!document.getElementById("md-settings-dialog")) {
    document.body.insertAdjacentHTML("beforeend", settingsMarkup());
  }

  await initI18n(settings.lang, (code) => save({ lang: code }));
  relabel();
  wireSettings();
  syncSettingsUI();

  onLangChange(() => relabel());

  // Deliberately do NOT record a version here: merely opening the site is not
  // a choice. The classic version lives in a different repository now.
  void settings;

  document.documentElement.classList.add("k-ready");
  document.dispatchEvent(new CustomEvent("k:ready", { detail: { lang: getLang() } }));
}

export const K = {
  t,
  toast,
  copyText,
  icon,
  esc,
  save,
  load,
  reset,
  setLang,
  setTheme,
  applyScheme,
  openSettings,
  subscribe,
  onLangChange,
  getLang,
  storageAvailable,
  presetHex: (id) => PRESETS.find((p) => p.id === id)?.hex,
  SITE_ROOT,
  onReady(fn) {
    if (document.documentElement.classList.contains("k-ready")) fn();
    else document.addEventListener("k:ready", fn, { once: true });
  },
};

// Pages call K.* after "k:ready"; expose before boot finishes so inline
// module scripts can queue listeners.
window.K = K;

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}
