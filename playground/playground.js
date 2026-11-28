/*
 Theme playground: change seed colour and theme, watch components restyle.
 Changes are the real settings (shared with every page), so what you see here
 is what you get everywhere.
*/

import { onShell } from "../shared/js/boot.js";

function init(K) {
  const $ = (id) => document.getElementById(id);
  const seed = $("pg-seed");
  const hex = $("pg-hex");
  const chip = $("pg-chip");
  const presets = $("pg-presets");

  const sync = () => {
    const s = K.load();
    seed.value = s.seed;
    hex.textContent = s.seed;
    chip.style.background = s.seed;
    document.querySelectorAll('input[name="pg-theme"]').forEach((r) => {
      r.checked = r.value === s.theme;
      r.closest(".md-segment")?.setAttribute("aria-checked", String(r.checked));
    });
    presets.querySelectorAll(".md-seed").forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.seed === s.seed))
    );
  };

  for (const id of ["purple", "blue", "teal", "green", "orange", "red", "pink", "indigo"]) {
    const value = K.presetHex(id);
    if (!value) continue;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "md-seed";
    b.dataset.seed = value;
    b.style.setProperty("--seed", value);
    b.setAttribute("aria-pressed", "false");
    b.setAttribute("data-i18n-aria", `settings.preset.${id}`);
    b.addEventListener("click", () => {
      K.setTheme({ seed: value, seedIndex: -1 });
      sync();
    });
    presets.append(b);
  }

  seed.addEventListener("input", () => {
    K.setTheme({ seed: seed.value, seedIndex: -1 });
    hex.textContent = seed.value;
    chip.style.background = seed.value;
  });

  document.querySelectorAll('input[name="pg-theme"]').forEach((r) =>
    r.addEventListener("change", () => {
      if (!r.checked) return;
      K.setTheme({ theme: r.value });
      sync();
    })
  );

  $("pg-open").addEventListener("click", () => K.openSettings());
  $("pg-reset").addEventListener("click", () => {
    K.setTheme({ seed: K.presetHex("purple"), seedIndex: 0 });
    sync();
  });

  K.subscribe(sync);
  sync();
}

onShell((K) => init(K));
