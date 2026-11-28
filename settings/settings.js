/*
 Settings page: the full-page twin of the settings dialog, plus an explicit
 "return to the classic version" path.
*/

import { onShell } from "../shared/js/boot.js";

function init(K) {
  const $ = (id) => document.getElementById(id);
  const presets = $("set-presets");
  const seedInput = $("set-seed-input");
  const hex = $("set-hex");
  const lang = $("set-lang-select");

  const sync = () => {
    const s = K.load();
    document.querySelectorAll('input[name="set-theme"]').forEach((r) => {
      r.checked = r.value === s.theme;
      r.closest(".md-segment")?.setAttribute("aria-checked", String(r.checked));
    });
    seedInput.value = s.seed;
    hex.textContent = s.seed;
    presets.querySelectorAll(".md-seed").forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.seed === s.seed))
    );
    lang.value = K.getLang();
    $("set-storage").hidden = K.storageAvailable();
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

  document.querySelectorAll('input[name="set-theme"]').forEach((r) =>
    r.addEventListener("change", () => {
      if (!r.checked) return;
      K.setTheme({ theme: r.value });
      sync();
    })
  );

  seedInput.addEventListener("input", () => {
    K.setTheme({ seed: seedInput.value, seedIndex: -1 });
    hex.textContent = seedInput.value;
    presets.querySelectorAll(".md-seed").forEach((b) => b.setAttribute("aria-pressed", "false"));
  });

  lang.addEventListener("change", async () => {
    await K.setLang(lang.value);
    K.save({ lang: lang.value });
    sync();
  });

  $("set-export").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(K.load(), null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "k-settings.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    K.toast(K.t("settings.exported"));
  });

  $("set-import").addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      K.save(data);
      K.applyScheme(K.load());
      if (data.lang) await K.setLang(data.lang);
      sync();
      K.toast(K.t("settings.imported", { n: Object.keys(data).length }));
    } catch {
      K.toast(K.t("settings.importFailed"));
    } finally {
      e.target.value = "";
    }
  });

  $("set-reset").addEventListener("click", () => {
    const s = K.reset({ keepVersion: true });
    K.applyScheme(s);
    sync();
    K.toast(K.t("settings.resetDone"));
  });

  // Remember the explicit choice, then follow the link (kept as <a> for no-JS).
  $("set-classic").addEventListener("click", () => {
    K.save({ version: "classic" });
  });

  document.addEventListener("k:lang", sync);
  K.subscribe(sync);
  sync();
}

onShell((K) => init(K));
