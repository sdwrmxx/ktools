/*
 UUID v4 generator & validator.

 Logic ported from sdwrmxx/ktools (uuid):
   - RFC 4122 v4 using crypto.randomUUID() when available, otherwise
     crypto.getRandomValues with the version/variant bits set by hand
   - output formats: standard, {braces}, no-hyphens; UPPER/lower toggle
   - batch generation (1–100) with copy-all
   - validator that accepts all three formats and reports the version
*/

import { onShell } from "../shared/js/boot.js";

const CANONICAL =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Raw lowercase UUID v4. */
export function uuidV4() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant 10xx
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Render a canonical UUID in the requested format/case. */
export function format(uuid, { variant = "standard", upper = false } = {}) {
  let out = uuid;
  if (variant === "nohyphens") out = uuid.replace(/-/g, "");
  else if (variant === "braces") out = `{${uuid}}`;
  return upper ? out.toUpperCase() : out.toLowerCase();
}

/** Normalise user input to canonical lowercase form, or null. */
export function normalize(input) {
  let s = String(input || "").trim();
  s = s.replace(/^\{/, "").replace(/\}$/, "");
  if (s.length === 32 && !s.includes("-")) {
    s = `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20)}`;
  }
  return CANONICAL.test(s) ? s.toLowerCase() : null;
}

/** Validate and describe the result. */
export function validate(input) {
  const canonical = normalize(input);
  if (!canonical) return { ok: false };
  const version = Number(canonical[14]);
  const variantNibble = Number(canonical[19], 16);
  const rfcVariant = (variantNibble & 0x8) !== 0;
  return { ok: true, canonical, version, rfc: version === 4 && rfcVariant };
}

function init(K) {
  const $ = (id) => document.getElementById(id);
  const out = $("uuid-output");
  const live = $("uuid-live");
  const batchList = $("uuid-batch");
  const copyAll = $("uuid-copy-all");
  const result = $("uuid-result");

  const opts = { variant: "standard", upper: false };
  let current = "";
  let batchRaw = [];

  const variant = () =>
    document.querySelector('input[name="uuid-format"]:checked')?.value || "standard";

  const renderCurrent = () => {
    out.textContent = format(current, { ...opts, variant: variant() });
  };

  const renderBatch = () => {
    batchList.replaceChildren(
      ...batchRaw.map((uuid) => {
        const li = document.createElement("li");
        li.textContent = format(uuid, { ...opts, variant: variant() });
        return li;
      })
    );
    copyAll.disabled = batchRaw.length === 0;
  };

  const showCurrent = () => {
    current = uuidV4();
    renderCurrent();
    live.textContent = out.textContent;
  };

  const syncCaseLabel = () => {
    const span = $("uuid-case").querySelector("[data-i18n]");
    const key = opts.upper ? "uuid.lower" : "uuid.upper";
    span.setAttribute("data-i18n", key);
    span.textContent = K.t(key);
  };

  const generateBatch = () => {
    const raw = Number($("uuid-count").value) || 1;
    const count = Math.min(100, Math.max(1, Math.floor(raw)));
    $("uuid-count").value = String(count);
    batchRaw = Array.from({ length: count }, () => uuidV4());
    renderBatch();
  };

  $("uuid-refresh").addEventListener("click", showCurrent);

  $("uuid-copy").addEventListener("click", async () => {
    if (await K.copyText(out.textContent)) K.toast(K.t("uuid.copied"));
  });

  $("uuid-case").addEventListener("click", (e) => {
    opts.upper = !opts.upper;
    e.currentTarget.setAttribute("aria-pressed", String(opts.upper));
    syncCaseLabel();
    renderCurrent();
    renderBatch();
  });

  document.querySelectorAll('input[name="uuid-format"]').forEach((radio) => {
    radio.addEventListener("change", () => {
      document.querySelectorAll(".md-segment").forEach((s) =>
        s.setAttribute("aria-checked", String(Boolean(s.querySelector("input")?.checked)))
      );
      renderCurrent();
      renderBatch();
    });
  });

  $("uuid-generate").addEventListener("click", generateBatch);

  copyAll.addEventListener("click", async () => {
    const text = [...batchList.children].map((li) => li.textContent).join("\n");
    if (text && (await K.copyText(text))) K.toast(K.t("uuid.copiedAll"));
  });

  const runCheck = () => {
    const value = $("uuid-input").value;
    if (!value.trim()) {
      result.hidden = true;
      return;
    }
    const v = validate(value);
    result.hidden = false;
    result.style.color = v.ok ? "var(--md-sys-color-primary)" : "var(--md-sys-color-error)";
    if (!v.ok) {
      result.textContent = K.t("uuid.invalid");
      return;
    }
    const note = v.version === 4 ? K.t("uuid.validV4") : K.t("uuid.validOther", { v: v.version });
    result.textContent = `${K.t("uuid.valid")} — ${note}`;
  };

  $("uuid-check").addEventListener("click", runCheck);
  $("uuid-input").addEventListener("input", () => {
    if (!result.hidden) runCheck();
  });
  $("uuid-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter") runCheck();
  });

  document.addEventListener("k:lang", () => {
    syncCaseLabel();
    if (!result.hidden) runCheck();
  });

  showCurrent();
  syncCaseLabel();
}

onShell((K) => init(K));
