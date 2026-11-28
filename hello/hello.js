/*
 Hello page — greeting in eleven languages, with RTL support.

 Ported from sdwrmxx/ktools (hello). The *content* here is deliberately not
 translated: these are the page's subject matter, not UI strings. Only the
 button, eyebrow and language label come from the interface dictionary.
*/

import { onShell } from "../shared/js/boot.js";

const GREETINGS = [
  { code: "en", lang: "en", text: "Hello, world!" },
  { code: "ru", lang: "ru", text: "Привет, мир!" },
  { code: "uk", lang: "uk", text: "Привіт, світ!" },
  { code: "pl", lang: "pl", text: "Witaj, świecie!" },
  { code: "zh", lang: "zh-Hans", text: "你好，世界！" },
  { code: "ko", lang: "ko", text: "안녕하세요, 세계!" },
  { code: "ja", lang: "ja", text: "こんにちは、世界！" },
  { code: "ar", lang: "ar", dir: "rtl", text: "مرحبا، العالم!" },
  { code: "he", lang: "he", dir: "rtl", text: "שלום, עולם!" },
  { code: "es", lang: "es", text: "¡Hola, mundo!" },
  { code: "de", lang: "de", text: "Hallo, Welt!" },
];

const COLORS = ["#6750A4", "#00639B", "#00696E", "#386A20", "#8B5000", "#984061", "#4355B9"];

function init(K) {
  const title = document.getElementById("hello-title");
  const code = document.getElementById("hello-code");
  const langs = document.getElementById("hello-langs");
  const translation = document.getElementById("hello-translation");
  const colorBtn = document.getElementById("hello-color");

  let current = 0;
  let colorIndex = 0;

  const apply = () => {
    const g = GREETINGS[current];
    title.textContent = g.text;
    // Greeting text is content, not page chrome: only its own <h1> switches
    // language and direction, so an Arabic greeting reads right-to-left while
    // the interface keeps the page direction.
    title.setAttribute("lang", g.lang);
    title.setAttribute("dir", g.dir || "ltr");
    code.textContent = g.lang;
    langs.querySelectorAll("button").forEach((b, i) => {
      b.setAttribute("aria-pressed", String(i === current));
    });
    // Show what this means in the interface language, when it differs.
    const ui = K.getLang();
    const own = GREETINGS.find((x) => x.code === ui);
    translation.textContent =
      own && own.lang !== g.lang ? `${g.lang} · ${own.text}` : "";
  };

  GREETINGS.forEach((g, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "md-chip";
    b.lang = g.lang;
    b.textContent = g.text.replace(/[!,]/g, "").split(" ")[0];
    b.title = g.text;
    b.setAttribute("aria-pressed", "false");
    b.addEventListener("click", () => {
      current = i;
      apply();
    });
    langs.append(b);
  });

  colorBtn.addEventListener("click", () => {
    colorIndex = (colorIndex + 1) % COLORS.length;
    document.documentElement.style.setProperty("--hello-color", COLORS[colorIndex]);
  });

  document.addEventListener("k:lang", apply);

  document.documentElement.style.setProperty("--hello-color", COLORS[0]);
  apply();
}

onShell((K) => init(K));
