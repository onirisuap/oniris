/* ONIRIS · posizioni di Sole, Luna, pianeti e stelle luminose, calcolate sul dispositivo.
   Formule a bassa precisione (metodo di Paul Schlyter): errore tipico inferiore a un grado.
   Usato dalla pagina Cielo, dalle schede dei casi e dal Mirino. */
(function (root) {
  'use strict';
  var STARS = [['Sirio', 101.29, -16.72, -1.4], ['Canopo', 95.99, -52.7, -0.7], ['Arturo', 213.92, 19.18, 0], ['Vega', 279.23, 38.78, 0], ['Capella', 79.17, 46.0, 0.1], ['Rigel', 78.63, -8.2, 0.1], ['Procione', 114.83, 5.22, 0.4], ['Betelgeuse', 88.79, 7.41, 0.5], ['Achernar', 24.43, -57.24, 0.5], ['Altair', 297.7, 8.87, 0.8], ['Aldebaran', 68.98, 16.51, 0.9], ['Antares', 247.35, -26.43, 1.0], ['Spica', 201.3, -11.16, 1.0], ['Polluce', 116.33, 28.03, 1.1], ['Fomalhaut', 344.41, -29.62, 1.2], ['Deneb', 310.36, 45.28, 1.3], ['Regolo', 152.09, 11.97, 1.4], ['Acrux', 186.65, -63.1, 0.8], ['Castore', 113.65, 31.89, 1.6], ['Bellatrix', 81.28, 6.35, 1.6], ['Alnilam', 84.05, -1.2, 1.7], ['Alnitak', 85.19, -1.94, 1.8], ['Mintaka', 83.0, -0.3, 2.2], ['Saiph', 86.94, -9.67, 2.1], ['Polare', 37.95, 89.26, 2.0], ['Dubhe', 165.93, 61.75, 1.8], ['Merak', 165.46, 56.38, 2.4], ['Phecda', 178.46, 53.69, 2.4], ['Megrez', 183.86, 57.03, 3.3], ['Alioth', 193.51, 55.96, 1.8], ['Mizar', 200.98, 54.93, 2.2], ['Alkaid', 206.89, 49.31, 1.9], ['Mirfak', 51.08, 49.86, 1.8], ['Elnath', 81.57, 28.61, 1.7]];
  var LINES = [['Betelgeuse', 'Bellatrix'], ['Bellatrix', 'Mintaka'], ['Mintaka', 'Alnilam'], ['Alnilam', 'Alnitak'], ['Alnitak', 'Betelgeuse'], ['Alnitak', 'Saiph'], ['Mintaka', 'Rigel'], ['Dubhe', 'Merak'], ['Merak', 'Phecda'], ['Phecda', 'Megrez'], ['Megrez', 'Dubhe'], ['Megrez', 'Alioth'], ['Alioth', 'Mizar'], ['Mizar', 'Alkaid']];
  var PL = { mercury: ['Mercurio', '#D8CFBF'], venus: ['Venere', '#FFF3C4'], mars: ['Marte', '#FF8A5B'], jupiter: ['Giove', '#F6D7A0'], saturn: ['Saturno', '#E8D39A'] };
  var R = Math.PI / 180;
  function rev(x) { return ((x % 360) + 360) % 360; }
  function kep(M, e) { var E = M + e / R * Math.sin(M * R) * (1 + e * Math.cos(M * R)); for (var i = 0; i < 8; i++) E = E - (E - e / R * Math.sin(E * R) - M) / (1 - e * Math.cos(E * R)); return E; }

  // date: oggetto Date (istante UTC); lat, lon in gradi (est positivo). Restituisce altezza e azimut (da nord, in senso orario).
  function sky(date, lat, lon) {
    var d = date.getTime() / 864e5 - 10956, ut = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
    var EL = {
      sun: [0, 0, 282.9404 + 4.70935e-5 * d, 1, 0.016709 - 1.151e-9 * d, 356.047 + 0.9856002585 * d],
      moon: [125.1228 - 0.0529538083 * d, 5.1454, 318.0634 + 0.1643573223 * d, 60.2666, 0.0549, 115.3654 + 13.0649929509 * d],
      mercury: [48.3313 + 3.24587e-5 * d, 7.0047 + 5e-8 * d, 29.1241 + 1.01444e-5 * d, 0.387098, 0.205635 + 5.59e-10 * d, 168.6562 + 4.0923344368 * d],
      venus: [76.6799 + 2.4659e-5 * d, 3.3946 + 2.75e-8 * d, 54.891 + 1.38374e-5 * d, 0.72333, 0.006773 - 1.302e-9 * d, 48.0052 + 1.6021302244 * d],
      mars: [49.5574 + 2.11081e-5 * d, 1.8497 - 1.78e-8 * d, 286.5016 + 2.92961e-5 * d, 1.523688, 0.093405 + 2.516e-9 * d, 18.6021 + 0.5240207766 * d],
      jupiter: [100.4542 + 2.76854e-5 * d, 1.303 - 1.557e-7 * d, 273.8777 + 1.64505e-5 * d, 5.20256, 0.048498 + 4.469e-9 * d, 19.895 + 0.0830853001 * d],
      saturn: [113.6634 + 2.3898e-5 * d, 2.4886 - 1.081e-7 * d, 339.3939 + 2.97661e-5 * d, 9.55475, 0.055546 - 9.499e-9 * d, 316.967 + 0.0334442282 * d]
    };
    function helio(k) {
      var N = EL[k][0], i = EL[k][1], w = EL[k][2], a = EL[k][3], e = EL[k][4], M = rev(EL[k][5]), E = kep(M, e);
      var xv = a * (Math.cos(E * R) - e), yv = a * Math.sqrt(1 - e * e) * Math.sin(E * R), v = Math.atan2(yv, xv) / R, r = Math.hypot(xv, yv);
      return [r * (Math.cos(N * R) * Math.cos((v + w) * R) - Math.sin(N * R) * Math.sin((v + w) * R) * Math.cos(i * R)),
              r * (Math.sin(N * R) * Math.cos((v + w) * R) + Math.cos(N * R) * Math.sin((v + w) * R) * Math.cos(i * R)),
              r * Math.sin((v + w) * R) * Math.sin(i * R), M, r];
    }
    var sN = EL.sun, sM = rev(sN[5]), sE = kep(sM, sN[4]), sxv = Math.cos(sE * R) - sN[4], syv = Math.sqrt(1 - sN[4] * sN[4]) * Math.sin(sE * R);
    var slon = rev(Math.atan2(syv, sxv) / R + sN[2]), sr = Math.hypot(sxv, syv);
    var xs = sr * Math.cos(slon * R), ys = sr * Math.sin(slon * R), ecl = (23.4393 - 3.563e-7 * d) * R;
    function toEq(x, y, z) { var ye = y * Math.cos(ecl) - z * Math.sin(ecl), ze = y * Math.sin(ecl) + z * Math.cos(ecl); return [rev(Math.atan2(ye, x) / R), Math.atan2(ze, Math.hypot(x, ye)) / R]; }
    var lst = rev(sM + sN[2] + 180 + ut * 15 + lon);
    function hor(ra, dec) {
      var ha = (lst - ra) * R, x = Math.cos(ha) * Math.cos(dec * R), y = Math.sin(ha) * Math.cos(dec * R), z = Math.sin(dec * R);
      var xh = x * Math.sin(lat * R) - z * Math.cos(lat * R), zh = x * Math.cos(lat * R) + z * Math.sin(lat * R);
      return [Math.asin(zh) / R, rev(Math.atan2(y, xh) / R + 180)];
    }
    var out = [], a;
    a = hor.apply(null, toEq(xs, ys, 0)); out.push({ k: 'sun', n: 'Sole', alt: a[0], az: a[1] });
    var mh = helio('moon'), Mm = mh[3], mlon = Math.atan2(mh[1], mh[0]) / R, mlat = Math.atan2(mh[2], Math.hypot(mh[0], mh[1])) / R;
    var Ls = rev(sM + sN[2]), Lm = rev(EL.moon[0] + EL.moon[2] + Mm), Dd = Lm - Ls, F = Lm - EL.moon[0];
    mlon += -1.274 * Math.sin((Mm - 2 * Dd) * R) + 0.658 * Math.sin(2 * Dd * R) - 0.186 * Math.sin(sM * R) - 0.059 * Math.sin((2 * Mm - 2 * Dd) * R) - 0.057 * Math.sin((Mm - 2 * Dd + sM) * R) + 0.053 * Math.sin((Mm + 2 * Dd) * R) + 0.046 * Math.sin((2 * Dd - sM) * R) + 0.041 * Math.sin((Mm - sM) * R);
    mlat += -0.173 * Math.sin((F - 2 * Dd) * R) - 0.055 * Math.sin((Mm - F - 2 * Dd) * R) - 0.046 * Math.sin((Mm + F - 2 * Dd) * R);
    a = hor.apply(null, toEq(Math.cos(mlon * R) * Math.cos(mlat * R), Math.sin(mlon * R) * Math.cos(mlat * R), Math.sin(mlat * R)));
    var el = rev(mlon - slon);
    out.push({ k: 'moon', n: 'Luna', alt: a[0], az: a[1], frac: (1 - Math.cos(el * R)) / 2, wax: el < 180 });
    var MAG = { mercury: [-0.36, 0.027], venus: [-4.34, 0.013], mars: [-1.51, 0.016], jupiter: [-9.25, 0.014], saturn: [-9.0, 0.044] };
    Object.keys(PL).forEach(function (k) {
      var h = helio(k), gx = h[0] + xs, gy = h[1] + ys, gz = h[2], Rg = Math.hypot(gx, gy, gz), r = h[4];
      var fv = Math.acos(Math.max(-1, Math.min(1, (r * r + Rg * Rg - sr * sr) / (2 * r * Rg)))) / R;
      var mag = MAG[k][0] + 5 * Math.log10(r * Rg) + MAG[k][1] * fv;
      if (k === 'mercury') mag += 2.2e-13 * Math.pow(fv, 6);
      if (k === 'venus') mag += 4.2e-7 * fv * fv * fv;
      if (k === 'saturn') {
        var los = Math.atan2(gy, gx), las = Math.atan2(gz, Math.hypot(gx, gy)), ir = 28.06 * R, Nr = (169.51 + 3.82e-5 * d) * R;
        var B = Math.asin(Math.sin(las) * Math.cos(ir) - Math.cos(las) * Math.sin(ir) * Math.sin(los - Nr));
        mag += -2.6 * Math.abs(Math.sin(B)) + 1.2 * Math.sin(B) * Math.sin(B);
      }
      var q = hor.apply(null, toEq(gx, gy, gz));
      out.push({ k: 'pl', id: k, n: PL[k][0], col: PL[k][1], alt: q[0], az: q[1], mag: mag });
    });
    STARS.forEach(function (s) { var q = hor(s[1], s[2]); out.push({ k: 'star', n: s[0], mag: s[3], alt: q[0], az: q[1] }); });
    return out;
  }
  function dir(az) { return ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'][Math.round(rev(az) / 45) % 8]; }
  function dirLunga(az) { return ['nord', 'nord-est', 'est', 'sud-est', 'sud', 'sud-ovest', 'ovest', 'nord-ovest'][Math.round(rev(az) / 45) % 8]; }
  var A = { sky: sky, dir: dir, dirLunga: dirLunga, STARS: STARS, LINES: LINES, PL: PL };
  if (typeof module !== 'undefined' && module.exports) module.exports = A; else root.ONIRIS_ASTRO = A;
})(this);
