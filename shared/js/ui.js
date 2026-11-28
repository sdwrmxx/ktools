/*
 Small UI helpers shared by every page: safe markup builders, snackbars,
 clipboard, and the dialog controller.
*/

/** Escape a value for use inside HTML text or an attribute. */
export function esc(value) {
  return String(value).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

/** Build an <svg><use> reference to the shared sprite.

 *  The sprite is a real file (shared/icons.svg) so icons work for generated
 *  chrome as well as static markup; the URL is resolved against the module
 *  directory and is relative to the site, never to a domain. */
const SPRITE = new URL("../icons.svg", import.meta.url).href;

export function icon(name, className = "") {
  return `<svg class="${className}" aria-hidden="true" focusable="false"><use href="${SPRITE}#${esc(name)}"/></svg>`;
}

let host = null;

/** Show a transient message. `ok` also announces politely. */
export function toast(message, { timeout = 3200 } = {}) {
  if (!host) {
    host = document.createElement("div");
    host.className = "md-snackbar-host";
    host.setAttribute("role", "status");
    host.setAttribute("aria-live", "polite");
    document.body.append(host);
  }
  const el = document.createElement("div");
  el.className = "md-snackbar";
  el.textContent = message;
  host.append(el);
  while (host.children.length > 3) host.firstElementChild.remove();
  setTimeout(() => el.remove(), timeout);
}

/** Clipboard with a legacy fallback for non-secure contexts. */
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.append(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    ta.remove();
    return ok;
  }
}

/** Wire a <dialog> so Escape, backdrop click and focus return behave. */
export function bindDialog(dialog, { onClose } = {}) {
  dialog.addEventListener("click", (e) => {
    const rect = dialog.getBoundingClientRect();
    const inside =
      e.clientX >= rect.left && e.clientX <= rect.right &&
      e.clientY >= rect.top && e.clientY <= rect.bottom;
    if (!inside) dialog.close();
  });
  dialog.addEventListener("close", () => onClose?.());
  return {
    open(trigger) {
      if (dialog.open) return;
      dialog.showModal();
      if (trigger) dialog.dataset.trigger = "1";
    },
    close() {
      dialog.close();
    },
  };
}

/** Debounce, used by live previews (seed colour input, filters). */
export function debounce(fn, ms = 120) {
  let id = 0;
  return (...args) => {
    clearTimeout(id);
    id = setTimeout(() => fn(...args), ms);
  };
}
