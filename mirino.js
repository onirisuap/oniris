/* ONIRIS · Il mirino del cielo.
   Punti il telefono verso una luce e la pagina mostra quali astri e satelliti ci sono in quella direzione.
   Posizione, orientamento e calcoli restano sul dispositivo: nessun dato viene inviato. */
(function () {
  'use strict';
  var A = window.ONIRIS_ASTRO;
  if (!A) return;
  var $ = function (id) { return document.getElementById(id); };
  var R = Math.PI / 180;
  var CITTA = [['Roma', 41.9, 12.5], ['Milano', 45.46, 9.19], ['Torino', 45.07, 7.69], ['Venezia', 45.44, 12.33], ['Bologna', 44.49, 11.34],
    ['Firenze', 43.77, 11.25], ['Napoli', 40.85, 14.27], ['Bari', 41.12, 16.87], ['Palermo', 38.12, 13.36], ['Cagliari', 39.22, 9.12],
    ['Londra', 51.5, -0.13], ['Parigi', 48.86, 2.35], ['Madrid', 40.42, -3.7], ['Berlino', 52.52, 13.4], ['New York', 40.71, -74.0],
    ['Los Angeles', 34.05, -118.24], ['Città del Messico', 19.43, -99.13], ['Buenos Aires', -34.6, -58.38], ['Sydney', -33.87, 151.21], ['Tokyo', 35.68, 139.69]];
  var S = { lat: 41.9, lon: 12.5, az: 180, alt: 25, sensore: false, blocco: false, minuti: 0, sky: null, skyT: 0, sat: null, satVis: [], satT: 0, sporco: true };
  var COME = {
    Venere: 'Il punto più luminoso del cielo dopo la Luna, con una luce bianca e ferma. Si vede la sera verso ovest o il mattino verso est, mai a notte fonda.',
    Giove: 'Molto luminoso, con una luce bianca e ferma che non scintilla. Quando Venere non c\'è, spesso è il punto più brillante del cielo.',
    Marte: 'Una luce rossastra e ferma. La sua luminosità cambia molto da un anno all\'altro.',
    Saturno: 'Una luce giallina e ferma, meno brillante di Giove.',
    Mercurio: 'Sempre basso sull\'orizzonte, poco dopo il tramonto o poco prima dell\'alba, e difficile da vedere.',
    Luna: 'La Luna. Bassa sull\'orizzonte può sembrare enorme e arancione.',
    Sole: 'Il Sole: non guardarlo mai direttamente.',
    Sirio: 'La stella più brillante del cielo. Bassa sull\'orizzonte scintilla molto e cambia colore: è spesso scambiata per qualcosa di strano.',
    stella: 'Una stella: la sua luce scintilla, soprattutto vicino all\'orizzonte, e non si sposta rispetto alle altre.',
    iss: 'La Stazione spaziale internazionale: un punto molto luminoso che attraversa il cielo in pochi minuti, senza lampeggiare e senza rumore. A volte sparisce di colpo, quando entra nell\'ombra della Terra.',
    css: 'La stazione spaziale cinese Tiangong: un punto luminoso che attraversa il cielo in pochi minuti, senza lampeggiare.',
    starlink: 'Satelliti Starlink. Di solito sono troppo deboli per vederli dalle città; quelli lanciati da poco, invece, viaggiano in fila e si vedono bene, come un trenino di luci.',
    sat: 'Un satellite: un punto che si muove in modo costante, senza lampeggiare. Quasi sempre è debole.'
  };

  // ---------------------------------------------------------------- luogo e ora
  var sel = $('mir-citta');
  CITTA.forEach(function (c, i) { var o = document.createElement('option'); o.value = i; o.textContent = c[0]; sel.appendChild(o); });
  sel.addEventListener('change', function () { var c = CITTA[+sel.value]; S.lat = c[1]; S.lon = c[2]; $('mir-luogo').textContent = c[0]; aggiorna(); });
  $('mir-geo').addEventListener('click', function () {
    var n = $('mir-luogo');
    if (!navigator.geolocation) { n.textContent = 'il browser non permette di leggere la posizione: scegli una città'; return; }
    n.textContent = 'sto leggendo la posizione…';
    navigator.geolocation.getCurrentPosition(function (p) {
      S.lat = p.coords.latitude; S.lon = p.coords.longitude; n.textContent = 'la tua posizione (resta su questo dispositivo)'; aggiorna();
    }, function () { n.textContent = 'posizione non disponibile: scegli una città'; }, { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 });
  });
  $('mir-quando').addEventListener('change', function () { S.minuti = +this.value; aggiorna(); });
  function ora() { return new Date(Date.now() - S.minuti * 60e3); }
  function aggiorna() { S.skyT = 0; S.satT = 0; satIdx = null; S.sporco = true; }

  // ---------------------------------------------------------------- direzione: bussola del telefono o comandi a mano
  var rAz = $('mir-az'), rAlt = $('mir-alt');
  function daComandi() { if (S.sensore) return; S.az = +rAz.value; S.alt = +rAlt.value; S.sporco = true; }
  rAz.addEventListener('input', daComandi); rAlt.addEventListener('input', daComandi);
  var vs = null, offIos = null, ultimo = 0;
  function orientamento(ev) {
    if (S.blocco || ev.beta == null) return;
    var alpha = null;
    if (typeof ev.webkitCompassHeading === 'number' && ev.webkitCompassHeading >= 0) {
      // iPhone: la bussola dà la direzione del bordo superiore; la si aggancia all'orientamento relativo quando il telefono è inclinato in avanti
      var abs = 360 - ev.webkitCompassHeading;
      if (ev.beta > 15 && ev.beta < 80 && Math.abs(ev.gamma) < 25 && ev.alpha != null) {
        var d = ((abs - ev.alpha) % 360 + 540) % 360 - 180;
        offIos = offIos == null ? d : offIos + (((d - offIos) % 360 + 540) % 360 - 180) * 0.1;
      }
      alpha = offIos != null && ev.alpha != null ? ev.alpha + offIos : abs;
      var m = $('mir-msg'), t = offIos == null ? 'Per tarare la bussola tieni per un attimo il telefono davanti a te, come per leggere. Poi punta il retro del telefono verso la luce.'
        : 'Bussola pronta: punta il retro del telefono verso la luce. Se sembra sbagliata, muovi il telefono disegnando un 8 nell\'aria.';
      if (m.textContent !== t) m.textContent = t;
    } else if (ev.absolute || ev.type === 'deviceorientationabsolute') {
      alpha = ev.alpha;
    }
    if (alpha == null) return;
    var a = alpha * R, b = ev.beta * R, g = (ev.gamma || 0) * R;
    // direzione in cui guarda il retro del telefono (asse -z), in coordinate est-nord-alto
    var v = [-Math.cos(a) * Math.sin(g) - Math.sin(a) * Math.sin(b) * Math.cos(g),
      -Math.sin(a) * Math.sin(g) + Math.cos(a) * Math.sin(b) * Math.cos(g),
      -Math.cos(b) * Math.cos(g)];
    vs = vs ? vs.map(function (x, i) { return x * 0.75 + v[i] * 0.25; }) : v;
    var n = Math.hypot(vs[0], vs[1], vs[2]);
    S.az = ((Math.atan2(vs[0], vs[1]) / R) + 360) % 360; S.alt = Math.asin(vs[2] / n) / R;
    ultimo = Date.now(); S.sporco = true;
  }
  $('mir-sens').addEventListener('click', function () {
    var b = this, msg = $('mir-msg');
    if (S.sensore) { ferma(); return; }
    function avvia() {
      S.sensore = true; b.textContent = 'Usa i comandi a mano'; $('mir-man').hidden = true; $('mir-lock').hidden = false;
      if ('ondeviceorientationabsolute' in window) window.addEventListener('deviceorientationabsolute', orientamento);
      else window.addEventListener('deviceorientation', orientamento);
      msg.textContent = 'Punta il retro del telefono verso la luce. Se la bussola sembra sbagliata, muovi il telefono disegnando un 8 nell\'aria.';
      setTimeout(function () { if (S.sensore && !ultimo) { msg.textContent = 'Il telefono non fornisce la bussola: usa i comandi a mano qui sotto.'; ferma(); } }, 3000);
    }
    if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function') {
      DeviceOrientationEvent.requestPermission().then(function (r) { if (r === 'granted') avvia(); else msg.textContent = 'Senza il permesso per i sensori si usano i comandi a mano.'; })
        .catch(function () { msg.textContent = 'Senza il permesso per i sensori si usano i comandi a mano.'; });
    } else if (window.DeviceOrientationEvent) avvia();
    else msg.textContent = 'Questo dispositivo non ha la bussola: usa i comandi a mano.';
  });
  function ferma() {
    S.sensore = false; S.blocco = false; window.removeEventListener('deviceorientationabsolute', orientamento); window.removeEventListener('deviceorientation', orientamento);
    $('mir-sens').textContent = 'Usa la bussola del telefono'; $('mir-man').hidden = false; $('mir-lock').hidden = true; $('mir-lock').textContent = 'Blocca il mirino';
    rAz.value = Math.round(S.az); rAlt.value = Math.max(0, Math.round(S.alt)); S.sporco = true;
  }
  $('mir-lock').addEventListener('click', function () { S.blocco = !S.blocco; this.textContent = S.blocco ? 'Sblocca il mirino' : 'Blocca il mirino'; S.sporco = true; });

  // trascinando il cielo con il dito o con il mouse si cambia direzione (solo con i comandi a mano)
  var cv = $('mir-cv'), drag = null;
  cv.addEventListener('pointerdown', function (e) { if (S.sensore) return; drag = [e.clientX, e.clientY, S.az, S.alt]; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', function (e) {
    if (!drag) return;
    var k = 70 / Math.min(cv.clientWidth, cv.clientHeight);
    S.az = ((drag[2] - (e.clientX - drag[0]) * k) % 360 + 360) % 360; S.alt = Math.max(0, Math.min(90, drag[3] + (e.clientY - drag[1]) * k));
    rAz.value = Math.round(S.az); rAlt.value = Math.round(S.alt); S.sporco = true;
  });
  cv.addEventListener('pointerup', function () { drag = null; });

  // ---------------------------------------------------------------- satelliti (orbite pubbliche di CelesTrak, copia di ONIRIS su GitHub)
  $('mir-satbtn').addEventListener('click', function () {
    var b = this; b.disabled = true; b.textContent = 'Carico le orbite…';
    var KEY = 'oniris-sat-v2', TTL = 6 * 3600e3, OWN = 'https://raw.githubusercontent.com/onirisuap/oniris/dati/satelliti.json';
    function script(src) { return new Promise(function (ok, ko) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = ko; document.head.appendChild(s); }); }
    var lib = window.satellite ? Promise.resolve() : script('/satellite.min.js').catch(function () { return script('https://cdn.jsdelivr.net/npm/satellite.js@5.0.0/dist/satellite.min.js'); });
    var cache = null; try { cache = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { cache = null; }
    var dati = cache && Date.now() - cache.saved < TTL ? Promise.resolve(cache) : fetch(OWN, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (j) { if (!j.sat || j.sat.length < 1000) throw 0; j.saved = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(j)); } catch (e) {} return j; });
    Promise.all([lib, dati]).then(function (x) {
      var sat = window.satellite, L = x[1].sat, out = [], i = 0;
      (function blocco() {
        var fine = Math.min(L.length, i + 1500);
        for (; i < fine; i++) {
          var s = L[i]; if (s[1] === 'geo') continue;
          try { out.push({ n: s[0], c: s[1], rec: sat.twoline2satrec(s[2], s[3]) }); } catch (e) {}
        }
        if (i < L.length) { b.textContent = 'Preparo i satelliti… ' + Math.round(100 * i / L.length) + '%'; setTimeout(blocco, 0); return; }
        S.sat = out; S.satT = 0; S.sporco = true; b.textContent = 'Satelliti caricati'; $('mir-satnota').textContent = 'Orbite aggiornate al ' + x[1].t.replace('T', ' alle ').replace('Z', ' UTC') + '.';
      })();
    }).catch(function () { b.disabled = false; b.textContent = 'Riprova a caricare i satelliti'; $('mir-satnota').textContent = 'Non è stato possibile scaricare le orbite.'; });
  });
  function soleEci(d) {
    var n = d.getTime() / 864e5 - 10957.5, L = 280.46 + 0.9856474 * n, g = (357.528 + 0.9856003 * n) * R;
    var l = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * R, e = (23.439 - 4e-7 * n) * R;
    return [Math.cos(l), Math.cos(e) * Math.sin(l), Math.sin(e) * Math.sin(l)];
  }
  // ogni 30 secondi un giro completo, a blocchi per non bloccare la pagina, tiene da parte i satelliti vicini all'orizzonte o sopra;
  // ogni 2 secondi si ricalcolano solo quelli
  var satIdx = null, satGiro = 0, satInCorso = false;
  function giroCompleto(d) {
    var sat = window.satellite, gm = sat.gstime(d), oss = { latitude: S.lat * R, longitude: S.lon * R, height: 0.1 }, i = 0, idx = [];
    satInCorso = true;
    (function blocco() {
      var fine = Math.min(S.sat.length, i + 2500);
      for (; i < fine; i++) {
        var pv = sat.propagate(S.sat[i].rec, d);
        if (pv && pv.position && sat.ecfToLookAngles(oss, sat.eciToEcf(pv.position, gm)).elevation > -12 * R) idx.push(i);
      }
      if (i < S.sat.length) { setTimeout(blocco, 0); return; }
      satIdx = idx; satGiro = Date.now(); satInCorso = false; S.satT = 0;
    })();
  }
  function calcolaSat(d) {
    var sat = window.satellite, gm = sat.gstime(d), oss = { latitude: S.lat * R, longitude: S.lon * R, height: 0.1 }, sole = soleEci(d), out = [];
    var d2 = new Date(d.getTime() + 20e3), gm2 = sat.gstime(d2);
    for (var j = 0; j < satIdx.length; j++) {
      var s = S.sat[satIdx[j]], pv = sat.propagate(s.rec, d);
      if (!pv || !pv.position) continue;
      var p = pv.position, la = sat.ecfToLookAngles(oss, sat.eciToEcf(p, gm));
      if (la.elevation < 5 * R) continue;
      var dot = p.x * sole[0] + p.y * sole[1] + p.z * sole[2];
      var perp = Math.hypot(p.x - dot * sole[0], p.y - dot * sole[1], p.z - dot * sole[2]);
      if (dot < 0 && perp < 6371) continue; // nell'ombra della Terra: non si vede
      var p2 = sat.propagate(s.rec, d2), la2 = p2 && p2.position ? sat.ecfToLookAngles(oss, sat.eciToEcf(p2.position, gm2)) : la;
      var tipo = /^ISS \(/.test(s.n) ? 'iss' : /^CSS \(/.test(s.n) ? 'css' : s.c === 'sl' ? 'starlink' : 'sat';
      out.push({ n: s.n, t: tipo, alt: la.elevation / R, az: la.azimuth / R, alt2: la2.elevation / R, az2: la2.azimuth / R });
    }
    return out;
  }

  // ---------------------------------------------------------------- disegno
  var DIR = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
  function proietta(az, alt, az0, alt0, s) {
    var dl = (az - az0) * R, f = alt * R, f0 = alt0 * R;
    var cc = Math.sin(f0) * Math.sin(f) + Math.cos(f0) * Math.cos(f) * Math.cos(dl);
    if (cc < -0.2) return null;
    var k = 2 / (1 + cc);
    return [k * Math.cos(f) * Math.sin(dl) * s, -k * (Math.cos(f0) * Math.sin(f) - Math.sin(f0) * Math.cos(f) * Math.cos(dl)) * s, cc];
  }
  function sep(a1, h1, a2, h2) {
    var c = Math.sin(h1 * R) * Math.sin(h2 * R) + Math.cos(h1 * R) * Math.cos(h2 * R) * Math.cos((a1 - a2) * R);
    return Math.acos(Math.max(-1, Math.min(1, c))) / R;
  }
  var CONO = 20;
  function disegna() {
    var dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    var c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    var cx = W / 2, cy = H / 2, s = (Math.min(W, H) / 2) / (2 * Math.tan(36 * R / 2)), az0 = S.az, alt0 = S.alt;
    var sole = S.sky[0], giorno = sole.alt > -6;
    c.fillStyle = giorno ? '#14304A' : sole.alt > -12 ? '#0C1A30' : '#050B16'; c.fillRect(0, 0, W, H);
    // terreno sotto l'orizzonte
    c.beginPath(); var primo = true;
    for (var a = -110; a <= 110; a += 2) { var p = proietta(az0 + a, 0, az0, alt0, s); if (!p) continue; if (primo) { c.moveTo(cx + p[0], cy + p[1]); primo = false; } else c.lineTo(cx + p[0], cy + p[1]); }
    c.lineTo(W + 50, H + 400); c.lineTo(-50, H + 400); c.closePath(); c.fillStyle = 'rgba(10,18,28,0.96)'; c.fill();
    c.strokeStyle = 'rgba(127,227,214,0.55)'; c.lineWidth = 1.2; c.stroke();
    // cerchi di altezza e punti cardinali
    c.strokeStyle = 'rgba(127,227,214,0.12)'; c.lineWidth = 1;
    [30, 60].forEach(function (h) { c.beginPath(); var f = true; for (var a = -180; a <= 180; a += 3) { var p = proietta(az0 + a, h, az0, alt0, s); if (!p || p[2] < 0) { f = true; continue; } if (f) { c.moveTo(cx + p[0], cy + p[1]); f = false; } else c.lineTo(cx + p[0], cy + p[1]); } c.stroke(); });
    c.font = '600 14px "Space Grotesk", sans-serif'; c.textAlign = 'center'; c.fillStyle = '#7FE3D6';
    for (var i = 0; i < 8; i++) { var p = proietta(i * 45, 0, az0, alt0, s); if (p && p[2] > 0.1) c.fillText(DIR[i], cx + p[0], cy + p[1] + 18); }
    // costellazioni, stelle, pianeti, Luna, Sole
    var by = {}; S.sky.forEach(function (o) { by[o.n] = o; });
    c.strokeStyle = 'rgba(155,190,255,0.28)';
    A.LINES.forEach(function (l) { var a = by[l[0]], b = by[l[1]]; if (giorno || a.alt < 0 || b.alt < 0) return; var p = proietta(a.az, a.alt, az0, alt0, s), q = proietta(b.az, b.alt, az0, alt0, s); if (p && q && p[2] > 0 && q[2] > 0) { c.beginPath(); c.moveTo(cx + p[0], cy + p[1]); c.lineTo(cx + q[0], cy + q[1]); c.stroke(); } });
    c.font = '11px "JetBrains Mono", monospace'; c.textAlign = 'left';
    S.sky.forEach(function (o) {
      if (o.alt < -1) return;
      var p = proietta(o.az, o.alt, az0, alt0, s); if (!p || p[2] < 0) return;
      var x = cx + p[0], y = cy + p[1];
      if (o.k === 'star') {
        if (giorno) return;
        c.fillStyle = 'rgba(230,237,247,0.85)'; c.beginPath(); c.arc(x, y, Math.max(1, 3 - o.mag * 0.7), 0, 7); c.fill();
        if (o.mag < 1.3) { c.fillStyle = 'rgba(169,182,202,0.8)'; c.fillText(o.n, x + 7, y + 4); }
      } else if (o.k === 'pl') {
        if (giorno && o.mag > -3.5) return;
        c.fillStyle = o.col; c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill();
        c.font = '600 12px "JetBrains Mono", monospace'; c.fillStyle = o.col; c.fillText(o.n.toUpperCase(), x + 9, y + 4); c.font = '11px "JetBrains Mono", monospace';
      } else if (o.k === 'moon') {
        c.fillStyle = '#F2EEDC'; c.beginPath(); c.arc(x, y, 11, 0, 7); c.fill();
        c.font = '600 12px "JetBrains Mono", monospace'; c.fillText('LUNA', x + 15, y + 4); c.font = '11px "JetBrains Mono", monospace';
      } else if (o.k === 'sun') {
        c.fillStyle = '#FFE39A'; c.beginPath(); c.arc(x, y, 12, 0, 7); c.fill();
        c.font = '600 12px "JetBrains Mono", monospace'; c.fillText('SOLE', x + 16, y + 4); c.font = '11px "JetBrains Mono", monospace';
      }
    });
    // satelliti visibili, con un trattino nella direzione in cui si muovono
    // gli altri satelliti sono quasi tutti invisibili a occhio nudo: puntini tenui, senza scia
    var giaVisti = {};
    S.satVis.forEach(function (o) {
      var big = o.t === 'iss' || o.t === 'css';
      if (big && giaVisti[o.t]) return;
      var p = proietta(o.az, o.alt, az0, alt0, s); if (!p || p[2] < 0) return;
      var x = cx + p[0], y = cy + p[1];
      if (big) {
        giaVisti[o.t] = 1;
        var q = proietta(o.az2, o.alt2, az0, alt0, s);
        if (q) { c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, y); c.lineTo(cx + q[0], cy + q[1]); c.stroke(); c.lineWidth = 1; }
        c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(x, y, 4.5, 0, 7); c.fill();
        c.font = '600 12px "JetBrains Mono", monospace'; c.fillText(o.t === 'iss' ? 'ISS' : 'TIANGONG', x + 8, y - 6); c.font = '11px "JetBrains Mono", monospace';
      } else {
        c.fillStyle = 'rgba(155,175,215,0.38)'; c.beginPath(); c.arc(x, y, 1.4, 0, 7); c.fill();
      }
    });
    // il mirino
    var rr = s * 2 * Math.tan(CONO / 2 * R);
    c.strokeStyle = S.blocco ? '#F6B94C' : '#7FE3D6'; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, rr, 0, 7); c.stroke();
    c.lineWidth = 1.2; c.beginPath(); c.moveTo(cx - rr - 14, cy); c.lineTo(cx - rr + 10, cy); c.moveTo(cx + rr - 10, cy); c.lineTo(cx + rr + 14, cy);
    c.moveTo(cx, cy - rr - 14); c.lineTo(cx, cy - rr + 10); c.moveTo(cx, cy + rr - 10); c.lineTo(cx, cy + rr + 14); c.stroke();
    c.beginPath(); c.arc(cx, cy, 2.5, 0, 7); c.fillStyle = S.blocco ? '#F6B94C' : '#7FE3D6'; c.fill();
  }

  // ---------------------------------------------------------------- elenco di cosa c'è nel mirino
  function luminosita(o) {
    if (o.k === 'pl') return (o.mag < -3 ? 'molto luminos' : o.mag < 0 ? 'luminos' : 'poco luminos') + (o.n === 'Venere' ? 'a' : 'o');
    if (o.k === 'star') return o.mag < 0.5 ? 'molto luminosa' : 'luminosa';
    return '';
  }
  function testoElenco() {
    var sole = S.sky[0], buio = sole.alt < -6, out = [];
    S.sky.forEach(function (o) {
      if (o.alt < -0.5) return;
      if (o.k === 'star' && (!buio || o.mag > 1.6)) return;
      if (o.k === 'pl' && (sole.alt > -4 ? o.mag > -3.5 : o.mag > 1.6)) return;
      var d = sep(S.az, S.alt, o.az, o.alt); if (d > CONO) return;
      var tipo = o.k === 'pl' ? 'pianeta' : o.k === 'star' ? 'stella' : o.k === 'moon' ? 'satellite naturale della Terra' : 'stella del sistema solare';
      out.push({ d: d, n: o.n, tipo: tipo + (luminosita(o) ? ', ' + luminosita(o) : ''), come: COME[o.n] || (o.k === 'star' ? COME.stella : ''), k: o.k });
    });
    var sl = 0, altri = 0;
    S.satVis.forEach(function (o) {
      var d = sep(S.az, S.alt, o.az, o.alt); if (d > CONO || !buio) return;
      if (o.t === 'iss' || o.t === 'css') { if (!out.some(function (x) { return x.k === o.t; })) out.push({ d: d, n: o.t === 'iss' ? 'Stazione spaziale internazionale (ISS)' : 'Stazione spaziale cinese Tiangong', tipo: 'stazione spaziale, molto luminosa', come: COME[o.t], k: o.t }); }
      else if (o.t === 'starlink') sl++; else altri++;
    });
    out.sort(function (a, b) { return a.d - b.d; });
    if (sl || altri) {
      var parti = [];
      if (sl) parti.push(sl === 1 ? 'un satellite Starlink' : sl + ' satelliti Starlink');
      if (altri) parti.push(altri === 1 ? 'un altro satellite' : altri + ' altri satelliti');
      out.push({ d: 99, n: 'Nel cerchio ci sono anche ' + parti.join(' e '), tipo: 'quasi tutti troppo deboli per vederli a occhio nudo', come: sl ? COME.starlink : COME.sat, k: 'sat' });
    }
    return out;
  }
  var lista = $('mir-lista'), dove = $('mir-dove'), ultimoTesto = '';
  function scriviElenco() {
    var dir = A.dirLunga(S.az), el = testoElenco();
    dove.textContent = 'Stai puntando verso ' + dir + ' (' + Math.round(S.az) + '°), ' + (S.alt < 0 ? 'sotto l\'orizzonte' : Math.round(S.alt) + '° sopra l\'orizzonte') + (S.blocco ? ' · mirino bloccato' : '') + '.';
    var chiave = JSON.stringify(el.map(function (x) { return [x.n, Math.round(x.d)]; })) + S.sky[0].alt.toFixed(0) + !!S.sat;
    if (chiave === ultimoTesto) return; ultimoTesto = chiave;
    lista.textContent = '';
    if (!el.length) {
      var li = document.createElement('li'); li.className = 'vuoto';
      li.textContent = S.sky[0].alt > -4 ? 'In questa direzione non c\'è nessun astro abbastanza luminoso da vedersi con la luce del giorno.' :
        'In questa direzione non c\'è nessun astro luminoso' + (S.sat ? ' né satellite visibile' : '') + '. Potrebbe essere un aereo, un drone, una lanterna o un pallone.' + (S.sat ? '' : ' Carica i satelliti per controllare anche quelli.');
      lista.appendChild(li); return;
    }
    el.forEach(function (x) {
      var li = document.createElement('li'), h = document.createElement('strong'), m = document.createElement('span'), p = document.createElement('p');
      h.textContent = x.n; m.textContent = x.tipo + (x.d < 99 ? ' · a ' + Math.round(x.d) + '° dal centro del mirino' : ' · nella zona del mirino');
      p.textContent = x.come; li.appendChild(h); li.appendChild(m); if (x.come) li.appendChild(p); lista.appendChild(li);
    });
  }

  // ---------------------------------------------------------------- ciclo
  var ultimoElenco = 0;
  function ciclo() {
    var t = Date.now();
    if (!S.skyT || t - S.skyT > 1000) { S.sky = A.sky(ora(), S.lat, S.lon); S.skyT = t; S.sporco = true; }
    if (S.sat && !satInCorso && (!satIdx || t - satGiro > 30000)) giroCompleto(ora());
    if (S.sat && satIdx && (!S.satT || t - S.satT > 2000)) { S.satVis = calcolaSat(ora()); S.satT = t; S.sporco = true; }
    if (S.sporco && cv.clientWidth) { disegna(); S.sporco = false; }
    if (t - ultimoElenco > 300) { scriviElenco(); ultimoElenco = t; }
    requestAnimationFrame(ciclo);
  }
  window.addEventListener('resize', function () { S.sporco = true; });
  daComandi();
  requestAnimationFrame(ciclo);
})();
