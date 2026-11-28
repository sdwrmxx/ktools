/*
 Binary clock.
 HH:MM:SS as six decimal digits, each shown as four bits (BCD), MSB on top.
 A per-frame diff keeps the DOM writes to only the bits that actually changed.
 Also builds a "coded" view (BTD style) with the bit weights on the left.
*/

import { onShell } from "../shared/js/boot.js";

/** Pair of digit bits: [tens, ones] as four-bit arrays, MSB first. */
function bitsOf(digit) {
  return [8, 4, 2, 1].map((w) => (digit & w) !== 0);
}

function init(K) {
  const reading = document.getElementById("bclock-reading");
  const host = document.getElementById("bclock-digits");
  const dateLine = document.getElementById("bclock-date");
  const toggleBits = document.getElementById("bclock-bits");
  const pause = document.getElementById("bclock-toggle");

  const groups = [
    { id: "h", max: 23, label: "binclock.time" },
    { id: "m", max: 59, label: "binclock.time" },
    { id: "s", max: 59, label: "binclock.time" },
  ];

  // Build six columns: for each unit, tens digit then ones digit.
  const columns = [];
  for (const g of groups) {
    const col = document.createElement("div");
    col.className = "md-bclock__group";
    col.id = `bclock-${g.id}`;
    const pair = document.createElement("div");
    pair.className = "md-bclock__pair";
    for (let k = 0; k < 2; k++) {
      const bits = document.createElement("div");
      bits.className = "md-bclock__bits";
      for (let b = 0; b < 4; b++) {
        const bit = document.createElement("span");
        bit.className = "md-bit";
        bit.dataset.on = "false";
        bits.append(bit);
      }
      pair.append(bits);
    }
    const label = document.createElement("span");
    label.className = "md-bclock__label";
    label.textContent = g.id.toUpperCase();
    col.append(pair, label);
    host.append(col);
    columns.push({ units: [col.querySelectorAll(".md-bclock__bits")[0].children,
      col.querySelectorAll(".md-bclock__bits")[1].children], digits: [null, null] });
  }

  const renderDate = (now) => {
    const fmt = new Intl.DateTimeFormat(K.getLang() === "ru" ? "ru-RU" : "en-GB", {
      weekday: "long", day: "numeric", month: "long", year: "numeric",
    });
    dateLine.textContent = fmt.format(now);
  };

  const setDigit = (nodes, digit) => {
    const b = bitsOf(digit);
    for (let i = 0; i < 4; i++) {
      const want = b[i] ? "true" : "false";
      if (nodes[i].dataset.on !== want) nodes[i].dataset.on = want;
    }
  };

  let paused = false;
  let last = "";
  let timer = 0;

  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(tick, 250);
  };

  const tick = () => {
    if (paused) return;
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const ss = String(now.getSeconds()).padStart(2, "0");
    const text = `${hh}:${mm}:${ss}`;
    if (text !== last) {
      reading.textContent = text;
      const digits = (hh + mm + ss).split("").map(Number);
      columns.forEach((col, i) => {
        setDigit(col.units[0], digits[i * 2]);
        setDigit(col.units[1], digits[i * 2 + 1]);
      });
      last = text;
      renderDate(now);
    }
    schedule();
  };

  pause.addEventListener("click", () => {
    paused = !paused;
    pause.setAttribute("aria-pressed", String(paused));
    const span = pause.querySelector("[data-i18n]");
    span.setAttribute("data-i18n", paused ? "binclock.resume" : "binclock.paused");
    span.textContent = K.t(paused ? "binclock.resume" : "binclock.paused");
    if (!paused) {
      last = "";
      tick();
    } else {
      clearTimeout(timer);
    }
  });

  toggleBits.addEventListener("change", () => {
    host.classList.toggle("md-bclock--bits", toggleBits.checked);
    // Bit weights as a small caption row inside each column.
    columns.forEach((col) => {
      const nodes = [...col.units[0], ...col.units[1]];
      nodes.forEach((node, i) => {
        if (!toggleBits.checked) {
          node.removeAttribute("data-weight");
          node.textContent = "";
          return;
        }
        node.dataset.weight = String([8, 4, 2, 1][i % 4]);
        node.textContent = String([8, 4, 2, 1][i % 4]);
      });
    });
  });

  document.addEventListener("k:lang", () => renderDate(new Date()));
  renderDate(new Date());
  reading.textContent = "--:--:--";
  // Pause label shows what the button will do.
  const span = pause.querySelector("[data-i18n]");
  span.setAttribute("data-i18n", "binclock.paused");
  span.textContent = K.t("binclock.paused");
  tick();
}

onShell((K) => init(K));
