/*
 Boot helper for page scripts.

   <script type="module" src="pgen.js" defer></script>   (plain defer, runs first)
   import { onShell } from "../shared/js/boot.js";
   onShell((K) => { … });

 The shell sets window.K immediately and fires "k:ready" after the chrome,
 the dictionary and the scheme are in place, so page scripts can safely touch
 data-i18n nodes and use K.t without racing.
*/

export function onShell(fn) {
  let started = false;
  const start = () => {
    if (started || !window.K) return;
    started = true;
    try {
      fn(window.K);
    } catch (e) {
      console.error("[k] page script failed", e);
    }
  };
  if (document.documentElement.classList.contains("k-ready")) start();
  else document.addEventListener("k:ready", start, { once: true });
  // Safety net for a broken shell (i18n fetch blocked): still start,
  // using whatever is available so tool logic never dies silently.
  setTimeout(() => {
    if (!started && window.K) start();
  }, 1500);
}

/** Subscribe to language changes; the callback gets the new locale code. */
export function onLang(fn) {
  document.addEventListener("k:lang", (e) => fn(e.detail?.lang));
}
