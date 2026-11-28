/*
 Password generator.

 Logic ported from sdwrmxx/ktools (pgen), rebuilt on crypto.getRandomValues
 with rejection sampling (no modulo bias):
   - character-set toggles, custom characters, look-alike filter
   - length 4–128, entropy in bits, four-level strength meter
   - guaranteed at least one character from every enabled set
   - optional auto-regenerate, recent history (session only, never stored)
*/

import { onShell } from "../shared/js/boot.js";

const SETS = {
  lower: "abcdefghijklmnopqrstuvwxyz",
  upper: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  digits: "0123456789",
  symbols: "!@#$%^&*()-_=+[]{};:,.<>/?~",
};

/* Visually confusable characters, removed when "avoid look-alike" is on. */
const AMBIGUOUS = new Set("O0oIl1|`'\"S5B8Z2");

function pool(state) {
  const parts = [];
  for (const [id, chars] of Object.entries(SETS)) {
    if (!state.sets.includes(id)) continue;
    parts.push([...chars].filter((c) => !(state.avoid && AMBIGUOUS.has(c))));
  }
  const custom = [...new Set([...state.custom])].filter((c) => !(state.avoid && AMBIGUOUS.has(c)));
  if (custom.length) parts.push(custom);
  return parts.filter((p) => p.length > 0);
}

/** Uniform integer in [0, max) from crypto without modulo bias. */
function randomInt(max) {
  const limit = Math.floor(0x100000000 / max) * max;
  const buf = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(buf);
    if (buf[0] < limit) return buf[0] % max;
  }
}

function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/** Generate a password or return null when no characters are available. */
export function generate(state) {
  const parts = pool(state);
  if (!parts.length) return null;
  const all = parts.flat();
  const length = Math.max(state.length, parts.length);

  // One guaranteed character from each enabled set, then fill uniformly.
  const chars = parts.map((p) => p[randomInt(p.length)]);
  while (chars.length < length) chars.push(all[randomInt(all.length)]);
  return shuffle(chars).join("");
}

/** Shannon entropy of the choice space (bits). */
export function entropyBits(state, password) {
  const parts = pool(state);
  if (!parts.length) return 0;
  const all = new Set(parts.flat());
  return Math.round(Math.log2(all.size) * (password ? password.length : state.length));
}

export function strengthOf(bits) {
  if (bits < 40) return 1; // weak
  if (bits < 70) return 2; // medium
  if (bits < 100) return 3; // strong
  return 4; // very strong
}

const STORAGE = null; // history lives in memory only, by design

const state = {
  length: 16,
  sets: ["lower", "upper", "digits", "symbols"],
  custom: "",
  avoid: false,
  auto: false,
};

let history = [];

function init(K) {
  const $ = (id) => document.getElementById(id);
  const out = $("pgen-output");
  const live = $("pgen-live");
  const meter = $("pgen-meter");
  const strengthLabel = $("pgen-strength");
  const entropyLabel = $("pgen-entropy");
  const lengthInput = $("pgen-length");
  const lengthOut = $("pgen-length-out");
  const customInput = $("pgen-custom");
  const avoid = $("pgen-avoid");
  const auto = $("pgen-auto");
  const historyList = $("pgen-history");
  const setName = (level) =>
    ["", K.t("pgen.weak"), K.t("pgen.medium"), K.t("pgen.strong"), K.t("pgen.veryStrong")][level];

  const renderHistory = () => {
    historyList.replaceChildren(
      ...history.map((p) => {
        const li = document.createElement("li");
        li.textContent = p;
        return li;
      })
    );
    $("pgen-history-clear").disabled = history.length === 0;
    void STORAGE;
  };

  const updateMeter = (password) => {
    const bits = password ? entropyBits(state, password) : 0;
    const level = strengthOf(bits);
    meter.dataset.level = String(level);
    strengthLabel.textContent = setName(level);
    entropyLabel.textContent = K.t("pgen.entropy", { bits });
  };

  const make = ({ announce = false } = {}) => {
    const password = generate(state);
    if (!password) {
      out.textContent = "";
      strengthLabel.textContent = K.t("pgen.noCharset");
      entropyLabel.textContent = "";
      meter.dataset.level = "0";
      return;
    }
    out.textContent = password;
    updateMeter(password);
    history = [password, ...history.filter((p) => p !== password)].slice(0, 8);
    renderHistory();
    if (announce) live.textContent = K.t("pgen.entropy", { bits: entropyBits(state, password) });
  };

  const readForm = () => {
    state.length = Number(lengthInput.value);
    state.custom = customInput.value;
    state.avoid = avoid.checked;
    state.auto = auto.checked;
    state.sets = [...document.querySelectorAll("[data-set]")]
      .filter((el) => el.checked)
      .map((el) => el.dataset.set);
    lengthOut.textContent = String(state.length);
  };

  const onChange = () => {
    readForm();
    make();
  };

  lengthInput.addEventListener("input", () => {
    lengthOut.textContent = lengthInput.value;
    if (state.auto) onChange();
    else readForm();
  });

  document.querySelectorAll("[data-set]").forEach((el) => el.addEventListener("change", onChange));
  customInput.addEventListener("input", () => {
    if (state.auto) onChange();
    else readForm();
  });
  avoid.addEventListener("change", onChange);
  auto.addEventListener("change", () => {
    readForm();
    if (state.auto) make();
  });

  $("pgen-refresh").addEventListener("click", () => make({ announce: true }));

  $("pgen-copy").addEventListener("click", async () => {
    if (!out.textContent) return;
    const ok = await K.copyText(out.textContent);
    if (ok) K.toast(K.t("pgen.copied"));
  });

  $("pgen-history-clear").addEventListener("click", () => {
    history = [];
    renderHistory();
  });

  document.addEventListener("k:lang", () => {
    updateMeter(out.textContent);
    if (!out.textContent) strengthLabel.textContent = K.t("pgen.noCharset");
  });

  readForm();
  make();
  renderHistory();
}

onShell((K) => init(K));
