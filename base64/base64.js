/*
 Base64 tool.

 Ported from sdwrmxx/ktools (base64), rebuilt on TextEncoder/TextDecoder so
 Unicode round-trips exactly and nothing silently becomes "?".
   - text → Base64 and Base64 → text (UTF-8)
   - strict decode validation (whitespace tolerated, padding checked)
   - file → Base64 with size guard and progress-free fast path
   - size stats: input bytes, output chars, ratio
*/

import { onShell } from "../shared/js/boot.js";

const MAX_FILE = 10 * 1024 * 1024; // 10 MB keeps the textarea responsive

const enc = new TextEncoder();
const dec = new TextDecoder("utf-8", { fatal: true });

function bytesToBase64(bytes) {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function base64ToBytes(text) {
  const clean = text.replace(/\s+/g, "");
  if (clean.length % 4 === 1) throw new Error("length");
  const padded = clean.replace(/-/g, "+").replace(/_/g, "/");
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(padded)) throw new Error("chars");
  const bin = atob(padded);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export function encodeText(text) {
  return bytesToBase64(enc.encode(text));
}

export function decodeText(text) {
  return dec.decode(base64ToBytes(text));
}

function init(K) {
  const $ = (id) => document.getElementById(id);
  const input = $("b64-input");
  const output = $("b64-output");
  const tabs = [...document.querySelectorAll("[data-mode]")];
  const inLabel = $("b64-in-label");
  const outLabel = $("b64-out-label");
  const error = $("b64-error");
  const download = $("b64-download");
  const note = $("b64-file-note");

  let mode = "encode";
  let downloadUrl = null;

  const stats = () => {
    const src = input.value;
    const out = output.value;
    const inBytes = mode === "encode" ? enc.encode(src).length : Math.floor((src.replace(/\s+/g, "").length * 3) / 4);
    $("b64-in-bytes").textContent = String(inBytes);
    $("b64-out-chars").textContent = String(out.length);
    $("b64-ratio").textContent = out.length && inBytes ? `${(out.length / inBytes).toFixed(2)}×` : "—";
  };

  const clearDownload = () => {
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    downloadUrl = null;
    download.hidden = true;
  };

  const setError = (key) => {
    error.hidden = !key;
    if (key) error.textContent = K.t(key);
  };

  const convert = ({ silent = false } = {}) => {
    setError(null);
    clearDownload();
    try {
      output.value = mode === "encode" ? encodeText(input.value) : decodeText(input.value);
      if (mode === "decode" && output.value) {
        downloadUrl = URL.createObjectURL(new Blob([output.value], { type: "text/plain" }));
        download.href = downloadUrl;
        download.hidden = false;
        download.title = K.t("base64.downloadNote");
      }
    } catch {
      output.value = "";
      if (input.value.trim() && !silent) setError("base64.invalid");
    }
    stats();
  };

  const setMode = (next) => {
    mode = next;
    tabs.forEach((t) => t.setAttribute("aria-selected", String(t.dataset.mode === mode)));
    $("b64-panel").setAttribute("aria-labelledby", `b64-tab-${mode}`);
    input.setAttribute("data-i18n",
      mode === "encode" ? "base64.inputText" : "base64.inputB64");
    outLabel.setAttribute("data-i18n",
      mode === "encode" ? "base64.outputText" : "base64.outputB64");
    $("b64-convert-label").setAttribute("data-i18n",
      mode === "encode" ? "base64.encode" : "base64.decode");
    input.setAttribute("placeholder",
      K.t(mode === "encode" ? "base64.inputPlaceholderEncode" : "base64.inputPlaceholderDecode"));
    inLabel.textContent = K.t(mode === "encode" ? "base64.inputText" : "base64.inputB64");
    outLabel.textContent = K.t(mode === "encode" ? "base64.outputText" : "base64.outputB64");
    $("b64-convert-label").textContent = K.t(mode === "encode" ? "base64.encode" : "base64.decode");
    setError(null);
    convert({ silent: true });
  };

  tabs.forEach((tab) =>
    tab.addEventListener("click", () => setMode(tab.dataset.mode))
  );

  // Arrow keys move between tabs (APG tabs pattern).
  tabs.forEach((tab, i) => {
    tab.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      e.preventDefault();
      const next = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
      next.focus();
      setMode(next.dataset.mode);
    });
  });

  $("b64-convert").addEventListener("click", () => convert());
  input.addEventListener("input", () => {
    if (mode === "encode") convert({ silent: true });
    stats();
  });

  $("b64-copy").addEventListener("click", async () => {
    if (!output.value) return;
    if (await K.copyText(output.value)) K.toast(K.t("base64.copied"));
  });

  $("b64-clear").addEventListener("click", () => {
    input.value = "";
    output.value = "";
    setError(null);
    clearDownload();
    stats();
    input.focus();
  });

  $("b64-swap").addEventListener("click", () => {
    if (!output.value) return;
    const prev = output.value;
    setMode(mode === "encode" ? "decode" : "encode");
    input.value = prev;
    convert();
  });

  /* ---------- file → Base64 ---------- */

  const drop = $("b64-drop");
  const fileInput = $("b64-file");

  const readFile = async (file) => {
    if (!file) return;
    if (file.size > MAX_FILE) {
      note.textContent = K.t("base64.fileTooBig", { mb: Math.round(MAX_FILE / 1024 / 1024) });
      return;
    }
    setMode("encode");
    const buf = new Uint8Array(await file.arrayBuffer());
    output.value = bytesToBase64(buf);
    note.textContent = `${file.name} · ${file.size.toLocaleString()} ${K.t("base64.bytes")}`;
    stats();
  };

  drop.addEventListener("click", () => fileInput.click());
  drop.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      fileInput.click();
    }
  });
  fileInput.addEventListener("change", () => readFile(fileInput.files?.[0]));

  ["dragenter", "dragover"].forEach((type) =>
    drop.addEventListener(type, (e) => {
      e.preventDefault();
      drop.dataset.active = "true";
    })
  );
  ["dragleave", "drop"].forEach((type) =>
    drop.addEventListener(type, () => {
      delete drop.dataset.active;
    })
  );
  drop.addEventListener("drop", (e) => {
    e.preventDefault();
    readFile(e.dataTransfer?.files?.[0]);
  });

  document.addEventListener("k:lang", () => {
    input.setAttribute("placeholder",
      K.t(mode === "encode" ? "base64.inputPlaceholderEncode" : "base64.inputPlaceholderDecode"));
    if (!error.hidden) setError("base64.invalid");
    if (!download.hidden) download.title = K.t("base64.downloadNote");
  });

  convert({ silent: true });
}

onShell((K) => init(K));
