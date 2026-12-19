// The sky at the top and the tour of the app. No libraries, no network requests, nothing stored.
(function () {
  document.documentElement.classList.add('js');
  var $ = function (id) { return document.getElementById(id); };
  var H = 205, A = 165;                                   // horizon line, height of the arc
  var alt = function (t) { return Math.sin((t - 6) / 12 * Math.PI); };
  var X = function (t) { return 30 + t / 24 * 940; };
  var Y = function (t) { var a = alt(t); return H - a * (a > 0 ? A : 95); };
  var day = [[4.6, 'Fajr'], [6, 'Sunrise'], [12.25, 'Dhuhr'], [15.4, 'Asr'], [18, 'Maghrib'], [19.5, 'Isha']];
  var phases = [
    [0, 'Night', 'Isha has begun, and Fajr is still to come.'],
    [4.6, 'Fajr', 'Begins at dawn, with the first light along the horizon, and ends at sunrise.'],
    [6, 'Morning', 'The sun is up and Fajr has ended. The next prayer is Dhuhr.'],
    [11.8, 'Zenith', 'The sun’s highest point: urooj. Dhuhr begins just after it.'],
    [12.25, 'Dhuhr', 'Begins when the sun has passed its highest point.'],
    [15.4, 'Asr', 'Begins when shadows have grown to a set length. The schools differ on which, and Urooj lets you choose.'],
    [18, 'Maghrib', 'Begins when the sun has set.'],
    [19.5, 'Isha', 'Its time is tied to the fading twilight; the schools differ on the details.']];
  // sky colours by the sun's height: top, middle, horizon
  var skies = [[-1, [6, 12, 34], [10, 22, 54], [20, 34, 78]], [-.36, [10, 20, 54], [34, 44, 98], [92, 72, 120]],
    [-.05, [30, 44, 98], [134, 88, 124], [222, 134, 92]], [.2, [38, 84, 146], [112, 140, 178], [226, 180, 130]],
    [.5, [24, 78, 142], [62, 124, 184], [140, 180, 208]], [1, [20, 74, 142], [52, 118, 184], [128, 176, 210]]];
  function sky(a) {
    var i = 1; while (i < skies.length - 1 && a > skies[i][0]) i++;
    var p = skies[i - 1], q = skies[i], k = Math.max(0, Math.min(1, (a - p[0]) / (q[0] - p[0])));
    return [1, 2, 3].map(function (n) {
      return 'rgb(' + p[n].map(function (v, j) { return Math.round(v + (q[n][j] - v) * k); }).join(',') + ')';
    });
  }
  var d = ''; for (var t = 2; t <= 22.01; t += .25) d += (d ? 'L' : 'M') + X(t).toFixed(1) + ' ' + Y(t).toFixed(1);
  $('path').setAttribute('d', d);
  $('dots').innerHTML = day.map(function (p) {
    var x = X(p[0]), y = Y(p[0]), left = p[0] < 12, side = Math.abs(p[0] - 12) > 1;
    return '<circle cx="' + x + '" cy="' + y + '" r="5"/><text x="' + (x + (side ? (left ? -12 : 12) : 14)) + '" y="' + (y + (side ? -10 : 34)) +
      '" text-anchor="' + (side ? (left ? 'end' : 'start') : 'start') + '">' + p[1] + '</text>';
  }).join('');
  var shown = '';
  function set(t) {
    t = Math.max(2, Math.min(22, t));
    var a = alt(t), c = sky(a), s = $('sky').style, ph = phases[0];
    s.setProperty('--s1', c[0]); s.setProperty('--s2', c[1]); s.setProperty('--s3', c[2]);
    s.setProperty('--stars', Math.max(0, Math.min(.9, -a * 1.3 - .1)));
    $('sun').setAttribute('transform', 'translate(' + X(t) + ' ' + Y(t) + ')');
    $('sun').setAttribute('opacity', a < -.02 ? .45 : 1);
    phases.forEach(function (p) { if (t >= p[0]) ph = p; });
    $('time').value = t; $('time').setAttribute('aria-valuetext', ph[1]);
    if (shown !== ph[1]) { shown = ph[1]; $('phase').textContent = ph[1]; $('say').textContent = ph[2]; }
  }
  $('time').addEventListener('input', function () { set(+this.value); });
  var svg = $('arc'), drag = false;
  function at(e) { var r = svg.getBoundingClientRect(); var v = svg.viewBox.baseVal; set((v.x + (e.clientX - r.left) / r.width * v.width - 30) / 940 * 24); }
  svg.addEventListener('pointerdown', function (e) { drag = true; svg.setPointerCapture(e.pointerId); at(e); });
  svg.addEventListener('pointermove', function (e) { if (drag) at(e); });
  ['pointerup', 'pointercancel'].forEach(function (n) { svg.addEventListener(n, function () { drag = false; }); });
  // on a phone the picture is cut closer, so that its labels can be read
  var small = matchMedia('(max-width:760px)');
  function fit() { svg.setAttribute('viewBox', small.matches ? '100 -14 800 310' : '0 0 1000 330'); $('dots').setAttribute('font-size', small.matches ? 27 : 17); }
  small.addEventListener('change', fit); fit();
  set(12);

  var tabs = [].slice.call(document.querySelectorAll('.tabs button'));
  tabs.forEach(function (b, i) {
    b.id = 'tab-' + b.dataset.s;
    var im = i === 0 && $('shots').querySelector('img');   // the first screenshot is already in the page
    if (!im) {
      im = new Image(); im.alt = b.querySelector('b').textContent + ' in Urooj'; im.width = 640; im.height = 1391;
      im.loading = 'lazy'; im.decoding = 'async'; im.src = 'img/' + b.dataset.s + '.webp'; $('shots').appendChild(im);
    }
    b._im = im;
    b.addEventListener('click', function () { pick(i); });
    b.addEventListener('keydown', function (e) {
      var n = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (n) { e.preventDefault(); n = (i + n + tabs.length) % tabs.length; pick(n); tabs[n].focus(); }
    });
  });
  function pick(i) {
    tabs.forEach(function (b, n) {
      b.setAttribute('aria-selected', n === i); b.tabIndex = n === i ? 0 : -1;
      b._im.className = n === i ? 'on' : ''; b._im.setAttribute('aria-hidden', n !== i);
    });
    $('what').textContent = tabs[i].querySelector('span').textContent;
    $('cap').textContent = tabs[i].dataset.c;
    $('tour-panel').setAttribute('aria-labelledby', tabs[i].id);
    if (small.matches) { var row = tabs[i].parentNode; row.scrollTo({ left: tabs[i].offsetLeft - 20, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
  }
  pick(0);
})();
