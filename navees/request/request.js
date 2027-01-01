// Turns the form into an email on the visitor's own device. No network requests, nothing stored.
(() => {
  "use strict";
  document.documentElement.classList.add("js");
  const form = document.getElementById("request");
  const error = document.getElementById("form-error");
  const result = document.getElementById("result");
  const out = document.getElementById("f-out");
  const copied = document.getElementById("copied");
  const ADDRESS = "maazshaikh.apps@gmail.com";

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const required = Array.from(form.querySelectorAll("[required]"));
    required.forEach((el) => el.setAttribute("aria-invalid", String(!el.value.trim())));
    const missing = required.find((el) => !el.value.trim());
    if (missing) {
      error.textContent = "Please fill in your name and the language.";
      result.hidden = true;
      missing.focus();
      return;
    }
    error.textContent = "";

    const lines = Array.from(form.querySelectorAll("input[name]:not([type=checkbox]), select[name], textarea[name]"))
      .filter((el) => el.value.trim())
      .map((el) => el.name + ": " + el.value.trim());
    const yesNo = (name) => (form.elements[name].checked ? "yes" : "no");
    lines.push("Count this request and name the language in grant applications: " + yesNo("count"));
    lines.push("Give my name and connection in grant applications: " + yesNo("cite"));

    lines.push("List the language, place and scripts on the Navees page: " + yesNo("show"));
    lines.push("Show my name and connection on the Navees page: " + yesNo("showname"));

    const subject = "Navees language request: " + form.elements.Language.value.trim();
    const text = lines.join("\n\n");
    out.value = text;
    copied.textContent = "";
    result.hidden = false;
    window.location.href = "mailto:" + ADDRESS + "?subject=" + encodeURIComponent(subject) +
      "&body=" + encodeURIComponent(text.replace(/\n/g, "\r\n"));
  });

  document.getElementById("copy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(out.value);
      copied.textContent = "Copied";
    } catch {
      out.focus();
      out.select();
      copied.textContent = "Press Copy on your keyboard or menu";
    }
  });
})();
