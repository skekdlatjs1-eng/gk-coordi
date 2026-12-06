/* 게임지식 도깨비의세계 코디 시뮬레이터 — 레이어 행 = [프레임, 정렬순서, 동점순서, x, y, 팔레트, 피부 팔레트, 염색 구간] */
(function () {
  'use strict';
  var root = document.getElementById('gk-coordi');
  if (!root || !window.fetch || !window.GKDye) return;
  var BASE = root.getAttribute('data-base') || 'assets/';
  var ASSET = function (name) { var m = window.GK_COORDI_ASSETS; return (m && m[name]) || BASE + name; };

  var SLOT_LABEL = { hair: '헤어', eyes: '눈', mouth: '입', face: '얼굴', upper: '눈가', lower: '입가', hat: '모자', outfit: '의복', weapon: '무기' };
  var SLOT_TAB = { hair: 'hair', eyes: 'eyes', mouth: 'mouth', face: 'face', upper: 'face', lower: 'face', hat: 'hat', outfit: 'outfit', weapon: 'weapon' };
  var BOARD = ['hat', 'hair', 'eyes', 'mouth', 'face', 'upper', 'lower', 'outfit', 'weapon'];
  var SRC_TABS = [['all', '전체'], ['shop', '상점'], ['combine', '합성'], ['gear', '장비 외형'], ['etc', '기타']];
  var SRC_SLOTS = { hat: 1, outfit: 1, weapon: 1, face: 1 };
  var VIEW_ARROW = ['↓', '↙', '←', '↖', '↑', '↗', '→', '↘'];
  var VIEW_NAME = ['정면', '왼쪽 앞', '왼쪽', '왼쪽 뒤', '뒷모습', '오른쪽 뒤', '오른쪽', '오른쪽 앞'];
  var KEEP_DYE = { hair: 1, eyes: 1 };
  var PRESET_KEY = 'gk-coordi-presets', STATE_KEY = 'gk-coordi-state';

  var D, E, atlas, slots, byId = {}, srcOf = {}, GEAR = {};
  var state = { g: 'm', sel: {}, dye: {}, skin: null, bg: 'room', view: 0 };
  var tab = 'hair', srcTab = 'all', query = '', dyeFocus = null, palGroup = 0;
  var bgImg = {}, indexData = null, indexLoading = false, fxImg = null, fxRaf = 0;
  var off = document.createElement('canvas'), offCtx = off.getContext('2d');

  var SVG = {
    dice: '<svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><circle cx="8.5" cy="8.5" r="1.3"/><circle cx="15.5" cy="15.5" r="1.3"/><circle cx="12" cy="12" r="1.3"/></svg>',
    reset: '<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4"/></svg>',
    link: '<svg viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>',
    save: '<svg viewBox="0 0 24 24"><path d="M12 4v11m0 0-4-4m4 4 4-4M5 19h14"/></svg>',
    brush: '<svg viewBox="0 0 24 24"><path d="M14 4l6 6-8 8H6v-6z"/><path d="M11 7l6 6"/></svg>',
    x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/></svg>'
  };

  root.innerHTML =
    '<div class="gc">' +
    '<section class="gc-room">' +
    '<div class="gc-top"><div class="gc-tg" id="cdG" role="radiogroup" aria-label="성별"><button data-g="m">남</button><button data-g="w">여</button></div>' +
    '<div class="gc-bgs" id="cdBg" role="radiogroup" aria-label="배경"></div></div>' +
    '<div class="gc-stage" tabindex="0" aria-label="미리보기, 좌우 화살표로 방향 전환"><canvas id="cdCv" role="img" aria-label="코디 미리보기"></canvas><p class="gc-load" id="cdLoad">그림을 불러오는 중…</p></div>' +
    '<div class="gc-dial" id="cdDial" role="radiogroup" aria-label="방향"></div>' +
    '<div class="gc-acts">' +
    '<button data-act="rand">' + SVG.dice + '<span>무작위</span></button>' +
    '<button data-act="reset">' + SVG.reset + '<span>초기화</span></button>' +
    '<button data-act="link">' + SVG.link + '<span>링크</span></button>' +
    '<button data-act="png" class="pri">' + SVG.save + '<span>PNG 저장</span></button></div>' +
    '<p class="gc-st" id="cdSt" aria-live="polite"></p>' +
    '<div class="gc-board" id="cdBoard"></div>' +
    '</section>' +
    '<section class="gc-shop">' +
    '<div class="gc-tabs" id="cdTabs" role="tablist"></div>' +
    '<div class="gc-tools" id="cdTools"><label class="gc-q">' + SVG.search + '<input id="cdQ" type="search" placeholder="이름으로 찾기"></label><div class="gc-src" id="cdSrc"></div></div>' +
    '<div class="gc-list" id="cdList"></div>' +
    '<div class="gc-presets"><div class="gc-ph"><b>내 코디 보관함</b><small id="cdPc"></small><button id="cdPbtn">+ 지금 코디 담기</button></div><div class="gc-pl" id="cdPl"></div></div>' +
    '</section></div>';

  var $ = function (id) { return document.getElementById(id); };
  var cv = $('cdCv');
  function el(tag, cls, text) { var x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; }
  function pickG(v) { return Array.isArray(v) ? v[state.g === 'w' ? 1 : 0] : v; }
  function item(s, id) { return id == null ? null : (byId[s] || {})[id] || null; }
  function b36(n) { return Number(n).toString(36); }
  function status(t) { $('cdSt').textContent = t; clearTimeout(status.t); status.t = setTimeout(function () { $('cdSt').textContent = ''; }, 2400); }
  function hex(id) { return id == null ? null : D.dye.colors[String(id)] || null; }
  function cname(id) { return id == null ? '기본 색' : (D.dye.names[String(id)] || '염색약 색'); }

  // ---------- 레이어 고르기
  function stance() { var w = item('weapon', state.sel.weapon); return (w && w.st) || 1; }
  function dirKey() { var d = D.directions[[0, 1, 2, 3, 4, 3, 2, 1][state.view]]; return d === 'down' ? '' : '_' + d; }
  function mirrored() { return state.view >= 5; }
  function layersOf(L, st) {
    var sx = dirKey(), keys = [state.g + st + sx, 'u' + st + sx, state.g + '1' + sx, 'u1' + sx];
    for (var i = 0; i < keys.length; i++) if (Object.prototype.hasOwnProperty.call(L, keys[i])) return L[keys[i]];
    return [];
  }
  function rows() {
    var st = stance(), out = [];
    if (!state.sel.outfit) {
      var b = D.body[state.g], sx = dirKey(), k = [st + sx, '1' + sx];
      for (var i = 0; i < k.length; i++) if (b[k[i]]) { b[k[i]].forEach(function (r) { out.push({ r: r, s: 'body' }); }); break; }
    }
    slots.forEach(function (s) { var it = item(s, state.sel[s]); if (it) layersOf(it.L, st).forEach(function (r) { out.push({ r: r, s: s }); }); });
    out.sort(function (a, b) { return a.r[1] - b.r[1] || a.r[2] - b.r[2]; });
    return out;
  }

  // ---------- 염색 그림
  function dyeOf(s) { return state.dye[s] || []; }
  function hasDye(s) { return dyeOf(s).some(function (x) { return x != null; }); }
  function anyDye() { return state.skin != null || slots.some(hasDye); }
  function needsIndex(o) { return (o.r[7] >= 0 && o.s !== 'body' && hasDye(o.s)) || (o.r[6] >= 0 && state.skin != null); }
  function loadIndex() {
    if (indexData || indexLoading) return;
    indexLoading = true;
    var im = new Image(); im.crossOrigin = 'anonymous';
    im.onload = function () {
      var c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
      var cc = c.getContext('2d', { willReadFrequently: true }); cc.drawImage(im, 0, 0);
      indexData = cc.getImageData(0, 0, c.width, c.height); draw();
    };
    im.src = ASSET('index.png');
  }
  var fcache = {}, fcn = 0;
  function frame(o) {
    var r = o.r, dy = o.s !== 'body' && r[7] >= 0 ? dyeOf(o.s) : [], sk = r[6] >= 0 ? state.skin : null;
    var key = r.join(':') + '|' + dy.join(',') + '|' + sk;
    if (fcache[key]) return fcache[key];
    var b0 = E.lut(r[5]), base = new Uint8ClampedArray(b0.c), ds = r[7] >= 0 ? D.ds[r[7]] : [];
    dy.forEach(function (cid, k) { var hx = hex(cid); if (hx && ds[k]) E.dyeRange(base, ds[k], hx, o.s, k); });
    var skin = null;
    if (r[6] >= 0) { var s0 = E.lut(r[6]); skin = { n: s0.n, c: new Uint8ClampedArray(s0.c) }; if (hex(sk)) E.dyeSkin(skin.c, r[6], hex(sk)); }
    var f = D.frames[r[0]], W = indexData.width, src = indexData.data;
    var c = document.createElement('canvas'); c.width = f[2]; c.height = f[3];
    var cc = c.getContext('2d'), img = cc.createImageData(f[2], f[3]), out = img.data;
    for (var y = 0; y < f[3]; y++) for (var x = 0; x < f[2]; x++) {
      var i = src[((f[1] + y) * W + f[0] + x) * 4], p = (y * f[2] + x) * 4, k, arr = null;
      if (i < b0.n) { k = i * 4; arr = base; } else if (skin) { k = (i - b0.n) * 4; arr = skin.c; }
      if (arr && k < arr.length) { out[p] = arr[k]; out[p + 1] = arr[k + 1]; out[p + 2] = arr[k + 2]; out[p + 3] = arr[k + 3]; }
    }
    cc.putImageData(img, 0, 0);
    if (++fcn > 600) { fcache = {}; fcn = 0; }
    return (fcache[key] = c);
  }

  // ---------- 효과(특별 의복)
  function curFx() { var it = item('outfit', state.sel.outfit); return (it && it.fx && it.fx[state.g]) || []; }
  function fxAt(s, t) {
    var u = (t % s.d) / s.d, a = 1;
    if (s.a) { a = s.a[s.a.length - 1][1]; for (var i = 0; i < s.a.length; i++) if (u <= s.a[i][0]) { a = i ? s.a[i - 1][1] + (s.a[i][1] - s.a[i - 1][1]) * (u - s.a[i - 1][0]) / ((s.a[i][0] - s.a[i - 1][0]) || 1) : s.a[0][1]; break; } }
    return { i: Math.min(s.f.length - 1, Math.floor(u * 0.9999 * s.f.length)), a: a };
  }

  // ---------- 합성
  function compose(target, scale, withBg, t) {
    var C = D.canvas, list = rows();
    off.width = C.w; off.height = C.h; offCtx.clearRect(0, 0, C.w, C.h);
    if (mirrored()) { offCtx.save(); offCtx.translate(C.ox * 2, 0); offCtx.scale(-1, 1); }
    list.forEach(function (o) {
      var r = o.r, f = D.frames[r[0]];
      if (needsIndex(o) && indexData) offCtx.drawImage(frame(o), r[3], r[4]);
      else offCtx.drawImage(atlas, f[0], f[1], f[2], f[3], r[3], r[4], f[2], f[3]);
    });
    if (mirrored()) offCtx.restore();
    target.width = C.w * scale; target.height = C.h * scale;
    var tc = target.getContext('2d');
    tc.clearRect(0, 0, target.width, target.height);
    var bg = withBg && state.bg !== 'none' && bgImg[state.bg];
    if (bg && bg.ok) {
      var b = bg.b, fy = C.oy * scale, W = target.width, H = target.height;
      var S = Math.max(W / b.w, fy / (b.feet * b.h), (H - fy) / ((1 - b.feet) * b.h)) * (b.zoom || 1), bw = b.w * S, bh = b.h * S;
      tc.imageSmoothingEnabled = !b.px; tc.imageSmoothingQuality = 'high';
      tc.drawImage(bg.img, (W - bw) / 2, fy - b.feet * bh, bw, bh);
      var rx = 14 * scale; tc.save(); tc.translate(C.ox * scale, fy); tc.scale(1, 0.25);
      var g = tc.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, 'rgba(0,0,0,.38)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      tc.fillStyle = g; tc.beginPath(); tc.arc(0, 0, rx, 0, 7); tc.fill(); tc.restore();
    }
    var fx = curFx();
    if (fx.length && fxImg && fxImg.complete) {
      tc.save(); if (mirrored()) { tc.translate(C.ox * 2 * scale, 0); tc.scale(-1, 1); }
      tc.imageSmoothingEnabled = true;
      fx.forEach(function (s) { var st = fxAt(s, t || 0), f = D.fx.frames[s.f[st.i]]; if (st.a <= 0) return; tc.globalAlpha = Math.min(1, st.a); tc.drawImage(fxImg, f[0], f[1], f[2], f[3], (s.x - s.w / 2) * scale, (s.y - s.h / 2) * scale, s.w * scale, s.h * scale); });
      tc.restore();
    }
    tc.imageSmoothingEnabled = false;
    tc.drawImage(off, 0, 0, C.w * scale, C.h * scale);
  }
  function scaleNow() {   // 칸 너비를 채우도록 그리고, 화면에서는 CSS 로 칸에 맞춘다(픽셀은 그대로)
    var dpr = window.devicePixelRatio || 1, avail = cv.parentNode.clientWidth || 300;
    return Math.max(2, Math.ceil(avail * dpr / D.canvas.w));
  }
  function draw(t) {
    if (!D || !atlas || !atlas.complete) return;
    if (anyDye() && !indexData) loadIndex();
    if (curFx().length && !fxImg) { fxImg = new Image(); fxImg.crossOrigin = 'anonymous'; fxImg.onload = function () { draw(); }; fxImg.src = ASSET('fx.webp'); }
    var k = scaleNow(), dpr = window.devicePixelRatio || 1;
    compose(cv, k, true, t);
    if (curFx().length && !fxRaf && !document.hidden) fxRaf = requestAnimationFrame(function tick(now) { fxRaf = 0; if (!curFx().length) return; compose(cv, k, true, now); fxRaf = requestAnimationFrame(tick); });
  }

  // ---------- 공유 코드 (#c=성별.슬롯별36진수&d=..&s=..&b=..&v=..)
  function bgOk(k) { return k === 'none' || D.bgs.some(function (b) { return b.k === k; }); }
  function code() {
    var c = state.g + '.' + slots.map(function (s) { return state.sel[s] != null ? b36(state.sel[s]) : ''; }).join('.').replace(/\.+$/, ''), parts = [];
    slots.forEach(function (s, i) { if (state.sel[s] != null && hasDye(s)) parts.push(b36(i) + '-' + dyeOf(s).map(function (x) { return x == null ? '' : b36(x); }).join('-')); });
    return 'c=' + c + (parts.length ? '&d=' + parts.join('_') : '') + (state.skin != null ? '&s=' + b36(state.skin) : '') + '&b=' + state.bg + (state.view ? '&v=' + state.view : '');
  }
  function applyCode(h) {
    var q = {};
    String(h || '').replace(/^#/, '').split('&').forEach(function (kv) { var i = kv.indexOf('='); if (i > 0) q[kv.slice(0, i)] = kv.slice(i + 1); });
    if (!q.c) return false;
    var p = q.c.split('.');
    if (p[0] !== 'm' && p[0] !== 'w') return false;
    var sel = {};
    slots.forEach(function (s, i) { var v = p[i + 1]; if (v && /^[0-9a-z]+$/.test(v)) { var it = item(s, parseInt(v, 36)); if (it && (!it.g || it.g === p[0])) sel[s] = it.id; } });
    state.g = p[0]; state.sel = sel; state.dye = {}; state.skin = null;
    (q.d || '').split('_').forEach(function (part) {
      var a = part.split('-'), s = slots[parseInt(a[0], 36)], it = s && item(s, sel[s]);
      if (!it || !it.dp) return;
      var arr = []; for (var k = 0; k < it.dp; k++) { var id = a[k + 1] ? parseInt(a[k + 1], 36) : null; arr.push(hex(id) ? id : null); }
      if (arr.some(function (x) { return x != null; })) state.dye[s] = arr;
    });
    if (q.s && hex(parseInt(q.s, 36))) state.skin = parseInt(q.s, 36);
    state.bg = bgOk(q.b) ? q.b : 'room';
    state.view = /^[0-7]$/.test(q.v || '') ? +q.v : 0;
    return true;
  }
  function save() { try { sessionStorage.setItem(STATE_KEY, code()); } catch (e) {} }

  // ---------- 상태 바꾸기
  function defaults() { var d = D.defaults[state.g], sel = {}; ['hair', 'eyes', 'mouth'].forEach(function (s) { if (item(s, d[s])) sel[s] = d[s]; }); return sel; }
  function setSlot(s, id) {
    if (state.sel[s] === id) id = null;
    if (id == null) delete state.sel[s]; else state.sel[s] = id;
    var it = item(s, id);
    if (KEEP_DYE[s] && it && it.dp && state.dye[s]) { state.dye[s] = state.dye[s].slice(0, it.dp); if (!hasDye(s)) delete state.dye[s]; }
    else delete state.dye[s];
    refresh();
  }
  function setGender(g) {
    if (state.g === g) return;
    state.g = g;
    slots.forEach(function (s) { var it = item(s, state.sel[s]); if (it && it.g && it.g !== g) { delete state.sel[s]; delete state.dye[s]; } });
    var d = D.defaults[g]; ['hair', 'eyes', 'mouth'].forEach(function (s) { if (state.sel[s] == null && item(s, d[s])) state.sel[s] = d[s]; });
    refresh();
  }
  function randomize() {
    var sel = {}, req = { hair: 0.92, eyes: 1, mouth: 1 };
    slots.forEach(function (s) {
      var pool = D.items[s].filter(function (it) { return !it.g || it.g === state.g; });
      var p = s in req ? req[s] : (s === 'outfit' ? 0.85 : (s === 'face' || s === 'upper' || s === 'lower') ? 0.25 : 0.6);
      if (pool.length && Math.random() < p) sel[s] = pool[Math.floor(Math.random() * pool.length)].id;
    });
    state.sel = sel; state.dye = {}; state.skin = null;
    var colors = []; D.dye.palette.forEach(function (g) { g.c.forEach(function (c) { if (hex(c) && colors.indexOf(c) < 0) colors.push(c); }); });
    slots.forEach(function (s) { var it = item(s, sel[s]); if (it && it.dp && Math.random() < 0.6) { state.dye[s] = []; for (var k = 0; k < it.dp; k++) state.dye[s].push(colors[Math.floor(Math.random() * colors.length)]); } });
    refresh();
  }

  // ---------- 아이콘
  function icon(it, px) {
    var box = el('span', 'gc-ico'), idx = it ? pickG(it.ic) : null;
    box.style.width = box.style.height = px + 'px';
    if (idx == null) { box.classList.add('is-none'); return box; }
    var I = D.icons, s = px / I.cell;
    box.style.backgroundImage = 'url(' + ASSET('icons.webp') + ')';
    box.style.backgroundSize = (I.w * s) + 'px ' + (I.h * s) + 'px';
    box.style.backgroundPosition = (-(idx % I.cols) * px) + 'px ' + (-Math.floor(idx / I.cols) * px) + 'px';
    return box;
  }
  function swatchOf(s, k) {   // 기본 색 견본: 구간에서 기준 밝기에 가장 가까운 칸
    if (s === 'skin') return '#e9c2a0';
    var it = item(s, state.sel[s]); if (!it) return '';
    var rs = layersOf(it.L, stance()).filter(function (r) { return r[7] >= 0 && D.ds[r[7]][k]; });
    if (!rs.length) return '';
    var p = D.ds[rs[0][7]][k], c = E.lut(rs[0][5]).c, ref = p[10] < 0 ? 0.5 : Math.min(1, Math.max(0, p[10])), best = '', bd = 9;
    for (var j = p[0]; j <= p[1] && j * 4 < c.length; j++) { var o = j * 4; if (!c[o + 3]) continue; var d = Math.abs(E.oklab(c[o], c[o + 1], c[o + 2])[0] - ref); if (d < bd) { bd = d; best = 'rgb(' + c[o] + ',' + c[o + 1] + ',' + c[o + 2] + ')'; } }
    return best;
  }
  function partColor(s, k) { var cid = s === 'skin' ? state.skin : dyeOf(s)[k]; return hex(cid) ? '#' + hex(cid) : swatchOf(s, k); }
  function partName(s, it, k) { return s === 'skin' ? '피부' : it.dp > 1 ? '부위 ' + (k + 1) : s === 'hair' ? '머리색' : s === 'eyes' ? '눈동자' : '색'; }

  // ---------- 착용 슬롯판 (왼쪽 아래)
  function renderBoard() {
    var B = $('cdBoard'); B.innerHTML = '';
    BOARD.forEach(function (s) {
      var it = item(s, state.sel[s]), t = el('div', 'gc-slot' + (it ? ' on' : '') + (SLOT_TAB[s] === tab ? ' cur' : ''));
      var go = el('button', 'gc-sgo'); go.title = it ? pickG(it.n) : SLOT_LABEL[s] + ' 고르기';
      go.appendChild(it ? icon(it, 40) : el('span', 'gc-ph-ico', '+'));
      go.appendChild(el('small', null, SLOT_LABEL[s]));
      go.onclick = function () { tab = SLOT_TAB[s]; srcTab = 'all'; query = ''; $('cdQ').value = ''; renderAll(); };
      t.appendChild(go);
      if (it) {
        var x = el('button', 'gc-sx'); x.innerHTML = SVG.x; x.setAttribute('aria-label', pickG(it.n) + ' 벗기'); x.onclick = function () { setSlot(s, null); }; t.appendChild(x);
        if (it.dp) {
          var dots = el('button', 'gc-dots'); dots.setAttribute('aria-label', SLOT_LABEL[s] + ' 염색');
          for (var k = 0; k < it.dp; k++) { var d = el('i'); d.style.background = partColor(s, k); dots.appendChild(d); }
          dots.onclick = function () { openDye(s, 0); }; t.appendChild(dots);
        }
      }
      B.appendChild(t);
    });
    var sk = el('div', 'gc-slot on' + (tab === 'dye' && dyeFocus && dyeFocus.s === 'skin' ? ' cur' : ''));
    var sg = el('button', 'gc-sgo'); var sw = el('span', 'gc-skin'); sw.style.background = partColor('skin', 0);
    sg.appendChild(sw); sg.appendChild(el('small', null, '피부')); sg.onclick = function () { openDye('skin', 0); };
    sk.appendChild(sg); B.appendChild(sk);
  }

  // ---------- 오른쪽: 탭·목록
  function inSrc(it) { return srcTab === 'all' || (srcTab === 'gear' ? !!GEAR[it.id] : srcOf[it.id] === srcTab); }
  function match(it) {
    if (!query) return true;
    var q = query.replace(/\s+/g, '').toLowerCase(), n = String(pickG(it.n)).replace(/\s+/g, '').toLowerCase();
    return n.indexOf(q) >= 0 || (GEAR[it.id] || []).some(function (g) { return g.replace(/\s+/g, '').toLowerCase().indexOf(q) >= 0; });
  }
  function tabIcon(key) {
    if (key === 'dye') { var b = el('span', 'gc-tico dye'); b.innerHTML = SVG.brush; return b; }
    var t = D.tabs.filter(function (x) { return x.key === key; })[0], s = t.groups[0].slot;
    return icon(item(s, state.sel[s]) || D.items[s][0], 26);
  }
  function renderTabs() {
    var T = $('cdTabs'); T.innerHTML = '';
    D.tabs.forEach(function (x) {
      var b = el('button', 'gc-tab' + (tab === x.key ? ' on' : ''));
      b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', tab === x.key);
      b.appendChild(tabIcon(x.key)); b.appendChild(el('span', null, x.label));
      if (x.key === 'dye') { var n = slots.filter(hasDye).length + (state.skin != null ? 1 : 0); if (n) b.appendChild(el('em', null, n)); }
      b.onclick = function () { tab = x.key; srcTab = 'all'; if (x.key === 'dye' && !dyeFocus) dyeFocus = firstDye(); renderAll(); };
      T.appendChild(b);
    });
    var cur = D.tabs.filter(function (x) { return x.key === tab; })[0];
    var showSrc = cur && cur.groups.some(function (g) { return SRC_SLOTS[g.slot]; });
    $('cdTools').hidden = tab === 'dye';
    var S = $('cdSrc'); S.innerHTML = ''; S.hidden = !showSrc;
    if (showSrc) SRC_TABS.forEach(function (x) { var b = el('button', srcTab === x[0] ? 'on' : '', x[1]); b.onclick = function () { srcTab = x[0]; renderAll(); }; S.appendChild(b); });
  }
  function renderList() {
    var L = $('cdList'); L.innerHTML = '';
    if (tab === 'dye') return renderDye(L);
    var cur = D.tabs.filter(function (x) { return x.key === tab; })[0], any = false;
    cur.groups.forEach(function (g) {
      var list = D.items[g.slot].filter(function (it) { return (!it.g || it.g === state.g) && inSrc(it) && match(it); });
      if (!list.length) return;
      any = true;
      if (g.label) L.appendChild(el('h4', 'gc-gh', g.label));
      var grid = el('div', 'gc-grid');
      list.forEach(function (it) {
        var on = state.sel[g.slot] === it.id, b = el('button', 'gc-item' + (on ? ' on' : ''));
        b.title = pickG(it.n);
        var pic = el('span', 'gc-pic'); pic.appendChild(icon(it, 56)); b.appendChild(pic);
        b.appendChild(el('span', 'gc-nm', pickG(it.n)));
        var tags = el('span', 'gc-tags'), note = D.note[String(it.id)];
        if (srcOf[it.id] === 'shop') tags.appendChild(el('i', 't-shop', '상점'));
        else if (srcOf[it.id] === 'combine') tags.appendChild(el('i', 't-comb', '합성'));
        if (note && note.unobtainable) tags.appendChild(el('i', 't-no', '획득불가'));
        if (it.dp) { var dd = el('i', 't-dye'); dd.innerHTML = SVG.brush; dd.title = '염색 가능'; tags.appendChild(dd); }
        b.appendChild(tags);
        if (on) b.appendChild(el('span', 'gc-chk', '착용'));
        b.onclick = function () { setSlot(g.slot, it.id); };
        grid.appendChild(b);
      });
      L.appendChild(grid);
    });
    if (!any) L.appendChild(el('p', 'gc-empty', '맞는 아이템이 없습니다.'));
  }

  // ---------- 염색 작업대
  function firstDye() {
    for (var i = 0; i < BOARD.length; i++) { var it = item(BOARD[i], state.sel[BOARD[i]]); if (it && it.dp) return { s: BOARD[i], k: 0 }; }
    return { s: 'skin', k: 0 };
  }
  function openDye(s, k) { dyeFocus = { s: s, k: k }; tab = 'dye'; renderAll(); }
  function renderDye(L) {
    if (!dyeFocus || (dyeFocus.s !== 'skin' && !(item(dyeFocus.s, state.sel[dyeFocus.s]) || {}).dp)) dyeFocus = firstDye();
    var targets = el('div', 'gc-dt');
    function chip(s, k, it) {
      var on = dyeFocus.s === s && dyeFocus.k === k, b = el('button', 'gc-dchip' + (on ? ' on' : ''));
      var sw = el('i'); sw.style.background = partColor(s, k); b.appendChild(sw);
      b.appendChild(el('span', null, (s === 'skin' ? '' : SLOT_LABEL[s] + ' ') + partName(s, it, k)));
      b.onclick = function () { dyeFocus = { s: s, k: k }; renderList(); };
      targets.appendChild(b);
    }
    chip('skin', 0, null);
    BOARD.forEach(function (s) { var it = item(s, state.sel[s]); if (it && it.dp) for (var k = 0; k < it.dp; k++) chip(s, k, it); });
    L.appendChild(targets);

    var f = dyeFocus, it = f.s === 'skin' ? null : item(f.s, state.sel[f.s]);
    var cur = f.s === 'skin' ? state.skin : dyeOf(f.s)[f.k];
    var head = el('div', 'gc-dhead');
    var big = el('span', 'gc-dbig'); big.style.background = partColor(f.s, f.k); head.appendChild(big);
    var tx = el('div'); tx.appendChild(el('small', null, f.s === 'skin' ? '캐릭터 피부' : SLOT_LABEL[f.s] + ' · ' + pickG(it.n) + ' · ' + partName(f.s, it, f.k)));
    tx.appendChild(el('b', null, cname(cur))); head.appendChild(tx);
    var def = el('button', 'gc-def' + (cur == null ? ' on' : ''), '기본 색으로'); def.onclick = function () { setColor(null); }; head.appendChild(def);
    L.appendChild(head);

    var groups = f.s === 'skin' ? [{ n: '피부색', c: D.dye.skin }] : D.dye.palette;
    if (palGroup >= groups.length) palGroup = 0;
    if (groups.length > 1) {
      var gt = el('div', 'gc-gtabs');
      groups.forEach(function (g, i) {
        var b = el('button', i === palGroup ? 'on' : ''), mid = g.c.filter(hex)[Math.floor(g.c.filter(hex).length / 2)];
        var d = el('i'); d.style.background = '#' + hex(mid); b.appendChild(d); b.appendChild(el('span', null, g.n));
        b.onclick = function () { palGroup = i; renderList(); }; gt.appendChild(b);
      });
      L.appendChild(gt);
    }
    var pal = el('div', 'gc-pal');
    groups[palGroup].c.forEach(function (id) {
      if (!hex(id)) return;
      var b = el('button', 'gc-pc' + (cur === id ? ' on' : '')); b.style.background = '#' + hex(id);
      b.title = cname(id); b.setAttribute('aria-label', cname(id));
      b.onclick = function () { setColor(id); }; pal.appendChild(b);
    });
    L.appendChild(pal);
    if (anyDye()) { var c = el('button', 'gc-clear', '염색 전부 되돌리기'); c.onclick = function () { state.dye = {}; state.skin = null; refresh(); }; L.appendChild(c); }
  }
  function setColor(id) {
    var f = dyeFocus; if (!f) return;
    if (f.s === 'skin') state.skin = id;
    else {
      var it = item(f.s, state.sel[f.s]); if (!it) return;
      var arr = (state.dye[f.s] || []).slice(0, it.dp);
      while (arr.length < it.dp) arr.push(null);
      arr[f.k] = id;
      if (arr.some(function (x) { return x != null; })) state.dye[f.s] = arr; else delete state.dye[f.s];
    }
    refresh();
  }

  // ---------- 왼쪽 위: 성별·배경·방향
  function renderTop() {
    [].forEach.call($('cdG').children, function (b) { var on = b.getAttribute('data-g') === state.g; b.className = on ? 'on' : ''; b.setAttribute('aria-checked', on); });
    var G = $('cdBg'); G.innerHTML = '';
    [{ k: 'none', n: '배경 없음' }].concat(D.bgs).forEach(function (b) {
      var on = b.k === state.bg, x = el('button', on ? 'on' : ''), i = el('i', 'gc-bgi' + (b.k === 'none' ? ' n' : ''));
      if (b.k !== 'none') i.style.backgroundImage = 'url(' + ASSET('bg-' + b.k + '.webp') + ')';
      x.title = b.n; x.setAttribute('aria-label', b.n); x.setAttribute('aria-checked', on); x.setAttribute('data-bg', b.k);
      x.appendChild(i); G.appendChild(x);
    });
    var Dl = $('cdDial'); Dl.innerHTML = '';
    [3, 4, 5, 6, 7, 0, 1, 2].forEach(function (v) {
      var b = el('button', v === state.view ? 'on' : '', VIEW_ARROW[v]); b.title = VIEW_NAME[v]; b.setAttribute('aria-label', VIEW_NAME[v]);
      b.onclick = function () { state.view = v; refresh(); }; Dl.appendChild(b);
    });
  }

  // ---------- 보관함 (썸네일)
  function presets() { try { return JSON.parse(localStorage.getItem(PRESET_KEY)) || []; } catch (e) { return []; } }
  function putPresets(p) { try { localStorage.setItem(PRESET_KEY, JSON.stringify(p)); return true; } catch (e) { return false; } }
  function thumb(codeStr) {
    var keep = JSON.stringify(state), c = document.createElement('canvas');
    if (applyCode(codeStr)) { state.bg = 'none'; compose(c, 1, false, 0); }
    var s = JSON.parse(keep); state.g = s.g; state.sel = s.sel; state.dye = s.dye; state.skin = s.skin; state.bg = s.bg; state.view = s.view;
    return c;
  }
  function renderPresets() {
    var L = $('cdPl'), p = presets(); L.innerHTML = '';
    $('cdPc').textContent = p.length + ' / 12';
    if (!p.length) { L.appendChild(el('p', 'gc-empty', '마음에 드는 코디를 담아 두면 여기서 바로 불러올 수 있어요.')); return; }
    p.forEach(function (x, i) {
      var card = el('div', 'gc-pcard'), b = el('button', 'gc-pload');
      if (atlas && atlas.complete) b.appendChild(thumb(x.c));
      b.appendChild(el('span', null, x.n)); b.title = x.n + ' 불러오기';
      b.onclick = function () { if (applyCode(x.c)) { refresh(); status('「' + x.n + '」을 입혔습니다.'); } };
      var d = el('button', 'gc-pdel'); d.innerHTML = SVG.x; d.setAttribute('aria-label', x.n + ' 삭제');
      d.onclick = function () { var q = presets(); q.splice(i, 1); putPresets(q); renderPresets(); };
      card.appendChild(b); card.appendChild(d); L.appendChild(card);
    });
  }
  $('cdPbtn').onclick = function () {
    var p = presets();
    if (p.length >= 12) { status('보관함은 12칸까지예요. 하나를 지운 뒤 담아 주세요.'); return; }
    var n = (prompt('코디 이름', '코디 ' + (p.length + 1)) || '').trim().slice(0, 20);
    if (!n) return;
    p.unshift({ n: n, c: code() });
    status(putPresets(p) ? '보관함에 담았습니다.' : '이 브라우저에서는 저장할 수 없습니다.');
    renderPresets();
  };

  // ---------- 이벤트
  $('cdG').onclick = function (e) { var b = e.target.closest('button'); if (b) setGender(b.getAttribute('data-g')); };
  $('cdBg').onclick = function (e) { var b = e.target.closest('button'); if (!b) return; state.bg = b.getAttribute('data-bg'); loadBg(state.bg); refresh(); };
  root.querySelector('.gc-stage').addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); state.view = (state.view + (e.key === 'ArrowLeft' ? 1 : 7)) % 8; refresh(); } });
  (function () {   // 미리보기를 좌우로 끌면 회전
    var st = root.querySelector('.gc-stage'), x0 = null;
    st.addEventListener('pointerdown', function (e) { x0 = e.clientX; });
    window.addEventListener('pointerup', function (e) { if (x0 == null) return; var dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 30) { state.view = (state.view + (dx < 0 ? 1 : 7)) % 8; refresh(); } });
  })();
  root.querySelector('.gc-acts').onclick = function (e) {
    var b = e.target.closest('button'); if (!b) return; var a = b.getAttribute('data-act');
    if (a === 'rand') randomize();
    else if (a === 'reset') { state.sel = defaults(); state.dye = {}; state.skin = null; state.view = 0; refresh(); status('처음 모습으로 돌렸습니다.'); }
    else if (a === 'link') {
      var url = location.href.split('#')[0] + '#' + code();
      (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { status('공유 링크를 복사했습니다.'); }, function () { prompt('이 주소를 복사하세요', url); });
    } else if (a === 'png') {
      if (anyDye() && !indexData) { loadIndex(); status('염색 그림을 준비 중이에요. 잠시 뒤 다시 눌러 주세요.'); return; }
      var c = document.createElement('canvas'); compose(c, 4, true, 0);
      var l = document.createElement('a'); l.download = 'gk-coordi.png'; l.href = c.toDataURL('image/png'); l.click(); status('PNG로 저장했습니다.');
    }
  };
  $('cdQ').addEventListener('input', function () { query = this.value.trim(); renderList(); });
  function loadBg(k) {
    if (k === 'none' || bgImg[k]) return;
    var b = D.bgs.filter(function (x) { return x.k === k; })[0]; if (!b) return;
    var o = bgImg[k] = { b: b, img: new Image(), ok: false }; o.img.crossOrigin = 'anonymous';
    o.img.onload = function () { o.ok = true; draw(); }; o.img.src = ASSET('bg-' + k + '.webp');
  }
  function renderAll() { renderTop(); renderTabs(); renderList(); renderBoard(); draw(); save(); }
  function refresh() { renderAll(); renderPresets(); }
  window.addEventListener('resize', function () { clearTimeout(refresh.t); refresh.t = setTimeout(function () { draw(); }, 120); });

  // ---------- 시작
  fetch(ASSET('coordi-data.json')).then(function (r) { return r.json(); }).then(function (d) {
    D = d; E = window.GKDye(D); slots = D.slots;
    slots.forEach(function (s) { byId[s] = {}; D.items[s].forEach(function (it) { byId[s][it.id] = it; }); });
    ['etc', 'shop', 'combine'].forEach(function (k) { (D.src[k] || []).forEach(function (id) { srcOf[id] = k; }); });
    GEAR = D.src.gear || {};
    var start = location.hash.indexOf('c=') >= 0 ? location.hash : (function () { try { return sessionStorage.getItem(STATE_KEY); } catch (e) { return null; } })();
    if (!(start && applyCode(start))) state.sel = defaults();
    if (location.hash) try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    loadBg(state.bg);
    atlas = new Image(); atlas.crossOrigin = 'anonymous';
    atlas.onload = function () { $('cdLoad').hidden = true; draw(); renderPresets(); };
    atlas.onerror = function () { $('cdLoad').textContent = '그림을 불러오지 못했습니다. 새로고침해 주세요.'; };
    atlas.src = ASSET('atlas.webp');
    refresh();
  }).catch(function () { $('cdLoad').textContent = '자료를 불러오지 못했습니다. 새로고침해 주세요.'; });
})();
