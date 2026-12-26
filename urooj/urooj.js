/* Urooj page: today's times for a chosen city, and the sun moving across the sky as you scroll.
   The page reads fully without this file. No libraries, no network requests, nothing stored. */
(function () {
  "use strict";
  document.documentElement.classList.add("js");

  /* ---- prayer times (each city's usual method; a demo of what the app does on the phone) ---- */
  var CITIES = [
    { n: "Edmonton", lat: 53.5461, lng: -113.4938, tz: "America/Edmonton", f: 15, i: 15 },
    { n: "Toronto", lat: 43.6532, lng: -79.3832, tz: "America/Toronto", f: 15, i: 15 },
    { n: "New York", lat: 40.7128, lng: -74.006, tz: "America/New_York", f: 15, i: 15 },
    { n: "London", lat: 51.5072, lng: -0.1276, tz: "Europe/London", f: 18, i: 17 },
    { n: "Makkah", lat: 21.4225, lng: 39.8262, tz: "Asia/Riyadh", f: 18.5, i: -90 },
    { n: "Dubai", lat: 25.2048, lng: 55.2708, tz: "Asia/Dubai", f: 18.2, i: 18.2 },
    { n: "Karachi", lat: 24.8607, lng: 67.0011, tz: "Asia/Karachi", f: 18, i: 18, h: 2 },
    { n: "Delhi", lat: 28.6139, lng: 77.209, tz: "Asia/Kolkata", f: 18, i: 18, h: 2 },
    { n: "Dhaka", lat: 23.8103, lng: 90.4125, tz: "Asia/Dhaka", f: 18, i: 18, h: 2 },
    { n: "Kuala Lumpur", lat: 3.139, lng: 101.6869, tz: "Asia/Kuala_Lumpur", f: 20, i: 18 },
    { n: "Jakarta", lat: -6.2088, lng: 106.8456, tz: "Asia/Jakarta", f: 20, i: 18 },
    { n: "Cairo", lat: 30.0444, lng: 31.2357, tz: "Africa/Cairo", f: 19.5, i: 17.5 },
    { n: "Istanbul", lat: 41.0082, lng: 28.9784, tz: "Europe/Istanbul", f: 18, i: 17 }
  ];
  var rad = Math.PI / 180;
  function sin(d) { return Math.sin(d * rad); }
  function cos(d) { return Math.cos(d * rad); }
  function tan(d) { return Math.tan(d * rad); }
  function asin(x) { return Math.asin(x) / rad; }
  function acos(x) { return Math.acos(x) / rad; }
  function atan2(y, x) { return Math.atan2(y, x) / rad; }
  function fix(a, b) { a = a - b * Math.floor(a / b); return a < 0 ? a + b : a; }
  function sun(jd) {
    var D = jd - 2451545, g = fix(357.529 + 0.98560028 * D, 360), q = fix(280.459 + 0.98564736 * D, 360);
    var L = fix(q + 1.915 * sin(g) + 0.02 * sin(2 * g), 360), e = 23.439 - 0.00000036 * D;
    var RA = atan2(cos(e) * sin(L), cos(L)) / 15;
    return { dec: asin(sin(e) * sin(L)), eqt: fix(q / 15 - fix(RA, 24) + 12, 24) - 12 };
  }
  function ymd(tz, date) {
    var o = {};
    new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" })
      .formatToParts(date).forEach(function (x) { o[x.type] = x.value; });
    return [+o.year, +o.month, +o.day];
  }
  function times(c, date) {
    var d = ymd(c.tz, date), base = Date.UTC(d[0], d[1] - 1, d[2]), jd0 = base / 864e5 + 2440587.5;
    function at(h) { return sun(jd0 + h / 24); }
    function T(ang, h) { var s = at(h); return acos((-sin(ang) - sin(s.dec) * sin(c.lat)) / (cos(s.dec) * cos(c.lat))) / 15; }
    var dh = 12 - c.lng / 15 - at(12 - c.lng / 15).eqt;
    var sr = dh - T(0.833, dh - 6), ss = dh + T(0.833, dh + 6);
    var s3 = at(dh + 3), asrAng = -Math.atan(1 / ((c.h || 1) + tan(Math.abs(c.lat - s3.dec)))) / rad, asr = dh + T(asrAng, dh + 3);
    var night = 24 - (ss - sr);
    var fj = dh - T(c.f, dh - 8); if (isNaN(fj)) fj = sr - night * c.f / 60;
    var is = c.i < 0 ? ss + (-c.i) / 60 : dh + T(c.i, dh + 8); if (isNaN(is)) is = ss + night * c.i / 60;
    /* two minutes of caution after Dhuhr, Asr, Maghrib and Isha begin; none on Fajr or sunrise, which mark ends */
    function t(h, m) { return new Date(base + (h + m / 60) * 36e5); }
    return [["Fajr", t(fj, 0)], ["Sunrise", t(sr, 0)], ["Dhuhr", t(dh, 2)], ["Asr", t(asr, 2)], ["Maghrib", t(ss, 2)], ["Isha", t(is, 2)]];
  }
  function span(mins) { return mins < 60 ? mins + " min" : Math.floor(mins / 60) + " h " + (mins % 60) + " min"; }

  var sel = document.getElementById("city"), next = document.getElementById("next"),
      dateEl = document.getElementById("date"), box = document.getElementById("times");
  if (sel && window.Intl && Intl.DateTimeFormat.prototype.formatToParts) try {
    sel.textContent = "";
    CITIES.forEach(function (c, k) { var o = document.createElement("option"); o.value = k; o.textContent = c.n; sel.appendChild(o); });
    var pick = 0;
    try { var z = Intl.DateTimeFormat().resolvedOptions().timeZone; CITIES.forEach(function (c, k) { if (c.tz === z) pick = k; }); } catch (e) {}
    sel.value = pick; sel.disabled = false;
    var render = function () {
      var c = CITIES[+sel.value], now = new Date();
      var list = times(c, now), fmt = new Intl.DateTimeFormat("en", { timeZone: c.tz, hour: "numeric", minute: "2-digit" });
      var nx = null;
      list.forEach(function (p) { if (!nx && p[0] !== "Sunrise" && p[1] > now) nx = p; });
      if (!nx) nx = times(c, new Date(now.getTime() + 864e5))[0];
      next.textContent = "";
      var em = document.createElement("em"); em.textContent = nx[0];
      next.appendChild(em); next.appendChild(document.createTextNode(" in " + span(Math.round((nx[1] - now) / 6e4))));
      dateEl.textContent = new Intl.DateTimeFormat("en", { timeZone: c.tz, weekday: "long", month: "long", day: "numeric" }).format(now);
      box.textContent = "";
      list.forEach(function (p) {
        var d = document.createElement("div"); if (p === nx) d.className = "on";
        var a = document.createElement("span"); a.textContent = p[0];
        var b = document.createElement("b"); b.textContent = fmt.format(p[1]);
        d.appendChild(a); d.appendChild(b); box.appendChild(d);
      });
    };
    sel.addEventListener("change", render);
    render();
    setInterval(render, 60000);
  } catch (err) { /* an old browser: the page still reads without the times */ }

  /* ---- the sky behind the page, blending from Fajr to Isha (the app's own sky colours) ---- */
  var SKIES = {
    fajr: ["#171e4c", "#615385", "#e6997f"], sunrise: ["#4d80cc", "#9eb3db", "#facc94"],
    dhuhr: ["#246bcc", "#5c9eeb", "#9ed1f7"], asr: ["#386bbd", "#8f9ec7", "#f5c280"],
    maghrib: ["#382966", "#bd5c5c", "#faa35c"], isha: ["#050d24", "#0f1a42", "#1f2b61"],
    night: ["#03081a", "#060c24", "#0b1433"], why: ["#03081a", "#060c24", "#0b1433"]
  };
  function hex(s) { return [1, 3, 5].map(function (i) { return parseInt(s.slice(i, i + 2), 16); }); }
  function mix(a, b, t) { var x = hex(a), y = hex(b); return "rgb(" + x.map(function (v, i) { return Math.round(v + (y[i] - v) * t); }).join(",") + ")"; }
  /* text sits on dark cards, and the light bottom of the midday skies is kept behind a soft veil */
  var bg = document.getElementById("skybg");
  /* ---- the sun crossing the sky ---- */
  var orb = document.getElementById("orb");
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var secs = Array.prototype.slice.call(document.querySelectorAll("main section"));
  var links = Array.prototype.slice.call(document.querySelectorAll(".days a"));
  var ticking = false;
  function frame() {
    ticking = false;
    var w = innerWidth, h = innerHeight, mid = scrollY + h * 0.45, cur = "", k = 0;
    secs.forEach(function (s, n) { if (s.offsetTop <= mid) { k = n; cur = s.id === "why" || s.id === "night" ? "isha" : s.id; } });
    var s0 = secs[k], s1 = secs[k + 1] || s0, f = Math.min(1, Math.max(0, (mid - s0.offsetTop) / s0.offsetHeight));
    /* the sun rises through Sunrise, peaks at Dhuhr and sets at the end of Maghrib (sections 1 to 4); then the moon */
    if (orb && !reduce) {
      var night = k >= 5, q = Math.min(1, Math.max(0, (k + f - 0.6) / 4.4));
      var x = w * 0.06 + q * w * 0.84, y = h * 0.62 - Math.sin(q * Math.PI) * h * 0.5;
      orb.className = night ? "orb moon" : "orb";
      orb.style.transform = night ? "translate(" + (w * 0.88) + "px," + (h * 0.12) + "px)" : "translate(" + (x - 38) + "px," + y + "px)";
    }
    if (bg) {
      var e = f < 0.55 ? 0 : (f - 0.55) / 0.45, A = SKIES[s0.id], B = SKIES[s1.id];
      bg.style.background = "linear-gradient(" + mix(A[0], B[0], e) + "," + mix(A[1], B[1], e) + "," + mix(A[2], B[2], e) + ")";
    }
    links.forEach(function (a) { var on = a.getAttribute("href") === "#" + cur; a.classList.toggle("on", on); if (on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
  }
  function ask() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  addEventListener("scroll", ask, { passive: true });
  addEventListener("resize", ask);
  frame();
})();
