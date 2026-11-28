/*
 Classic-site MD3 banner.

 One line per classic page:
   <script src="<rel>/md3/banner.js" defer data-k-banner></script>
(added by md3/tools/inject_banner.py, or pasted by hand).

 Behaviour:
   - Reads the same "k:settings" key as md3/shared/js/settings.js.
   - Shows a Material banner prompting the move to MD3 on classic pages.
   - "Open MD3" navigates to the same page under /md3/ and remembers the
     choice; once chosen, classic pages no longer show the banner.
   - Classic pages are never redirected automatically: a redirect would
     break bookmarks and shared deep links such as k/pgen/.
   - Copies are the exact strings from md3/shared/i18n/*.json.
   - Renders its own styles, so no classic stylesheet is touched.
*/

(function () {
  "use strict";

  if (window.__kMd3Banner) return;
  window.__kMd3Banner = true;

  var STORAGE_KEY = "k:settings";
  var VERSION = 2;

  /* -------- locate the site root from this script's own src -------- */

  var script = document.currentScript;
  if (!script || !script.src) {
    var all = document.querySelectorAll("script[src]");
    for (var i = all.length - 1; i >= 0; i--) {
      if (/\/banner\.js(\?|$)/.test(all[i].src)) { script = all[i]; break; }
    }
  }
  if (!script || !script.src) return;

  // .../k/md3/banner.js  ->  .../k/md3/  ->  .../k/
  var md3Root = new URL("./", script.src);
  var siteRoot = new URL("../", script.src);

  /* The MD3 tree renders its own chrome; never show the banner there. */
  if (location.href.indexOf(md3Root.href) === 0) return;

  /* -------- settings (mirror of shared/js/settings.js sanitize) -------- */

  function readSettings() {
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null"); } catch (e) { raw = null; }
    if (!raw || typeof raw !== "object") raw = {};
    return {
      theme: raw.theme === "light" || raw.theme === "dark" ? raw.theme : "system",
      // No stored choice yet → treat as "not decided" and show the banner.
      version: raw.version === "md3" || raw.version === "classic" ? raw.version : null,
      bannerDismissed: raw.bannerDismissed === true,
      lang: raw.lang === "ru" || raw.lang === "en" ? raw.lang : null
    };
  }

  function writeSettings(patch) {
    var s = readSettings();
    for (var k in patch) if (Object.prototype.hasOwnProperty.call(patch, k)) s[k] = patch[k];
    s.v = VERSION;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); } catch (e) { /* private mode */ }
    return s;
  }

  var settings = readSettings();

  /* Any explicit choice ("md3" or "classic"), or "Not now": stay quiet. */
  if (settings.version !== null || settings.bannerDismissed) return;

  /* -------- copy (verbatim from shared/i18n/{en,ru}.json) -------- */

  var COPY = {
    en: {
      title: "Try the new MD3 design",
      text: "A modernised version of this site with themes, languages and extra tools.",
      open: "Open MD3",
      later: "Not now"
    },
    ru: {
      title: "Попробуйте новый дизайн MD3",
      text: "Обновлённая версия сайта: темы, языки и дополнительные инструменты.",
      open: "Открыть MD3",
      later: "Не сейчас"
    }
  };

  function pickLang() {
    if (settings.lang && COPY[settings.lang]) return settings.lang;
    var nav = (navigator.languages && navigator.languages[0]) || navigator.language || "en";
    return String(nav).toLowerCase().slice(0, 2) === "ru" ? "ru" : "en";
  }

  var lang = pickLang();
  var c = COPY[lang];

  /* -------- path mapping: classic page -> same page in md3 -------- */

  function targetUrl() {
    var href = location.href;
    var root = siteRoot.href;
    var rest = href.indexOf(root) === 0 ? href.slice(root.length) : location.pathname.replace(/^\//, "");
    rest = rest.split(/[?#]/)[0];
    // Classic pages whose md3 twin lives at a different path, or has none.
    var aliases = {
      "home/": "",           // classic homepage → md3 landing page
      "404.html": "",        // no 404 twin, the landing page is useful
      "pgen2/": "pgen/",     // experimental generator → the real tool
      "test/": "",           // placeholder page
      "home-experimental/": ""
    };
    if (Object.prototype.hasOwnProperty.call(aliases, rest)) rest = aliases[rest];
    return new URL(rest, md3Root).href;
  }

  /* -------- styles (injected once, scoped to .k-md3-banner) -------- */

  var CSS = [
    ".k-md3-banner{position:fixed;inset-inline:0;bottom:0;z-index:2147483000;",
    "display:flex;flex-wrap:wrap;align-items:center;gap:12px 20px;",
    "padding:16px clamp(16px,4vw,28px);",
    "font:400 14px/20px system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;",
    "color:#fffbfe;background:#211f26;border-top:1px solid #49454f;",
    "box-shadow:0 -4px 16px rgb(0 0 0 / .28);",
    "animation:k-md3-banner-in .28s cubic-bezier(.05,.7,.1,1) both}",
    ".k-md3-banner[hidden]{display:none}",
    ".k-md3-banner__body{flex:1 1 260px;min-width:0}",
    ".k-md3-banner__title{display:block;font-weight:500;font-size:16px;line-height:24px;color:#e6e1e5}",
    ".k-md3-banner__text{display:block;color:#cac4d0}",
    ".k-md3-banner__actions{display:flex;flex-wrap:wrap;gap:8px}",
    ".k-md3-banner__btn{appearance:none;border:1px solid #938f99;border-radius:9999px;",
    "padding:0 20px;min-height:40px;background:transparent;color:#d0bcff;",
    "font-family:inherit;font-size:14px;font-weight:500;line-height:20px;letter-spacing:.1px;",
    "text-decoration:none;display:inline-flex;align-items:center;cursor:pointer}",
    ".k-md3-banner__btn:hover{background:rgb(208 188 255 / .08)}",
    ".k-md3-banner__btn:focus-visible{outline:3px solid #d0bcff;outline-offset:2px}",
    ".k-md3-banner__btn--primary{background:#d0bcff;border-color:#d0bcff;color:#381e72}",
    ".k-md3-banner__btn--primary:hover{background:#eaddff;border-color:#eaddff}",
    "@keyframes k-md3-banner-in{from{transform:translateY(100%);opacity:0}}",
    "@media (prefers-reduced-motion:reduce){.k-md3-banner{animation:none}}"
  ].join("");

  function injectStyles() {
    if (document.getElementById("k-md3-banner-style")) return;
    var st = document.createElement("style");
    st.id = "k-md3-banner-style";
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  /* -------- render -------- */

  function render() {
    if (document.getElementById("k-md3-banner")) return;
    injectStyles();

    var el = document.createElement("aside");
    el.className = "k-md3-banner";
    el.id = "k-md3-banner";
    el.setAttribute("role", "region");
    el.setAttribute("aria-labelledby", "k-md3-banner-title");
    el.lang = lang;

    var body = document.createElement("div");
    body.className = "k-md3-banner__body";

    var title = document.createElement("strong");
    title.className = "k-md3-banner__title";
    title.id = "k-md3-banner-title";
    title.textContent = c.title;

    var text = document.createElement("span");
    text.className = "k-md3-banner__text";
    text.textContent = c.text;

    body.appendChild(title);
    body.appendChild(text);

    var actions = document.createElement("div");
    actions.className = "k-md3-banner__actions";

    var open = document.createElement("a");
    open.className = "k-md3-banner__btn k-md3-banner__btn--primary";
    open.href = targetUrl();
    open.textContent = c.open;
    open.addEventListener("click", function () {
      writeSettings({ version: "md3", bannerDismissed: false });
    });

    var later = document.createElement("button");
    later.type = "button";
    later.className = "k-md3-banner__btn";
    later.textContent = c.later;
    later.addEventListener("click", function () {
      writeSettings({ bannerDismissed: true });
      el.remove();
      releaseRoom();
    });

    actions.appendChild(open);
    actions.appendChild(later);
    el.appendChild(body);
    el.appendChild(actions);
    document.body.appendChild(el);
  }

  /* Don't cover the last line of the page: reserve exactly the banner's
     height as body padding, and keep it correct on resize. */
  var spacer = null;

  function reserveRoom() {
    var el = document.getElementById("k-md3-banner");
    if (!el) return;
    if (!spacer) {
      spacer = document.createElement("style");
      spacer.id = "k-md3-banner-room";
      document.head.appendChild(spacer);
    }
    spacer.textContent = "body{padding-bottom:" + Math.ceil(el.getBoundingClientRect().height) + "px}";
  }

  function releaseRoom() {
    if (spacer) spacer.textContent = "body{padding-bottom:0}";
  }

  window.addEventListener("storage", function (e) {
    if (e.key !== STORAGE_KEY) return;
    settings = readSettings();
    var el = document.getElementById("k-md3-banner");
    if (settings.version !== null && el) {
      el.remove();
      releaseRoom();
    }
  });

  window.addEventListener("resize", reserveRoom);
  window.addEventListener("load", reserveRoom);

  function boot() {
    render();
    reserveRoom();
    // Web fonts can change the height after first paint.
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(reserveRoom);
    }
  }

  if (document.body) boot();
  else document.addEventListener("DOMContentLoaded", boot);
})();
