/*
 Contact form в†’ mailto: link. No server, no network requests with user data.
 Validation is explicit so the error message is localised and announced.
*/

import { onShell } from "../shared/js/boot.js";

const ADDRESS = "sdwrmxx@gmail.com";

function init() {
  const K = window.K;
  const form = document.getElementById("contact-form");
  if (!form) return;
  const err = document.getElementById("contact-error");
  const langField = document.getElementById("contact-lang");

  const sync = () => {
    langField.value = K.getLang();
  };
  sync();
  document.addEventListener("k:lang", sync);

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = form.elements.name.value.trim();
    const email = form.elements.email.value.trim();
    const message = form.elements.message.value.trim();
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

    [["name", name], ["email", email], ["message", message]].forEach(([field, value]) => {
      form.elements[field].setAttribute("aria-invalid", String(!value));
    });
    form.elements.email.setAttribute("aria-invalid", String(!emailOk));

    if (!name || !emailOk || !message) {
      err.textContent = K.t("contact.invalid");
      err.hidden = false;
      (name ? (emailOk ? form.elements.message : form.elements.email) : form.elements.name).focus();
      return;
    }
    err.hidden = true;

    const subject = K.t("contact.subject");
    const body = `${message}\n\n— ${name} <${email}>`;
    K.toast(K.t("contact.opened"));
    location.href =
      `mailto:${ADDRESS}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  });

  form.addEventListener("input", () => {
    if (!err.hidden) err.hidden = true;
    form.querySelectorAll("[aria-invalid='true']").forEach((el) => {
      if (el.value.trim()) el.removeAttribute("aria-invalid");
    });
  });
}


onShell(() => init());
