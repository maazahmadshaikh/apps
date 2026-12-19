// Small enhancements for the home, Navees and Takhti pages. No libraries, no network requests, nothing stored.
// Written by Gemini from Claude's brief; checked by Claude.
(() => {
  "use strict";

  document.documentElement.classList.add("js");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // 1. Fade sections in as they scroll into view (at once under reduced motion)
  const reveals = Array.from(document.querySelectorAll(".reveal"));
  if (reducedMotion || !("IntersectionObserver" in window)) {
    reveals.forEach((el) => el.classList.add("is-visible"));
  } else {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    reveals.forEach((el) => observer.observe(el));
  }

  // 2. Navees: type a word in Roman letters, then show it in its own script
  const demo = document.querySelector("[data-demo]");
  if (demo) {
    const romanEl = demo.querySelector(".demo-roman");
    const outEl = demo.querySelector(".demo-out");
    const chips = Array.from(demo.querySelectorAll(".demo-chips button"));
    const liveEl = demo.querySelector("[aria-live]");
    let typeTimer = 0;
    let cycleTimer = 0;
    let userTookControl = false;

    const clearTimers = () => { window.clearInterval(typeTimer); window.clearTimeout(cycleTimer); };

    const activate = (chip, animate) => {
      clearTimers();
      const roman = chip.dataset.roman || "";
      const output = chip.dataset.out || "";
      chips.forEach((b) => b.setAttribute("aria-pressed", String(b === chip)));
      outEl.lang = chip.dataset.lang || "";
      outEl.dir = chip.dataset.dir || "ltr";
      outEl.classList.toggle("ar", outEl.dir === "rtl");
      const done = () => {
        romanEl.textContent = roman;
        outEl.textContent = output;
        if (liveEl) liveEl.textContent = chip.textContent.trim() + ": " + roman + ", " + output;
      };
      if (reducedMotion || !animate) { done(); return; }
      romanEl.textContent = "";
      outEl.textContent = "";
      let i = 0;
      typeTimer = window.setInterval(() => {
        i += 1;
        romanEl.textContent = roman.slice(0, i);
        if (i >= roman.length) { window.clearInterval(typeTimer); done(); }
      }, 90);
    };

    const scheduleNext = (current) => {
      if (reducedMotion || userTookControl || chips.length < 2) return;
      cycleTimer = window.setTimeout(() => {
        const next = (current + 1) % chips.length;
        activate(chips[next], true);
        scheduleNext(next);
      }, 4000);
    };

    chips.forEach((chip) => {
      chip.addEventListener("click", () => { userTookControl = true; activate(chip, true); });
      chip.addEventListener("focus", () => { if (!userTookControl) { userTookControl = true; clearTimers(); } });
    });
    if (chips.length) { activate(chips[0], false); scheduleNext(0); }
  }

  // 3. Takhti: tap an Urdu word to see its Hindi spelling
  document.querySelectorAll(".wordcard").forEach((card) => {
    card.setAttribute("aria-pressed", "false");
    card.addEventListener("click", () => {
      card.setAttribute("aria-pressed", String(card.getAttribute("aria-pressed") !== "true"));
    });
  });
})();
