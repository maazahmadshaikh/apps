// Small enhancements for the home, Navees and Takhti pages. No libraries, no network requests, nothing stored.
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
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0 });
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
    let current = 0;
    let stopped = false;

    const clearTimers = () => { window.clearInterval(typeTimer); window.clearTimeout(cycleTimer); };

    // announce is true only for a visitor's own choice, so the automatic cycle stays quiet for screen readers
    const activate = (index, animate, announce) => {
      clearTimers();
      current = index;
      const chip = chips[index];
      const roman = chip.dataset.roman || "";
      const output = chip.dataset.out || "";
      chips.forEach((b) => b.setAttribute("aria-pressed", String(b === chip)));
      outEl.lang = chip.dataset.lang || "";
      outEl.dir = chip.dataset.dir || "ltr";
      outEl.classList.toggle("ar", outEl.dir === "rtl");
      const done = () => {
        romanEl.textContent = roman;
        outEl.textContent = output;
        if (announce && liveEl) liveEl.textContent = chip.textContent.trim() + ": " + roman + ", " + output;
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

    // Show each language once, then stop; stop at once if the visitor points at or moves into the demo
    const stop = () => {
      if (stopped) return;
      stopped = true;
      clearTimers();
      activate(current, false, false);
    };
    const scheduleNext = () => {
      if (stopped || reducedMotion || chips.length < 2) return;
      cycleTimer = window.setTimeout(() => {
        const next = current + 1;
        if (next >= chips.length) { stopped = true; return; }
        activate(next, true, false);
        scheduleNext();
      }, 4000);
    };

    demo.addEventListener("mouseenter", stop);
    demo.addEventListener("focusin", stop);
    chips.forEach((chip, index) => {
      chip.addEventListener("click", () => { stopped = true; activate(index, true, true); });
    });
    if (chips.length) { activate(0, false, false); scheduleNext(); }
  }

  // 3. Takhti: tap an Urdu word to see its Hindi spelling
  document.querySelectorAll(".wordcard").forEach((card) => {
    card.setAttribute("aria-pressed", "false");
    card.addEventListener("click", () => {
      card.setAttribute("aria-pressed", String(card.getAttribute("aria-pressed") !== "true"));
    });
  });
})();
