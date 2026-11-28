/*
 Path helpers. Everything is relative to the module's own URL, so the site works
 at the domain root, under /ktools/ or from a file:// checkout.
*/

/** Directory of the running module, e.g. .../ktools/shared/js/ */
export const SHARED_JS = new URL(".", import.meta.url);

/** The site root (two levels up from shared/js/: .../ktools/) */
export const SITE_ROOT = new URL("../../", SHARED_JS);

/** The sprite holder id kept for continuity with earlier versions. */

/** Page URL for a given site-relative path ("pgen/", "", ...). */
export function pageUrl(path = "") {
  return new URL(path, SITE_ROOT).href;
}

/** Normalise a site-relative path to either "" or "dir/" form. */
export function normalizePath(raw = "") {
  let p = String(raw || "").replace(/\\/g, "/").replace(/^\.?\//, "");
  p = p.replace(/[?#].*$/, "");
  if (p.endsWith("index.html")) p = p.slice(0, -"index.html".length);
  // A direct file such as 404.html is a page of its own.
  return p === "404.html" ? p : p && !p.endsWith("/") ? `${p}/` : p;
}

/** Which page are we on, expressed as a site-relative directory ("" or "pgen/"). */
export function currentPageKey() {
  const abs = new URL(document.baseURI).href;
  const root = SITE_ROOT.href;
  if (!abs.startsWith(root)) return "";
  let rest = abs.slice(root.length);
  rest = rest.replace(/[?#].*$/, "").replace(/index\.html$/, "");
  return normalizePath(rest);
}

/** Where the icon sprite lives. Pages call this once to inject the sprite. */
export async function mountIcons() {
  if (document.getElementById("md3-icons")) return;
  try {
    const res = await fetch(new URL("../icons.svg", SHARED_JS), { cache: "force-cache" });
    if (!res.ok) throw new Error(String(res.status));
    const holder = document.createElement("div");
    holder.id = "md3-icons";
    holder.hidden = true;
    holder.innerHTML = await res.text();
    document.body.append(holder);
  } catch {
    // Icons are decorative; the page stays usable without the sprite.
  }
}

/** Site paths that are not in the nav. */
export const EXTRA_PAGES = {
  "playground/": { label: "nav.playground", note: "projects.playgroundDesc" },
  "tokens/": { label: "tokens.title", note: "home.tokensDesc" },
};

export const PAGE_IDS = [
  "home", "about", "projects", "contact", "tokens", "playground", "settings",
  "pgen", "uuid", "base64", "binclock", "hello", "404",
];

/** Which page a given site-relative path belongs to (for body[data-page]). */
export function pageIdFor(path) {
  const norm = normalizePath(path);
  if (!norm || norm === "404.html") return norm ? "404" : "home";
  const id = norm.replace(/\/$/, "");
  return PAGE_IDS.includes(id) ? id : "home";
}

/** Resolve an icon sprite reference relative to the shared folder. */
export function iconUrl() {
  return new URL("../icons.svg", SHARED_JS).href;
}
