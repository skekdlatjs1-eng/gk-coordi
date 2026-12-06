/* 게임지식 도깨비의세계 코디 시뮬레이터
   그림·아이템 자료: 깨비지지(kkaebigg.com) 코디 시뮬레이터 자료(atlas·icons·index·fx·배경·coordi.json)
   레이어 행 = [프레임, 정렬순서, 동점순서, x, y, 팔레트, 피부 팔레트, 염색 구간] */
(function () {
  'use strict';
  var root = document.getElementById('gk-coordi');
  if (!root || !window.fetch || !window.GKDye) return;
  var BASE = root.getAttribute('data-base') || 'assets/';
  var ASSET = function (name) { var m = window.GK_COORDI_ASSETS; return (m && m[name]) || BASE + name; };

  var SLOT_LABEL = { hair: '헤어', eyes: '눈', mouth: '입', face: '얼굴', upper: '눈가 장식', lower: '입가 장식', hat: '모자', outfit: '의복', weapon: '무기' };
  var SRC_TABS = [['all', '전체'], ['shop', '상점'], ['combine', '합성'], ['gear', '장비'], ['etc', '기타']];
  var SRC_SLOTS = { hat: 1, outfit: 1, weapon: 1, face: 1 };
  var VIEW_NAME = ['정면', '왼쪽 아래', '왼쪽', '왼쪽 위', '뒤', '오른쪽 위', '오른쪽', '오른쪽 아래'];
  var KEEP_DYE = { hair: 1, eyes: 1 };
  var PRESET_KEY = 'gk-coordi-presets', STATE_KEY = 'gk-coordi-state';

  var D, E, atlas, icons, slots, byId = {}, srcOf = {}, GEAR = {};
  var state = { g: 'm', sel: {}, dye: {}, skin: null, bg: 'none', view: 0 };
  var tab = 'hair', srcTab = 'all', query = '';
  var bgImg = {}, indexData = null, indexLoading = false, fxImg = null, fxRaf = 0;
  var off = document.createElement('canvas'), offCtx = off.getContext('2d');

  // ---------- 화면 틀
  root.innerHTML =
    '<div class="cd">' +
    '<section class="cd-left">' +
    '<div class="cd-card cd-stage">' +
    '<div class="cd-row"><div class="cd-seg" id="cdG"><button data-g="m">남성</button><button data-g="w">여성</button></div>' +
    '<div class="cd-seg" id="cdBg"><button data-bg="none">배경 없음</button><button data-bg="day">낮</button><button data-bg="night">밤</button></div></div>' +
    '<div class="cd-view"><button class="cd-arrow" data-turn="1" aria-label="왼쪽으로 돌리기">‹</button>' +
    '<div class="cd-canvas"><canvas id="cdCv" role="img" aria-label="코디 미리보기"></canvas><p class="cd-load" id="cdLoad">그림을 불러오는 중…</p></div>' +
    '<button class="cd-arrow" data-turn="-1" aria-label="오른쪽으로 돌리기">›</button></div>' +
    '<p class="cd-dir" id="cdDir">정면</p>' +
    '<div class="cd-acts"><button data-act="rand">무작위</button><button data-act="reset">초기화</button><button data-act="link">링크 복사</button><button data-act="png">이미지 저장</button></div>' +
    '<p class="cd-status" id="cdSt" aria-live="polite"></p>' +
    '</div>' +
    '<div class="cd-card"><h3 class="cd-h">입은 아이템 <small id="cdPn"></small></h3><ul class="cd-picked" id="cdPk"></ul></div>' +
    '<div class="cd-card"><h3 class="cd-h">내 프리셋 <small>최대 12개 · 이 브라우저에 저장</small></h3>' +
    '<div class="cd-psave"><input id="cdPname" maxlength="20" placeholder="프리셋 이름"><button id="cdPbtn">저장</button></div><ul class="cd-presets" id="cdPl"></ul></div>' +
    '</section>' +
    '<section class="cd-card cd-right">' +
    '<div class="cd-tabs" id="cdTabs" role="tablist"></div>' +
    '<div class="cd-tools"><div class="cd-src" id="cdSrc"></div><input id="cdQ" type="search" placeholder="아이템 이름 검색"></div>' +
    '<div class="cd-list" id="cdList"></div>' +
    '</section></div>' +
    '<div class="cd-pop" id="cdPop" hidden><div class="cd-pop-in"><div class="cd-pop-h"><b id="cdPopT"></b><button data-close aria-label="닫기">×</button></div><div id="cdPopB"></div></div></div>';

  var $ = function (id) { return document.getElementById(id); };
  var cv = $('cdCv'), ctx = cv.getContext('2d');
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
      var S = Math.max(W / b.w, fy / (b.feet * b.h), (H - fy) / ((1 - b.feet) * b.h)), bw = b.w * S, bh = b.h * S;
      tc.imageSmoothingEnabled = true; tc.imageSmoothingQuality = 'high';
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
  var BG_CODE = { none: 'x', day: 'd', night: 'n' }, BG_FROM = { x: 'none', d: 'day', n: 'night' };
  function code() {
    var c = state.g + '.' + slots.map(function (s) { return state.sel[s] != null ? b36(state.sel[s]) : ''; }).join('.').replace(/\.+$/, ''), parts = [];
    slots.forEach(function (s, i) { if (state.sel[s] != null && hasDye(s)) parts.push(b36(i) + '-' + dyeOf(s).map(function (x) { return x == null ? '' : b36(x); }).join('-')); });
    return 'c=' + c + (parts.length ? '&d=' + parts.join('_') : '') + (state.skin != null ? '&s=' + b36(state.skin) : '') + '&b=' + BG_CODE[state.bg] + (state.view ? '&v=' + state.view : '');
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
    state.bg = BG_FROM[q.b] || 'none';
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
    var box = el('span', 'cd-ico'), idx = it ? pickG(it.ic) : null;
    if (idx == null) { box.classList.add('is-none'); return box; }
    var I = D.icons, s = px / I.cell;
    box.style.width = box.style.height = px + 'px';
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

  // ---------- 오른쪽 목록
  function inSrc(it) { return srcTab === 'all' || (srcTab === 'gear' ? !!GEAR[it.id] : srcOf[it.id] === srcTab); }
  function match(it) {
    if (!query) return true;
    var q = query.replace(/\s+/g, '').toLowerCase(), n = String(pickG(it.n)).replace(/\s+/g, '').toLowerCase();
    return n.indexOf(q) >= 0 || (GEAR[it.id] || []).some(function (g) { return g.replace(/\s+/g, '').toLowerCase().indexOf(q) >= 0; });
  }
  function renderTabs() {
    var t = $('cdTabs'); t.innerHTML = '';
    D.tabs.forEach(function (x) {
      var b = el('button', tab === x.key ? 'on' : '', x.label);
      b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', tab === x.key);
      if (x.key === 'dye') { var n = slots.filter(hasDye).length + (state.skin != null ? 1 : 0); if (n) b.appendChild(el('small', null, ' ' + n)); }
      b.onclick = function () { tab = x.key; srcTab = 'all'; renderTabs(); renderList(); };
      t.appendChild(b);
    });
    var cur = D.tabs.filter(function (x) { return x.key === tab; })[0];
    var showSrc = cur && cur.groups.some(function (g) { return SRC_SLOTS[g.slot]; });
    var sb = $('cdSrc'); sb.innerHTML = ''; sb.hidden = !showSrc;
    if (showSrc) SRC_TABS.forEach(function (x) { var b = el('button', srcTab === x[0] ? 'on' : '', x[1]); b.onclick = function () { srcTab = x[0]; renderTabs(); renderList(); }; sb.appendChild(b); });
    $('cdQ').hidden = tab === 'dye';
  }
  function renderList() {
    var L = $('cdList'); L.innerHTML = '';
    if (tab === 'dye') return renderDye(L);
    var cur = D.tabs.filter(function (x) { return x.key === tab; })[0], any = false;
    cur.groups.forEach(function (g) {
      var list = D.items[g.slot].filter(function (it) { return (!it.g || it.g === state.g) && inSrc(it) && match(it); });
      if (!list.length) return;
      any = true;
      if (g.label) L.appendChild(el('h4', 'cd-gh', g.label));
      var grid = el('div', 'cd-grid');
      list.forEach(function (it) {
        var b = el('button', 'cd-item' + (state.sel[g.slot] === it.id ? ' on' : ''));
        b.title = pickG(it.n); b.appendChild(icon(it, 52)); b.appendChild(el('span', 'cd-nm', pickG(it.n)));
        var note = D.note[String(it.id)], badge = srcOf[it.id] === 'shop' ? '상점' : srcOf[it.id] === 'combine' ? '합성' : (note && note.unobtainable ? '획득불가' : '');
        if (badge) b.appendChild(el('span', 'cd-badge', badge));
        if (it.dp) b.appendChild(el('span', 'cd-dp', '염색'));
        b.onclick = function () { setSlot(g.slot, it.id); };
        grid.appendChild(b);
      });
      L.appendChild(grid);
    });
    if (!any) L.appendChild(el('p', 'cd-empty', '맞는 아이템이 없습니다.'));
  }
  function dyeBtn(s, k, label) {
    var cid = s === 'skin' ? state.skin : dyeOf(s)[k], b = el('button', 'cd-dyebtn');
    var sw = el('span', 'cd-sw'); sw.style.background = hex(cid) ? '#' + hex(cid) : swatchOf(s, k);
    if (!hex(cid)) sw.classList.add('is-def');
    b.appendChild(sw); b.appendChild(el('span', null, label + ' · ' + cname(cid)));
    b.onclick = function () { openPalette(s, k, label); };
    return b;
  }
  function renderDye(L) {
    var rowsEl = el('div', 'cd-dye');
    var r0 = el('div', 'cd-dyerow'); r0.appendChild(el('b', null, '피부색')); r0.appendChild(dyeBtn('skin', 0, '피부')); rowsEl.appendChild(r0);
    slots.forEach(function (s) {
      var it = item(s, state.sel[s]); if (!it || !it.dp) return;
      var r = el('div', 'cd-dyerow'), h = el('div', 'cd-dyeh'); h.appendChild(icon(it, 40)); h.appendChild(el('b', null, SLOT_LABEL[s] + ' · ' + pickG(it.n))); r.appendChild(h);
      var ps = el('div', 'cd-dyeparts');
      for (var k = 0; k < it.dp; k++) ps.appendChild(dyeBtn(s, k, it.dp > 1 ? '부위 ' + (k + 1) : s === 'hair' ? '머리색' : s === 'eyes' ? '눈동자' : '색'));
      r.appendChild(ps); rowsEl.appendChild(r);
    });
    if (!slots.some(function (s) { var it = item(s, state.sel[s]); return it && it.dp; })) rowsEl.appendChild(el('p', 'cd-empty', '헤어·눈·모자·의복을 입으면 여기서 색을 바꿀 수 있습니다.'));
    if (anyDye()) { var c = el('button', 'cd-clear', '염색 모두 지우기'); c.onclick = function () { state.dye = {}; state.skin = null; refresh(); }; rowsEl.appendChild(c); }
    L.appendChild(rowsEl);
  }

  // ---------- 색 고르기 창
  var popT = null;
  function openPalette(s, k, label) {
    popT = { s: s, k: k };
    $('cdPopT').textContent = (s === 'skin' ? '피부색' : SLOT_LABEL[s] + ' ' + label) + ' 고르기';
    var B = $('cdPopB'); B.innerHTML = '';
    var cur = s === 'skin' ? state.skin : dyeOf(s)[k];
    var def = el('button', 'cd-defbtn' + (cur == null ? ' on' : ''), '기본 색'); def.onclick = function () { setColor(null); }; B.appendChild(def);
    var groups = s === 'skin' ? [{ n: '피부색', c: D.dye.skin }] : D.dye.palette;
    groups.forEach(function (g) {
      B.appendChild(el('h4', 'cd-gh', g.n));
      var grid = el('div', 'cd-pal');
      g.c.forEach(function (id) {
        if (!hex(id)) return;
        var b = el('button', 'cd-pc' + (cur === id ? ' on' : '')); b.style.background = '#' + hex(id);
        b.title = cname(id); b.setAttribute('aria-label', cname(id));
        b.onclick = function () { setColor(id); };
        grid.appendChild(b);
      });
      B.appendChild(grid);
    });
    $('cdPop').hidden = false;
  }
  function setColor(id) {
    var t = popT; if (!t) return;
    if (t.s === 'skin') state.skin = id;
    else {
      var it = item(t.s, state.sel[t.s]), arr = (state.dye[t.s] || []).slice(0, it.dp);
      while (arr.length < it.dp) arr.push(null);
      arr[t.k] = id;
      if (arr.some(function (x) { return x != null; })) state.dye[t.s] = arr; else delete state.dye[t.s];
    }
    $('cdPop').hidden = true; popT = null; refresh();
  }
  $('cdPop').addEventListener('click', function (e) { if (e.target === this || e.target.hasAttribute('data-close')) { this.hidden = true; popT = null; } });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') $('cdPop').hidden = true; });

  // ---------- 왼쪽 패널
  function renderLeft() {
    [].forEach.call($('cdG').children, function (b) { b.className = b.getAttribute('data-g') === state.g ? 'on' : ''; });
    [].forEach.call($('cdBg').children, function (b) { b.className = b.getAttribute('data-bg') === state.bg ? 'on' : ''; });
    $('cdDir').textContent = VIEW_NAME[state.view];
    var P = $('cdPk'), n = 0; P.innerHTML = '';
    slots.forEach(function (s) {
      var it = item(s, state.sel[s]); if (!it) return; n++;
      var li = el('li'), b = el('button', 'cd-pick');
      b.appendChild(icon(it, 36));
      var t = el('span', 'cd-pt'); t.appendChild(el('small', null, SLOT_LABEL[s])); t.appendChild(el('b', null, pickG(it.n)));
      if (hasDye(s)) t.appendChild(el('small', 'cd-pdye', dyeOf(s).map(cname).join(' · ')));
      b.appendChild(t); b.appendChild(el('span', 'cd-x', '벗기'));
      b.onclick = function () { setSlot(s, null); };
      li.appendChild(b); P.appendChild(li);
    });
    $('cdPn').textContent = n + '개';
    if (!n) P.appendChild(el('li', 'cd-empty', '입은 아이템이 없습니다.'));
    renderPresets();
  }
  function presets() { try { return JSON.parse(localStorage.getItem(PRESET_KEY)) || []; } catch (e) { return []; } }
  function renderPresets() {
    var L = $('cdPl'), p = presets(); L.innerHTML = '';
    if (!p.length) { L.appendChild(el('li', 'cd-empty', '저장한 프리셋이 없습니다.')); return; }
    p.forEach(function (x, i) {
      var li = el('li'), a = el('button', 'cd-pload', x.n); a.onclick = function () { if (applyCode(x.c)) { refresh(); status('「' + x.n + '」을 불러왔습니다.'); } };
      var d = el('button', 'cd-pdel', '삭제'); d.setAttribute('aria-label', x.n + ' 삭제');
      d.onclick = function () { var q = presets(); q.splice(i, 1); try { localStorage.setItem(PRESET_KEY, JSON.stringify(q)); } catch (e) {} renderPresets(); };
      li.appendChild(a); li.appendChild(d); L.appendChild(li);
    });
  }
  $('cdPbtn').onclick = function () {
    var n = $('cdPname').value.trim() || ('코디 ' + (presets().length + 1)), p = presets();
    if (p.length >= 12) { status('프리셋은 12개까지 저장할 수 있습니다.'); return; }
    p.unshift({ n: n, c: code() });
    try { localStorage.setItem(PRESET_KEY, JSON.stringify(p)); $('cdPname').value = ''; status('프리셋을 저장했습니다.'); } catch (e) { status('이 브라우저에서는 저장할 수 없습니다.'); }
    renderPresets();
  };
  $('cdG').onclick = function (e) { var g = e.target.getAttribute('data-g'); if (g) setGender(g); };
  $('cdBg').onclick = function (e) { var v = e.target.getAttribute('data-bg'); if (!v) return; state.bg = v; loadBg(v); refresh(); };
  [].forEach.call(root.querySelectorAll('[data-turn]'), function (b) { b.onclick = function () { state.view = (state.view + (+b.getAttribute('data-turn')) + 8) % 8; refresh(); }; });
  cv.parentNode.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { state.view = (state.view + (e.key === 'ArrowLeft' ? 1 : 7)) % 8; refresh(); } });
  root.querySelector('.cd-acts').onclick = function (e) {
    var a = e.target.getAttribute('data-act');
    if (a === 'rand') randomize();
    else if (a === 'reset') { state.sel = defaults(); state.dye = {}; state.skin = null; state.view = 0; refresh(); status('초기화했습니다.'); }
    else if (a === 'link') {
      var url = location.href.split('#')[0] + '#' + code();
      (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { status('링크를 복사했습니다.'); }, function () { prompt('이 주소를 복사하세요', url); });
    } else if (a === 'png') {
      var c = document.createElement('canvas'), go = function () { compose(c, 4, true, 0); var l = document.createElement('a'); l.download = 'gk-coordi.png'; l.href = c.toDataURL('image/png'); l.click(); status('이미지를 저장했습니다.'); };
      if (anyDye() && !indexData) { loadIndex(); status('염색 그림을 불러오는 중입니다. 잠시 뒤 다시 눌러 주세요.'); } else go();
    }
  };
  $('cdQ').addEventListener('input', function () { query = this.value.trim(); renderList(); });
  function loadBg(k) {
    if (k === 'none' || bgImg[k]) return;
    var b = D.bgs.filter(function (x) { return x.k === k; })[0]; if (!b) return;
    var o = bgImg[k] = { b: b, img: new Image(), ok: false }; o.img.crossOrigin = 'anonymous';
    o.img.onload = function () { o.ok = true; draw(); }; o.img.src = ASSET('bg-' + k + '.webp');
  }
  function refresh() { renderTabs(); renderList(); renderLeft(); draw(); save(); }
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
    atlas.onload = function () { $('cdLoad').hidden = true; draw(); };
    atlas.onerror = function () { $('cdLoad').textContent = '그림을 불러오지 못했습니다. 새로고침해 주세요.'; };
    atlas.src = ASSET('atlas.webp');
    refresh();
  }).catch(function () { $('cdLoad').textContent = '자료를 불러오지 못했습니다. 새로고침해 주세요.'; });
})();
