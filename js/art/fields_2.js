/* 群英戰記 — 戰場美術 fields_2（環境像素美術 #2）
 * 主題：gothic_highland 騎士高地｜frozen_tundra 凜冬雪原｜jungle_temple 翡翠雨林｜coral_seas 群島怒海｜clockwork_rift 時之裂隙
 * 合約：ART.themes[key] = { name, sky, rays, fly, ambient, far(W,H), mid(W,H), ground(W,H), fg(W,H) }
 * 繪製方式：所有圖層先畫進「像素緩衝」（顏色字串陣列，水平方向以 960 週期無縫包捲），
 *           最後以「整數 fillRect 行程編碼」輸出到 canvas（imageSmoothingEnabled=false），不做任何縮放或抗鋸齒。
 * 視差注意（依 engine/render.js）：far 0.1 → 可見 x≈-24..504；mid 0.3 → -72..552；ground 1.0、fg 1.3 → 全幅包捲。
 */
(function () {
  'use strict';
  const ART = window.ART = window.ART || {}; ART.themes = ART.themes || {};
  const TW = 960;

  /* ================= 調色盤（STYLE.md §1.2） ================= */
  const P = {
    out: '#1d1a2a', ink0: '#2b2640', ink1: '#3d3756', ink2: '#5a5475', ink3: '#827c9c', ink4: '#b3aec6', ink5: '#e8e4f0', white: '#fffaf0',
    skA0: '#c4846a', skA1: '#eab896', skA2: '#fbe0c8',
    hk0: '#26223a', hk1: '#45405e', wd0: '#5a3420', wd1: '#8e5a34',
    ver0: '#6e1a2c', ver1: '#c8323a', ver2: '#f86a4a', jd0: '#1a4a46', jd1: '#2a8a6c', jd2: '#6ad09a',
    bl0: '#1c2252', bl1: '#33479c', bl2: '#62a0e8', wn0: '#3a1430', wn1: '#6c2248', wn2: '#c0505a',
    pu0: '#2a1848', pu1: '#5a2e8c', pu2: '#b06ae0', ln0: '#86705a', ln1: '#d6c098', ln2: '#f8ecd0',
    tq0: '#0e4058', tq1: '#1e8aa0', tq2: '#6ae0c8', fr0: '#46302a', fr1: '#86603e', fr2: '#c8a070',
    qz0: '#0c4a3e', qz1: '#14a070', qz2: '#8ae860', st0: '#343a56', st1: '#66749a', st2: '#a8b8d8',
    gd0: '#6a3418', gd1: '#b8701c', gd2: '#f0b42e', gd3: '#fff09a', cu0: '#5a2a1c', cu1: '#a8582e', cu2: '#e8945a',
    lf0: '#163628', lf1: '#2a6438', lf2: '#5aa040', ea0: '#3a2c2a', ea1: '#6a5240', ea2: '#a08868',
    wa0: '#12285a', wa1: '#1e64b8', wa2: '#46b8f0', wa3: '#b8f4ff', fi1: '#ff7a1e', fi2: '#ffd23a', fi3: '#fff6c0',
    lt1: '#7a6aff', lt2: '#d0e4ff', sh2: '#e060ff', po1: '#3a5a14', po2: '#b4f02a', blush: '#ff8f9a'
  };

  /* ================= 色彩工具 ================= */
  const cl = v => v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
  function rgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  function hex(r, g, b) { return '#' + ((1 << 24) | (cl(r) << 16) | (cl(g) << 8) | cl(b)).toString(16).slice(1); }
  const MIXC = {};
  /* 兩個調色盤色的空氣透視混色（量化 1/16，避免色數爆炸） */
  function mix(a, b, t) {
    if (t <= 0) return a; if (t >= 1) return b;
    t = Math.round(t * 16) / 16; if (t <= 0) return a; if (t >= 1) return b;
    const k = a + b + t; const v = MIXC[k]; if (v) return v;
    const A = rgb(a), B = rgb(b); return (MIXC[k] = hex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t));
  }
  const mixAll = (arr, f, t) => arr.map(c => mix(c, f, t));
  const BY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const bay = (x, y) => (BY[((y & 3) << 2) | (x & 3)] + 0.5) / 16;
  const mod = (a, n) => ((a % n) + n) % n;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, t) => a + (b - a) * t;
  /* 以 Bayer 抖色在多段色帶中取色（像素藝術漸層） */
  function rampD(cols, t, x, y) {
    t = clamp(t, 0, 0.9999) * (cols.length - 1); const i = Math.floor(t), f = t - i;
    return bay(x, y) < f ? cols[Math.min(cols.length - 1, i + 1)] : cols[i];
  }

  /* ================= 雜訊（x 方向以 960 週期） ================= */
  function ih(a, b, s) {
    let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296;
  }
  function rng(seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const sm = f => f * f * (3 - 2 * f);
  function n1(x, cells, seed) { const u = mod(x, TW) / TW * cells, i = Math.floor(u), s = sm(u - i); return lerp(ih(i % cells, 7, seed), ih((i + 1) % cells, 7, seed), s); }
  function f1(x, seed, base, oct) { let v = 0, a = 1, t = 0, c = base || 4; for (let o = 0; o < (oct || 4); o++) { v += n1(x, c, seed + o * 31) * a; t += a; a *= 0.5; c *= 2; } return v / t; }
  function n2(x, y, cells, ch, seed) {
    const u = mod(x, TW) / TW * cells, v = y / ch, i = Math.floor(u), j = Math.floor(v), fu = sm(u - i), fv = sm(v - j), i1 = (i + 1) % cells;
    return lerp(lerp(ih(i % cells, j, seed), ih(i1, j, seed), fu), lerp(ih(i % cells, j + 1, seed), ih(i1, j + 1, seed), fu), fv);
  }
  function f2(x, y, seed, cells, ch, oct) { let v = 0, a = 1, t = 0; for (let o = 0; o < (oct || 3); o++) { v += n2(x, y, cells, ch, seed + o * 57) * a; t += a; a *= 0.5; cells *= 2; ch /= 2; } return v / t; }

  /* ================= 像素緩衝圖層 ================= */
  function Layer(W, H) { this.W = W; this.H = H; this.d = new Array(W * H).fill(null); this.glows = []; this.lamps = []; this.falls = []; }
  const LP = Layer.prototype;
  LP.set = function (x, y, c) { x = Math.round(x); y = Math.round(y); if (y < 0 || y >= this.H || c == null) return; this.d[y * this.W + mod(x, this.W)] = c; };
  LP.get = function (x, y) { x = Math.round(x); y = Math.round(y); if (y < 0 || y >= this.H) return null; return this.d[y * this.W + mod(x, this.W)]; };
  LP.clear = function (x, y) { x = Math.round(x); y = Math.round(y); if (y < 0 || y >= this.H) return; this.d[y * this.W + mod(x, this.W)] = null; };
  LP.rect = function (c, x, y, w, h) { x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); };
  LP.hl = function (c, x0, x1, y) { x0 = Math.round(x0); x1 = Math.round(x1); for (let i = x0; i <= x1; i++) this.set(i, y, c); };
  LP.vl = function (c, x, y0, y1) { y0 = Math.round(y0); y1 = Math.round(y1); for (let j = y0; j <= y1; j++) this.set(x, j, c); };
  LP.blend = function (x, y, c, t) { const o = this.get(x, y); if (o != null) this.set(x, y, mix(o, c, t)); };
  LP.disc = function (c, cx, cy, r) { cx = Math.round(cx); cy = Math.round(cy); for (let j = -r; j <= r; j++) { const w = Math.floor(Math.sqrt(r * r - j * j) + 0.3); this.hl(c, cx - w, cx + w, cy + j); } };
  LP.ell = function (c, cx, cy, rx, ry) { cx = Math.round(cx); cy = Math.round(cy); for (let j = -ry; j <= ry; j++) { const w = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (j * j) / (ry * ry || 1))) + 0.3); this.hl(c, cx - w, cx + w, cy + j); } };
  LP.line = function (c, x0, y0, x1, y1) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
    for (let n = 0; n < 4000; n++) { this.set(x0, y0, c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
  };
  /* 多邊形掃描線填色（even-odd，取像素中心） */
  function polySpans(pts, cb) {
    let y0 = Infinity, y1 = -Infinity; pts.forEach(p => { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
    for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
      const yc = y + 0.5, xs = [];
      for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) xs.push(a[0] + (yc - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) { const xa = Math.ceil(xs[k] - 0.5), xb = Math.floor(xs[k + 1] - 0.5); if (xb >= xa) cb(y, xa, xb); }
    }
  }
  LP.poly = function (c, pts) { polySpans(pts, (y, a, b) => this.hl(c, a, b, y)); };
  /* 霧帶：對既有像素混入霧色 */
  LP.haze = function (y0, y1, col, t0, t1, x0, x1) {
    x0 = x0 == null ? 0 : x0; x1 = x1 == null ? this.W - 1 : x1;
    for (let y = y0; y <= y1; y++) { const t = lerp(t0, t1, (y - y0) / Math.max(1, y1 - y0)); if (t <= 0) continue; for (let x = x0; x <= x1; x++) this.blend(x, y, col, t); }
  };
  /* 輸出：每列行程編碼的整數 fillRect */
  LP.canvas = function () {
    const c = document.createElement('canvas'); c.width = this.W; c.height = this.H;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    for (let y = 0; y < this.H; y++) {
      let i = 0; const row = y * this.W;
      while (i < this.W) {
        const col = this.d[row + i]; let j = i + 1; while (j < this.W && this.d[row + j] === col) j++;
        if (col) { x.fillStyle = col; x.fillRect(i, y, j - i, 1); } i = j;
      }
    }
    c.glows = this.glows; c.lamps = this.lamps; c.falls = this.falls; return c;
  };

  /* ================= 遮罩＋體積打光（光從左上，可改方向） ================= */
  function Mask(w, h) { this.w = w; this.h = h; this.m = new Uint8Array(w * h); }
  const MP = Mask.prototype;
  MP.on = function (x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h && this.m[y * this.w + x] === 1; };
  MP.put = function (x, y, v) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.m[y * this.w + x] = v == null ? 1 : v; };
  MP.disc = function (cx, cy, r, v) { for (let j = -r; j <= r; j++) { const w = Math.floor(Math.sqrt(r * r - j * j) + 0.3); for (let i = -w; i <= w; i++) this.put(Math.round(cx) + i, Math.round(cy) + j, v); } };
  MP.ell = function (cx, cy, rx, ry, v) { for (let j = -ry; j <= ry; j++) { const w = Math.floor(rx * Math.sqrt(Math.max(0, 1 - j * j / (ry * ry || 1))) + 0.3); for (let i = -w; i <= w; i++) this.put(Math.round(cx) + i, Math.round(cy) + j, v); } };
  MP.rect = function (x, y, w, h, v) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.put(x + i, y + j, v); };
  MP.poly = function (pts, v) { polySpans(pts, (y, a, b) => { for (let i = a; i <= b; i++) this.put(i, y, v); }); };
  /* pal：亮→暗；o.lx/ly 光源方向（指向光）；o.th 門檻；o.grad 整體漸層強度 */
  function shade(L, M, ox, oy, pal, o) {
    o = o || {}; const lx = o.lx == null ? -1 : o.lx, ly = o.ly == null ? -1 : o.ly, g = o.grad == null ? 1 : o.grad, jit = o.jit == null ? 0.5 : o.jit, nz = o.noise || 0, seed = o.seed || 1;
    const th = o.th || [1.55, 0.6, -0.35, -1.15], n = pal.length;
    for (let y = 0; y < M.h; y++) for (let x = 0; x < M.w; x++) {
      if (!M.on(x, y)) continue;
      let s = 0;
      if (!M.on(x + lx, y + ly)) s += 1.3; if (!M.on(x + 2 * lx, y + 2 * ly)) s += 0.55; if (!M.on(x + lx, y)) s += 0.3; if (!M.on(x, y + ly)) s += 0.35;
      if (!M.on(x - lx, y - ly)) s -= 1.0; if (!M.on(x - 2 * lx, y - 2 * ly)) s -= 0.45; if (!M.on(x - lx * 3, y - ly * 3)) s -= 0.2;
      const gy = (0.5 - y / M.h) * (-ly), gx = (0.5 - x / M.w) * (-lx) * 0.6;
      const v = s + (gy + gx) * 2 * g + (bay(x + ox, y + oy) - 0.5) * jit + (nz ? (ih(x + ox, y + oy, seed) - 0.5) * nz : 0);
      let k = 0; while (k < th.length && v <= th[k]) k++;
      L.set(ox + x, oy + y, pal[Math.min(n - 1, k)]);
    }
  }
  /* 氣團／樹冠：一串圓組成的遮罩，打光後寫入 */
  function puffs(L, list, pal, o) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    list.forEach(p => { x0 = Math.min(x0, p[0] - p[2]); y0 = Math.min(y0, p[1] - (p[3] || p[2])); x1 = Math.max(x1, p[0] + p[2]); y1 = Math.max(y1, p[1] + (p[3] || p[2])); });
    x0 = Math.floor(x0) - 1; y0 = Math.floor(y0) - 1; const M = new Mask(Math.ceil(x1 - x0) + 3, Math.ceil(y1 - y0) + 3);
    list.forEach(p => p[3] ? M.ell(p[0] - x0, p[1] - y0, p[2], p[3]) : M.disc(p[0] - x0, p[1] - y0, p[2]));
    if (o && o.flat != null) for (let y = Math.round(o.flat - y0); y < M.h; y++) for (let x = 0; x < M.w; x++) M.put(x, y, 0);
    shade(L, M, x0, y0, pal, o);
  }
  /* 雲：隨機圓團 */
  function cloud(L, cx, cy, w, h, pal, seed, o) {
    const r = rng(seed), list = [], n = Math.max(3, Math.round(w / (h * 0.7)));
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, rr = Math.round(h * (0.35 + 0.45 * Math.sin(t * Math.PI)) * (0.75 + r() * 0.5)); list.push([cx - w / 2 + t * w + (r() - 0.5) * 6, cy - rr * 0.4 + (r() - 0.5) * h * 0.25, Math.max(2, rr)]); }
    for (let i = 0; i < n; i++) list.push([cx - w / 2 + r() * w, cy + h * 0.15, Math.max(2, Math.round(h * 0.3))]);
    puffs(L, list, pal, Object.assign({ flat: (o && o.flatK != null) ? cy + h * o.flatK : null }, o || {}));
  }

  /* ================= 地形 ================= */
  /* 山峰：左亮右暗＋稜線溝壑＋雪冠 C={rim,l,m,d,dd,sl,sm,sd} */
  function peak(L, cx, top, base, hw, C, seed, snow, o) {
    o = o || {}; const H = base - top, r = rng(seed), gp = 5 + r() * 4, slope = o.slope || 0.9;
    for (let y = Math.round(top); y < base; y++) {
      const t = (y - top) / H, tt = Math.pow(t, o.pow || 0.85);
      const el = 1 + (n1(y * 7 + seed * 13, 40, seed) - 0.5) * 0.5, er = 1 + (n1(y * 7 + seed * 29, 40, seed + 3) - 0.5) * 0.5;
      const xl = cx - hw * tt * el, xr = cx + hw * tt * er;
      const sp = cx + (n1(y * 3 + seed * 5, 24, seed + 9) - 0.5) * hw * 0.35 * t;
      for (let x = Math.floor(xl); x <= Math.ceil(xr); x++) {
        const lit = x < sp + (bay(x, y) - 0.5) * 2;
        let u = lit ? (y - top) - (sp - x) * slope : (y - top) - (x - sp) * slope;
        u += (n1(x * 5 + y * 3, 60, seed + 1) - 0.5) * 6;
        const ridge = mod(u, gp * 1.5) < 1.2 + (lit ? 0 : 0.8) && n1(x * 3 + y * 11, 50, seed + 4) > 0.3;
        const sline = H * snow * (0.75 + 0.5 * n1(x * 4 + seed * 7, 48, seed + 5)) + (lit ? 2 : -1);
        let c;
        if (y - top < sline) c = lit ? (ridge ? C.sm : C.sl) : (ridge ? C.sm : C.sd);
        else if (lit) c = ridge ? C.m : (t > 0.75 && bay(x, y) < (t - 0.75) * 3 ? C.m : C.l);
        else c = ridge ? C.m : (t > 0.6 && bay(x, y) < (t - 0.6) * 1.8 ? C.dd : C.d);
        if (lit && x <= xl + 1 && C.rim) c = C.rim;
        L.set(x, y, c);
      }
    }
  }
  /* 連綿起伏的丘陵剪影；回傳每欄頂端 */
  function hills(L, base, amp, seed, cells, fill) {
    const tops = new Array(TW);
    for (let x = 0; x < TW; x++) { const y = Math.round(base - amp * f1(x, seed, cells, 3)); tops[x] = y; for (let j = y; j < L.H; j++) L.set(x, j, fill(x, j, j - y, y)); }
    return tops;
  }

  /* ================= 透視地面工具 ================= */
  const GH = 140; // 地面地平線
  const rowH = y => Math.max(2, Math.round(3 + (y - 150) * 0.05));
  const depth = y => clamp((y - GH) / 130, 0, 1); // 0 遠 → 1 近
  /* 逐「透視列」迭代 */
  function rows(y0, y1, cb) { let y = y0, i = 0; while (y < y1) { const h = rowH(y); cb(y, h, i++); y += h; } }
  /* 散佈：密度隨深度 */
  function scatter(y0, y1, per, seed, cb) {
    const r = rng(seed);
    rows(y0, y1, (y, h) => { const n = Math.round(per * (TW / 100) * (0.4 + depth(y)) * h); for (let i = 0; i < n; i++) cb(Math.floor(r() * TW), y + Math.floor(r() * h), 0.35 + depth(y) * 0.75, r); });
  }
  /* 石板／卵石路：在 inside(x,y) 為真的區域鋪石 */
  function cobbles(L, y0, y1, inside, cols, seed, o) {
    o = o || {}; const r = rng(seed), gap = cols.gap, sx = o.sx || 1.9;
    rows(y0, y1, (y, h, ri) => {
      const sw = Math.max(3, Math.round(h * sx)); let x = -Math.floor(r() * sw);
      while (x < TW) {
        const w = Math.max(2, Math.round(sw * (0.7 + r() * 0.6))), v = r(), tone = v < 0.2 ? cols.d : v > 0.8 ? cols.l : cols.m, cx = x + (w >> 1);
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
          const px = x + i, py = y + j; if (!inside(px, py)) continue;
          let c = tone;
          const cor = (i === 0 || i === w - 2) && (j === 0 || j === h - 2);
          if (j === h - 1 || i === w - 1 || cor) c = gap;
          else if (j === 0) c = cols.hi && i < w - 3 ? cols.hi : cols.l;
          else if (i === 0) c = tone === cols.d ? cols.m : cols.l;
          else if ((j === h - 2 && h > 3) || (i === w - 2 && w > 3)) c = cols.d;
          else if (ih(px, py, seed + 5) < 0.06) c = cols.d;
          if (o.wear && ih(px, py, seed) < o.wear(px, py)) continue;
          L.set(px, py, c);
        }
        if (o.moss && inside(cx, y + h - 1) && r() < o.moss(cx, y)) { L.set(x + w - 1, y + h - 1, cols.moss); L.set(x + w - 2, y + h - 1, cols.moss); if (r() < 0.5) L.set(x + w - 1, y + h - 2, cols.moss); }
        x += w;
      }
    });
  }
  /* 草叢簇：高度隨深度 */
  function tuft(L, x, y, s, c0, c1, c2) {
    const h = Math.max(1, Math.round(2 * s + 0.5));
    L.set(x, y, c0); L.vl(c1, x, y - h, y - 1); L.set(x, y - h, c2);
    if (s > 0.6) { L.vl(c1, x - 1, y - h + 1, y); L.set(x + 1, y - 1, c1); L.set(x + 1, y - 2, c2); L.set(x - 2, y - 1, c1); }
  }

  /* ================= 建築元件 ================= */
  /* 尖塔／塔樓：左亮右暗，可加尖頂 */
  function tower(L, x, base, w, h, C, o) {
    o = o || {}; const top = base - h;
    for (let j = top; j < base; j++) for (let i = 0; i < w; i++) {
      let c = i === 0 ? C.rim || C.l : i < Math.max(2, w * 0.4) ? C.l : C.d;
      if (o.bricks && (j % 4 === 0 && i > 0 && i < w - 1 && ((i + (j >> 2) * 3) % 5 !== 0))) c = c === C.l ? C.m : C.dd || C.d;
      L.set(x + i, j, c);
    }
    if (o.crenel) for (let i = 0; i < w; i += 2) L.set(x + i, top - 1, i === 0 ? C.rim || C.l : i < w * 0.4 ? C.l : C.d);
    if (o.roof) { const rh = o.roof, rw = o.roofW || (w + 2); for (let j = 0; j < rh; j++) { const hw = Math.max(0, Math.round((rw / 2) * (j + 1) / rh)); const cx = x + w / 2; for (let i = -hw; i < hw; i++) L.set(Math.floor(cx + i), top - rh + j, i < -hw * 0.2 ? C.rl : C.rd); } if (o.spire) L.vl(C.rl, Math.floor(x + w / 2) - 1, top - rh - o.spire, top - rh); }
    if (o.win) o.win.forEach(wn => { for (let j = 0; j < wn[3]; j++) for (let i = 0; i < wn[2]; i++) L.set(x + wn[0] + i, top + wn[1] + j, j === 0 && wn[3] > 2 && (i === 0 || i === wn[2] - 1) ? null : wn[4]); });
  }

  /* ================= 共用：天空 ================= */
  function skyFill(L, cols, y0, y1, bottomCol) {
    for (let y = 0; y < L.H; y++) for (let x = 0; x < L.W; x++) L.set(x, y, y >= y1 ? (bottomCol || cols[cols.length - 1]) : rampD(cols, (y - y0) / (y1 - y0), x, y));
  }
  function stars(L, n, y0, y1, cols, seed, avoid) {
    const r = rng(seed);
    for (let i = 0; i < n; i++) { const x = Math.floor(r() * TW), y = y0 + Math.floor(r() * r() * (y1 - y0)), c = cols[Math.floor(r() * cols.length)]; if (avoid && avoid(x, y)) continue; L.set(x, y, c); if (r() < 0.08) { L.set(x - 1, y, mix(c, L.get(x - 2, y) || c, 0.5)); L.set(x + 1, y, mix(c, L.get(x + 2, y) || c, 0.5)); L.set(x, y - 1, mix(c, L.get(x, y - 2) || c, 0.5)); L.set(x, y + 1, mix(c, L.get(x, y + 2) || c, 0.5)); } }
  }
  /* 太陽／月：同心抖色光暈 */
  function orb(L, cx, cy, r, core, halo, rings) {
    for (let k = rings.length - 1; k >= 0; k--) { const R = r + rings[k][0]; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const d = Math.sqrt(i * i + j * j); if (d <= R && bay(cx + i, cy + j) < rings[k][2] * (1 - Math.max(0, d - (R - rings[k][0] * 0.8)) / (rings[k][0] * 0.8 + 1))) L.blend(cx + i, cy + j, rings[k][1], 0.5); } }
    L.disc(halo, cx, cy, r + 1); L.disc(core, cx, cy, r);
  }

  /* =====================================================================
   *  1. gothic_highland 騎士高地 — 史詩中世紀黎明，紫金
   * ===================================================================== */
  const GOTH = {
    sky: ['#24163e', '#3e2260', '#6a2e72', '#a04a78', '#d8705e', '#f4a860', '#fcd890'],
    fog: '#d88a7a', fogHi: '#f0b48a'
  };
  function gothFar(W, H) {
    const L = new Layer(W, H), S = GOTH.sky;
    skyFill(L, S, 0, 128, S[6]);
    // 晨星殘留
    stars(L, 50, 0, 50, [P.ink4, P.ink5, '#c8a8e0'], 11);
    // 太陽（低懸地平線，位於可見區 x≈160）
    orb(L, 168, 108, 9, P.fi3, P.gd3, [[30, '#ffd890', 0.55], [18, P.gd3, 0.7], [8, P.fi3, 0.9]]);
    // 遠方光芒放射帶（太陽周圍的光條）
    for (let a = 0; a < 14; a++) {
      const ang = -Math.PI * (0.08 + a / 13 * 0.84), len = 70 + (a % 3) * 30;
      for (let s = 14; s < len; s++) { const x = Math.round(168 + Math.cos(ang) * s), y = Math.round(108 + Math.sin(ang) * s); if (bay(x, y) < 0.5 * (1 - s / len)) L.blend(x, y, P.gd3, 0.35); }
    }
    // 暴風雲：底部被晨光從下方照亮（光源向下 ly=+1）
    const cDark = ['#f8c890', '#d88878', '#8a4a7a', '#5a2e6a', '#3a2052'];
    const cMid = ['#fcd8a0', '#e8a080', '#a85a7a', '#6e3870', '#462660'];
    const cl1 = [[60, 26, 150, 30, 101], [250, 14, 200, 34, 102], [460, 30, 170, 30, 103], [690, 20, 220, 36, 104], [900, 24, 160, 28, 105]];
    cl1.forEach(q => cloud(L, q[0], q[1], q[2], q[3], cDark, q[4], { lx: 0, ly: 1, grad: 0.9, th: [1.2, 0.45, -0.3, -1.0] }));
    const cl2 = [[130, 52, 120, 18, 201], [330, 48, 140, 20, 202], [520, 60, 100, 16, 203], [780, 52, 140, 20, 204]];
    cl2.forEach(q => cloud(L, q[0], q[1], q[2], q[3], cMid, q[4], { lx: -1, ly: 1, grad: 0.8, th: [1.3, 0.5, -0.25, -1.0] }));
    // 被太陽照亮的雲條（地平線附近）
    [[60, 84, 90, 6], [250, 90, 110, 5], [380, 80, 70, 5], [620, 86, 120, 6]].forEach((q, i) => cloud(L, q[0], q[1], q[2], q[3], [P.fi3, '#fcd890', '#f0a070', '#c87078'], 300 + i, { lx: 0, ly: 1, grad: 0.5, th: [1.0, 0.2, -0.6] }));
    // 遠山 1（最遠，霧紫）
    const far1 = { rim: '#f0b890', l: '#c8808a', m: '#a86a80', d: '#8a5878', dd: '#7a4c70', sl: '#f8d0b0', sm: '#d8a0a0', sd: '#b08098' };
    [[20, 46, 124, 70], [120, 60, 124, 56], [250, 36, 124, 80], [440, 50, 124, 66], [560, 42, 124, 72], [700, 56, 124, 60], [830, 40, 124, 76]].forEach((q, i) => peak(L, q[0], q[1], q[2], q[3], far1, 50 + i, 0.34, { slope: 1.2 }));
    L.haze(70, 127, GOTH.fog, 0.0, 0.5);
    // 遠山 2（高地主峰，較深紫藍＋金色邊光）
    const far2 = { rim: '#f8c890', l: '#9a5a7a', m: '#7a4670', d: '#583862', dd: '#4a2e58', sl: '#f8d8b8', sm: '#c890a0', sd: '#8a6a90' };
    [[-30, 70, 134, 56], [80, 58, 134, 62], [196, 80, 134, 48], [500, 74, 134, 58], [620, 62, 134, 66], [750, 78, 134, 52], [870, 66, 134, 58]].forEach((q, i) => peak(L, q[0], q[1], q[2], q[3], far2, 80 + i, 0.3, { slope: 1.1 }));
    L.haze(96, 134, GOTH.fog, 0.0, 0.45);
    // 城堡所在的岩崖（x≈350）
    const crag = { rim: '#f0a880', l: '#6a3e6a', m: '#54305e', d: '#3e2452', dd: '#341e48', sl: '#7a4a72', sm: '#5a3462', sd: '#44285a' };
    peak(L, 352, 66, 140, 64, crag, 140, 0, { pow: 0.3, slope: 2.4 });
    peak(L, 404, 86, 140, 60, crag, 141, 0, { pow: 0.6, slope: 1.4 });
    peak(L, 296, 90, 140, 50, crag, 142, 0, { pow: 0.6, slope: 1.4 });
    // 哥德城堡剪影（坐落於岩崖平台）
    gothCastle(L, 352, 70);
    for (let x = 300; x < 404; x++) { const t = Math.round(70 + Math.abs(x - 352) * 0.12 + n1(x * 9, 80, 144) * 4); for (let y = t; y < t + 3; y++) if (L.get(x, y) !== null) L.set(x, y, y === t ? '#7a4a72' : '#44285a'); }
    // 山腳霧帶
    L.haze(118, 145, GOTH.fogHi, 0.0, 0.55);
    for (let y = 145; y < H; y++) for (let x = 0; x < W; x++) L.set(x, y, mix(GOTH.fogHi, GOTH.fog, (y - 145) / 125));
    return L.canvas();
  }
  function gothCastle(L, cx, base) {
    const C = { rim: '#f8b47a', l: '#5a3466', m: '#4a2a5c', d: '#362050', dd: '#2c1a46', rl: '#6a3a6e', rd: '#3a2252' };
    const win = P.gd2, win2 = P.fi2;
    // 主城牆
    for (let x = cx - 44; x <= cx + 44; x++) { const top = base - 14 + (x > cx - 30 && x < cx + 30 ? -6 : 0); for (let y = top; y < base + 6; y++) L.set(x, y, x < cx - 40 ? C.l : C.m); if ((x - cx) % 3 === 0) L.set(x, top - 1, C.m); }
    // 側塔
    tower(L, cx - 48, base, 9, 30, C, { roof: 16, roofW: 13, spire: 4, win: [[3, 6, 2, 3, win], [3, 16, 2, 3, win2]] });
    tower(L, cx + 40, base, 9, 34, C, { roof: 18, roofW: 13, spire: 5, win: [[4, 8, 2, 3, win]] });
    tower(L, cx - 28, base - 4, 8, 34, C, { roof: 14, roofW: 11, spire: 3, win: [[3, 6, 2, 4, win2]] });
    tower(L, cx + 20, base - 4, 8, 40, C, { roof: 15, roofW: 11, spire: 4, win: [[3, 8, 2, 4, win], [3, 20, 2, 2, win2]] });
    // 主廳：高聳尖拱窗
    tower(L, cx - 16, base - 6, 32, 30, C, { roof: 12, roofW: 36 });
    for (let k = 0; k < 4; k++) { const wx = cx - 12 + k * 7; for (let j = 0; j < 9; j++) for (let i = 0; i < 3; i++) if (!(j === 0 && i !== 1)) L.set(wx + i, base - 30 + j, j < 3 ? P.fi3 : (k % 2 ? win : '#e88a5a')); }
    // 圓花窗（彩繪玻璃）
    L.disc(C.dd, cx, base - 40, 4); L.disc(P.gd2, cx, base - 40, 3); L.set(cx, base - 40, P.pu2); L.set(cx - 2, base - 40, P.wa2); L.set(cx + 2, base - 40, P.ver2); L.set(cx, base - 42, P.qz2); L.set(cx, base - 38, P.pu2);
    // 中央主塔（最高）
    tower(L, cx - 6, base - 34, 12, 26, C, { roof: 22, roofW: 16, spire: 7, win: [[5, 6, 2, 4, win2], [5, 15, 2, 3, win]] });
    // 小尖塔群
    [[-38, 20], [-22, 26], [14, 28], [32, 22]].forEach(q => { const x = cx + q[0]; for (let j = 0; j < 8; j++) { const w = Math.max(0, Math.floor((j + 1) / 3)); L.hl(j < 6 ? C.rl : C.rd, x - w, x + w, base - q[1] - 10 + j); } L.vl(C.rl, x, base - q[1] - 14, base - q[1] - 10); });
    // 塔頂旗
    [[cx - 1, base - 34 - 26 - 22 - 7], [cx + 23, base - 4 - 40 - 15 - 4]].forEach((f, i) => { for (let j = 0; j < 3; j++) L.hl(i ? P.bl2 : P.ver2, f[0] + 1, f[0] + 5 - j, f[1] + j); });
  }
  function gothMid(W, H) {
    const L = new Layer(W, H), fog = GOTH.fogHi;
    // 遠丘（帶晨光金邊）
    const g0 = ['#b09a7e', '#94866e', '#7e7468', '#6e6466'];
    hills(L, 124, 44, 71, 6, (x, y, d) => { if (d === 0) return '#f8c890'; if (d === 1) return '#e0b480'; const f = n2(x, y, 40, 5, 76); return rampD(g0, clamp(d / 22 + (f - 0.5) * 0.5, 0, 1), x, y); });
    // 遠方湖面（倒映晨空）
    for (let y = 124; y < 134; y++) for (let x = 0; x < W; x++) { const e = n1(x * 2, 30, 77); if (y < 124 + e * 10 && L.get(x, y) != null) L.set(x, y, (y + x) % 9 === 0 || bay(x, y) < 0.15 ? '#fce0a0' : rampD(['#f0b480', '#c88a8a', '#9a6a84'], (y - 124) / 10, x, y)); }
    // 遠丘樹林點（圓樹叢）
    const tr = rng(72);
    for (let i = 0; i < 70; i++) { const x = Math.floor(tr() * TW), y = 112 + Math.floor(tr() * 16); puffs(L, [[x, y, 3 + Math.floor(tr() * 2)], [x + 3, y + 1, 3]], ['#d8a880', '#9a7a6e', '#7a6264', '#6a5660'], { seed: i, th: [1.4, 0.4, -0.5] }); }
    // 中丘（綠，主光金）
    const tops = hills(L, 142, 32, 73, 5, (x, y, d, top) => {
      const fld = n2(x, y, 24, 6, 74); // 田野拼布
      let base = fld < 0.33 ? '#7a8a5a' : fld < 0.66 ? '#6a7a52' : '#8a8a5e';
      if (d === 0) return '#f0c27a'; if (d === 1) return '#c8b070';
      if ((y + Math.floor(x / 30)) % 7 === 0 && bay(x, y) < 0.6) base = '#5a6a4a'; // 樹籬
      return mix(base, fog, 0.22);
    });
    // 石頭村落（x≈150-330）
    gothVillage(L, 150, 330, tops);
    // 風車（x≈60、x≈440、x≈700）
    [[52, 0], [452, 1], [712, 2]].forEach(q => windmill(L, q[0], tops[mod(q[0], TW)] + 4, q[1]));
    // 比武場：彩條帳篷＋旗桿（x≈330-560 下緣）
    tournament(L, 360, 146);
    tournament(L, 820, 146);
    // 近景樹叢（底部，與地面交界）
    const tr2 = rng(75);
    for (let i = 0; i < 46; i++) { const x = Math.floor(tr2() * TW), y = 140 + Math.floor(tr2() * 8), s = 5 + Math.floor(tr2() * 4); if (x > 330 && x < 380) continue; puffs(L, [[x, y, s], [x + s, y + 2, s - 1], [x - s + 1, y + 3, s - 2]], ['#d8b070', '#7a8a52', '#566a46', '#3e5040', '#2e3c38'], { seed: 900 + i, th: [1.5, 0.55, -0.35, -1.0] }); }
    for (let y = 148; y < H; y++) for (let x = 0; x < W; x++) L.set(x, y, '#4a5a40');
    return L.canvas();
  }
  function gothVillage(L, x0, x1, tops) {
    const r = rng(81), wall = { l: '#b8a08a', d: '#8a7272', rim: '#f0c898' }, roofs = [['#a8585a', '#7a3e52'], ['#6a6a8a', '#4e4e70'], ['#8a6a5a', '#664c4c']];
    let x = x0;
    const houses = [];
    while (x < x1) { const w = 10 + Math.floor(r() * 8), h = 7 + Math.floor(r() * 6), by = Math.max(tops[mod(x + (w >> 1), TW)] + 6 + Math.floor(r() * 4), 122); houses.push([x, by, w, h, roofs[Math.floor(r() * 3)], r()]); x += w + 1 + Math.floor(r() * 4); }
    // 大廳（彩繪玻璃窗 → 彩色光）
    const hx = Math.round((x0 + x1) / 2) - 9, hb = tops[mod(hx + 9, TW)] + 8;
    houses.sort((a, b) => a[1] - b[1]).forEach(hh => {
      const [hx0, by, w, h, rf, rv] = hh;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) L.set(hx0 + i, by - h + j, i === 0 ? wall.rim : i < w * 0.45 ? wall.l : wall.d);
      const rh = Math.round(w * 0.55);
      for (let j = 0; j < rh; j++) { const hw = Math.round((w / 2 + 1) * (j + 1) / rh); const cx = hx0 + w / 2; for (let i = -hw; i < hw; i++) L.set(Math.floor(cx + i), by - h - rh + j, i < 0 ? rf[0] : rf[1]); }
      if (rv < 0.5) { L.vl('#5a4a5a', hx0 + w - 3, by - h - rh + 1, by - h - 2); L.set(hx0 + w - 3, by - h - rh, '#8a7a7a'); }
      const wc = rv < 0.6 ? P.gd2 : '#6a5a6a'; L.set(hx0 + 2, by - h + 3, wc); L.set(hx0 + 2, by - h + 4, wc); if (w > 12) { L.set(hx0 + w - 4, by - h + 3, wc); L.set(hx0 + w - 4, by - h + 4, wc); }
      if (rv < 0.6) L.glows.push({ x: hx0 + 2, y: by - h + 4, col: '#ffc860', r: 5 });
      L.set(hx0 + (w >> 1), by - 1, '#4a3a4a'); L.set(hx0 + (w >> 1), by - 2, '#4a3a4a');
    });
    // 大廳本體
    const C = { rim: '#f0c898', l: '#a8908a', m: '#907a7a', d: '#7a6470', rl: '#7a5a72', rd: '#5a4262' };
    tower(L, hx, hb, 18, 22, C, { roof: 12, roofW: 22 });
    tower(L, hx + 14, hb, 7, 34, C, { roof: 12, roofW: 9, spire: 3, win: [[3, 4, 1, 3, P.gd2]] });
    const sg = [P.pu2, P.wa2, P.ver2, P.gd2];
    for (let k = 0; k < 3; k++) { for (let j = 0; j < 7; j++) for (let i = 0; i < 2; i++) if (!(j === 0 && i === 1)) L.set(hx + 3 + k * 4 + i, hb - 17 + j, j % 3 === 1 ? P.gd3 : sg[(k + j) % 4]); if (k !== 1) L.glows.push({ x: hx + 4 + k * 4, y: hb - 14, col: sg[k], r: 6 }); }
  }
  function windmill(L, x, base, v) {
    const C = { rim: '#f8d0a0', l: '#c8b098', d: '#8a7478', rl: '#a86a5a', rd: '#7a4a52' };
    for (let j = 0; j < 22; j++) { const hw = 4 + Math.floor(j / 6); for (let i = -hw; i <= hw; i++) L.set(x + i, base - 22 + j, i === -hw ? C.rim : i < 0 ? C.l : C.d); }
    for (let j = 0; j < 5; j++) L.hl(j < 2 ? C.rl : C.rd, x - 1 - j, x + 1 + j, base - 27 + j);
    L.set(x - 1, base - 6, '#4a3a48'); L.set(x - 1, base - 5, '#4a3a48'); L.set(x - 1, base - 4, '#4a3a48'); L.set(x + 1, base - 14, P.gd2);
    const hx = x + 2, hy = base - 24, a0 = 0.4 + v * 0.5;
    for (let k = 0; k < 4; k++) {
      const a = a0 + k * Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a);
      for (let s = 1; s < 18; s++) { L.set(hx + Math.round(ca * s), hy + Math.round(sa * s), '#5a4446'); if (s > 4) for (let w = 1; w < 4; w++) { const px = hx + Math.round(ca * s - sa * w), py = hy + Math.round(sa * s + ca * w); L.set(px, py, (s + w) % 3 === 0 ? '#8a7476' : '#e8d8c0'); } }
    }
    L.set(hx, hy, '#3a2a3a');
  }
  function tournament(L, x, base) {
    // 彩條帳篷
    const stripes = [P.ver1, P.ln2, P.bl1, P.ln2];
    for (let j = 0; j < 12; j++) { const hw = 3 + Math.round(j * 0.9); for (let i = -hw; i <= hw; i++) L.set(x + i, base - 22 + j, stripes[mod(Math.floor((i + 40) / 3), 4)] === P.ln2 ? (i < 0 ? '#f8e8c8' : '#c8b0a0') : (i < 0 ? stripes[mod(Math.floor((i + 40) / 3), 4)] : mix(stripes[mod(Math.floor((i + 40) / 3), 4)], P.pu0, 0.3))); }
    for (let j = 0; j < 10; j++) for (let i = -13; i <= 13; i++) L.set(x + i, base - 10 + j, (i + 40) % 4 < 2 ? (i < 0 ? '#e8d0b8' : '#b8a098') : (i < 0 ? P.ver1 : '#902a40'));
    L.rect('#3a2a3a', x - 2, base - 7, 4, 7); L.vl('#5a4446', x, base - 27, base - 22); for (let j = 0; j < 3; j++) L.hl(P.gd2, x + 1, x + 4 - j, base - 27 + j);
    // 旗桿列
    const cols = [[P.ver1, P.gd2], [P.bl1, P.ln2], [P.gd2, P.ver0], [P.jd1, P.ln2], [P.wn1, P.gd2], [P.bl1, P.gd2]];
    for (let k = 0; k < 6; k++) {
      const px = x - 70 + k * 26 + (k > 2 ? 30 : 0), top = base - 30 - (k % 2) * 4, cc = cols[k];
      L.vl('#4a3a44', px, top, base + 2); L.vl('#8a7270', px - 1, top, base + 2); L.set(px, top - 1, P.gd2);
      for (let j = 0; j < 12; j++) { const wv = Math.round(Math.sin(j * 0.5 + k) * 1); const len = j < 9 ? 7 : 7 - (j - 8) * 2; for (let i = 0; i < Math.max(1, len); i++) L.set(px + 1 + i, top + 1 + j + (i > 4 ? wv : 0), (i === 0 ? mix(cc[0], P.out, 0.3) : (j > 3 && j < 6) ? cc[1] : cc[0])); }
    }
    // 圍欄
    for (let i = -80; i <= 90; i++) { L.set(x + i, base - 4, '#a88a70'); if (i % 6 === 0) L.vl('#6a5258', x + i, base - 5, base); L.set(x + i, base - 3, '#6a5258'); }
  }
  function gothGround(W, H) {
    const L = new Layer(W, H);
    const gr = ['#7e9058', '#6e8250', '#5e7448', '#506640', '#44583a'];
    // 草地基底
    for (let y = GH; y < H; y++) {
      const d = depth(y);
      for (let x = 0; x < W; x++) {
        const big = f2(x, y * 2.2, 301, 10, 40, 3), sm2 = n2(x, y, 120, 3, 302);
        let t = 0.25 + big * 0.55 + (sm2 - 0.5) * 0.25 + d * 0.18;
        let c = rampD(gr, t, x, y);
        const hz = n2(x, y * 1.5, 14, 26, 303); // 石楠花叢區
        if (hz > 0.66 && ih(x, y, 304) < (hz - 0.66) * 3.2) c = ih(x, y, 305) < 0.5 ? '#8a5a7a' : '#a86a86';
        L.set(x, y, c);
      }
    }
    // 草葉微紋理：亮葉尖＋暗根
    for (let y = GH + 2; y < H; y++) { const d = depth(y), p = 0.05 + d * 0.07; for (let x = 0; x < W; x++) { const v = ih(x, y, 306); if (v < p) { const c = L.get(x, y); L.set(x, y - 1, mix(c, '#c8c080', 0.35)); L.set(x, y, mix(c, '#2e3a2e', 0.35)); if (d > 0.5 && v < p * 0.4) L.set(x, y - 2, mix(c, '#c8c080', 0.25)); } } }
    // 石楠花叢（小團塊，頂部受光）
    scatter(GH + 6, H, 0.35, 307, (x, y, s, r) => { if (n2(x, y * 1.5, 14, 26, 303) < 0.55) return; const w = Math.round(2 + s * 3); puffs(L, [[x, y, w, Math.max(1, Math.round(w * 0.6))], [x + w, y + 1, Math.max(1, w - 1), Math.max(1, Math.round(w * 0.5))]], ['#e8a0c8', '#b070a0', '#8a5a84', '#5a4060'], { seed: x * 7 + y, th: [1.3, 0.4, -0.5], jit: 0.8 }); });
    // 卵石道路（蜿蜒）
    const cy = x => 196 + 22 * Math.sin(2 * Math.PI * x / TW * 2 + 0.6) + 8 * Math.sin(2 * Math.PI * x / TW * 5);
    const hw = y => 6 + depth(y) * 14;
    const inside = (x, y) => Math.abs(y - cy(x)) < hw(y) + (n2(x, y, 96, 4, 310) - 0.5) * 6;
    const road = { l: '#a8987e', m: '#8e8070', d: '#726a64', gap: '#4e4a4e', hi: '#c0ac88', moss: '#6e8450' };
    cobbles(L, GH + 20, H, inside, road, 311, { moss: () => 0.25, wear: (x, y) => Math.abs(y - cy(x)) > hw(y) - 2 ? 0.5 : 0.05 });
    // 路邊泥土
    for (let y = GH + 18; y < H; y++) for (let x = 0; x < W; x++) { const e = Math.abs(y - cy(x)) - hw(y); if (e > -1 && e < 3 && !inside(x, y) && bay(x, y) < 0.6) L.set(x, y, e < 1 ? '#6e5e50' : '#5e6046'); }
    // 草叢、石楠、小花、石塊
    scatter(GH + 4, H, 0.55, 320, (x, y, s, r) => { if (inside(x, y)) return; const k = r(); if (k < 0.7) tuft(L, x, y, s, '#3a4a34', '#8a9a5e', '#b8b070'); else if (k < 0.88) { L.set(x, y, '#5a3a5a'); L.set(x, y - 1, '#b070a0'); if (s > 0.7) { L.set(x + 1, y - 1, '#d890b8'); L.set(x - 1, y, '#8a5a7a'); } } else { L.set(x, y, P.ln2); if (s > 0.8) L.set(x + 1, y, P.gd3); } });
    scatter(GH + 10, H, 0.03, 330, (x, y, s, r) => { const w = Math.round(3 + s * 5), h = Math.round(2 + s * 3); puffs(L, [[x, y, w, h]], ['#c8b8a0', '#9a9088', '#76707a', '#5a5466'], { seed: x, flat: y + 1, th: [1.3, 0.3, -0.6] }); L.hl('#3a4034', x - w, x + w, y + 2); });
    // 比武遺物：斷槍、盾、旗
    const debris = [[110, 176], [530, 236], [760, 168], [300, 252], [880, 222]];
    debris.forEach((q, i) => { const [x, y] = q, s = 0.6 + depth(y) * 0.8; if (i % 2 === 0) { for (let k = 0; k < Math.round(16 * s); k++) { L.set(x + k, y - Math.round(k * 0.35), k < 3 ? P.ln2 : (k % 4 < 2 ? P.ver1 : P.ln2)); L.set(x + k, y - Math.round(k * 0.35) + 1, '#3a3040'); } } else { const r = Math.round(3 + s * 2); L.ell('#3a3048', x, y, r + 1, Math.max(1, r - 1)); L.ell(i === 1 ? P.bl1 : P.ver1, x, y - 1, r, Math.max(1, r - 2)); L.set(x - 1, y - 2, P.gd2); L.set(x, y - 2, P.gd2); } });
    // 地平線後緣：霧化＋草緣不規則
    for (let x = 0; x < W; x++) { const e = Math.round(2 + n1(x * 3, 160, 340) * 5); for (let y = GH; y < GH + e; y++) L.clear(x, y); }
    L.haze(GH, GH + 26, GOTH.fogHi, 0.55, 0.0);
    // 前方略暗
    L.haze(232, H - 1, '#2e2a44', 0.0, 0.18);
    return L.canvas();
  }
  function gothFg(W, H) {
    const L = new Layer(W, H);
    const dk = [P.out, P.ink0, '#3a2c4a', '#4a3656'];
    // 頂部：吊閘鐵鏈
    [[70, 64], [96, 52], [600, 70]].forEach(q => chain(L, q[0], 0, q[1]));
    // 頂部：家紋旗（燕尾）
    [[220, 0, 26, 58, P.wn1, P.gd2, 0], [470, 0, 22, 46, P.bl1, P.ln2, 1], [880, 0, 26, 62, P.ver0, P.gd2, 2]].forEach(b => banner(L, ...b));
    // 底部：暗色草叢與岩石剪影
    for (let x = 0; x < W; x++) { const h = Math.round(6 + f1(x, 401, 12, 3) * 14); for (let y = H - h; y < H; y++) L.set(x, y, y < H - h + 2 ? dk[2] : y < H - h + 5 ? dk[1] : dk[0]); }
    const r = rng(402);
    for (let i = 0; i < 160; i++) { const x = Math.floor(r() * W), hh = 6 + Math.floor(r() * 16), lean = (r() - 0.5) * 0.6; for (let j = 0; j < hh; j++) L.set(x + Math.round(lean * j), H - 8 - j, j > hh - 3 ? dk[3] : dk[1]); }
    // 火盆（前景左右）
    [[150, H - 10], [690, H - 8]].forEach(q => brazier(L, q[0], q[1]));
    // 前景大岩
    [[330, H + 4, 24, 14], [820, H + 6, 30, 16]].forEach((q, i) => puffs(L, [[q[0], q[1], q[2], q[3]], [q[0] + 12, q[1] + 4, q[2] - 6, q[3] - 2]], ['#5a4462', P.ink1, P.ink0, P.out], { seed: 410 + i, th: [1.2, 0.3, -0.5] }));
    return L.canvas();
  }
  function chain(L, x, y0, len) {
    for (let y = y0; y < len; y += 4) { const side = ((y / 4) | 0) % 2; if (side) { L.vl(P.ink1, x, y, y + 3); L.vl(P.ink0, x + 1, y, y + 3); } else { L.set(x - 1, y + 1, P.ink1); L.set(x - 1, y + 2, P.ink1); L.set(x + 2, y + 1, P.ink0); L.set(x + 2, y + 2, P.ink0); L.hl(P.ink2, x, x + 1, y); L.hl(P.out, x, x + 1, y + 3); } }
    // 吊鉤
    L.vl(P.ink1, x, len, len + 4); L.hl(P.ink1, x - 3, x, len + 5); L.vl(P.ink0, x - 3, len + 2, len + 4); L.glows.push({ x: x, y: len + 3, col: '#ffb060', r: 4 });
  }
  function banner(L, x, y, w, h, c, trim, seed) {
    const dk = mix(c, P.out, 0.45), lt = mix(c, P.gd3, 0.15);
    L.hl(P.wd0, x - 3, x + w + 2, y + 2); L.hl(P.wd1, x - 3, x + w + 2, y + 1); L.set(x - 4, y + 1, P.gd2); L.set(x + w + 3, y + 1, P.gd2);
    for (let j = 0; j < h; j++) {
      const wv = Math.round(Math.sin(j * 0.18 + seed) * 2), notch = j > h - 10 ? Math.round((j - (h - 10)) * (w / 2) / 10) : 0;
      for (let i = 0; i < w; i++) {
        if (notch && Math.abs(i - w / 2) < notch) continue;
        let col = i < 2 ? lt : i > w - 3 ? dk : (Math.sin(j * 0.18 + seed + i * 0.12) > 0.6 ? lt : c);
        if (i === 1 || i === w - 2) col = trim;
        if (j === h - 12 || j === 3) col = trim;
        L.set(x + i + wv, y + 3 + j, col);
      }
    }
    // 原創家紋：菱形＋三點
    const ex = x + (w >> 1), ey = y + 3 + (h >> 1) - 6;
    for (let j = -5; j <= 5; j++) { const hw = 5 - Math.abs(j); L.hl(trim, ex - hw + Math.round(Math.sin((ey + j - y - 3) * 0.18 + seed) * 2), ex + hw + Math.round(Math.sin((ey + j - y - 3) * 0.18 + seed) * 2), ey + j); }
    L.disc(c, ex + Math.round(Math.sin((ey - y - 3) * 0.18 + seed) * 2), ey, 2);
  }
  function brazier(L, x, y) {
    // 鐵盆
    for (let j = 0; j < 6; j++) L.hl(j === 0 ? P.ink2 : P.ink0, x - 7 + j, x + 7 - j, y - 16 + j);
    L.vl(P.ink0, x - 1, y - 10, y); L.vl(P.ink1, x, y - 10, y); L.hl(P.ink0, x - 5, x + 5, y);
    // 火焰
    const fl = [[0, 9, P.fi1], [0, 7, P.fi2], [0, 4, P.fi3]];
    fl.forEach((f, k) => { for (let j = 0; j < f[1]; j++) { const hw = Math.max(0, Math.round((f[1] - j) * (0.6 - k * 0.12))); L.hl(f[2], x - hw, x + hw - (j % 3 === 0 ? 1 : 0), y - 17 - j); } });
    L.set(x - 3, y - 27, P.fi2); L.set(x + 2, y - 30, P.fi1); L.set(x + 4, y - 25, P.fi2);
    L.glows.push({ x: x, y: y - 20, col: '#ff9a3a', r: 22 }, { x: x, y: y - 22, col: '#ffe08a', r: 10 });
  }

  ART.themes.gothic_highland = {
    name: '騎士高地',
    sky: GOTH.sky.slice(0, 6),
    rays: { col: [255, 206, 150], a: 0.13, from: 0.3, n: 5 },
    fly: ['#fff09a', '#f8b470'],
    ambient: '#f4d8e4',
    far: gothFar, mid: gothMid, ground: gothGround, fg: gothFg
  };

  /* =====================================================================
   *  2. frozen_tundra 凜冬雪原 — 冷藍夜、極光、溫暖窗光
   * ===================================================================== */
  const FROST = { sky: ['#0a0c26', '#10163a', '#18224e', '#223264', '#2e4880', '#425e98'], fog: '#4a64a0', fogD: '#2e4278' };
  /* 雪松：分層樹冠＋積雪 */
  function pineS(L, x, base, h, C, seed) {
    const r = rng(seed), th = Math.max(1, Math.round(h * 0.12)), tiers = Math.max(2, Math.round(h / 7)), crown = h - th;
    L.vl(C.tr, x, base - th, base); L.vl(C.tr, x + 1, base - th, base);
    for (let t = 0; t < tiers; t++) {
      const ty1 = base - th - Math.round(t * crown / tiers * 0.82), tH = Math.round(crown / tiers * 1.5), ty0 = ty1 - tH, wb = Math.max(2, Math.round(h * 0.36 * (1 - t / tiers * 0.7)));
      for (let j = 0; j <= tH; j++) {
        const hw = Math.round(wb * j / tH);
        for (let i = -hw; i <= hw + 1; i++) {
          let c = i <= 0 ? C.m : C.d;
          if (j === tH && (mod(i + seed, 3) === 0)) continue;
          if (j <= 1 || (i - (-hw) <= 1 && j < tH * 0.8) || (j < tH * 0.45 && i < 1 && bay(x + i, ty0 + j) < 0.5)) c = i <= 0 ? C.sl : C.ss;
          else if (j > tH - 2 && r() < 0.35) c = i <= 0 ? C.sl : C.ss;
          else if (i > hw - 1) c = C.dd;
          L.set(x + i, ty0 + j, c);
        }
      }
    }
    L.set(x, base - h - 1, C.sl); L.set(x + 1, base - h, C.ss);
  }
  /* 極光帘幕：上緣亮綠、往下淡出，上方洋紫微光 */
  function aurora(L, base, amp, len, seed, cols, k) {
    for (let x = 0; x < TW; x++) {
      const y0 = Math.round(base + amp * (Math.sin(2 * Math.PI * x / TW * 3 + seed) * 0.8 + Math.sin(2 * Math.PI * x / TW * 7 + seed * 2) * 0.3 + (f1(x, seed, 6, 3) - 0.5) * 0.8));
      const fold = 0.12 + 0.88 * Math.pow(n1(x, 14, seed + 2), 1.6) * (0.7 + 0.3 * n1(x, 90, seed + 6));
      const streak = 0.55 + 0.45 * Math.sin(x * 0.9 + n1(x, 60, seed + 5) * 14) * Math.sin(x * 0.23 + seed);
      const ln = Math.round(len * (0.55 + 0.7 * n1(x, 30, seed + 4)));
      for (let j = -8; j < ln; j++) {
        const y = y0 + j; if (y < 0) continue;
        let I, c;
        if (j < 0) { I = (1 + j / 8) * 0.4 * fold; c = cols[3]; }
        else { const t = j / ln; I = (j < 2 ? 1.1 : Math.pow(1 - t, 1.3)) * fold * (j < 2 ? 1 : streak); c = j < 2 ? cols[0] : t < 0.3 ? cols[1] : t < 0.65 ? cols[2] : cols[4] || cols[2]; }
        I *= k; if (I <= 0.04) continue;
        if (I > 0.22) L.blend(x, y, c, Math.min(0.88, I * 0.85)); else if (bay(x, y) < I * 3) L.blend(x, y, c, 0.2);
      }
    }
  }
  function frostFar(W, H) {
    const L = new Layer(W, H), S = FROST.sky;
    skyFill(L, S, 0, 132, S[5]);
    stars(L, 420, 0, 120, [P.ink5, P.white, P.lt2, P.wa3, P.ink4, P.ink4], 21);
    aurora(L, 30, 22, 70, 1.3, ['#e0ffe8', '#7af0b0', '#3ac0a0', '#c070e8', '#2a6aa8'], 1.0);
    aurora(L, 56, 12, 40, 4.1, ['#c8fff0', '#6ad8c8', '#3a8ac0', '#d080f0', '#2a4a98'], 0.75);
    // 月
    orb(L, 410, 26, 6, P.white, P.lt2, [[18, '#5a7ab8', 0.5], [8, '#9ab8e8', 0.6]]);
    L.set(408, 25, '#d8e0f0'); L.set(411, 28, '#d8e0f0'); L.set(412, 24, '#e0e6f4');
    // 冰山 1（遠，被極光映照）
    const m1 = { rim: '#d8fff0', l: '#7a9ac8', m: '#6482b8', d: '#4a5e98', dd: '#3e5088', sl: '#d0ecf4', sm: '#98b8e0', sd: '#7c94c8' };
    [[10, 52, 126, 64], [140, 64, 126, 54], [260, 44, 126, 70], [410, 58, 126, 58], [540, 48, 126, 66], [690, 60, 126, 56], [830, 46, 126, 70]].forEach((q, i) => peak(L, q[0], q[1], q[2], q[3], m1, 600 + i, 0.6, { slope: 1.3 }));
    L.haze(70, 128, FROST.fog, 0.0, 0.55);
    const m2 = { rim: '#e8fff8', l: '#5a74b0', m: '#4a62a0', d: '#344884', dd: '#2a3a74', sl: '#c0dcf0', sm: '#7c9ad0', sd: '#5e78b0' };
    [[-40, 76, 134, 56], [80, 70, 134, 60], [200, 86, 134, 44], [330, 72, 134, 58], [470, 80, 134, 52], [610, 70, 134, 62], [760, 84, 134, 50], [880, 74, 134, 56]].forEach((q, i) => peak(L, q[0], q[1], q[2], q[3], m2, 640 + i, 0.55, { slope: 1.5 }));
    L.haze(98, 134, FROST.fog, 0.0, 0.5);
    for (let y = 134; y < H; y++) for (let x = 0; x < W; x++) L.set(x, y, mix(FROST.fog, FROST.fogD, (y - 134) / 136));
    return L.canvas();
  }
  function frostMid(W, H) {
    const L = new Layer(W, H);
    const snowH = ['#9ab0dc', '#8aa0d0', '#7a90c4', '#6a80b6'];
    // 遠雪丘
    hills(L, 128, 26, 701, 5, (x, y, d) => d === 0 ? '#c8dcf4' : rampD(snowH, clamp(d / 18 + (n2(x, y, 30, 6, 702) - 0.5) * 0.4, 0, 1), x, y));
    // 遠林帶（雪松小剪影）
    const r = rng(703), pc = { tr: '#2a3458', m: '#3a5274', d: '#2c3e62', dd: '#24345a', sl: '#c0d4f0', ss: '#8aa0cc' };
    for (let i = 0; i < 150; i++) { const x = Math.floor(r() * TW); if (x > 110 && x < 380) continue; const b = 122 + Math.floor(r() * 12); pineS(L, x, b, 10 + Math.floor(r() * 8), pc, i); }
    // 堡壘城鎮（x≈120–380）
    frostTown(L, 250, 132);
    // 近林
    const pn = { tr: '#1e2446', m: '#2e4664', d: '#223656', dd: '#1a2a4a', sl: '#dce8fa', ss: '#9ab0dc' };
    const r2 = rng(704);
    for (let i = 0; i < 70; i++) { const x = Math.floor(r2() * TW); if (x > 150 && x < 350) continue; const b = 140 + Math.floor(r2() * 8); pineS(L, x, b, 18 + Math.floor(r2() * 16), pn, 50 + i); }
    // 前緣雪坡
    hills(L, 150, 12, 705, 7, (x, y, d) => d === 0 ? '#c8d8f0' : d < 3 ? '#a8bce0' : '#8a9ed0');
    return L.canvas();
  }
  function frostTown(L, cx, base) {
    const wall = { rim: '#b8c4dc', l: '#8a94b4', m: '#76809e', d: '#5e6688', dd: '#4e5678', rl: '#6a5a7a', rd: '#4a3e62' };
    const snowA = '#e8f0fc', snowB = '#b8c8e8', win = P.gd2, win2 = P.fi2;
    const glow = (x, y, r) => L.glows.push({ x, y, col: '#ffb860', r: r || 5 });
    // 後方市政鐘塔
    tower(L, cx - 6, base - 22, 12, 40, wall, { roof: 18, roofW: 16, spire: 5, bricks: 1, win: [[4, 6, 3, 4, win2], [4, 20, 3, 3, win]] });
    glow(cx, base - 56, 6);
    L.disc('#d8dcc8', cx, base - 48, 3); L.disc(P.ink1, cx, base - 48, 2); L.set(cx, base - 49, '#d8dcc8'); L.set(cx + 1, base - 48, '#d8dcc8');
    // 城牆
    for (let x = cx - 120; x <= cx + 120; x++) { const top = base - 16; for (let y = top; y < base + 4; y++) L.set(x, y, (y - top) % 5 === 4 && (x + ((y / 5) | 0) * 4) % 9 !== 0 ? wall.d : wall.m); if (mod(x - cx, 5) < 3) { L.set(x, top - 1, snowA); L.set(x, top - 2, snowA); if (mod(x - cx, 5) === 1) L.set(x, top - 3, snowA); } L.set(x, top, snowB); }
    // 圓塔
    [[-118, 30, 13], [-64, 26, 11], [52, 28, 11], [106, 32, 13]].forEach((q, k) => {
      const tx = cx + q[0], h = q[1], w = q[2];
      tower(L, tx, base + 2, w, h, wall, { roof: 12, roofW: w + 4, spire: 3, bricks: 1, win: [[(w >> 1) - 1, 6, 2, 3, win], [(w >> 1) - 1, 15, 2, 2, k % 2 ? win2 : win]] });
      glow(tx + (w >> 1), base + 2 - h + 8, 5);
      for (let j = 0; j < 7; j++) { const hw = Math.round(((w + 4) / 2) * (j + 1) / 12); for (let i = -hw; i < 0; i++) if (bay(tx + i, j) < 0.9 - j * 0.08) L.set(Math.floor(tx + w / 2 + i), base + 2 - h - 12 + j, j < 3 ? snowA : snowB); }
    });
    // 城門
    for (let j = 0; j < 12; j++) for (let i = -6; i <= 6; i++) { const arch = j < 3 && Math.abs(i) > 3 + j; if (!arch) L.set(cx + i, base - 12 + j + 4, j > 2 && Math.abs(i) < 5 ? (i % 2 ? '#3a2a30' : '#5a3a30') : wall.l); }
    L.glows.push({ x: cx, y: base - 2, col: '#ff9a40', r: 9 });
    for (let i = -4; i <= 4; i++) L.set(cx + i, base + 1, P.gd2);
    // 城內屋舍（陡峭雪屋頂）
    const r = rng(731);
    for (let k = 0; k < 16; k++) {
      const hx = cx - 100 + k * 13 + Math.floor(r() * 4), w = 8 + Math.floor(r() * 7), h = 5 + Math.floor(r() * 9), by = base - 13 - Math.floor(r() * 4);
      if (Math.abs(hx + w / 2 - cx) < 10) continue;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) L.set(hx + i, by - h + j, i === 0 ? '#c8b8a8' : i < w * 0.45 ? '#a89090' : '#7e6a7a');
      const rh = Math.round(w * (0.5 + r() * 0.5));
      for (let j = 0; j < rh; j++) { const hw = Math.round((w / 2 + 1) * (j + 1) / rh); for (let i = -hw; i < hw; i++) L.set(Math.floor(hx + w / 2 + i), by - h - rh + j, i < 0 ? (j % 3 === 2 && i > -hw + 1 ? snowB : snowA) : (bay(hx + i, j) < 0.6 ? snowB : '#7a8ab8')); }
      if (r() < 0.75) { L.set(hx + 2, by - h + 2, win); L.set(hx + 2, by - h + 3, win2); glow(hx + 2, by - h + 3, 4); }
      if (r() < 0.5) { L.set(hx + w - 3, by - h + 2, win); L.set(hx + w - 3, by - h + 3, win); }
      if (r() < 0.4) { const sx = hx + w - 3; L.vl('#4a4058', sx, by - h - rh + 1, by - h - 3); L.set(sx, by - h - rh, snowA); puffs(L, [[sx + 2, by - h - rh - 5, 2], [sx + 5, by - h - rh - 9, 3], [sx + 9, by - h - rh - 12, 2]], ['#8a9cc8', '#6a7eb0', '#56689c'], { seed: k, th: [0.8, -0.3] }); }
    }
    // 牆上旗幟
    [[-90, P.ver1], [-30, P.bl1], [30, P.ver1], [90, P.bl1]].forEach(f => { const fx = cx + f[0]; for (let j = 0; j < 9; j++) L.hl(j === 4 ? P.gd2 : f[1], fx - 2, fx + 2, base - 14 + j); L.clear(fx - 2, base - 6); L.clear(fx + 2, base - 6); });
  }
  function frostGround(W, H) {
    const L = new Layer(W, H);
    const sn = ['#b4c4e6', '#a2b4dc', '#92a4d0', '#8496c6', '#7486b8', '#66789e'];
    for (let y = GH; y < H; y++) {
      const d = depth(y);
      for (let x = 0; x < W; x++) {
        const big = f2(x, y * 2, 801, 8, 44, 3), sm2 = n2(x, y, 160, 3, 802);
        const t = 0.12 + big * 0.55 + d * 0.3 + (sm2 - 0.5) * 0.2;
        L.set(x, y, rampD(sn, t, x, y));
      }
    }
    // 風蝕雪紋（sastrugi）：亮脊＋下方陰影
    scatter(GH + 4, H, 0.5, 803, (x, y, s, r) => { const len = Math.round(3 + s * 10 * r()); L.hl('#c8d8f2', x, x + len, y); L.hl('#7888b8', x + 1, x + len + 1, y + 1); if (s > 0.7 && r() < 0.5) L.hl('#dce8fa', x + 1, x + (len >> 1), y - 1); });
    // 冰封河流
    const ry = x => 176 + 14 * Math.sin(2 * Math.PI * x / TW * 2 + 1.7) + 6 * Math.sin(2 * Math.PI * x / TW * 3 + 0.4);
    const rw = y => 5 + depth(y) * 8;
    const ice = ['#d0f4ff', '#a0dcf4', '#78bce8', '#5a98d4', '#4a7cc0'];
    for (let y = GH + 10; y < H; y++) for (let x = 0; x < W; x++) {
      const e = y - ry(x), w = rw(y); if (Math.abs(e) > w) continue;
      const k = (e + w) / (2 * w), cur = n2(x, y * 3, 40, 6, 811);
      let c = rampD(ice, 0.25 + k * 0.45 + (cur - 0.5) * 0.5, x, y);
      if (k < 0.12) c = '#e8f4ff'; else if (k > 0.9) c = '#3a5a9a';
      L.set(x, y, c);
    }
    // 冰裂紋
    const cr = rng(812);
    for (let n = 0; n < 60; n++) { let x = Math.floor(cr() * TW), y = Math.round(ry(x) + (cr() - 0.5) * rw(176)); const len = 6 + Math.floor(cr() * 14); let dx = cr() < 0.5 ? 1 : -1; for (let i = 0; i < len; i++) { if (Math.abs(y - ry(x)) < rw(y) - 1) L.set(x, y, i % 4 === 0 ? '#3a64a8' : P.white); x += dx; if (cr() < 0.4) y += cr() < 0.5 ? 1 : -1; if (cr() < 0.15) dx = -dx; } }
    // 河岸積雪簷
    for (let x = 0; x < W; x++) { const y0 = Math.round(ry(x) - rw(ry(x))), y1 = Math.round(ry(x) + rw(ry(x))); L.set(x, y0 - 1, '#e0ecfa'); L.set(x, y0, '#c8dcf4'); L.set(x, y1 + 1, '#5a6c9c'); if (bay(x, y1) < 0.5) L.set(x, y1 + 2, '#6a7cae'); }
    // 腳印小徑
    const fp = (ox, amp, ph, y0, y1) => { for (let y = y0; y < y1; y += Math.max(3, Math.round(rowH(y) * 0.8))) { const x = ox + Math.round(amp * Math.sin(y * 0.05 + ph)), s = depth(y), side = ((y / 3) | 0) % 2 ? 2 + Math.round(s * 2) : -2 - Math.round(s * 2); if (Math.abs(y - ry(x + side)) < rw(y) + 2) continue; L.hl('#6a7cb0', x + side, x + side + Math.round(s * 2), y); L.set(x + side, y - 1, '#e0ecfa'); } };
    fp(120, 30, 0, GH + 6, H); fp(560, 40, 2, GH + 6, H); fp(810, 24, 4, GH + 20, H);
    // 雪中岩石、枯草、雪粒
    scatter(GH + 6, H, 0.02, 820, (x, y, s) => { if (Math.abs(y - ry(x)) < rw(y) + 3) return; const w = Math.round(2 + s * 5), h = Math.round(2 + s * 3); puffs(L, [[x, y, w, h], [x + w - 1, y + 1, Math.max(1, w - 2), Math.max(1, h - 1)]], ['#8a90b0', '#5e6488', '#464c70', '#363a5a'], { seed: x + y, flat: y + 1, th: [1.2, 0.2, -0.6] }); for (let i = -w; i <= Math.round(w * 0.3); i++) L.set(x + i, y - h + (i < -w + 2 ? 1 : 0), '#e8f0fc'); });
    scatter(GH + 6, H, 0.25, 821, (x, y, s, r) => { if (Math.abs(y - ry(x)) < rw(y) + 2) return; const k = r(); if (k < 0.5) { const h = 1 + Math.round(s * 3); L.vl('#8a7a6a', x, y - h, y); if (s > 0.6) L.set(x + 1, y - h + 1, '#a8987a'); } else if (k < 0.8) { L.set(x, y, P.white); } else { L.hl('#e8f0fc', x - 2, x + 2, y); L.hl('#7a8cbc', x - 2, x + 2, y + 1); } });
    for (let x = 0; x < W; x++) { const e = Math.round(2 + n1(x * 3, 160, 840) * 4); for (let y = GH; y < GH + e; y++) L.clear(x, y); L.set(x, GH + e, '#d0e0f6'); }
    L.haze(GH, GH + 24, FROST.fog, 0.45, 0.0);
    L.haze(232, H - 1, '#1c2050', 0.0, 0.2);
    return L.canvas();
  }
  function frostFg(W, H) {
    const L = new Layer(W, H);
    // 頂部冰簷＋冰柱
    const eave = (x0, x1, seed) => {
      const r = rng(seed);
      for (let x = x0; x <= x1; x++) { const th = 4 + Math.round(n1(x * 8, 60, seed) * 4); for (let y = 0; y < th; y++) L.set(x, y, y < th - 2 ? '#2a3870' : y === th - 2 ? '#8aa8e0' : '#d8ecff'); }
      for (let x = x0 + 2; x < x1 - 2; x += 2 + Math.floor(r() * 4)) {
        const len = 4 + Math.floor(Math.pow(r(), 1.6) * 34), w = len > 18 ? 3 : len > 8 ? 2 : 1, y0 = 6;
        for (let j = 0; j < len; j++) { const ww = Math.max(1, Math.round(w * (1 - j / len) + 0.4)); for (let i = 0; i < ww; i++) L.set(x + i, y0 + j, i === 0 ? (j % 5 === 1 ? P.white : P.wa3) : i === ww - 1 && ww > 1 ? '#4a7ac0' : '#8ac8f0'); }
        L.set(x, y0 + len, P.wa3);
        if (len > 22 && r() < 0.7) L.glows.push({ x: x, y: y0 + len, col: '#a8e8ff', r: 4 });
      }
    };
    eave(0, 150, 901); eave(470, 640, 902);
    // 底部雪堆（暗藍陰影中）
    for (let x = 0; x < W; x++) { const h = Math.round(6 + f1(x, 903, 10, 3) * 16); for (let y = H - h; y < H; y++) { const d = y - (H - h); L.set(x, y, d === 0 ? '#7a90c8' : d < 3 ? '#4a5c96' : d < 7 ? '#2e3a70' : '#20264e'); } }
    const r = rng(904);
    for (let i = 0; i < 6; i++) { const x = 60 + i * 160 + Math.floor(r() * 40); pineS(L, x, H + 2, 26 + Math.floor(r() * 14), { tr: P.out, m: '#1c2448', d: '#141a38', dd: P.out, sl: '#5a70b0', ss: '#384a86' }, 920 + i); }
    // 提燈柱
    [[300, H - 6], [780, H - 4]].forEach(q => { const [x, y] = q; L.vl(P.ink0, x, y - 34, y); L.vl(P.ink1, x - 1, y - 34, y); L.hl(P.ink0, x - 1, x + 5, y - 34); L.vl(P.ink0, x + 5, y - 34, y - 32); L.rect(P.ink0, x + 3, y - 32, 5, 7); L.rect(P.fi2, x + 4, y - 31, 3, 5); L.set(x + 5, y - 29, P.fi3); L.hl('#7a90c8', x + 3, x + 7, y - 33); L.glows.push({ x: x + 5, y: y - 29, col: '#ffb050', r: 20 }, { x: x + 5, y: y - 29, col: '#ffe8a0', r: 8 }); });
    return L.canvas();
  }
  ART.themes.frozen_tundra = {
    name: '凜冬雪原',
    sky: ['#0a0c26', '#141c46', '#1e2c5c', '#2a4076', '#3a5690', '#4a64a0'],
    rays: { col: [150, 255, 215], a: 0.06, from: 0.05, n: 3 },
    fly: ['#e8f4ff', '#b8f4ff'],
    ambient: '#b8c4f4',
    far: frostFar, mid: frostMid, ground: frostGround, fg: frostFg
  };

  /* =====================================================================
   *  3. jungle_temple 翡翠雨林 — 濕潤翠綠、斑駁光、瀑布、階梯神廟
   * ===================================================================== */
  const JUNG = { sky: ['#5aa890', '#7cc4a4', '#a4dcbc', '#c8ecc8', '#e4f4d4', '#f4fae0'], fog: '#bce4c8', fogD: '#8cc4a8' };
  /* 小精靈圖（字串列）：'.' 透明 */
  function spr(L, x, y, rows, pal, flip) { rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const ch = row[flip ? row.length - 1 - i : i]; if (ch !== '.' && pal[ch]) L.set(x + i, y + j, pal[ch]); } }); }
  /* 大葉（龜背芋／芭蕉）：沿主脈的多邊形，上半亮、下半暗，可裂葉 */
  function bigLeaf(L, x0, y0, ang, len, wid, C, o) {
    o = o || {}; const ca = Math.cos(ang), sa = Math.sin(ang), nx = -sa, ny = ca, lp = [], rp = [], ctr = [];
    const steps = Math.max(6, Math.round(len / 2));
    for (let k = 0; k <= steps; k++) {
      const t = k / steps, droop = (o.droop || 0) * t * t * len, cx = x0 + ca * t * len, cy = y0 + sa * t * len + droop;
      const hw = wid * Math.pow(Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.95)), o.pow || 0.75);
      lp.push([cx + nx * hw, cy + ny * hw]); rp.push([cx - nx * hw, cy - ny * hw]); ctr.push([cx, cy]);
    }
    L.poly(C.m, lp.concat(rp.slice().reverse()));
    L.poly(C.l, rp.concat(ctr.slice().reverse()));
    for (let k = 1; k < steps; k++) { L.line(C.d, lp[k - 1][0], lp[k - 1][1], lp[k][0], lp[k][1]); if (C.e) L.line(C.e, rp[k - 1][0], rp[k - 1][1], rp[k][0], rp[k][1]); }
    // 側脈
    for (let k = 2; k < steps - 1; k += 2) { L.line(C.v || C.d, ctr[k][0], ctr[k][1], lp[k + 1][0] * 0.7 + ctr[k][0] * 0.3, lp[k + 1][1] * 0.7 + ctr[k][1] * 0.3); L.line(C.v2 || C.m, ctr[k][0], ctr[k][1], rp[k + 1][0] * 0.7 + ctr[k][0] * 0.3, rp[k + 1][1] * 0.7 + ctr[k][1] * 0.3); }
    for (let k = 0; k < steps; k++) L.line(C.rib, ctr[k][0], ctr[k][1], ctr[k + 1][0], ctr[k + 1][1]);
    // 裂葉缺口
    if (o.split) for (let k = 3; k < steps - 1; k += 3) [lp, rp].forEach(side => { const e = side[k], c = ctr[k + 1]; for (let s = 0; s <= 1; s += 0.08) { const px = e[0] + (c[0] - e[0]) * s * 0.65, py = e[1] + (c[1] - e[1]) * s * 0.65; if (o.split === 'cut') L.clear(px, py); else L.set(px, py, o.split); } });
  }
  function stepTemple(L, cx, base, C) {
    const tiers = 6, th = 11, w0 = 104, stepIn = 8;
    for (let k = 0; k < tiers; k++) {
      const w = w0 - k * stepIn * 2, y1 = base - k * th, y0 = y1 - th, x0 = cx - w, x1 = cx + w;
      // 右側陰影面（透視）
      for (let j = 0; j < th; j++) for (let i = 0; i < 5; i++) L.set(x1 + i, y0 + j + Math.round(i * 0.4), j < 1 ? C.m : C.dd);
      for (let y = y0; y < y1; y++) for (let x = x0; x <= x1; x++) {
        const row = y - y0; let c = row < 2 ? C.top : (x - x0) < 2 ? C.l : C.m;
        if (row >= 2 && (row - 2) % 4 === 3) c = C.d;
        else if (row >= 2 && mod(x + (((row - 2) / 4) | 0) * 5, 10) === 0) c = C.d;
        const moss = n2(x, y, 60, 5, 1001 + k);
        if (moss > 0.62 - (row < 3 ? 0.18 : 0) && bay(x, y) < (moss - 0.5) * 3) c = moss > 0.75 ? C.mossL : C.moss;
        L.set(x, y, c);
      }
      // 簷下雕紋帶
      if (k > 0) for (let x = x0 + 3; x < x1 - 3; x += 6) { L.set(x, y0 + 4, C.dd); L.set(x + 1, y0 + 4, C.dd); L.set(x + 2, y0 + 5, C.dd); }
    }
    // 中央階梯
    const top = base - tiers * th;
    for (let y = top; y < base + 1; y++) { const hw = Math.round(9 + (y - top) * 0.12); for (let x = cx - hw; x <= cx + hw; x++) { let c = (y - top) % 2 === 0 ? C.top : C.d; if (x === cx - hw || x === cx + hw) c = C.dd; else if (x === cx - hw + 1) c = C.l; L.set(x, y, c); } }
    // 頂部祭殿
    const sx = cx - 13, sy = top - 20;
    for (let y = sy; y < top; y++) for (let x = sx; x < sx + 27; x++) L.set(x, y, x < sx + 2 ? C.l : x > sx + 23 ? C.d : C.m);
    for (let x = sx - 2; x < sx + 29; x++) { L.set(x, sy - 1, C.top); L.set(x, sy, C.d); }
    // 屋脊冠飾
    for (let y = sy - 12; y < sy - 1; y++) for (let x = sx + 4; x < sx + 23; x++) if (mod(x - sx, 4) !== 3 || y > sy - 4) L.set(x, y, mod(x - sx, 4) === 0 ? C.l : C.m);
    // 門洞
    for (let y = sy + 6; y < top; y++) for (let x = cx - 4; x <= cx + 4; x++) L.set(x, y, y === sy + 6 || Math.abs(x - cx) === 4 ? C.dd : '#1e2a26');
    // 太陽石刻（金）
    const dy = sy - 7;
    for (let a = 0; a < 12; a++) { const an = a / 12 * Math.PI * 2; L.line(P.gd1, cx + Math.cos(an) * 4, dy + Math.sin(an) * 4, cx + Math.cos(an) * 6, dy + Math.sin(an) * 6); }
    L.disc(P.gd1, cx, dy, 4); L.disc(P.gd2, cx, dy, 3); L.set(cx - 1, dy - 1, P.gd3); L.set(cx - 1, dy, P.gd0); L.set(cx + 1, dy, P.gd0); L.hl(P.gd0, cx - 1, cx + 1, dy + 2);
    L.glows.push({ x: cx, y: dy, col: '#ffe070', r: 10 });
    // 兩側火盆
    [cx - 18, cx + 18].forEach(bx => { L.rect(C.dd, bx - 2, top - 3, 5, 3); L.set(bx, top - 5, P.fi2); L.set(bx - 1, top - 4, P.fi1); L.set(bx + 1, top - 4, P.fi1); L.set(bx, top - 4, P.fi3); L.glows.push({ x: bx, y: top - 5, col: '#ffa040', r: 7 }); });
    // 垂藤
    const r = rng(1010);
    for (let n = 0; n < 40; n++) { const x = cx - 80 + Math.floor(r() * 160), k = Math.floor(r() * tiers), y0 = base - k * th - th, len = 4 + Math.floor(r() * 14); if (Math.abs(x - cx) > w0 - k * stepIn * 2) continue; for (let j = 0; j < len; j++) { const xx = x + Math.round(Math.sin(j * 0.4 + n) * 0.8); L.set(xx, y0 + j, j % 3 === 0 ? C.mossL : '#2e6a3a'); if (j % 4 === 2) L.set(xx + 1, y0 + j, '#4a9a40'); } }
  }
  function jungFar(W, H) {
    const L = new Layer(W, H), S = JUNG.sky;
    skyFill(L, S, 0, 120, S[5]);
    [[80, 18, 140, 14, 1], [330, 10, 180, 16, 2], [600, 22, 160, 12, 3], [860, 14, 150, 14, 4]].forEach(q => cloud(L, q[0], q[1], q[2], q[3], ['#ffffff', '#f4fae8', '#dcf0e0', '#c0e0d0'], 1100 + q[4], { th: [1.0, 0.2, -0.6] }));
    // 平頂山崖（tepui）＋瀑布
    const cliff = (cx, top, hw, seed) => {
      for (let y = top; y < 130; y++) {
        const t = (y - top) / (130 - top), xl = Math.round(cx - hw - t * 12 - n1(y * 9 + seed, 30, seed) * 6), xr = Math.round(cx + hw + t * 14 + n1(y * 9 + seed, 30, seed + 1) * 6);
        for (let x = xl; x <= xr; x++) { const v = n1(x * 13, 240, seed + 2), str = mod(x + Math.round(n1(y * 5, 40, seed + 3) * 4), 7) === 0, ledge = mod(y + Math.round(n1(x * 3, 60, seed + 4) * 6), 13) === 0; const lit = x - xl < (xr - xl) * 0.42; let c = x - xl < 2 ? '#c8e4c0' : lit ? (v > 0.6 ? '#88b098' : '#98c0a4') : (v > 0.55 ? '#5a8480' : '#6a948a'); if (str) c = lit ? '#78a090' : '#4e7474'; if (ledge) c = lit ? '#b0d4b4' : '#7aa494'; if (ledge && ih(x, y, seed) < 0.5) c = '#6aa070'; L.set(x, y, c); }
      }
      // 頂部雨林冠
      const list = []; for (let x = cx - hw - 4; x <= cx + hw + 4; x += 5) list.push([x, top - 1 + (ih(x, 0, seed) * 3 | 0), 4 + (ih(x, 1, seed) * 3 | 0)]);
      puffs(L, list, ['#c8f0b8', '#88c094', '#6aa884', '#558f78'], { seed, th: [1.3, 0.3, -0.5] });
    };
    cliff(110, 52, 46, 1120); cliff(400, 40, 54, 1121); cliff(700, 58, 40, 1122);
    // 瀑布（白色帶＋水霧）；引擎依 falls 再加流動光點
    const fall = (x, y0, y1, w) => { for (let y = y0; y < y1; y++) for (let i = 0; i < w; i++) L.set(x + i, y, i === 0 ? '#e8fff8' : (y + i * 3) % 7 < 2 ? '#c0e8e0' : '#f4fffc'); puffs(L, [[x + w / 2, y1, w + 4, 4], [x + w / 2 - 6, y1 + 2, 6, 3], [x + w / 2 + 7, y1 + 2, 6, 3]], ['#ffffff', '#eaf8f0', '#cce8dc'], { seed: x, th: [0.9, -0.2] }); L.falls.push({ x, y0, y1, w }); };
    fall(96, 56, 104, 4); fall(126, 60, 92, 2); fall(388, 44, 112, 5); fall(424, 48, 98, 3); fall(708, 62, 108, 3);
    L.haze(60, 124, JUNG.fog, 0.0, 0.45);
    // 層層樹冠（遠→近）
    const canopy = (base, amp, cols, seed, rr, fog) => {
      const r = rng(seed); const list = [];
      for (let x = -10; x < TW + 10; x += Math.round(rr * (0.6 + r() * 0.9))) { const h = Math.round(base - amp * f1(x, seed, 8, 3) - r() * rr * 0.8); list.push([x, h, Math.round(rr * (0.6 + r() * 0.9))]); }
      list.forEach((q, i) => puffs(L, [q, [q[0] + 3, q[1] + 3, q[2] - 1], [q[0] - q[2] * 0.6, q[1] + 2, Math.max(2, q[2] - 3)]], mixAll(cols, JUNG.fog, fog), { seed: seed + i, th: [1.35, 0.4, -0.45, -1.2], noise: 0.6 }));
      for (let x = 0; x < TW; x++) for (let y = base; y < H; y++) if (L.get(x, y) === null || y > base + 2) L.set(x, y, mix(cols[3], JUNG.fog, fog));
    };
    canopy(112, 22, ['#d8f8a8', '#7ac078', '#4a9a60', '#2e7450'], 1130, 7, 0.55);
    L.haze(96, 124, JUNG.fog, 0.0, 0.5);
    canopy(128, 22, ['#c8f090', '#5aa858', '#38824a', '#22603e'], 1131, 9, 0.35);
    L.haze(118, 140, JUNG.fog, 0.0, 0.45);
    return L.canvas();
  }
  function jungMid(W, H) {
    const L = new Layer(W, H);
    // 神廟後方樹林
    const r = rng(1201);
    for (let i = 0; i < 60; i++) { const x = Math.floor(r() * TW), y = 118 + Math.floor(r() * 18), s = 7 + Math.floor(r() * 7); puffs(L, [[x, y, s], [x + s, y + 3, s - 2], [x - s + 2, y + 4, s - 3]], ['#c8f090', '#5a9a50', '#3e7a44', '#2a5a3a', '#1e4434'], { seed: 1210 + i, th: [1.45, 0.5, -0.35, -1.1] }); }
    // 巨樹（左右框）
    [[40, 1], [520, 2], [760, 3]].forEach(q => jungTree(L, q[0], 150, q[1]));
    // 階梯神廟
    stepTemple(L, 262, 142, { top: '#d8d0aa', l: '#c4b898', m: '#a89c84', d: '#7a7468', dd: '#4e4c50', moss: '#4a8a3c', mossL: '#7ab048' });
    // 神廟上的樹
    puffs(L, [[190, 84, 8], [197, 80, 7], [204, 86, 6]], ['#c8f090', '#5aa050', '#3a7a40', '#24583a'], { seed: 1220 });
    puffs(L, [[334, 92, 7], [341, 88, 6]], ['#c8f090', '#5aa050', '#3a7a40', '#24583a'], { seed: 1221 });
    // 前緣灌叢與蕨類
    const r2 = rng(1230);
    for (let i = 0; i < 70; i++) { const x = Math.floor(r2() * TW), y = 138 + Math.floor(r2() * 10), s = 4 + Math.floor(r2() * 5); puffs(L, [[x, y, s + 2, s], [x + s, y + 2, s, s - 1]], ['#d8f8a0', '#6ab050', '#428a40', '#2a6236', '#1e4a30'], { seed: 1240 + i, th: [1.45, 0.5, -0.35, -1.1] }); }
    for (let i = 0; i < 26; i++) { const x = Math.floor(r2() * TW); for (let k = 0; k < 5; k++) bigLeaf(L, x, 146, -Math.PI / 2 + (k - 2) * 0.45, 12 + (k % 2) * 4, 3, { l: '#7ac05a', m: '#4a8a44', d: '#2a5a34', rib: '#a8d870' }, { droop: 0.25 }); }
    for (let y = 148; y < H; y++) for (let x = 0; x < W; x++) L.set(x, y, '#2a5a36');
    return L.canvas();
  }
  function jungTree(L, x, base, seed) {
    const r = rng(seed * 77);
    // 板根＋樹幹
    for (let y = 20; y < base; y++) { const t = (y - 20) / (base - 20), hw = Math.round(5 + Math.pow(t, 4) * 14); for (let i = -hw; i <= hw; i++) { const c = i < -hw + 2 ? '#a89a7a' : i < 0 ? '#7a6a5a' : i < hw - 1 ? '#5a4c48' : '#463a3c'; L.set(x + i, y, (mod(i * 3 + y, 11) === 0 && i > -hw + 1) ? '#4a3e3c' : c); } }
    for (let y = 30; y < base; y += 3) if (r() < 0.5) L.set(x - 3 + Math.floor(r() * 6), y, '#5a8a40');
    // 附生植物、藤蔓
    for (let n = 0; n < 6; n++) { const vx = x - 30 + Math.floor(r() * 60), len = 30 + Math.floor(r() * 60); for (let j = 0; j < len; j++) { const xx = vx + Math.round(Math.sin(j * 0.15 + n) * 2); L.set(xx, 18 + j, '#2e5a36'); if (j % 6 === 3) { L.set(xx - 1, 18 + j, '#5a9a48'); L.set(xx + 1, 19 + j, '#3a7a40'); } } }
    // 樹冠（頂部框）
    const list = []; for (let k = 0; k < 9; k++) list.push([x - 40 + k * 10 + Math.floor(r() * 6), 6 + Math.floor(r() * 12), 10 + Math.floor(r() * 6)]);
    puffs(L, list, ['#b8e880', '#4a8a48', '#2e6a3e', '#1e4a34', '#163a2c'], { seed: seed, lx: -1, ly: -1, th: [1.6, 0.6, -0.3, -1.0] });
  }
  function jungGround(W, H) {
    const L = new Layer(W, H);
    const soil = ['#6e7650', '#5e6a48', '#505e42', '#44523c', '#384634'];
    for (let y = GH; y < H; y++) { const d = depth(y); for (let x = 0; x < W; x++) { const big = f2(x, y * 2.2, 1301, 10, 40, 3), sm2 = n2(x, y, 140, 3, 1302); L.set(x, y, rampD(soil, 0.15 + big * 0.55 + d * 0.22 + (sm2 - 0.5) * 0.3, x, y)); } }
    // 葉片堆積（落葉斑點）
    scatter(GH + 2, H, 0.3, 1303, (x, y, s, r) => { const k = r(); const c = k < 0.3 ? '#8a9a50' : k < 0.5 ? '#a08a4a' : k < 0.7 ? '#3a4a30' : '#7aa050'; L.set(x, y, c); if (s > 0.6) L.set(x + 1, y, c); });
    // 神廟廣場：苔蘚石板（中央帶，邊緣殘破）
    const plaza = (x, y) => { const e = Math.abs(y - 198) - 44 - (n2(x, y, 30, 12, 1310) - 0.5) * 40; return e < 0 && n2(x, y, 12, 40, 1311) > 0.28; };
    cobbles(L, GH + 14, H, plaza, { l: '#949278', m: '#828470', d: '#6e7464', gap: '#46523e', hi: '#a4a086', moss: '#5e8a40' }, 1312, { sx: 3.2, moss: () => 0.55, wear: (x, y) => (n2(x, y, 60, 8, 1313) > 0.6 ? 0.85 : 0.03) });
    // 苔蘚覆蓋
    for (let y = GH + 10; y < H; y++) for (let x = 0; x < W; x++) { const m = n2(x, y, 70, 6, 1314); if (m > 0.64 && bay(x, y) < (m - 0.62) * 5) L.set(x, y, m > 0.76 ? '#78a04c' : '#5a7e42'); }
    // 水窪（倒映天光）
    const pr = rng(1320);
    for (let k = 0; k < 14; k++) {
      const x = Math.floor(pr() * TW), y = GH + 18 + Math.floor(pr() * 100), s = 0.5 + depth(y), rx = Math.round(6 + s * 12 * (0.6 + pr())), ry = Math.max(2, Math.round(rx * 0.22));
      for (let j = -ry; j <= ry; j++) { const w = Math.floor(rx * Math.sqrt(1 - j * j / (ry * ry)) + (n1(x + j * 50, 40, k) - 0.5) * 3); for (let i = -w; i <= w; i++) { const t = (j + ry) / (2 * ry); L.set(x + i, y + j, j === -ry ? '#2e4430' : rampD(['#3e6a52', '#7ab8a0', '#c8ecd8', '#e8f8e8'], t * 0.9 + (n1(x + i * 9, 120, k) - 0.5) * 0.3, x + i, y + j)); } L.set(x + w + 1, y + j, '#3a4a30'); }
      L.hl('#f4fff0', x - (rx >> 2), x + (rx >> 3), y + (ry >> 1)); L.ell('#e8f8f0', x + (rx >> 2), y, Math.max(2, rx >> 2), 1); L.ell('#7ab8a0', x + (rx >> 2), y, Math.max(1, (rx >> 2) - 1), 0);
    }
    // 樹根
    const rr = rng(1330);
    for (let k = 0; k < 9; k++) { let x = Math.floor(rr() * TW), y = GH + 8 + Math.floor(rr() * 110); const len = 30 + Math.floor(rr() * 60), dir = rr() < 0.5 ? 1 : -1; let vy = 0; for (let i = 0; i < len; i++) { const s = depth(y), w = Math.max(1, Math.round(1 + s * 2.5 * (1 - i / len))); for (let j = 0; j < w; j++) L.set(x, y + j, j === 0 ? '#a88a62' : j === w - 1 ? '#3a2c26' : '#6a5040'); L.set(x, y + w, '#2a3424'); x += dir; vy += (rr() - 0.5) * 0.4; vy = clamp(vy, -0.5, 0.5); y = Math.round(y + vy); } }
    // 地上大葉
    const lr = rng(1340);
    for (let k = 0; k < 16; k++) { const x = Math.floor(lr() * TW), y = GH + 20 + Math.floor(lr() * 100), s = 0.5 + depth(y) * 0.9; bigLeaf(L, x, y, (lr() - 0.5) * 0.6 + (lr() < 0.5 ? 0 : Math.PI), Math.round(14 * s + 6), Math.round(4 * s + 1), { l: '#6aa848', m: '#4a8a3e', d: '#2a5a30', rib: '#9ac860', v: '#3a6a34', v2: '#3a7a38' }, { split: '#3a5a30', pow: 0.6 }); }
    // 蕨類草叢與小花
    scatter(GH + 4, H, 0.35, 1350, (x, y, s, r) => { const k = r(); if (k < 0.75) tuft(L, x, y, s, '#2a3a24', '#5a9a40', '#a8d860'); else if (k < 0.88) { L.set(x, y - 1, P.ver2); L.set(x + 1, y - 1, P.ver1); L.set(x, y, '#2a4a2a'); } else { L.set(x, y - 1, P.gd2); L.set(x, y, '#2a4a2a'); } });
    for (let x = 0; x < W; x++) { const e = Math.round(2 + n1(x * 3, 160, 1360) * 5); for (let y = GH; y < GH + e; y++) L.clear(x, y); }
    L.haze(GH, GH + 26, JUNG.fogD, 0.5, 0.0);
    L.haze(230, H - 1, '#14281e', 0.0, 0.22);
    return L.canvas();
  }
  function jungFg(W, H) {
    const L = new Layer(W, H);
    const dk = { l: '#2e5a38', m: '#1e4030', d: '#12281e', rib: '#3a6a40', v: '#143022', v2: '#24483a', e: '#4a7a48' };
    // 頂部樹枝＋鸚鵡
    const branch = (x0, x1, y, seed) => { for (let x = x0; x <= x1; x++) { const yy = y + Math.round(Math.sin(x * 0.03 + seed) * 4); L.set(x, yy, '#4a3a30'); L.set(x, yy + 1, '#2e2420'); L.set(x, yy - 1, '#6a5240'); if (mod(x + seed, 9) === 0) for (let j = 0; j < 10 + mod(x, 13); j++) L.set(x + Math.round(Math.sin(j * 0.3) * 1), yy + 2 + j, j % 3 ? '#1e4030' : '#2e5a38'); } };
    branch(0, 130, 14, 1); branch(560, 700, 10, 2);
    for (let k = 0; k < 7; k++) bigLeaf(L, 10 + k * 18, 12, Math.PI * (0.2 + (k % 3) * 0.2), 22, 6, dk, { droop: 0.3, split: 'cut' });
    for (let k = 0; k < 5; k++) bigLeaf(L, 570 + k * 26, 8, Math.PI * (0.25 + (k % 2) * 0.35), 26, 7, dk, { droop: 0.35, split: 'cut' });
    const bird = ['..rr...', '.rrrw..', '.rkrrY.', '.rrrr..', '.bbrr..', 'bbbbr..', '.bbBr..', '..bBy..', '...yy..', '...by..', '...b...', '...b...'];
    const bpal = { r: P.ver1, w: P.white, k: P.out, Y: P.ln2, b: P.bl1, B: P.wa2, y: P.gd2 };
    spr(L, 60, 2, bird, bpal); spr(L, 100, 4, bird, Object.assign({}, bpal, { r: P.gd2, y: P.ver2, b: P.jd1, B: P.qz2 }), true);
    spr(L, 640, 0, bird, Object.assign({}, bpal, { r: P.wa2, b: P.gd1, B: P.gd2, y: P.wa1 }), true);
    // 底部巨大龜背芋
    const bl = rng(1401);
    for (let k = 0; k < 9; k++) { const x = k * 108 + Math.floor(bl() * 40), y = H + 4; for (let m = 0; m < 3; m++) bigLeaf(L, x + m * 10, y, -Math.PI / 2 + (m - 1) * 0.6 + (bl() - 0.5) * 0.3, 26 + Math.floor(bl() * 18), 9 + Math.floor(bl() * 4), dk, { droop: 0.15, split: 'cut', pow: 0.6 }); }
    for (let x = 0; x < W; x++) { const h = Math.round(3 + f1(x, 1402, 14, 3) * 8); for (let y = H - h; y < H; y++) L.set(x, y, y === H - h ? '#24483a' : '#12281e'); }
    // 發光蝴蝶
    const bf = rng(1410);
    for (let k = 0; k < 7; k++) { const x = Math.floor(bf() * TW), y = 60 + Math.floor(bf() * 150), c = k % 2 ? P.tq2 : P.qz2; L.set(x, y, c); L.set(x + 2, y, c); L.set(x + 1, y + 1, P.white); L.set(x, y + 1, mix(c, P.white, 0.4)); L.set(x + 2, y + 1, mix(c, P.white, 0.4)); L.glows.push({ x: x + 1, y: y, col: k % 2 ? '#6ae0c8' : '#b4f02a', r: 6 }); }
    return L.canvas();
  }
  ART.themes.jungle_temple = {
    name: '翡翠雨林',
    sky: JUNG.sky.slice(0, 5),
    rays: { col: [225, 255, 185], a: 0.16, from: 0.18, n: 6 },
    fly: ['#b4f02a', '#6ae0c8'],
    ambient: '#d4f0cc',
    far: jungFar, mid: jungMid, ground: jungGround, fg: jungFg
  };

  /* =====================================================================
   *  4. coral_seas 群島怒海 — 暴風青綠海、雲隙陽光、燈塔與遠方艦隊
   * ===================================================================== */
  const SEA = { sky: ['#26344c', '#30465c', '#3c5c6a', '#527878', '#7e9c94', '#b8c8b0'], fog: '#8aa8a0', fogD: '#5a7a80' };
  /* 帆船剪影：junk 為中式硬帆（橫條帆骨），否則為橫帆 */
  function ship(L, x, base, s, C, junk, flip) {
    const len = Math.round(28 * s), hh = Math.max(2, Math.round(5 * s)), dir = flip ? -1 : 1;
    for (let j = 0; j < hh; j++) { const inset = Math.round(j * 1.2); for (let i = inset; i < len - inset * 0.5; i++) L.set(x + dir * (i - (len >> 1)), base - hh + j, j === 0 ? C.rim : j < 2 ? C.hl : C.h); }
    // 船尾樓
    for (let j = 0; j < Math.round(3 * s); j++) for (let i = 0; i < Math.round(7 * s); i++) L.set(x + dir * (i - (len >> 1)), base - hh - 1 - j, j === 0 ? C.rim : C.hl);
    const masts = junk ? [0.32, 0.6, 0.82] : [0.35, 0.65];
    masts.forEach((m, k) => {
      const mx = x + dir * Math.round(m * len - (len >> 1)), mh = Math.round((junk ? [16, 20, 12][k] : [20, 24][k]) * s);
      L.vl(C.mast, mx, base - hh - mh, base - hh);
      if (junk) { const sw = Math.round(mh * 0.55), sh = Math.round(mh * 0.85); for (let j = 0; j < sh; j++) { const w = Math.round(sw * (0.6 + 0.4 * j / sh)); for (let i = 0; i < w; i++) L.set(mx + dir * (i - 1), base - hh - mh + 1 + j, (j % 3 === 2) ? C.batten : (i < 2 ? C.sl : C.s)); } }
      else for (let sl = 0; sl < 2; sl++) { const sy = base - hh - mh + 2 + sl * Math.round(mh * 0.45), sw = Math.round(mh * (0.5 - sl * 0.05)), sh = Math.round(mh * 0.38); for (let j = 0; j < sh; j++) { const bulge = Math.round(Math.sin(j / sh * Math.PI) * 2); for (let i = -sw / 2; i < sw / 2 + bulge; i++) L.set(mx + Math.round(i) * dir, sy + j, i < -sw / 2 + 2 ? C.sl : C.s); } }
      L.set(mx, base - hh - mh - 1, C.flag); L.set(mx + dir, base - hh - mh - 1, C.flag);
    });
  }
  function palmT(L, x, base, h, C, seed) {
    const r = rng(seed), lean = (r() - 0.5) * 0.5;
    let tx = x, ty = base;
    for (let j = 0; j < h; j++) { tx = x + Math.round(Math.sin(j / h * 1.4) * h * lean); ty = base - j; L.set(tx, ty, j % 3 === 0 ? C.td : C.t); L.set(tx + 1, ty, C.td); }
    for (let a = 0; a < 7; a++) {
      const ang = -Math.PI * (0.05 + a / 6 * 0.9), len = Math.round(h * (0.45 + r() * 0.2));
      for (let s = 0; s < len; s++) { const px = tx + Math.round(Math.cos(ang) * s), py = ty - 1 + Math.round(Math.sin(ang) * s * 0.6 + (s * s) / (len * 1.6)); L.set(px, py, s < 2 ? C.fl : C.f); if (s > 2 && s < len - 1) { L.set(px, py + 1, C.fd); if (s % 2) L.set(px + (Math.cos(ang) > 0 ? -1 : 1), py + 2, C.fd); } }
    }
    L.set(tx - 1, ty, C.nut); L.set(tx + 1, ty + 1, C.nut);
  }
  function seaFar(W, H) {
    const L = new Layer(W, H), S = SEA.sky;
    skyFill(L, S, 0, 104, S[5]);
    // 雲隙光（x≈150–270）：亮天＋光束
    for (let y = 30; y < 104; y++) for (let x = 120; x < 300; x++) { const d = Math.abs(x - 205 + (y - 60) * 0.25) / 80; const t = Math.max(0, 1 - d) * Math.min(1, (y - 30) / 30); if (t > 0 && bay(x, y) < t * 1.2) L.blend(x, y, '#f8f0c8', Math.min(0.75, t * 0.8)); }
    // 暴風雲（下緣受雲隙光照亮）
    const dark = ['#9ab0a8', '#5e7480', '#46586a', '#36465a', '#2a3648'];
    [[40, 22, 190, 34, 1], [300, 14, 200, 36, 2], [520, 26, 220, 32, 3], [760, 18, 240, 38, 4], [940, 26, 160, 30, 5]].forEach(q => cloud(L, q[0], q[1], q[2], q[3], dark, 1500 + q[4], { lx: -1, ly: 1, grad: 0.9, th: [1.3, 0.5, -0.3, -1.0] }));
    [[90, 50, 120, 16, 1], [330, 54, 150, 18, 2], [600, 50, 140, 18, 3], [850, 56, 130, 14, 4]].forEach(q => cloud(L, q[0], q[1], q[2], q[3], ['#d8e0c8', '#8aa098', '#5e7684', '#4a5e70'], 1520 + q[4], { lx: -1, ly: 1, grad: 0.7 }));
    // 雲內閃電微光
    for (let j = -8; j <= 8; j++) for (let i = -14; i <= 14; i++) { const t = 1 - Math.sqrt(i * i / 196 + j * j / 64); if (t > 0 && bay(440 + i, 36 + j) < t) L.blend(440 + i, 36 + j, '#d0e4ff', 0.4); }
    // 遠方雨幕
    for (let y = 60; y < 108; y++) for (let x = 400; x < 480; x++) { const k = mod(x + Math.round(y * 0.35), 5); if (k === 0 && ih(x, y, 1530) < 0.7 * (1 - Math.abs(x - 440) / 40)) L.blend(x, y, '#9aacb0', 0.4); }
    // 海平線與遠海
    const sea = ['#5e8c90', '#4a7a84', '#3c6a78', '#2e5a6c'];
    for (let y = 104; y < H; y++) for (let x = 0; x < W; x++) {
      const t = (y - 104) / 40; let c = rampD(sea, t + (n2(x, y, 60, 2, 1540) - 0.5) * 0.3, x, y);
      const sun = Math.max(0, 1 - Math.abs(x - 210 - (y - 104) * 0.3) / (40 + (y - 104) * 2));
      if (sun > 0 && ih(x, y, 1541) < sun * 0.5 && (y % 2 === 0)) c = sun > 0.6 ? P.white : '#f8f0c8';
      else if (ih(x, y, 1542) < 0.04) c = '#8ab4b0';
      L.set(x, y, c);
    }
    L.hl('#c8d8c0', 0, W - 1, 104);
    // 遠方艦隊
    const fl = { rim: '#7a8e90', hl: '#5e7278', h: '#4c5e68', mast: '#4c5e68', s: '#b8c4bc', sl: '#d0dacc', batten: '#8a9a98', flag: P.ver1 };
    [[40, 109, 0.55, 1], [90, 111, 0.7, 1], [150, 108, 0.5, 0], [380, 110, 0.6, 1], [430, 108, 0.45, 0], [470, 112, 0.75, 1], [640, 109, 0.5, 1], [820, 110, 0.6, 0]].forEach((q, i) => ship(L, q[0], q[1], q[2], fl, q[3], i % 3 === 0));
    // 燈塔岩島（x≈300）
    puffs(L, [[300, 112, 22, 8], [286, 110, 12, 6], [316, 111, 12, 5]], ['#a8b8a8', '#6a7a7a', '#4e5e66', '#3e4c58'], { seed: 1550, flat: 114, noise: 0.6 });
    for (let y = 72; y < 106; y++) { const hw = Math.round(3 + (y - 72) * 0.08); for (let i = -hw; i <= hw; i++) L.set(300 + i, y, ((y - 72) / 6 | 0) % 2 ? (i < 0 ? '#e8e4d8' : '#a8aaa8') : (i < 0 ? '#c8504a' : '#8a3a44')); }
    L.rect('#3e4c58', 296, 68, 9, 4); L.rect(P.fi3, 298, 66, 5, 3); L.set(300, 66, P.white); L.hl('#3e4c58', 297, 303, 65); L.set(300, 64, '#3e4c58');
    // 燈塔光束
    for (let s = 4; s < 120; s++) { const hw = s * 0.12; for (let j = -hw; j <= hw; j++) { const x = 300 - s, y = Math.round(67 + j + s * 0.05); if (bay(x, y) < 0.55 * (1 - s / 120)) L.blend(x, y, '#fff6c0', 0.5); } }
    L.haze(96, 112, SEA.fog, 0.0, 0.35);
    return L.canvas();
  }
  function seaMid(W, H) {
    const L = new Layer(W, H);
    // 近海（覆蓋遠海下緣）
    const sea = ['#58888a', '#467a80', '#386a76', '#2c5a6c', '#244e62'];
    for (let y = 118; y < H; y++) for (let x = 0; x < W; x++) { let c = rampD(sea, (y - 118) / 34 + (n2(x, y, 80, 3, 1601) - 0.5) * 0.4, x, y); const crest = Math.sin(x * 0.11 + y * 1.7 + n1(x, 40, 1602) * 9); if (crest > 0.93) c = '#a8ccc4'; else if (crest > 0.86) c = '#78a8a4'; L.set(x, y, c); }
    // 熱帶島嶼
    const isl = (cx, w, h, seed) => {
      puffs(L, [[cx, 122, w, h], [cx - w * 0.6, 124, w * 0.5, h * 0.6], [cx + w * 0.55, 124, w * 0.55, h * 0.7]].map(q => [q[0], q[1], Math.round(q[2]), Math.round(q[3])]), ['#c8e090', '#5e9a5a', '#3e7a4c', '#2c5a40', '#1e4436'], { seed, flat: 124, th: [1.4, 0.5, -0.35, -1.1], noise: 0.5 });
      for (let x = cx - w - 4; x < cx + w + 4; x++) { L.set(x, 124, '#d8c89a'); L.set(x, 125, '#a8a08a'); }
      const r = rng(seed); for (let k = 0; k < Math.round(w / 8); k++) palmT(L, cx - w + Math.floor(r() * w * 2), 124 - Math.floor(r() * h * 0.6), 10 + Math.floor(r() * 6), { t: '#8a7a5a', td: '#5a4a40', f: '#4a8a4a', fl: '#8ac060', fd: '#2a5a3a', nut: '#5a4030' }, seed + k);
    };
    isl(60, 46, 14, 1610); isl(520, 60, 18, 1611); isl(760, 40, 12, 1612);
    // 港口要塞（紅磚稜堡）
    seaFort(L, 330, 140);
    // 木棧碼頭與停泊帆船
    seaDocks(L, 120, 146);
    ship(L, 150, 138, 1.35, { rim: '#c8a070', hl: '#8a5a34', h: '#5a3420', mast: '#4a3020', s: '#c8504a', sl: '#e8705a', batten: '#6e2a2c', flag: P.gd2 }, 1, false);
    ship(L, 640, 132, 1.0, { rim: '#a8907a', hl: '#7a5a44', h: '#5a3e30', mast: '#4a3020', s: '#d8d0b8', sl: '#f0e8d0', batten: '#8a8270', flag: P.bl1 }, 0, true);
    // 近岸浪花
    for (let x = 0; x < W; x++) { const y = 146 + Math.round(Math.sin(x * 0.05) * 1.5); L.set(x, y, '#c8e4dc'); if (ih(x, 0, 1620) < 0.5) L.set(x, y - 1, P.white); }
    for (let y = 148; y < H; y++) for (let x = 0; x < W; x++) L.set(x, y, '#5a8a88');
    return L.canvas();
  }
  function seaFort(L, cx, base) {
    const br = { rim: '#f0b088', l: '#c87a5a', m: '#a8604c', d: '#7a4444', dd: '#5a3440' };
    // 岩基＋石砌
    puffs(L, [[cx, base - 4, 70, 9], [cx - 50, base - 2, 30, 7], [cx + 54, base - 2, 32, 7]], ['#b0b8a8', '#7a8480', '#5a6268', '#444a58'], { seed: 1630, flat: base + 1, noise: 0.5 });
    // 稜堡城牆
    for (let x = cx - 64; x <= cx + 64; x++) {
      const bast = Math.abs(mod(x - cx + 32, 64) - 32), top = base - 22 + (bast < 10 ? 0 : 3);
      for (let y = top; y < base - 6; y++) { const row = y - top; let c = x === cx - 64 ? br.rim : bast < 10 ? (mod(x, 64) < 32 ? br.l : br.m) : br.m; if (row % 3 === 2 && mod(x + (row / 3 | 0) * 2, 4) !== 0) c = br.d; L.set(x, y, c); }
      if (mod(x, 4) < 2) L.set(x, top - 1, br.l); L.set(x, base - 6, br.dd);
    }
    // 方形瞭望樓
    tower(L, cx - 10, base - 22, 20, 22, { rim: br.rim, l: br.l, m: br.m, d: br.d, dd: br.dd, rl: '#6a7a7a', rd: '#4a5664' }, { crenel: 1, bricks: 1, win: [[3, 5, 2, 3, P.gd2], [9, 5, 2, 3, P.fi2], [15, 5, 2, 3, P.gd2]] });
    L.glows.push({ x: cx, y: base - 39, col: '#ffc060', r: 6 });
    // 旗
    L.vl('#3a3040', cx, base - 56, base - 44); for (let j = 0; j < 6; j++) L.hl(j % 2 ? P.gd2 : P.ver1, cx + 1, cx + 9 - (j > 3 ? 2 : 0), base - 56 + j);
    // 砲口
    for (let k = -3; k <= 3; k++) if (k) { const gx = cx + k * 18; L.rect('#2a2a36', gx, base - 15, 3, 2); L.set(gx - 1, base - 15, '#4a4a56'); }
  }
  function seaDocks(L, x0, base) {
    for (let x = x0 - 100; x < x0 + 80; x++) { L.set(x, base - 8, '#b08a5a'); L.set(x, base - 7, '#8a6440'); L.set(x, base - 6, '#5a3e2c'); if (mod(x, 12) === 0) L.vl('#4a3428', x, base - 6, base + 2); }
    for (let k = 0; k < 5; k++) { const bx = x0 - 80 + k * 30; L.rect('#7a5a3a', bx, base - 13, 5, 5); L.hl('#a8804a', bx, bx + 4, base - 13); L.vl('#5a3e2a', bx + 4, base - 12, base - 9); if (k % 2) { L.rect('#6a4a34', bx + 7, base - 12, 4, 4); L.hl('#9a7048', bx + 7, bx + 10, base - 12); } }
    [x0 - 90, x0 - 30, x0 + 40].forEach(lx => { L.vl('#3a2a24', lx, base - 22, base - 8); L.hl('#3a2a24', lx, lx + 3, base - 22); L.rect(P.fi2, lx + 3, base - 20, 2, 3); L.glows.push({ x: lx + 4, y: base - 19, col: '#ffb050', r: 7 }); });
  }
  function seaGround(W, H) {
    const L = new Layer(W, H);
    const sand = ['#c4ae8a', '#b49e80', '#a28e76', '#90806c', '#7e7062'];
    const shore = x => 158 + Math.round(6 * Math.sin(2 * Math.PI * x / TW * 3 + 0.5) + 4 * Math.sin(2 * Math.PI * x / TW * 7));
    for (let y = GH; y < H; y++) { const d = depth(y); for (let x = 0; x < W; x++) {
      const sy = shore(x); let c;
      if (y < sy) { const t = (y - GH) / Math.max(1, sy - GH); c = rampD(['#5e9490', '#6aa4a0', '#7ab4aa', '#94c4b4'], t + (n2(x, y, 90, 2, 1701) - 0.5) * 0.3, x, y); if (Math.sin(x * 0.2 + y * 2.3 + n1(x, 50, 1702) * 7) > 0.9) c = '#c8e8dc'; }
      else if (y < sy + 16 + d * 8) { const t = (y - sy) / (16 + d * 8); c = rampD(['#8a8a80', '#968e80', '#a2927c'], t + (n2(x, y, 100, 3, 1703) - 0.5) * 0.3, x, y); if (ih(x, y, 1704) < 0.05) c = '#b4bcb4'; }
      else c = rampD(sand, 0.1 + f2(x, y * 2, 1705, 10, 40, 3) * 0.5 + d * 0.35 + (n2(x, y, 150, 3, 1706) - 0.5) * 0.2, x, y);
      L.set(x, y, c);
    } }
    // 浪花泡沫線
    for (let x = 0; x < W; x++) { const sy = shore(x); L.set(x, sy, P.white); L.set(x, sy - 1, n1(x * 5, 90, 1707) > 0.4 ? '#e8f8f0' : '#a8d8cc'); if (n1(x * 7, 120, 1708) > 0.55) { L.set(x, sy - 3, '#e0f4ec'); L.set(x, sy + 1, '#c8d8cc'); } L.set(x, sy + 2, '#7a7e78'); }
    // 沙紋
    scatter(GH + 18, H, 0.4, 1710, (x, y, s, r) => { if (y < shore(x) + 18) return; const len = Math.round(3 + s * 8); L.hl('#d4c09a', x, x + len, y); L.hl('#8a7a68', x + 1, x + len, y + 1); });
    // 潮池（岩石環繞）
    const tp = rng(1720);
    [[90, 214], [330, 186], [470, 248], [640, 204], [860, 236]].forEach((q, k) => {
      const [x, y] = q, s = 0.5 + depth(y), rx = Math.round(10 + s * 10), ry = Math.max(3, Math.round(rx * 0.28));
      for (let j = -ry; j <= ry; j++) { const w = Math.floor(rx * Math.sqrt(1 - j * j / (ry * ry))); for (let i = -w; i <= w; i++) L.set(x + i, y + j, j < -ry + 1 ? '#2e5a64' : rampD(['#3e7880', '#5aa0a0', '#8ac8bc', '#b8e4d4'], (j + ry) / (2 * ry), x + i, y + j)); }
      L.hl(P.white, x - (rx >> 1), x - (rx >> 2), y); L.set(x + 2, y + 1, '#d8f4ec');
      for (let a = 0; a < 10; a++) { const an = a / 10 * Math.PI * 2 + tp(), rr = Math.round(2 + s * 2 + tp() * 2), px = x + Math.round(Math.cos(an) * (rx + 1)), py = y + Math.round(Math.sin(an) * (ry + 1)); puffs(L, [[px, py, rr, Math.max(1, rr - 1)]], ['#a8a49a', '#7a7a78', '#5a5c64', '#44464e'], { seed: k * 10 + a, th: [1.2, 0.3, -0.5] }); if (tp() < 0.4) L.set(px, py - rr + 1, '#d8d0c0'); }
      L.set(x - 3, y + 1, P.ver2); L.set(x - 4, y + 1, P.ver1); L.set(x - 3, y + 2, P.ver1); L.set(x - 2, y + 1, P.ver1); L.set(x - 3, y, P.ver1);
      for (let j = 0; j < 4; j++) L.set(x + 4 + (j % 2), y + 2 - j, '#3a7a4a');
    });
    // 貝殼、海星、海草
    scatter(GH + 22, H, 0.06, 1730, (x, y, s, r) => { if (y < shore(x) + 6) return; const k = r(); if (k < 0.45) { L.set(x, y, '#f8ecd8'); L.set(x + 1, y, '#e8b4a8'); if (s > 0.7) { L.set(x, y - 1, '#fff6e8'); L.set(x + 1, y + 1, '#a8807a'); } } else if (k < 0.65) { L.set(x, y, P.ver2); L.set(x - 1, y, P.ver1); L.set(x + 1, y, P.ver1); L.set(x, y - 1, P.ver1); L.set(x, y + 1, P.ver0); } else if (k < 0.85) { for (let i = 0; i < 4 + s * 4; i++) L.set(x + i, y + Math.round(Math.sin(i) * 1), '#3e6a44'); } else { L.set(x, y, '#e0d0b0'); L.set(x + 1, y, '#c4b090'); } });
    // 濕沙倒影亮紋
    scatter(GH + 18, GH + 60, 0.25, 1735, (x, y, s, r) => { const sy = shore(x); if (y < sy + 3 || y > sy + 22) return; const len = Math.round(4 + r() * 12); L.hl('#b8c4bc', x, x + len, y); });
    // 擱淺小舟
    const bx = 760, by = 182;
    for (let j = 0; j < 5; j++) { const hw = 14 - j * 2; for (let i = -hw; i <= hw; i++) L.set(bx + i, by + j, j === 0 ? '#c8a070' : i < 0 ? '#8a6040' : '#6a4630'); }
    L.hl('#4a3428', bx - 10, bx + 10, by + 1); L.hl('#2e2830', bx - 8, bx + 8, by + 5); L.set(bx - 5, by - 1, '#a88050'); L.set(bx + 4, by - 1, '#a88050');
    for (let k = 0; k < 14; k++) L.set(bx + 6 + k, by + 3 + Math.round(k * 0.4), '#8a7060');
    // 小螃蟹
    [[420, 210], [610, 232]].forEach(q => { const [x, y] = q; L.hl(P.ver1, x - 1, x + 1, y); L.set(x, y - 1, P.ver2); L.set(x - 2, y - 1, P.ver1); L.set(x + 2, y - 1, P.ver1); L.set(x - 2, y + 1, P.ver0); L.set(x + 2, y + 1, P.ver0); L.set(x - 1, y - 1, P.out); L.set(x + 1, y - 1, P.out); });
    // 漂流木、半埋錨
    for (let i = 0; i < 26; i++) { const y = 226 + Math.round(i * 0.2); L.set(520 + i, y, '#a88a6a'); L.set(520 + i, y + 1, '#7a5e48'); L.set(520 + i, y + 2, '#4a3a34'); }
    for (let i = 0; i < 18; i++) { L.set(180, 238 - i, '#5a5c6a'); L.set(181, 238 - i, '#3a3c4a'); }
    L.hl('#5a5c6a', 172, 189, 238); L.hl('#3a3c4a', 172, 189, 239); L.set(171, 237, '#5a5c6a'); L.set(190, 237, '#3a3c4a'); L.disc('#3a3c4a', 180, 218, 2); L.disc('#a88a6a', 180, 218, 1);
    for (let x = 0; x < W; x++) { const e = Math.round(1 + n1(x * 3, 200, 1740) * 3); for (let y = GH; y < GH + e; y++) L.clear(x, y); L.set(x, GH + e, '#c8e4dc'); }
    L.haze(GH, GH + 18, SEA.fogD, 0.4, 0.0);
    L.haze(232, H - 1, '#24303e', 0.0, 0.2);
    return L.canvas();
  }
  function seaFg(W, H) {
    const L = new Layer(W, H);
    // 頂部：繩索索具＋漁網
    const rope = (x0, y0, x1, y1, sag) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) { const t = i / n, x = Math.round(lerp(x0, x1, t)), y = Math.round(lerp(y0, y1, t) + Math.sin(t * Math.PI) * sag); L.set(x, y, i % 3 === 0 ? '#5a4030' : '#8a6a48'); L.set(x, y + 1, '#3a2a24'); } };
    rope(-10, 0, 120, 60, 10); rope(-10, 20, 80, 70, 6); rope(30, 0, 170, 26, 8); rope(520, 0, 660, 40, 12); rope(560, 0, 720, 8, 6);
    // 漁網（菱格）
    const net = (x0, y0, w, h) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const sag = Math.round(Math.sin(i / w * Math.PI) * h * 0.3); const u = mod(i + j, 6), v = mod(i - j, 6); if (u === 0 || v === 0) L.set(x0 + i, y0 + j + sag, ((i + j) % 4 === 0) ? '#a8906a' : '#6a5440'); } for (let i = 0; i < w; i++) L.set(x0 + i, y0, '#5a4030'); };
    net(40, 0, 60, 26); net(590, 0, 70, 22);
    // 吊燈
    [[118, 58], [660, 38]].forEach(q => { L.vl('#3a2a24', q[0], q[1], q[1] + 4); L.rect(P.ink0, q[0] - 2, q[1] + 5, 5, 6); L.rect(P.fi2, q[0] - 1, q[1] + 6, 3, 4); L.set(q[0], q[1] + 7, P.fi3); L.hl(P.ink1, q[0] - 2, q[0] + 2, q[1] + 4); L.glows.push({ x: q[0], y: q[1] + 8, col: '#ffb050', r: 18 }, { x: q[0], y: q[1] + 8, col: '#fff0b0', r: 6 }); });
    // 底部船舷（分段：弧形舷緣＋立柱＋船殼板）
    [[0, 330], [470, 800]].forEach(seg => {
      const [a, b] = seg;
      for (let x = a; x <= b; x++) {
        const t = (x - a) / (b - a), lift = Math.round(Math.pow(Math.abs(t - 0.5) * 2, 3) * 6), top = H - 17 - lift;
        L.set(x, top, '#c09060'); L.set(x, top + 1, '#8a6440'); L.set(x, top + 2, '#5a3e2c'); L.set(x, top + 3, P.out);
        if (mod(x - a, 26) < 3) for (let y = top + 4; y < H; y++) L.set(x, y, mod(x - a, 26) === 0 ? '#7a5638' : mod(x - a, 26) === 1 ? '#4a3428' : P.out);
        for (let y = H - 6; y < H; y++) L.set(x, y, y === H - 6 ? '#6a4a34' : (y - H + 6) % 3 === 0 ? '#2a2026' : '#3a2a28');
        if (mod(x - a, 26) === 13) for (let k = 0; k < 4; k++) { L.set(x + k - 1, top + 1 + (k % 2), '#d8c090'); L.set(x + k - 1, top + 2 + (k % 2), '#a8885a'); }
      }
      L.ell('#3a2a28', a + 6, H - 14, 2, 2); L.ell('#3a2a28', b - 6, H - 14, 2, 2);
    });
    // 繩捲
    [[200, H - 20], [760, H - 20]].forEach(q => { for (let k = 0; k < 3; k++) L.ell(k % 2 ? '#8a6a48' : '#6a4e36', q[0], q[1] - k * 2, 9 - k, 3); L.ell('#3a2a24', q[0], q[1] - 6, 3, 1); });
    // 浪花水沫（光點）
    const sp = rng(1810); for (let k = 0; k < 6; k++) L.glows.push({ x: Math.floor(sp() * W), y: 230 + Math.floor(sp() * 30), col: '#c8f4ff', r: 5 });
    return L.canvas();
  }
  ART.themes.coral_seas = {
    name: '群島怒海',
    sky: ['#26344c', '#30465c', '#3c5c6a', '#527878', '#7e9c94', '#b8c8b0'],
    rays: { col: [225, 245, 255], a: 0.14, from: -0.18, n: 4 },
    fly: ['#e8f8ff', '#b8f4ff'],
    ambient: '#c4e0e0',
    far: seaFar, mid: seaMid, ground: seaGround, fg: seaFg
  };

  /* =====================================================================
   *  5. clockwork_rift 時之裂隙 — 碎裂天空、懸浮齒輪、蒸汽龐克城、各章浮島
   * ===================================================================== */
  const RIFT = { sky: ['#0c0820', '#160e34', '#221448', '#30205c', '#46286e', '#5e3482'], fog: '#5a3a86', fogD: '#3a2462' };
  /* 齒輪：外齒＋輪輻＋軸心，左上受光 */
  function gear(L, cx, cy, r, teeth, C, o) {
    o = o || {}; const R = r + 3, ph = o.ph || 0, spokes = o.spokes || 5;
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const d = Math.sqrt(i * i + j * j), a = Math.atan2(j, i);
      const tooth = Math.cos((a + ph) * teeth) > 0.15 ? 3 : 0;
      if (d > r + tooth) continue;
      const ringIn = r * 0.62, hub = Math.max(2, r * 0.2);
      if (d < r - 2 && d > ringIn) { // 輪輻區
        const sp = Math.abs(Math.sin((a + ph * 0.5) * spokes / 2)); if (sp > 0.22 * (6 / Math.max(3, d * 0.3)) && d > hub + 1 && d < ringIn + 0) {}
      }
      let inner = d < r - 3 && d > hub + 1;
      if (inner) { const sp = Math.abs(Math.sin((a + ph) * spokes / 2)) * d; if (sp > 1.6 && d < r * 0.68) { if (o.solidBg) L.set(cx + i, cy + j, o.solidBg); continue; } }
      const nl = -(i + j) / (d * 1.414 || 1);
      let c = d > r - 1 + tooth * 0.5 && nl > 0.2 ? C.rim : nl > 0.35 ? C.l : nl > -0.35 ? C.m : C.d;
      if (Math.abs(d - (r - 3)) < 0.6 || Math.abs(d - (r * 0.68)) < 0.6) c = C.d;
      if (d <= hub) c = d < hub - 1 ? C.d : C.l;
      L.set(cx + i, cy + j, c);
    }
  }
  /* 鋸齒閃電／電弧 */
  function arc(L, x0, y0, x1, y1, seed, core, edge) {
    const r = rng(seed), n = Math.max(4, Math.round(Math.hypot(x1 - x0, y1 - y0) / 5)); let px = x0, py = y0;
    for (let k = 1; k <= n; k++) { const t = k / n, nx = lerp(x0, x1, t) + (k < n ? (r() - 0.5) * 8 : 0), ny = lerp(y0, y1, t) + (k < n ? (r() - 0.5) * 8 : 0); L.line(edge, px + 1, py, nx + 1, ny); L.line(core, px, py, nx, ny); px = nx; py = ny; }
  }
  function riftFar(W, H) {
    const L = new Layer(W, H), S = RIFT.sky;
    skyFill(L, S, 0, 120, S[5]);
    stars(L, 260, 0, 110, [P.ink4, P.ink5, '#c8a8f0', P.gd3], 31);
    // 巨大破碎鐘面（背景，霧化黃銅）
    const ccx = 250, ccy = 66, cr = 92, brass = ['#8a6a7a', '#6e5272', '#58406a'];
    for (let j = -cr - 6; j <= cr + 6; j++) for (let i = -cr - 6; i <= cr + 6; i++) {
      const d = Math.sqrt(i * i + j * j), a = Math.atan2(j, i); if (d < cr - 6 || d > cr + 5) continue;
      if (Math.sin(a * 3 + 1.2) > 0.82) continue; // 斷裂缺口
      let c = d > cr + 3 ? brass[2] : d > cr ? brass[0] : d > cr - 3 ? brass[1] : brass[2];
      const tk = mod(a / (Math.PI * 2) * 60, 1); if (d < cr - 1 && d > cr - 6 && tk < 0.12) c = mod(Math.round(a / (Math.PI * 2) * 60), 5) === 0 ? '#c8a080' : brass[0];
      L.set(ccx + i, ccy + j, c);
    }
    // 指針
    L.line('#7a5a76', ccx, ccy, ccx + 50, ccy - 52); L.line('#7a5a76', ccx + 1, ccy, ccx + 51, ccy - 52); L.line('#6a4e6e', ccx, ccy, ccx - 64, ccy + 14);
    L.disc('#8a6a7a', ccx, ccy, 4); L.disc('#58406a', ccx, ccy, 2);
    // 碎裂天幕：以裂心放射的碎片，部分碎片露出另一側的星海
    const fx = 236, fy = 52, shards = 11, rr = rng(3101), angs = [];
    for (let k = 0; k < shards; k++) angs.push(k / shards * Math.PI * 2 + (rr() - 0.5) * 0.35);
    const voidPix = (x, y) => { const n = f2(x, y, 3102, 16, 20, 3); let c = rampD(['#06041a', '#140a34', '#2a0e4a', '#0e2a4a'], n * 0.9, x, y); const h = ih(x, y, 3103); if (h < 0.012) c = P.white; else if (h < 0.03) c = '#b8f4ff'; else if (h < 0.04) c = P.sh2; return c; };
    for (let k = 0; k < shards; k++) {
      if (k % 3 === 1) continue;
      const a0 = angs[k], a1 = angs[(k + 1) % shards] + (k === shards - 1 ? Math.PI * 2 : 0), r0 = 10 + rr() * 14, r1 = 60 + rr() * 50;
      const pts = [[fx + Math.cos(a0) * r0, fy + Math.sin(a0) * r0 * 0.7], [fx + Math.cos(a0) * r1, fy + Math.sin(a0) * r1 * 0.7], [fx + Math.cos((a0 + a1) / 2) * r1 * 1.1, fy + Math.sin((a0 + a1) / 2) * r1 * 0.77], [fx + Math.cos(a1) * r1 * 0.9, fy + Math.sin(a1) * r1 * 0.63], [fx + Math.cos(a1) * r0, fy + Math.sin(a1) * r0 * 0.7]];
      polySpans(pts, (y, a, b) => { for (let x = a; x <= b; x++) L.set(x, y, voidPix(x, y)); });
      for (let e = 0; e < pts.length; e++) { const p = pts[e], q = pts[(e + 1) % pts.length]; L.line('#8a3ab0', p[0], p[1] + 1, q[0], q[1] + 1); L.line('#f0b0ff', p[0], p[1], q[0], q[1]); }
    }
    // 裂紋光線（細）
    for (let k = 0; k < shards; k++) { const a = angs[k], len = 90 + rr() * 80; let px = fx, py = fy; for (let s = 0; s < len; s += 6) { const nx = fx + Math.cos(a) * s + (rr() - 0.5) * 4, ny = fy + Math.sin(a) * s * 0.7 + (rr() - 0.5) * 4; L.line(s < 60 ? '#f0b0ff' : '#b06ae0', px, py, nx, ny); px = nx; py = ny; } }
    // 裂心光暈
    for (let j = -22; j <= 22; j++) for (let i = -30; i <= 30; i++) { const t = 1 - Math.sqrt(i * i / 900 + j * j / 484); if (t > 0 && bay(fx + i, fy + j) < t * 1.2) L.blend(fx + i, fy + j, '#f0c0ff', Math.min(0.8, t)); }
    L.disc(P.white, fx, fy, 2);
    // 懸浮齒輪（遠，霧紫）
    const gC = { rim: '#d8a878', l: '#8a6a82', m: '#6a5078', d: '#4e3a68' };
    [[60, 40, 18, 12], [120, 88, 10, 9], [400, 30, 14, 11], [440, 96, 9, 8], [620, 50, 20, 14], [820, 36, 16, 12], [900, 90, 10, 8]].forEach((g, i) => gear(L, g[0], g[1], g[2], g[3], gC, { ph: i, spokes: 5 }));
    // 遠方城市天際線
    const sk = rng(3110);
    for (let x = 0; x < W;) { const w = 6 + Math.floor(sk() * 14), h = 14 + Math.floor(sk() * 30), dome = sk() < 0.35; for (let y = 134 - h; y < H; y++) for (let i = 0; i < w; i++) L.set(x + i, y, i === 0 ? '#7a5a98' : '#4a3270'); if (dome) L.ell('#5a3e7e', x + (w >> 1), 134 - h, w >> 1, Math.max(2, w >> 2)); else if (sk() < 0.5) L.vl('#5a3e7e', x + (w >> 1), 134 - h - 8, 134 - h); for (let k = 0; k < h / 5; k++) if (sk() < 0.4) L.set(x + 1 + Math.floor(sk() * (w - 2)), 134 - h + 3 + k * 5, sk() < 0.6 ? '#e8b060' : '#d070f0'); x += w + Math.floor(sk() * 4); }
    L.haze(100, 140, RIFT.fog, 0.0, 0.55);
    for (let y = 140; y < H; y++) for (let x = 0; x < W; x++) L.set(x, y, mix(RIFT.fog, RIFT.fogD, (y - 140) / 130));
    return L.canvas();
  }
  function floatIsle(L, cx, cy, w, kind, seed) {
    const r = rng(seed), tops = { east: ['#8ac060', '#5a9a48'], sun: ['#e8c888', '#c8a060'], gothic: ['#7a9a58', '#5a7a48'], frost: ['#e8f0fc', '#b8c8e8'], jungle: ['#6ab050', '#3e8a40'], sea: ['#d8c89a', '#b8a880'] }[kind];
    // 倒錐岩體
    const pts = [[cx - w, cy], [cx + w, cy], [cx + w * 0.5, cy + w * 0.5], [cx + w * 0.1, cy + w * 0.95], [cx - w * 0.3, cy + w * 0.6]];
    const M = new Mask(w * 2 + 4, Math.ceil(w * 1.1) + 4); M.poly(pts.map(p => [p[0] - cx + w + 2, p[1] - cy + 1]));
    shade(L, M, cx - w - 2, cy - 1, ['#c8a0c8', '#8a6a8a', '#6a4e74', '#4e3a62', '#3a2a54'], { th: [1.4, 0.4, -0.4, -1.1], noise: 0.6, seed });
    for (let x = cx - w; x <= cx + w; x++) { L.set(x, cy - 1, tops[0]); L.set(x, cy, tops[1]); if (r() < 0.3) L.set(x, cy - 2, tops[0]); }
    for (let k = 0; k < 4; k++) { const rx = cx - w + 3 + Math.floor(r() * (w * 2 - 6)); for (let j = 0; j < 4 + r() * 8; j++) L.set(rx + Math.round(Math.sin(j) * 0.6), cy + w * 0.3 + j, '#5a4a52'); }
    // 章節地標
    const b = cy - 1;
    if (kind === 'east') { for (let f = 0; f < 3; f++) { const ww = 7 - f * 2, y = b - f * 6; L.rect('#c8504a', cx - ww + 2, y - 4, ww * 2 - 3, 4); L.hl('#3a4a5a', cx - ww - 1, cx + ww, y - 5); L.set(cx - ww - 2, y - 6, '#3a4a5a'); L.set(cx + ww + 1, y - 6, '#3a4a5a'); } L.vl(P.gd2, cx, b - 22, b - 18); }
    else if (kind === 'sun') { for (let j = 0; j < 12; j++) { L.hl('#f0d090', cx - 12 + j, cx, b - j); L.hl('#c8a060', cx + 1, cx + 12 - j, b - j); } L.set(cx, b - 12, P.gd3); }
    else if (kind === 'gothic') { tower(L, cx - 6, b, 5, 12, { l: '#b8a8b8', d: '#7a6a88', rl: '#6a5a8a', rd: '#4a3e6a' }, { roof: 7, roofW: 7 }); tower(L, cx + 1, b, 6, 16, { l: '#b8a8b8', d: '#7a6a88', rl: '#6a5a8a', rd: '#4a3e6a' }, { roof: 9, roofW: 8, spire: 2 }); L.set(cx + 3, b - 10, P.gd2); }
    else if (kind === 'frost') { pineS(L, cx - 4, b, 14, { tr: '#3a3048', m: '#3a5274', d: '#2c3e62', dd: '#24345a', sl: '#e8f0fc', ss: '#a8b8d8' }, seed); pineS(L, cx + 5, b, 10, { tr: '#3a3048', m: '#3a5274', d: '#2c3e62', dd: '#24345a', sl: '#e8f0fc', ss: '#a8b8d8' }, seed + 1); }
    else if (kind === 'jungle') { for (let k = 0; k < 3; k++) { const ww = 9 - k * 3; L.rect(k % 2 ? '#a89c84' : '#c4b898', cx - ww, b - (k + 1) * 4, ww * 2, 4); } L.set(cx, b - 14, P.gd2); puffs(L, [[cx - 9, b - 4, 4], [cx + 10, b - 3, 3]], ['#8ac060', '#4a8a44', '#2e6a3a'], { seed }); }
    else if (kind === 'sea') { palmT(L, cx - 2, b, 14, { t: '#8a7a5a', td: '#5a4a40', f: '#4a8a4a', fl: '#8ac060', fd: '#2a5a3a', nut: '#5a4030' }, seed); L.vl('#c8c0b8', cx + 7, b - 9, b); for (let j = 0; j < 3; j++) L.hl('#c8504a', cx + 7, cx + 9, b - 9 + j * 3); }
    L.glows.push({ x: cx, y: cy + Math.round(w * 0.5), col: '#c070ff', r: Math.round(w * 0.7) });
  }
  function riftMid(W, H) {
    const L = new Layer(W, H);
    // 浮島（每章一座）
    [[30, 44, 16, 'east'], [118, 26, 13, 'sun'], [212, 18, 12, 'gothic'], [372, 30, 13, 'frost'], [470, 50, 15, 'jungle'], [560, 22, 12, 'sea'], [700, 40, 14, 'east'], [860, 30, 13, 'gothic']].forEach((q, i) => floatIsle(L, q[0], q[1], q[2], q[3], 3200 + i));
    // 蒸汽龐克城
    const br = { rim: '#ffe0a0', l: '#d8a050', m: '#b07838', d: '#7a5030', dd: '#5a3a2c', rl: '#7a5a6a', rd: '#5a4058' };
    const st = { rim: '#c8b8d8', l: '#8a7a9a', m: '#6e6088', d: '#524670', dd: '#3e345c' };
    const r = rng(3210);
    // 後排建築
    for (let x = 0; x < W;) { const w = 10 + Math.floor(r() * 18), h = 20 + Math.floor(r() * 26), top = 140 - h; for (let y = top; y < H; y++) for (let i = 0; i < w; i++) { let c = i === 0 ? st.rim : i < w * 0.4 ? st.l : st.d; if ((y - top) % 6 === 0) c = st.dd; L.set(x + i, y, c); } for (let k = 0; k < h / 6; k++) for (let i = 2; i < w - 2; i += 4) if (r() < 0.45) { L.set(x + i, top + 2 + k * 6, P.gd2); L.set(x + i, top + 3 + k * 6, P.gd1); } if (r() < 0.4) { const cw = 3; L.rect(st.dd, x + w - 5, top - 10, cw, 10); puffs(L, [[x + w - 4, top - 14, 3], [x + w - 1, top - 19, 4], [x + w + 4, top - 23, 3]], ['#a890b8', '#7a6898', '#5a4a7a'], { seed: x, th: [0.8, -0.3] }); } x += w + Math.floor(r() * 3); }
    // 天文台圓頂
    const obs = (cx, base, rad) => {
      tower(L, cx - rad, base, rad * 2, 14, st, { bricks: 1 });
      for (let j = 0; j <= rad; j++) { const w = Math.round(Math.sqrt(rad * rad - j * j)); for (let i = -w; i <= w; i++) L.set(cx + i, base - 14 - j, i < -w * 0.3 ? br.l : i < w * 0.5 ? br.m : br.d); }
      L.vl(br.dd, cx + 2, base - 14 - rad, base - 15); L.vl('#2a1a3a', cx + 3, base - 14 - rad, base - 15);
      L.line(br.rim, cx + 3, base - 18 - rad * 0.6, cx + rad + 6, base - 26 - rad); L.line(br.d, cx + 3, base - 17 - rad * 0.6, cx + rad + 6, base - 25 - rad);
      L.hl(br.rim, cx - rad, cx + rad, base - 14);
    };
    obs(150, 140, 16); obs(640, 140, 13);
    // 黃銅高塔
    const btower = (x, base, w, h) => {
      for (let y = base - h; y < base; y++) for (let i = 0; i < w; i++) { let c = i === 0 ? br.rim : i < w * 0.35 ? br.l : i < w * 0.7 ? br.m : br.d; if ((base - y) % 12 === 0 || (base - y) % 12 === 1) c = (base - y) % 12 === 0 ? br.rim : br.dd; L.set(x + i, y, c); }
      for (let k = 0; k < h / 12 - 1; k++) { L.rect('#2a1a30', x + (w >> 1) - 1, base - 9 - k * 12, 3, 5); L.set(x + (w >> 1), base - 8 - k * 12, P.gd2); L.set(x + (w >> 1), base - 7 - k * 12, P.fi2); }
      const cx = x + w / 2, dy = base - h; for (let j = 0; j < w * 0.6; j++) { const hw = Math.round((w / 2 + 1) * Math.sqrt(1 - j / (w * 0.6))); for (let i = -hw; i < hw; i++) L.set(Math.floor(cx + i), dy - j, i < -hw * 0.3 ? br.l : br.d); }
      L.vl(br.rim, Math.floor(cx), dy - w * 0.6 - 8, dy - w * 0.6); L.vl(br.dd, Math.floor(cx) + 1, dy - w * 0.6 - 6, dy - w * 0.6); L.disc(br.d, Math.floor(cx), dy - Math.round(w * 0.6) - 10, 2); L.set(Math.floor(cx) - 1, dy - Math.round(w * 0.6) - 11, br.rim); L.set(Math.floor(cx), dy - Math.round(w * 0.6) - 10, P.gd3);
      L.glows.push({ x: Math.floor(cx), y: base - 8, col: '#ffc060', r: 6 });
    };
    btower(40, 142, 14, 66); btower(250, 142, 18, 80); btower(470, 142, 12, 58); btower(780, 142, 16, 70);
    // 特斯拉線圈
    const tesla = (x, base, h, seed) => {
      L.rect(br.d, x - 6, base - 6, 13, 6); L.hl(br.rim, x - 6, x + 6, base - 6);
      for (let y = base - h; y < base - 6; y++) { L.set(x - 1, y, br.l); L.set(x, y, br.m); L.set(x + 1, y, br.d); }
      for (let k = 0; k < 5; k++) { const ry = base - 12 - k * Math.round((h - 20) / 5), rw = 6 - Math.floor(k / 2); L.hl(k % 2 ? br.l : br.rim, x - rw + 1, x + rw - 1, ry - 1); L.hl(br.m, x - rw, x + rw, ry); L.set(x - rw, ry, br.l); L.hl(br.dd, x - rw + 1, x + rw - 1, ry + 1); }
      const top = base - h - 5; L.ell(st.l, x, top + 4, 7, 2); L.ell('#8a88b8', x, top + 3, 6, 1); L.disc('#b8c8ff', x, top - 2, 4); L.disc(P.lt2, x, top - 3, 3); L.set(x - 1, top - 4, P.white);
      const rr = rng(seed); for (let k = 0; k < 4; k++) { const an = -Math.PI * (0.1 + rr() * 0.8), len = 14 + rr() * 16; arc(L, x, top - 2, x + Math.cos(an) * len, top - 2 + Math.sin(an) * len * 0.8, seed + k, P.white, P.lt1); }
      L.glows.push({ x: x, y: top - 2, col: '#a8c0ff', r: 16 }, { x: x, y: top - 2, col: '#ffffff', r: 6 });
    };
    tesla(96, 142, 52, 3301); tesla(352, 142, 62, 3302); tesla(560, 142, 48, 3303); tesla(880, 142, 56, 3304);
    // 管線
    for (let x = 0; x < W; x++) { const y = 128 + Math.round(Math.sin(x * 0.02) * 3); L.set(x, y, br.l); L.set(x, y + 1, br.m); L.set(x, y + 2, br.dd); if (mod(x, 40) === 0) { L.vl(br.rim, x, y - 1, y + 3); L.vl(br.d, x + 1, y - 1, y + 3); } }
    for (let y = 142; y < H; y++) for (let x = 0; x < W; x++) L.set(x, y, st.dd);
    return L.canvas();
  }
  function riftGround(W, H) {
    const L = new Layer(W, H);
    // 底：裂石鋪地（紫灰）
    const stn = { l: '#76688a', m: '#665a7a', d: '#574c6c', gap: '#3a2f50', hi: '#82749a' };
    for (let y = GH; y < H; y++) for (let x = 0; x < W; x++) L.set(x, y, rampD(['#6a5c7e', '#5a4e70', '#4c4262'], 0.3 + depth(y) * 0.5 + (n2(x, y, 120, 3, 3401) - 0.5) * 0.4, x, y));
    cobbles(L, GH + 2, H, () => true, stn, 3402, { sx: 2.2, wear: (x, y) => n2(x, y, 40, 10, 3403) > 0.7 ? 0.7 : 0.02 });
    // 黃銅地板帶（中央，透視大鉚釘板）
    const band = (x, y) => Math.abs(y - (198 + Math.round(10 * Math.sin(2 * Math.PI * x / TW * 2)))) < 16 + depth(y) * 14;
    const brass = { l: '#a4825e', m: '#8e704e', d: '#765c46', gap: '#45323a', hi: '#bc9868' };
    let rowI = 0;
    rows(GH + 20, H, (y, h) => {
      const pw = Math.round(h * 5), off = (rowI++ % 2) * (pw >> 1);
      for (let x = -off; x < TW; x += pw) for (let j = 0; j < h; j++) for (let i = 0; i < pw; i++) {
        const px = x + i, py = y + j; if (!band(px, py)) continue;
        let c = brass.m; if (j === h - 1 || i === pw - 1) c = brass.gap; else if (j === 0) c = brass.hi; else if (i === 0) c = brass.l; else if (j === h - 2) c = brass.d;
        else if ((i === 2 || i === pw - 3) && (j === 1 || j === h - 3)) c = brass.hi;
        else if ((i === 2 || i === pw - 3) && (j === 2 || j === h - 2) && h > 4) c = brass.d;
        else if (ih(px, py, 3404) < 0.04) c = brass.d;
        L.set(px, py, c);
      }
    });
    // 地面嵌鑲齒輪紋
    [[140, 200], [430, 186], [700, 214], [890, 196]].forEach(q => { const [x, y] = q, s = 0.6 + depth(y) * 0.8, rx = Math.round(16 * s), ry = Math.round(5 * s); for (let a = 0; a < 64; a++) { const t = a / 64 * Math.PI * 2, tooth = Math.cos(t * 12) > 0 ? 1.12 : 1; L.set(x + Math.round(Math.cos(t) * rx * tooth), y + Math.round(Math.sin(t) * ry * tooth), '#5a3e30'); L.set(x + Math.round(Math.cos(t) * rx * 0.6), y + Math.round(Math.sin(t) * ry * 0.6), '#e8c07a'); } L.ell('#5a3e30', x, y, 2, 1); });
    // 裂縫洩出紫光
    const cr = rng(3410);
    for (let n = 0; n < 15; n++) {
      let x = Math.floor(cr() * TW), y = GH + 10 + Math.floor(cr() * 115); const len = 20 + Math.floor(cr() * 44); let dx = cr() < 0.5 ? 1 : -1;
      for (let i = 0; i < len; i++) {
        const s = depth(y); L.set(x, y, i % 15 === 7 ? '#f0b0ff' : P.sh2); L.set(x, y + 1, '#2a1a40');
        for (let k = 1; k <= 1 + Math.round(s * 2); k++) { if (bay(x, y - k) < 0.6 / k) L.blend(x, y - k, '#c070ff', 0.45 / k); if (bay(x, y + k + 1) < 0.5 / k) L.blend(x, y + k + 1, '#c070ff', 0.35 / k); }
        x += dx; if (cr() < 0.45) y += cr() < 0.5 ? 1 : -1; if (cr() < 0.08) dx = -dx;
        if (cr() < 0.05) { let bx = x, by = y; for (let b = 0; b < 8; b++) { bx += dx; by += 1; L.set(bx, by, P.pu2); } }
      }
    }
    // 散落齒輪、螺絲、碎鐘片
    scatter(GH + 8, H, 0.012, 3420, (x, y, s, r) => { const k = r(); if (k < 0.5) { const rad = Math.round(2 + s * 3); for (let a = 0; a < 24; a++) { const t = a / 24 * Math.PI * 2, tooth = Math.cos(t * 6) > 0 ? 1 : 0; L.set(x + Math.round(Math.cos(t) * (rad + tooth)), y + Math.round(Math.sin(t) * (rad + tooth) * 0.5), a < 12 ? '#e8c07a' : '#86643c'); } L.set(x, y, '#3e2a2a'); } else { L.hl('#c8b8d8', x, x + Math.round(3 + s * 3), y); L.hl('#5a4e70', x, x + Math.round(3 + s * 3), y + 1); } });
    for (let x = 0; x < W; x++) { const e = Math.round(1 + n1(x * 3, 160, 3430) * 3); for (let y = GH; y < GH + e; y++) L.clear(x, y); }
    L.haze(GH, GH + 22, RIFT.fog, 0.5, 0.0);
    L.haze(232, H - 1, '#140c24', 0.0, 0.22);
    return L.canvas();
  }
  function riftFg(W, H) {
    const L = new Layer(W, H);
    // 懸吊鐵鏈
    [[30, 70], [52, 44], [410, 36], [560, 80], [590, 52], [860, 60]].forEach((q, i) => { chain(L, q[0], 0, q[1]); if (i % 2 === 0) { L.rect(P.ink0, q[0] - 3, q[1] + 6, 7, 6); L.hl(P.ink2, q[0] - 3, q[0] + 3, q[1] + 6); } });
    // 漂浮鐘面碎片
    const frag = (cx, cy, r, a0, a1) => {
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const d = Math.sqrt(i * i + j * j), a = Math.atan2(j, i); if (d > r || d < r - 7 || a < a0 || a > a1) continue; let c = d > r - 2 ? '#8a6a5a' : '#2a2238'; const tk = mod(a / (Math.PI * 2) * 60, 1); if (d < r - 2 && d > r - 5 && tk < 0.2) c = '#c8a878'; L.set(cx + i, cy + j, c); }
      const am = (a0 + a1) / 2; L.line('#4a3a48', cx + Math.cos(a0) * (r - 7), cy + Math.sin(a0) * (r - 7), cx + Math.cos(am) * (r - 9), cy + Math.sin(am) * (r - 9));
      L.glows.push({ x: cx + Math.round(Math.cos(am) * r), y: cy + Math.round(Math.sin(am) * r), col: '#c070ff', r: 8 });
    };
    frag(140, 30, 30, 0.3, 1.4); frag(700, 230, 40, -2.6, -1.6); frag(330, 250, 28, -2.2, -0.9);
    const gC = { rim: '#ffe0a0', l: '#8a6a4a', m: '#5a4038', d: '#3a2a30' };
    gear(L, 236, 12, 14, 10, gC, { ph: 0.3 }); gear(L, 254, 26, 8, 8, gC, { ph: 0.1 }); gear(L, 920, 248, 18, 12, gC, { ph: 0.6 }); gear(L, 470, 258, 12, 9, gC, { ph: 0.2 });
    // 底部瓦礫剪影＋紫光
    for (let x = 0; x < W; x++) { const h = Math.round(4 + f1(x, 3501, 14, 3) * 12); for (let y = H - h; y < H; y++) L.set(x, y, y === H - h ? '#3a2a54' : y < H - h + 3 ? P.ink0 : P.out); if (n1(x * 4, 80, 3502) > 0.78) { L.set(x, H - h + 1, P.sh2); L.set(x, H - h + 2, '#8a3ab0'); } }
    for (let k = 0; k < 8; k++) L.glows.push({ x: k * 120 + 40, y: H - 8, col: '#b050ff', r: 10 });
    return L.canvas();
  }
  ART.themes.clockwork_rift = {
    name: '時之裂隙',
    sky: ['#0c0820', '#160e34', '#221448', '#30205c', '#46286e', '#5e3482'],
    rays: { col: [205, 160, 255], a: 0.12, from: 0.1, n: 5 },
    fly: ['#e060ff', '#fff09a'],
    ambient: '#dccaff',
    far: riftFar, mid: riftMid, ground: riftGround, fg: riftFg
  };

  /* 對外工具（供除錯與其他美術參考） */
  ART.fields2 = { P, mix, Layer, version: 1 };
})();
