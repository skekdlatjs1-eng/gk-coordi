/* 게임지식 코디 시뮬레이터 — 염색 색 계산 */
window.GKDye = function (D) {
  'use strict';
  function toLin(c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function toSrgb(x) { x = x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055; return x * 255; }
  function oklab(r, g, b) {
    r = toLin(r); g = toLin(g); b = toLin(b);
    var l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    var m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    var s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
  }
  function oklabToLin(L, a, b) {
    var l = L + 0.3963377774 * a + 0.2158037573 * b, m = L - 0.1055613458 * a - 0.0638541728 * b, s = L - 0.0894841775 * a - 1.2914855480 * b;
    l = l * l * l; m = m * m * m; s = s * s * s;
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.7076949080 * s];
  }
  function inGamut(c) { return c[0] >= -1e-4 && c[0] <= 1.0001 && c[1] >= -1e-4 && c[1] <= 1.0001 && c[2] >= -1e-4 && c[2] <= 1.0001; }
  function maxChroma(L, ca, sa) {
    if (L <= 0 || L >= 1) return 0;
    var lo = 0, hi = 0.45;
    if (inGamut(oklabToLin(L, hi * ca, hi * sa))) return hi;
    for (var i = 0; i < 16; i++) {
      var mid = (lo + hi) / 2;
      if (inGamut(oklabToLin(L, mid * ca, mid * sa))) lo = mid; else hi = mid;
    }
    return lo;
  }
  function lchToRgb(L, C, ca, sa) {
    var c = oklabToLin(L, C * ca, C * sa);
    return [toSrgb(Math.min(1, Math.max(0, c[0]))), toSrgb(Math.min(1, Math.max(0, c[1]))), toSrgb(Math.min(1, Math.max(0, c[2])))];
  }
  function hexLab(hx) { return oklab(parseInt(hx.slice(0, 2), 16), parseInt(hx.slice(2, 4), 16), parseInt(hx.slice(4, 6), 16)); }

  var lutCache = {};
  function lut(i) {
    if (lutCache[i]) return lutCache[i];
    var n = D.luts[i][0], hex = D.luts[i][1], c = new Uint8ClampedArray(Math.max(n, hex.length / 8) * 4);
    for (var k = 0; k < hex.length / 8; k++) for (var j = 0; j < 4; j++) c[k * 4 + j] = parseInt(hex.substr(k * 8 + j * 2, 2), 16);
    return (lutCache[i] = { n: n, c: c });
  }
  var G_GAMUT_KNEE = 0.65, G_DRIFT_GAIN = 2.4, G_WARM_DRIFT = 0.15, G_RED_COOL = 0.45;
  var G_COOL_HI = 0.50, G_COOL_LO = 0.40, G_AMBER = 0.85;
  var G_Y_LO = 60, G_Y_HI = 120, G_Y_FEATHER = 10, G_RED_WIN = 0.6109;
  var G_POLE_DESAT = 0.60, G_POLE_WIN = 0.6981, G_GRAY_BOOST = 1.4, G_SRC_REF = 0.12;
  var G_SRC_RESPECT = 0.10, G_SRC_FLOOR = 0.95, G_DRIFT_SPAN = 0.45, G_WARM_ROOM = 0.35;
  var G_TOP_KNEE = 0.12, G_BOT_KNEE = 0.04, G_WEB_PARITY = 1.0;
  var CURVE_HUE = [[0, -0.7, 1.4, 1.4], [0.5, 0, 1.4, 1.4], [1, 0.7, 1.4, 1.4]];
  var CURVE_CHROMA = [[0, 1.2, 0.4, 0.4], [0.5, 1.4, 0, 0], [1, 1.3, -0.2, -0.2]];
  var CURVE_STRENGTH = [[0, 0.5, 1.1111111, 1.1111111], [0.45, 1, 0, 0], [1, 1, 0, 0]];
  var CURVE_RESPONSE = [[-1, -0.3, 0, 0], [-0.5, -0.2, 0, 0], [0, 0, 0, 0], [0.5, 0.2, 0, 0], [1, 0.3, 0, 0]];
  function sat01(x) { return !(x > 0) ? 0 : (x > 1 ? 1 : x); }
  function curveAt(keys, t) {
    var n = keys.length;
    if (t <= keys[0][0]) return keys[0][1];
    if (t >= keys[n - 1][0]) return keys[n - 1][1];
    var i = 0;
    while (i < n - 2 && t > keys[i + 1][0]) i++;
    var k0 = keys[i], k1 = keys[i + 1], dt = k1[0] - k0[0];
    if (!(dt > 0)) return k0[1];
    var s = (t - k0[0]) / dt, s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * k0[1] + (s3 - 2 * s2 + s) * k0[3] * dt +
      (-2 * s3 + 3 * s2) * k1[1] + (s3 - s2) * k1[2] * dt;
  }
  function gamutC(L, ca, sa) {
    var lo = 0, hi = 0.42;
    for (var i = 0; i < 12; i++) {
      var m = (hi + lo) / 2, q = oklabToLin(L, m * ca, m * sa);
      if (q[0] < -0.0005 || q[1] < -0.0005 || q[2] < -0.0005 ||
        q[0] > 1.00049996 || q[1] > 1.00049996 || q[2] > 1.00049996) hi = m; else lo = m;
    }
    return lo;
  }
  function gamutPeakL(ca, sa) {
    var lo = 0, hi = 1;
    for (var i = 0; i < 16; i++) {
      var d = (hi - lo) / 3, m1 = lo + d, m2 = hi - d;
      if (gamutC(m1, ca, sa) < gamutC(m2, ca, sa)) lo = m1; else hi = m2;
    }
    return (hi + lo) / 2;
  }
  function arcOf(d) { return Math.atan2(Math.sin(d), Math.cos(d)); }
  function degOf(rad) { var d = rad * 180 / Math.PI; return d - 360 * Math.floor(d / 360); }
  function smooth01(x) { x = sat01(x); return x * x * (3 - 2 * x); }
  function yellowSnap(h) {
    var hm = degOf(h);
    var band = Math.min(smooth01((hm - (G_Y_LO - G_Y_FEATHER)) / G_Y_FEATHER),
      smooth01(((G_Y_HI + G_Y_FEATHER) - hm) / G_Y_FEATHER));
    var w = smooth01(sat01((113 - hm) / 3)) * band, a = arcOf(1.6581 - h);
    return { d: (a < 0 && w > 0) ? w * a : 0, band: band, w: w };
  }
  function softMin(x, top, k) { var th = top - k; return th >= x ? x : th + k * (1 - Math.exp(-(x - th) / k)); }
  function softMax(x, bot, k) { var th = bot + k; return x >= th ? x : th - k * (1 - Math.exp(-(th - x) / k)); }
  function gamutSqueeze(C, cmax) {
    if (!(cmax > 1e-5)) return 0;
    var r = C / cmax, k = G_GAMUT_KNEE;
    return k >= r ? C : cmax * (k + (1 - k) * (1 - Math.exp(-(r - k) / (1 - k))));
  }
  function solveSlot(p, hx) {
    var srcMin = p[7], srcMax = p[8], span = srcMax - srcMin;
    var srcCMax = p[9] > 0 ? p[9] : -1;
    var refL = p[10] < 0 ? 0.5 : Math.min(1, Math.max(0, p[10]));
    var isHair = !!p[11], liftFloor = p[12] || 0, liftContrast = p[13] || 0;
    var d = hexLab(hx), Cd = Math.sqrt(d[1] * d[1] + d[2] * d[2]);
    var c = sat01(sat01(Cd / 0.32) * (p[3] == null ? 1 : p[3]));
    var hueN = (Math.atan2(d[2], d[1]) / (2 * Math.PI) % 1 + 1) % 1;
    var pickH = c > 1e-4 ? Math.atan2(c * Math.sin(2 * Math.PI * hueN), c * Math.cos(2 * Math.PI * hueN)) : 0;
    var pickC = 0.32 * c;
    var raw = Math.max(-0.5, Math.min(0.5, curveAt(CURVE_RESPONSE, Math.max(-1, Math.min(1, d[0] - refL))))) + (p[4] || 0);
    var pickL = sat01(refL + raw);

    var darkW = sat01(1 - 2 * refL) * sat01(1 - (srcCMax < 0 ? 1 : srcCMax / 0.12));
    var contrast = Math.max(1, 1 + 0.700000048 * darkW);
    if (contrast > 1) {
      if (darkW > 0.001) { if (span > 1e-4) contrast = Math.min(contrast, (0.95 - srcMin) / span); }
      else {
        var mid0 = (srcMin + srcMax) / 2;
        if (mid0 < srcMax) contrast = Math.min(contrast, (0.95 - mid0) / (srcMax - mid0));
        if (mid0 > srcMin) contrast = Math.min(contrast, (mid0 - 0.05) / (mid0 - srcMin));
      }
      contrast = Math.max(contrast, 1);
    }
    var off;
    if (isHair) {
      off = Math.max(-0.7, Math.min(0.7, pickL - refL));
    } else {
      off = Math.max(-0.5, Math.min(0.5, raw)) * 0.85 * (1 - 0.45 * darkW);
      if (off < 0) off *= 2.4000001;
      if (off < 0) off = -0.38 * (1 - Math.exp(off / 0.38));
    }
    var newMin = Math.max(Math.min(srcMin + off, srcMin), 0.05);
    var liftOn = isHair && liftFloor > 0 && off > 0 && span > 0.12;
    if (liftOn) newMin = Math.max(newMin, srcMin + off * liftFloor);
    var loFloor = Math.max(newMin - (off > 0 ? 0 : 0.08), 0.05);

    var ys = yellowSnap(pickH), outH = pickH + ys.d;
    var ohm = degOf(outH), ca = Math.cos(outH), sa = Math.sin(outH);
    var outC = ((ohm <= 130 || ohm >= 330) ? (0.65 + 0.25 * ys.band) : 0.35) * pickC;
    var topL = 1;
    if (gamutC(1, ca, sa) < outC) {
      var peak = gamutPeakL(ca, sa), hiL = Math.max(peak, pickL);
      if (gamutC(peak, ca, sa) >= outC) {
        var bad = 1;
        for (var i = 0; i < 16; i++) {
          var m = (bad + hiL) / 2;
          if (gamutC(m, ca, sa) < outC) bad = m; else hiL = m;
        }
      }
      topL = Math.min(hiL, 0.95);
    }
    var hiL2 = Math.min(topL, 0.95), cf, maxC = null;
    if (span > 0.12) {
      maxC = (hiL2 - loFloor) / span;
      if (liftOn) cf = Math.min((1 + sat01(off / 0.7) * liftContrast) * maxC, 1);
      else {
        if (isHair) cf = off > 0 ? contrast * (1 + 0.600000024 * off / span) : contrast;
        else {
          var k2 = 1 + sat01((0.7 - span) / 0.7) * (2.7 * sat01((pickL - refL) / 0.15) + 0.8);
          cf = contrast * Math.max(Math.min(k2, maxC), 1);
        }
        cf = Math.max(Math.min(Math.min(cf, 2.5), maxC), 1);
      }
    } else cf = contrast;

    var shift = off + ((darkW > 0.001 && cf > 1.00010002 && span > 0.12 && !isHair) ? 0.5 * span * (cf - 1) : 0);
    if (span > 0.12 && isHair && cf > 1.00010002) shift = shift <= 0 ? shift : Math.max(shift - 0.5 * span * (cf - 1), 0);
    var mid = (srcMin + srcMax) / 2, outLo = srcMin, outSpan = 0;
    if (span > 0.12) {
      var nLo = mid + (srcMin - mid) * cf, nHi = mid + (srcMax - mid) * cf, loP = nLo + shift;
      if (liftOn) shift += (newMin - loP);
      else {
        var hiP = nHi + shift;
        if (hiP > hiL2) shift -= Math.min(hiP - hiL2, Math.max(loP - loFloor, 0));
        else if (loP < newMin) shift += (newMin - loP);
      }
      outLo = nLo + shift; outSpan = (nHi + shift) - outLo;
    }
    var extra = Math.min(0.28 * pickC * sat01((mid - 0.4) * 4), Math.max(0, outSpan * 0.25));
    return {
      shift: Math.max(-1, Math.min(1, shift)), cf: cf, top: topL,
      bot: Math.max(Math.max(outLo + extra, 0.05), srcMin * 0.65),
      mid: mid, span: span, srcMin: srcMin, pickC: pickC, hue: outH, band: ys.band, yw: ys.w,
      cap: 1.117 + ys.w * (Math.max(arcOf(1.6581 - outH), 0) - 1.117)
    };
  }
  var DYE_RESPONSE = 0.25, DYE_CHROMA = 0.8, HAIR_BASE_RESPONSE = 1.0;
  var DYE_DRIFT = [[136.0, -19.1], [162.5, -25.0], [142.2, -31.9], [130.3, -53.8], [-172.3, 12.9], [-187.3, 12.7],
    [-202.2, 12.4], [-217.2, 12.2], [-232.2, 11.9], [86.1, -16.1], [151.6, -16.1], [217.2, -16.1]];
  var DYE_DRIFT_LMIN = 0.447;
  function hueDrift(hRad, L, Cd) {
    var w = Math.min(1, Cd / 0.05);
    if (w <= 0) return 0;
    if (L < DYE_DRIFT_LMIN) L = DYE_DRIFT_LMIN;
    var x = (hRad * 180 / Math.PI % 360 + 360) % 360 / 30 - 0.5;
    var f = Math.floor(x), i0 = ((f % 12) + 12) % 12, i1 = (i0 + 1) % 12, t = x - f;
    var A = DYE_DRIFT[i0][0] * (1 - t) + DYE_DRIFT[i1][0] * t;
    var B = DYE_DRIFT[i0][1] * (1 - t) + DYE_DRIFT[i1][1] * t;
    return Math.max(-70, Math.min(70, A * (L - 0.5) + B)) * w * Math.PI / 180;
  }
  var DYE_BLUE_A = 0.63, DYE_BLUE_B = 0.08, DYE_BLUE_LMAX = 0.896;
  var DYE_BLUE_H0 = 200, DYE_BLUE_H1 = 290, DYE_BLUE_HT = 7;
  var DYE_BLUE_CMIN = 0.02, DYE_BLUE_C0 = 0.11, DYE_BLUE_C1 = 0.15;
  function blueWeight(hRad, Cd) {
    if (!(Cd >= DYE_BLUE_CMIN) || Cd >= DYE_BLUE_C1) return 0;
    var h = (hRad * 180 / Math.PI % 360 + 360) % 360;
    if (h <= DYE_BLUE_H0 || h >= DYE_BLUE_H1) return 0;
    var w = Math.min(1, (h - DYE_BLUE_H0) / DYE_BLUE_HT, (DYE_BLUE_H1 - h) / DYE_BLUE_HT);
    if (Cd > DYE_BLUE_C0) w *= (DYE_BLUE_C1 - Cd) / (DYE_BLUE_C1 - DYE_BLUE_C0);
    return w > 0 ? w : 0;
  }
  function isHairBase(slot, k) { return slot === 'hair' && k === 0; }
  function dyeRangeLive(c, p, hx, resp, hairBase) {
    var d = hexLab(hx), Ld = d[0], Cd = Math.sqrt(d[1] * d[1] + d[2] * d[2]), h0 = Math.atan2(d[2], d[1]);
    var satMax = p[3] == null ? 1 : p[3];
    var Cbase = Cd * satMax * DYE_CHROMA;
    var tmin = p[5], tmax = p[6];
    if (!(tmax > tmin)) { tmin = 0; tmax = 1; }
    var refL = p[10];
    var shift = (resp == null ? DYE_RESPONSE : resp) * (Ld - refL) + (p[4] || 0);
    if (resp == null) {
      var bw = blueWeight(h0, Cd);
      if (bw > 0) {
        var sb = DYE_BLUE_A * (Ld - refL) + DYE_BLUE_B + (p[4] || 0);
        if (p[8] > 0) sb = Math.min(sb, DYE_BLUE_LMAX - p[8]);
        shift += bw * (sb - shift);
      }
    }
    if (hairBase && p[8] > 0) shift = Math.min(shift, tmax - p[8]);
    var str = p[2] == null ? 1 : p[2], memo = {};
    for (var i = p[0]; i <= p[1] && i * 4 < c.length; i++) {
      var o = i * 4;
      if (!c[o + 3]) continue;
      var s = oklab(c[o], c[o + 1], c[o + 2]);
      var L = Math.min(tmax, Math.max(tmin, s[0] + shift));
      var mk = Math.round(L * 2000), e = memo[mk];
      if (!e) {
        var hh = hairBase ? h0 : h0 + hueDrift(h0, L, Cd);
        var ca = Math.cos(hh), sa = Math.sin(hh);
        e = memo[mk] = [ca, sa, Math.min(Cbase, maxChroma(L, ca, sa))];
      }
      var rgb = lchToRgb(L, e[2], e[0], e[1]);
      c[o] = Math.round(c[o] + (rgb[0] - c[o]) * str);
      c[o + 1] = Math.round(c[o + 1] + (rgb[1] - c[o + 1]) * str);
      c[o + 2] = Math.round(c[o + 2] + (rgb[2] - c[o + 2]) * str);
    }
  }
  function dyePixel(st, r, g, b) {
    var o = oklab(r, g, b), Ls = o[0], Cs = Math.sqrt(o[1] * o[1] + o[2] * o[2]);
    var t = st.span > 0.12 ? sat01((Ls - st.srcMin) / st.span) : 0.5;
    var cS = Math.max(0, Math.min(2, curveAt(CURVE_STRENGTH, t)));
    var cH = Math.max(-1, Math.min(1, curveAt(CURVE_HUE, t)));
    var cC = Math.max(0, Math.min(2, curveAt(CURVE_CHROMA, t)));
    var hue = st.hue;
    var redW = Math.max(1 - Math.abs(arcOf(hue - 0.5096)) / G_RED_WIN, 0);
    var srcCN = sat01(Cs / G_SRC_REF), gb = Math.max(G_GRAY_BOOST, 1);
    var drift = cH * (1 + (1 - redW) * (G_DRIFT_GAIN - 1)) * (gb + srcCN * (1 - gb)) *
      sat01((st.span > 0.12 ? st.span : 0) / G_DRIFT_SPAN);
    drift = drift > 0 ? drift * (1 - redW * (1 - G_WARM_DRIFT)) * sat01((1 - Ls) / G_WARM_ROOM)
      : drift * (1 - redW * (1 - G_RED_COOL));
    var chF = drift > 0 ? (1 - Math.min(drift, 1) * Math.max(1 - Math.abs(arcOf(1.9199 - hue)) / G_POLE_WIN, 0) * G_POLE_DESAT) : 1;
    if (redW === 0) {
      if (t > 0.5) chF *= (1 - G_COOL_HI * Math.max(2 * (t - 0.5), 0));
      chF *= (1 - G_COOL_LO * (1 - t));
    }
    drift = Math.max(-2, Math.min(2, drift));
    var hd = degOf(hue), tgt = drift >= 0 ? 1.9199 : ((hd <= 130 || hd >= 330) ? 5.9341 : hue);
    var delta = Math.abs(drift) * Math.max(-0.5585, Math.min(0.5585, arcOf(tgt - hue)));
    hue += drift >= 0 ? Math.min(st.cap, delta) : delta;
    var lift = 0;
    if (st.band > 0) {
      var a1 = Math.max((0.85 - t) / 0.85, 0), amp = st.yw * (Math.pow(1 - t, 0.6) - a1) + a1;
      var tg2 = st.yw * smooth01(sat01((0.45 - t) / 0.45)) * (-0.3142) + 0.8378;
      hue += st.band * G_AMBER * arcOf(tg2 - hue) * amp;
      lift = smooth01(sat01((t - 0.85) / 0.15)) * (st.yw * 0.25);
      chF *= (1 - st.yw * 0.25 * smooth01(sat01((t - 0.85) / 0.15)));
    }
    var cTgt = (cC > 0.002 ? cC : 1) * st.pickC * chF *
      Math.max(Math.pow(Math.max(srcCN, 1e-4), G_SRC_RESPECT), G_SRC_FLOOR);
    var L = (Math.abs(st.cf - 1) > 1e-4 && st.span > 0.12) ? st.mid + (Ls - st.mid) * st.cf : Ls;
    L = Math.min(1, Math.max(0, L + st.shift));
    if (st.top > 0 && st.top < 0.999) L = softMin(L, st.top, G_TOP_KNEE);
    if (lift > 0) L = Math.min(L + 0.35 * st.pickC * lift, 1);
    L = softMax(L, st.bot, G_BOT_KNEE);
    var ca = Math.cos(hue), sa = Math.sin(hue), cmax = gamutC(L, ca, sa);
    var C = gamutSqueeze(Cs + sat01(st.str * sat01(cS)) * (gamutSqueeze(cTgt, cmax) - Cs), cmax);
    return lchToRgb(L, C, ca, sa);
  }
  var slotCache = {}, slotCacheN = 0;
  function dyeRange(c, p, hx, slot, k) {
    if (p[11]) {
      var hb = isHairBase(slot, k);
      return dyeRangeLive(c, p, hx, hb ? HAIR_BASE_RESPONSE : null, hb);
    }
    var key = p.join(',') + ':' + hx, st = slotCache[key];
    if (!st) {
      if (++slotCacheN > 2000) { slotCache = {}; slotCacheN = 0; }
      st = slotCache[key] = solveSlot(p, hx);
      st.str = p[2] == null ? 1 : p[2];
    }
    for (var i = p[0]; i <= p[1] && i * 4 < c.length; i++) {
      var o = i * 4;
      if (!c[o + 3]) continue;
      var rgb = dyePixel(st, c[o], c[o + 1], c[o + 2]);
      c[o] = Math.round(c[o] + (rgb[0] - c[o]) * st.str);
      c[o + 1] = Math.round(c[o + 1] + (rgb[1] - c[o + 1]) * st.str);
      c[o + 2] = Math.round(c[o + 2] + (rgb[2] - c[o + 2]) * st.str);
    }
  }
  function dyeSkinRange(c, refL, hx) {
    var d = hexLab(hx), Cbase = Math.sqrt(d[1] * d[1] + d[2] * d[2]), h0 = Math.atan2(d[2], d[1]);
    var shift = d[0] - refL, memo = {};
    for (var i = 0; i <= c.length / 4 - 1 && i * 4 < c.length; i++) {
      var o = i * 4;
      if (!c[o + 3]) continue;
      var s = oklab(c[o], c[o + 1], c[o + 2]);
      var L = Math.min(1, Math.max(0, s[0] + shift));
      var mk = Math.round(L * 2000), e = memo[mk];
      if (!e) {
        var ca = Math.cos(h0), sa = Math.sin(h0);
        e = memo[mk] = [ca, sa, Math.min(Cbase, maxChroma(L, ca, sa))];
      }
      var rgb = lchToRgb(L, e[2], e[0], e[1]);
      c[o] = Math.round(c[o] + (rgb[0] - c[o]) * 1);
      c[o + 1] = Math.round(c[o + 1] + (rgb[1] - c[o + 1]) * 1);
      c[o + 2] = Math.round(c[o + 2] + (rgb[2] - c[o + 2]) * 1);
    }
  }
  var skinRef = {};
  function dyeSkin(c, li, hx) {
    if (skinRef[li] == null) {
      var sum = 0, n = 0;
      for (var i = 0; i < c.length; i += 4) if (c[i + 3]) { sum += oklab(c[i], c[i + 1], c[i + 2])[0]; n++; }
      skinRef[li] = n ? sum / n : 0.6;
    }
    dyeSkinRange(c, skinRef[li], hx);
  }

  return { lut: lut, oklab: oklab, dyeRange: dyeRange, dyeSkin: dyeSkin };
};
