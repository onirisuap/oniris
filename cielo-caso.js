/* ONIRIS · il cielo sul luogo di un caso, all'ora indicata nella scheda (o a un'ora scelta con il cursore).
   Le posizioni sono calcolate nel browser da astro.js. */
(function () {
  'use strict';
  var box = document.getElementById('skyw'), A = window.ONIRIS_ASTRO;
  if (!box || !A) return;
  var cv = document.getElementById('skyc'), rng = document.getElementById('skyr'), out = document.getElementById('skyo');
  var st = document.getElementById('skys'), back = document.getElementById('skyb');
  // data-off: tratti di [inizio in ms, scarto da UTC in minuti], per i giorni del cambio dell'ora legale
  var t0 = +box.dataset.t0, seg = JSON.parse(box.dataset.off), lat = +box.dataset.lat, lon = +box.dataset.lon;
  function off(t) { var o = seg[0][1]; seg.forEach(function (s) { if (t >= s[0]) o = s[1]; }); return o; }
  var MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  var R = Math.PI / 180;
  box.hidden = false;

  function locale(t) { return new Date(t + off(t) * 60e3); }
  function hhmm(t) { var d = locale(t); return d.getUTCHours() + ':' + String(d.getUTCMinutes()).padStart(2, '0'); }
  function giorno(t) { var d = locale(t); return d.getUTCDate() + ' ' + MESI[d.getUTCMonth()]; }
  function utc(t) { var o = off(t); return 'UTC' + (o >= 0 ? '+' : '−') + Math.floor(Math.abs(o) / 60) + (Math.abs(o) % 60 ? ':' + String(Math.abs(o) % 60).padStart(2, '0') : ''); }

  function draw() {
    var t = t0 + (+rng.value) * 600e3, objs = A.sky(new Date(t), lat, lon);
    var dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = Math.round(Math.min(Math.max(W * 0.86, 300), 520));
    cv.style.height = H + 'px';
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    var ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    var cx = W / 2, cy = H / 2, Rr = Math.min(W, H) / 2 - 30;
    function P(alt, az) { var r = Rr * (90 - alt) / 90, a = az * R; return [cx - r * Math.sin(a), cy - r * Math.cos(a)]; }
    var sun = objs[0], day = sun.alt > -6, twi = sun.alt > -12 && !day;
    var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Rr);
    g.addColorStop(0, day ? '#1C3A5A' : twi ? '#0C1A30' : '#050B16'); g.addColorStop(1, day ? '#2B5277' : twi ? '#16284A' : '#0A1424');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, Rr, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(127,227,214,0.10)'; ctx.lineWidth = 1;
    [30, 60].forEach(function (a) { ctx.beginPath(); ctx.arc(cx, cy, Rr * (90 - a) / 90, 0, 7); ctx.stroke(); });
    for (var az = 0; az < 360; az += 45) { var q = P(0, az); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(q[0], q[1]); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(127,227,214,0.5)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(cx, cy, Rr, 0, 7); ctx.stroke();
    var by = {}; objs.forEach(function (o) { by[o.n] = o; });
    ctx.strokeStyle = 'rgba(155,190,255,0.28)'; ctx.lineWidth = 1;
    A.LINES.forEach(function (l) { var a = by[l[0]], b = by[l[1]]; if (a.alt > 0 && b.alt > 0 && !day) { var p = P(a.alt, a.az), q = P(b.alt, b.az); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); } });
    ctx.font = '11px "JetBrains Mono", monospace';
    objs.forEach(function (o) {
      if (o.alt <= 0) return;
      var p = P(o.alt, o.az), x = p[0], y = p[1], dx = x > cx + Rr * 0.4 ? -1 : 1;
      ctx.textAlign = dx > 0 ? 'left' : 'right';
      if (o.k === 'sun') {
        var h = ctx.createRadialGradient(x, y, 0, x, y, 26); h.addColorStop(0, 'rgba(255,214,120,0.9)'); h.addColorStop(1, 'rgba(255,214,120,0)');
        ctx.fillStyle = h; ctx.beginPath(); ctx.arc(x, y, 26, 0, 7); ctx.fill();
        ctx.fillStyle = '#FFE39A'; ctx.beginPath(); ctx.arc(x, y, 8, 0, 7); ctx.fill();
        ctx.font = '600 12px "JetBrains Mono", monospace'; ctx.fillStyle = '#FFE39A'; ctx.fillText('SOLE', x + 14 * dx, y + 4); ctx.font = '11px "JetBrains Mono", monospace';
      } else if (o.k === 'star') {
        if (day) return;
        var r = Math.max(0.8, 2.8 - o.mag * 0.7);
        ctx.fillStyle = 'rgba(230,237,247,' + (twi ? 0.55 : 0.85) + ')'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
        if (o.mag < 0.6) { ctx.fillStyle = 'rgba(169,182,202,0.75)'; ctx.fillText(o.n, x + 6 * dx, y + 4); }
      } else if (o.k === 'pl') {
        if (day && o.mag > -3.5) return;
        var hl = ctx.createRadialGradient(x, y, 0, x, y, 16); hl.addColorStop(0, o.col + 'AA'); hl.addColorStop(1, o.col + '00');
        ctx.fillStyle = hl; ctx.beginPath(); ctx.arc(x, y, 16, 0, 7); ctx.fill();
        ctx.fillStyle = o.col; ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill();
        ctx.font = '600 12px "JetBrains Mono", monospace'; ctx.fillStyle = o.col; ctx.fillText(o.n.toUpperCase(), x + 9 * dx, y + 4); ctx.font = '11px "JetBrains Mono", monospace';
      } else if (o.k === 'moon') {
        var hm = ctx.createRadialGradient(x, y, 0, x, y, 34); hm.addColorStop(0, 'rgba(242,238,220,0.35)'); hm.addColorStop(1, 'rgba(242,238,220,0)');
        ctx.fillStyle = hm; ctx.beginPath(); ctx.arc(x, y, 34, 0, 7); ctx.fill();
        ctx.fillStyle = '#2A2C30'; ctx.beginPath(); ctx.arc(x, y, 10, 0, 7); ctx.fill();
        ctx.save(); ctx.beginPath(); ctx.arc(x, y, 10, 0, 7); ctx.clip();
        var sh = (1 - 2 * o.frac) * 20 * (o.wax ? 1 : -1);
        ctx.fillStyle = '#F2EEDC'; ctx.beginPath(); ctx.arc(x, y, 10, 0, 7); ctx.fill();
        ctx.fillStyle = '#2A2C30'; ctx.beginPath(); ctx.arc(x - sh, y, 10, 0, 7); ctx.fill(); ctx.restore();
        ctx.font = '600 12px "JetBrains Mono", monospace'; ctx.fillStyle = '#F2EEDC'; ctx.fillText('LUNA ' + Math.round(o.frac * 100) + '%', x + 15 * dx, y + 4); ctx.font = '11px "JetBrains Mono", monospace';
      }
    });
    ctx.font = '600 14px "Space Grotesk", sans-serif'; ctx.fillStyle = '#7FE3D6'; ctx.textAlign = 'center';
    [['N', 0], ['E', 90], ['S', 180], ['O', 270]].forEach(function (c) { var r = Rr + 16, a = c[1] * R; ctx.fillText(c[0], cx - r * Math.sin(a), cy - r * Math.cos(a) + 5); });
    ctx.font = '11px "JetBrains Mono", monospace'; ctx.fillStyle = 'rgba(169,182,202,0.8)'; ctx.fillText('ZENIT', cx, cy - 6);

    // didascalia in testo, letta anche dagli screen reader
    var moon = objs[1], pl = objs.filter(function (o) { return o.k === 'pl' && o.alt > 0 && (!day || o.mag < -3.5); }).sort(function (a, b) { return a.mag - b.mag; });
    var stato = sun.alt > 0 ? 'giorno, Sole a ' + Math.round(sun.alt) + '° verso ' + A.dir(sun.az) : sun.alt > -6 ? 'crepuscolo' : sun.alt > -12 ? 'cielo quasi buio' : 'buio';
    var luna = moon.frac <= 0.03 ? 'luna nuova' : 'Luna ' + Math.round(moon.frac * 100) + '% ' + (moon.alt > 0 ? 'a ' + Math.round(moon.alt) + '° verso ' + A.dir(moon.az) : "sotto l'orizzonte");
    var pian = pl.length ? 'pianeti: ' + pl.map(function (o) { return o.n + ' ' + Math.round(o.alt) + '° ' + A.dir(o.az); }).join(', ') : "nessun pianeta luminoso sopra l'orizzonte";
    out.textContent = hhmm(t) + (giorno(t) !== giorno(t0) ? ' del ' + giorno(t) : '');
    st.textContent = 'Ora locale ' + utc(t) + ' · ' + stato + ' · ' + luna + ' · ' + pian + '.';
    cv.setAttribute('aria-label', 'Mappa del cielo alle ' + hhmm(t) + ' del ' + giorno(t) + ': ' + stato + ', ' + luna + ', ' + pian + '.');
    back.hidden = +rng.value === 0;
  }
  rng.addEventListener('input', draw);
  back.addEventListener('click', function () { rng.value = 0; draw(); rng.focus(); });
  var w = 0; window.addEventListener('resize', function () { if (cv.clientWidth !== w) { w = cv.clientWidth; draw(); } });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
  draw();
})();
