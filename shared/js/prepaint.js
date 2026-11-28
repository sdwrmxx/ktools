/*
 Pre-paint theme. Inlined in each page's <head> so data-theme is set before
 first paint (no flash) and works even if the module graph fails to load.

 Kept tiny and dependency-free. Reads the same "k:settings" key.
 When this block changes, update the hash in BUILD-NOTES.md.
*/
(function () {
  var lang = null;
  try {
    var s = JSON.parse(localStorage.getItem("k:settings") || "null");
    if (s && (s.lang === "ru" || s.lang === "en")) lang = s.lang;
  } catch (e) {}
  var r = document.documentElement;
  /* data-theme defaults to light in the markup; only dark is set here,
     and a saved lang wins over the static <html lang>. */
  if (window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches) r.setAttribute("data-theme", "dark");
  if (lang) r.setAttribute("lang", lang);
})();
