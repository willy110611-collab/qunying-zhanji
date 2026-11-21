/* 群英戰記 — 戰場環境美術 #3（js/art/fields_3.js）
   英靈競技場 colosseum_arena｜通天之塔 sky_tower（另有 sky_tower_1..4：每 10 層換一條色帶）｜
   晶石礦坑 crystal_mine｜試煉秘庫 treasure_vault（另有 _exp/_gear/_scroll/_star：依秘境換中景）
   全部原創 HD-2D 像素場景：以自有像素緩衝（Buf）逐點繪製，輸出時把同色水平行程合併為整數 fillRect，
   不用任何平滑、路徑或非整數縮放。所有圖層 960px 寬且水平無縫（引擎以 mod 960 捲動）。 */
(function () {
  'use strict';
  const ART = window.ART = window.ART || {};
  ART.themes = ART.themes || {};
  const TW = 960, TH = 270, VPX = 480, VPY = -220;

  /* ================= 色彩 ================= */
  const P = {
    out: 0x1d1a2a, ink0: 0x2b2640, ink1: 0x3d3756, ink2: 0x5a5475, ink3: 0x827c9c, ink4: 0xb3aec6, ink5: 0xe8e4f0, white: 0xfffaf0,
    skA0: 0xc4846a, skA1: 0xeab896, skB0: 0xa86a4c, skB1: 0xd9a272, skC1: 0xb0744a, skD1: 0x7a4a32,
    hk0: 0x26223a, hk1: 0x45405e, wd0: 0x5a3420, wd1: 0x8e5a34,
    ver0: 0x6e1a2c, ver1: 0xc8323a, ver2: 0xf86a4a, jd0: 0x1a4a46, jd1: 0x2a8a6c, jd2: 0x6ad09a,
    bl0: 0x1c2252, bl1: 0x33479c, bl2: 0x62a0e8, wn0: 0x3a1430, wn1: 0x6c2248, wn2: 0xc0505a,
    pu0: 0x2a1848, pu1: 0x5a2e8c, pu2: 0xb06ae0, ln0: 0x86705a, ln1: 0xd6c098, ln2: 0xf8ecd0,
    tq0: 0x0e4058, tq1: 0x1e8aa0, tq2: 0x6ae0c8, fr0: 0x46302a, fr1: 0x86603e, fr2: 0xc8a070,
    qz0: 0x0c4a3e, qz1: 0x14a070, qz2: 0x8ae860, st0: 0x343a56, st1: 0x66749a, st2: 0xa8b8d8,
    gd0: 0x6a3418, gd1: 0xb8701c, gd2: 0xf0b42e, gd3: 0xfff09a, cu0: 0x5a2a1c, cu1: 0xa8582e, cu2: 0xe8945a,
    ea0: 0x3a2c2a, ea1: 0x6a5240, ea2: 0xa08868, wa0: 0x12285a, wa1: 0x1e64b8, wa2: 0x46b8f0, wa3: 0xb8f4ff,
    fi1: 0xff7a1e, fi2: 0xffd23a, fi3: 0xfff6c0, lt1: 0x7a6aff, lt2: 0xd0e4ff, sh2: 0xe060ff, po2: 0xb4f02a, blush: 0xff8f9a
  };
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const HEX = n => '#' + (0x1000000 | n).toString(16).slice(1);
  function mix(a, b, t) {
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ar = a >> 16 & 255, ag = a >> 8 & 255, ab = a & 255;
    return (Math.round(ar + ((b >> 16 & 255) - ar) * t) << 16) | (Math.round(ag + ((b >> 8 & 255) - ag) * t) << 8) | Math.round(ab + ((b & 255) - ab) * t);
  }
  function addc(a, b, t) {
    return (Math.min(255, (a >> 16 & 255) + Math.round((b >> 16 & 255) * t)) << 16) | (Math.min(255, (a >> 8 & 255) + Math.round((b >> 8 & 255) * t)) << 8) | Math.min(255, (a & 255) + Math.round((b & 255) * t));
  }
  const dark = (c, t) => mix(c, P.out, t);
  const lite = (c, t) => mix(c, P.fi3, t);
  function ramp(stops, t) { t = clamp(t, 0, 1) * (stops.length - 1); const k = Math.min(stops.length - 2, Math.floor(t)); return mix(stops[k], stops[k + 1], t - k); }
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
  const bay = (x, y) => BAYER[((y & 3) << 2) | (x & 3)];
  /* 連續量 t 量化成 n 階並以 Bayer 抖色（像素畫的「漸層」） */
  const dq = (t, x, y, n) => clamp(Math.floor(clamp(t, 0, 1) * n + bay(x, y)) / n, 0, 1);
  function RNG(seed) { let s = (seed * 2654435761) >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function hash2(x, y, s) { let h = (x * 374761393 + y * 668265263 + s * 974634179) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  /* 週期值雜訊：x 以 960 為週期（cell 必須整除 960） */
  function vnoise(x, y, cell, s) {
    const nx = TW / cell, gx = x / cell, gy = y / cell, x0 = Math.floor(gx), y0 = Math.floor(gy);
    let fx = gx - x0, fy = gy - y0; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const h = (i, j) => hash2(((i % nx) + nx) % nx, j, s);
    return (h(x0, y0) * (1 - fx) + h(x0 + 1, y0) * fx) * (1 - fy) + (h(x0, y0 + 1) * (1 - fx) + h(x0 + 1, y0 + 1) * fx) * fy;
  }
  const fbm = (x, y, s) => vnoise(x, y, 32, s) * 0.55 + vnoise(x, y, 16, s + 7) * 0.3 + vnoise(x, y, 8, s + 13) * 0.15;
  /* 週期正弦和（整數頻率 → 960 無縫） */
  function pw(x, seed, ks) { let v = 0, n = 0; for (let i = 0; i < ks.length; i++) { v += Math.sin(2 * Math.PI * ks[i] * x / TW + seed * (i + 1) * 1.913) / (i + 1); n += 1 / (i + 1); } return v / n; }
  /* |sin| 疊加 → 圓鼓的雲頂（整數 k 保證週期） */
  function puff(x, seed, ks, amps) { let v = 0; for (let i = 0; i < ks.length; i++) v += amps[i] * Math.abs(Math.sin(Math.PI * ks[i] * x / TW + seed * (i + 1) * 0.77)); return v; }

  /* ================= 像素緩衝 ================= */
  function Buf(w, h) { this.w = w; this.h = h; this.c = new Int32Array(w * h); this.a = new Uint8Array(w * h); }
  const BP = Buf.prototype;
  BP.ix = function (x, y) { const w = this.w; return y * w + (((x % w) + w) % w); };
  BP.p = function (x, y, col, al) {
    x = Math.round(x); y = Math.round(y);
    if (y < 0 || y >= this.h || col == null || col < 0) return;
    const i = this.ix(x, y);
    if (al === undefined || al >= 1) { this.c[i] = col; this.a[i] = 255; return; }
    if (al <= 0) return;
    const da = this.a[i] / 255;
    if (da <= 0) { this.c[i] = col; this.a[i] = Math.round(al * 255); return; }
    const oa = al + da * (1 - al);
    this.c[i] = mix(this.c[i], col, al / oa); this.a[i] = Math.round(oa * 255);
  };
  BP.g = function (x, y) { x = Math.round(x); y = Math.round(y); if (y < 0 || y >= this.h) return -1; const i = this.ix(x, y); return this.a[i] ? this.c[i] : -1; };
  BP.ga = function (x, y) { x = Math.round(x); y = Math.round(y); if (y < 0 || y >= this.h) return 0; return this.a[this.ix(x, y)]; };
  BP.r = function (x, y, w, h, col, al) { x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.p(x + i, y + j, col, al); };
  BP.clear = function (x, y, w, h) { x = Math.round(x); y = Math.round(y); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { if (y + j < 0 || y + j >= this.h) continue; this.a[this.ix(x + i, y + j)] = 0; } };
  BP.d = function (x, y, w, h, col, f) { x = Math.round(x); y = Math.round(y); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (bay(x + i, y + j) < f) this.p(x + i, y + j, col); };
  BP.vg = function (x, y, w, h, stops) {
    const n = stops.length - 1;
    for (let j = 0; j < h; j++) { const t = h > 1 ? j / (h - 1) * n : 0, k = Math.min(n - 1, Math.floor(t)), f = t - k; for (let i = 0; i < w; i++) this.p(x + i, y + j, bay(x + i, y + j) < f ? stops[k + 1] : stops[k]); }
  };
  BP.e = function (cx, cy, rx, ry, col, al, fn) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x - cx) / (rx + 0.35), dy = (y - cy) / (ry + 0.35), q = dx * dx + dy * dy;
      if (q <= 1) { const c = fn ? fn(x, y, dx, dy, q) : col; if (c != null && c >= 0) this.p(x, y, c, al); }
    }
  };
  /* 橢圓環：歸一化半徑介於 [1 - t/r, 1]（前方自然較粗） */
  BP.ring = function (cx, cy, rx, ry, th, col, fn) {
    const inR = 1 - th / Math.max(1, ry);
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
      const dx = (x - cx) / rx, dy = (y - cy) / ry, q = Math.sqrt(dx * dx + dy * dy);
      if (q <= 1 && q >= inR) { const c = fn ? fn(x, y, dx, dy, q) : col; if (c != null && c >= 0) this.p(x, y, c); }
    }
  };
  BP.poly = function (pts, col, al, fn) {
    let y0 = 1e9, y1 = -1e9; for (const p of pts) { if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
    for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
      const yc = y + 0.5, xs = [];
      for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) xs.push(a[0] + (yc - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) { const c = fn ? fn(x, y) : col; if (c != null && c >= 0) this.p(x, y, c, al); }
    }
  };
  BP.l = function (x0, y0, x1, y1, col, al) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy, n = 0;
    for (;;) { this.p(x0, y0, typeof col === 'function' ? col(n++, x0, y0) : col, al); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
  };
  /* 逐像素改色（只改不透明像素） */
  BP.fx = function (x0, y0, w, h, fn) {
    x0 = Math.round(x0); y0 = Math.round(y0);
    for (let y = Math.max(0, y0); y < Math.min(this.h, y0 + h); y++) for (let x = x0; x < x0 + w; x++) { const i = this.ix(x, y); if (!this.a[i]) continue; const c = fn(this.c[i], x, y); if (c != null && c >= 0) this.c[i] = c; }
  };
  /* 光暈：抖色階梯加亮（mode 'add' 加法、'mix' 混入）；paint>0 時在透明處補半透明光 */
  BP.glow = function (cx, cy, rx, ry, col, s, mode, paint) {
    for (let y = Math.max(0, Math.floor(cy - ry)); y <= Math.min(this.h - 1, Math.ceil(cy + ry)); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x - cx) / rx, dy = (y - cy) / ry, q = dx * dx + dy * dy; if (q >= 1) continue;
      const t = dq(s * Math.pow(1 - Math.sqrt(q), 1.6), x, y, 5); if (t <= 0) continue;
      const i = this.ix(x, y);
      if (this.a[i]) this.c[i] = mode === 'add' ? addc(this.c[i], col, t) : mix(this.c[i], col, t);
      else if (paint) this.p(x, y, col, t * paint);
    }
  };
  BP.blit = function (src, dx, dy) { for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) { const i = y * src.w + x; if (src.a[i]) this.p(dx + x, dy + y, src.c[i], src.a[i] / 255); } };
  /* 輸出：每列同色行程合併，依顏色分組後以整數 fillRect 繪出 */
  BP.canvas = function () {
    const cv = document.createElement('canvas'); cv.width = this.w; cv.height = this.h;
    const x = cv.getContext('2d'); x.imageSmoothingEnabled = false;
    const groups = new Map();
    for (let y = 0; y < this.h; y++) {
      const row = y * this.w; let i0 = 0;
      while (i0 < this.w) {
        const a = this.a[row + i0]; if (!a) { i0++; continue; }
        const c = this.c[row + i0]; let i1 = i0 + 1;
        while (i1 < this.w && this.a[row + i1] === a && this.c[row + i1] === c) i1++;
        const key = c * 256 + a; let g = groups.get(key); if (!g) groups.set(key, g = []);
        g.push(i0, y, i1 - i0); i0 = i1;
      }
    }
    groups.forEach((g, key) => {
      const a = key % 256, c = (key - a) / 256;
      x.fillStyle = a === 255 ? HEX(c) : 'rgba(' + (c >> 16 & 255) + ',' + (c >> 8 & 255) + ',' + (c & 255) + ',' + (a / 255).toFixed(3) + ')';
      for (let k = 0; k < g.length; k += 3) x.fillRect(g[k], g[k + 1], g[k + 2], 1);
    });
    return cv;
  };

  /* ================= 共用：透視地面 ================= */
  function rows(y0, y1) { const r = []; let y = y0, k = 0; while (y < y1) { const h = Math.max(3, Math.round(3 + (y - 150) / 20)); r.push({ y, h: Math.min(h, y1 - y), k: k++ }); y += h; } return r; }
  const uOf = (x, y) => VPX + (x - VPX) * (TH - VPY) / (y - VPY);  // 投影回「畫面底緣」的橫向座標
  /* 地面越近越暗（−8%～−14%，抖色 4 階） */
  function frontDarken(b, y0, amt, tint) { b.fx(0, y0, b.w, b.h - y0, (c, x, y) => mix(c, tint || P.out, dq((y - y0) / (b.h - y0), x, y, 4) * amt)); }
  /* 地面上緣接觸線 */
  function horizonLip(b, top, col) { for (let x = 0; x < b.w; x++) { b.p(x, top, col); if (bay(x, top + 1) < 0.5) b.p(x, top + 1, col); } }

  /* ================= 共用：小物件 ================= */
  function flame(b, x, y, s, cols) { // 底部中心 (x,y)；cols=[外,中,核]
    cols = cols || [P.fi1, P.fi2, P.fi3];
    b.e(x, y - 2 * s, 2.2 * s, 2.2 * s, cols[0]); b.poly([[x - 2 * s, y - 2.6 * s], [x + 2.2 * s, y - 2.6 * s], [x + 0.6 * s, y - 7.5 * s]], cols[0]);
    b.e(x, y - 1.8 * s, 1.4 * s, 1.5 * s, cols[1]); b.poly([[x - 1.2 * s, y - 2.4 * s], [x + 1.4 * s, y - 2.4 * s], [x + 0.4 * s, y - 5.6 * s]], cols[1]);
    b.e(x, y - 1.5 * s, 0.7 * s, 0.9 * s, cols[2]); b.p(x, y - 3 * s, cols[2]);
    b.p(x - 2 * s, y - 6 * s, cols[1]); b.p(x + 2 * s, y - 8 * s, cols[0]);
  }
  /* 尖晶柱：cols=[暗,基,亮,核]；lean 傾斜；out=描邊色 */
  function spike(b, x, y, h, w, lean, cols, out) {
    const tx = x + lean * h, ty = y - h, sh = y - h + Math.max(2, w * 1.7), ls = x - w + lean * (y - sh), rs = x + w + lean * (y - sh);
    const body = [[x - w, y], [x + w + 1, y], [rs + 1, sh], [tx + 0.5, ty], [ls, sh]];
    if (out != null) b.poly(body.map(p => [p[0] + (p[0] < tx ? -1 : 1), p[1] + (p[1] < y - 1 ? -1 : 0)]), out);
    b.poly(body, cols[1]);
    b.poly([[x - w, y], [x - w * 0.2, y], [tx, ty], [ls, sh]], cols[2]);
    b.poly([[x + w * 0.45, y], [x + w + 1, y], [rs + 1, sh], [tx + 0.5, ty]], cols[0]);
    b.l(x - w * 0.2 + 1, y - 2, tx, ty + 2, (n) => n < h * 0.45 ? cols[3] : -1);
    b.p(tx, ty + 1, cols[3]);
  }
  function cluster(b, x, y, size, cols, R, n, out) {
    n = n || 5; const list = [];
    for (let i = 0; i < n; i++) { const k = (i / (n - 1 || 1)) * 2 - 1; list.push({ dx: k * size * 0.55 + (R() - 0.5) * 3, lean: k * 0.45 + (R() - 0.5) * 0.2, h: size * (1 - Math.abs(k) * 0.45) * (0.75 + R() * 0.35), w: Math.max(1, size * 0.16 * (1 - Math.abs(k) * 0.3)) }); }
    list.sort((a, c) => a.h - c.h);
    list.forEach(s => spike(b, x + s.dx, y, s.h, s.w, s.lean, cols, out));
  }
  function lantern(b, x, y, top, rope, glass) { // 吊燈：繩從 top 到 y
    for (let j = top; j < y - 3; j++) if (rope != null) b.p(x, j, rope);
    b.r(x - 2, y - 3, 5, 1, P.out); b.r(x - 1, y - 4, 3, 1, P.out);
    b.r(x - 2, y - 2, 5, 5, P.out); b.r(x - 1, y - 2, 3, 4, glass || P.fi2); b.p(x, y - 1, P.fi3); b.p(x, y, P.fi3);
    b.r(x - 2, y + 3, 5, 1, P.out);
  }
  /* 木樑（豎） */
  function beamV(b, x, y0, y1, w, cols) { cols = cols || [P.wd0, mix(P.wd0, P.wd1, 0.5), P.wd1]; for (let y = y0; y < y1; y++) for (let i = 0; i < w; i++) b.p(x + i, y, i === 0 ? cols[2] : i === w - 1 ? cols[0] : ((y * 7 + i * 13) % 23 === 0 ? cols[0] : cols[1])); }
  function beamH(b, x0, x1, y, h, cols) { cols = cols || [P.wd0, mix(P.wd0, P.wd1, 0.5), P.wd1]; for (let x = x0; x < x1; x++) for (let j = 0; j < h; j++) b.p(x, y + j, j === 0 ? cols[2] : j === h - 1 ? cols[0] : ((x * 5 + j * 11) % 29 === 0 ? cols[0] : cols[1])); }

  /* ================= 1. 英靈競技場 colosseum_arena ================= */
  const FAC = [P.ver1, P.jd1, P.bl1, P.wn1, P.pu1, P.tq1, P.gd1, P.qz1, P.cu1, P.ln1];
  const FACL = [P.ver2, P.jd2, P.bl2, P.wn2, P.pu2, P.tq2, P.gd2, P.qz2, P.cu2, P.ln2];
  const AS = [0x241c4e, 0x3c2666, 0x683270, 0xa4466c, 0xd86654, 0xf2944a, 0xffc068, 0xffdf9c];
  const arSky = y => ramp(AS, y / 150);
  const SUNX = 610, SUNY = 46;

  function waveBanner(b, x, y, L, h0, col, colL, hz, ph, emblem) {
    const base = mix(col, hz, 0.3), lit = mix(colL, P.gd3, 0.25), shd = mix(dark(col, 0.35), hz, 0.25);
    for (let i = 0; i < L; i++) {
      const yo = Math.round(Math.sin(i * 0.27 + ph) * 2 + i * 0.05), sl = Math.cos(i * 0.27 + ph);
      const h = Math.round(h0 * (1 - 0.32 * i / L)), c = sl > 0.5 ? lit : sl < -0.5 ? shd : base;
      for (let j = 0; j < h; j++) {
        if (i > L - 6 && Math.abs(j - (h - 1) / 2) < (i - (L - 6)) * 0.6) continue;   // 燕尾
        b.p(x + i, y + yo + j, j === 0 && sl > -0.2 ? lite(c, 0.45) : j === h - 1 ? dark(c, 0.2) : c);
      }
      if (emblem && i >= 5 && i <= 9) { const ey = y + yo + Math.round(h / 2); if (i === 7) { b.p(x + i, ey - 2, lit); b.p(x + i, ey + 2, lit); } if (i >= 6 && i <= 8) b.p(x + i, ey, lite(lit, 0.4)); b.p(x + i, ey + (i % 2 ? -1 : 1), lit); }
    }
  }
  function arenaFar(W, H) {
    const b = new Buf(W, H), R = RNG(1101);
    b.vg(0, 0, W, 150, AS); b.r(0, 150, W, H - 150, AS[7]);
    /* 夕陽放射光 + 大光暈 */
    b.fx(SUNX - 380, 0, 760, 150, (c, x, y) => {
      const dx = x - SUNX, dy = (y - SUNY) * 1.7, d = Math.sqrt(dx * dx + dy * dy); if (d < 16) return c;
      const a = Math.atan2(dy, dx), st = Math.sin(a * 13 + Math.sin(a * 4) * 1.6) > 0.62 ? 0.12 : 0;
      return mix(c, 0xffe8b0, dq(st * Math.max(0, 1 - d / 380) + 0.55 * Math.pow(Math.max(0, 1 - d / 260), 2.4), x, y, 6));
    });
    /* 層雲：下緣被夕陽點亮 */
    for (let k = 0; k < 11; k++) {
      const cy = 14 + k * 9 + Math.round(R() * 6), cx = Math.round(R() * W), L = 70 + Math.round(R() * 170), th = 2 + Math.round(R() * 3);
      const near = Math.max(0, 1 - Math.abs(((cx - SUNX + W * 1.5) % W) - W / 2) / 420);
      for (let i = -L; i <= L; i++) {
        const t = Math.abs(i) / L, hh = Math.round(th * Math.sqrt(1 - t * t) + pw(cx + i, k, [7, 13]) * 0.8); if (hh <= 0) continue;
        for (let j = 0; j < hh; j++) {
          const sky = arSky(cy + j), top = mix(sky, 0x3a2058, 0.3), mid = mix(sky, 0xc0507a, 0.32), lo = mix(sky, 0xffc878, 0.45 + near * 0.4);
          const c = j === hh - 1 ? lo : j === 0 ? top : mid;
          if (t > 0.8 && bay(cx + i, cy + j) > (1 - t) * 5) continue;
          b.p(cx + i, cy + j, c);
        }
      }
    }
    /* 太陽本體 */
    b.e(SUNX, SUNY, 17, 17, 0xffe6a8); b.e(SUNX, SUNY, 14, 14, 0xfff2c4); b.e(SUNX - 3, SUNY - 3, 8, 8, P.white);
    /* 各陣營大旗桿：從競技場外緣升起（逆光、空氣透視） */
    const masts = [];
    for (let i = 0; i < 12; i++) masts.push({ x: Math.round(i * 80 + 14 + R() * 40), top: Math.round(12 + R() * 30), f: i % 10, ph: R() * 6, L: 26 + Math.round(R() * 18), h: 9 + Math.round(R() * 4) });
    /* 彩旗串（懸鏈線） */
    for (let i = 0; i < masts.length; i++) {
      const a = masts[i], c = masts[(i + 1) % masts.length], ax = a.x, bx = c.x + (i === masts.length - 1 ? W : 0), ay = a.top + 16, by = c.top + 16, sag = 10 + R() * 8;
      for (let x = ax; x <= bx; x++) {
        const t = (x - ax) / (bx - ax), y = Math.round(ay + (by - ay) * t + sag * 4 * t * (1 - t)), hz = arSky(y);
        b.p(x, y, mix(P.ink1, hz, 0.5));
        if ((x - ax) % 6 === 3) { const fc = mix(FACL[((x / 6) | 0) % 10], hz, 0.35); b.r(x - 1, y + 1, 3, 1, fc); b.p(x, y + 2, fc); }
      }
    }
    masts.forEach(m => {
      for (let y = m.top; y < 150; y++) { const hz = arSky(y); b.p(m.x, y, mix(P.ink1, hz, 0.42)); b.p(m.x + 1, y, mix(P.ink0, hz, 0.42)); }
      b.r(m.x - 1, m.top - 2, 3, 2, mix(P.gd2, arSky(m.top), 0.2)); b.p(m.x, m.top - 3, P.gd3);
      waveBanner(b, m.x + 2, m.top + 1, m.L, m.h, FAC[m.f], FACL[m.f], arSky(m.top + 6), m.ph, true);
    });
    /* 遠方飛鳥 */
    for (let i = 0; i < 9; i++) { const x = Math.round(R() * W), y = 20 + Math.round(R() * 50), c = mix(P.ink1, arSky(y), 0.35); b.p(x - 1, y, c); b.p(x + 1, y, c); b.p(x, y + 1, c); if (R() < 0.5) { b.p(x - 2, y - 1, c); b.p(x + 2, y - 1, c); } }
    return b.canvas();
  }

  /* 中景：圓形看台（平面繪製後以「碗形」彎曲，遠端中央較高、兩側往下） */
  /* 觀眾：逆光剪影（陣營色只微微透出），頭頂與左肩一道暖色輪廓光；舉旗者是畫面上的彩色亮點 */
  function fan(b, x, yb, s, R, hz, haze, back) {
    const fi = Math.floor(R() * 10), base = back ? 0x2a1a36 : 0x3a2442;
    const cl = mix(mix(base, FAC[fi], back ? 0.22 : 0.38), hz, haze), sk = mix(mix(base, [P.skA1, P.skB1, P.skC1, P.skD1][Math.floor(R() * 4)], back ? 0.3 : 0.45), hz, haze);
    const rim = mix(0xffb878, hz, haze * 0.3), bh = 3 + s, hw = 3, bw = 4 + s;
    b.r(x - (bw >> 1), yb - bh, bw, bh, cl);
    b.p(x - (bw >> 1), yb - bh, mix(cl, rim, 0.5));
    const hy = yb - bh - hw + (R() < 0.3 ? 1 : 0);
    b.r(x - 1, hy, hw, hw, sk); b.p(x - 1, hy + hw - 1, cl);
    if (!back) { b.p(x - 1, hy, rim); b.p(x, hy, mix(sk, rim, 0.6)); } else b.p(x, hy, mix(sk, rim, 0.35));
    if (back) return;
    const r = R();
    if (r < 0.16) {                                  // 舉手揮旗
      const ax = x + 2, top = hy - 3 - Math.floor(R() * 3);
      for (let y = top; y < yb - bh; y++) b.p(ax, y, sk);
      if (R() < 0.8) { const fc = mix(FACL[Math.floor(R() * 10)], hz, haze * 0.35); b.p(ax, top - 1, mix(P.ink0, hz, haze)); b.p(ax, top - 2, mix(P.ink0, hz, haze)); b.r(ax + 1, top - 2, 4, 1, lite(fc, 0.25)); b.r(ax + 1, top - 1, 3, 1, fc); b.p(ax + 1, top, fc); }
    } else if (r < 0.24) { b.p(x - 3, hy + 1, sk); b.p(x - 3, hy, sk); b.p(x + 2, hy, sk); b.p(x + 2, hy + 1, sk); }   // 雙手高舉歡呼
    else if (r < 0.3) { const fc = mix(FACL[fi], hz, haze * 0.4); b.r(x - 3, yb - bh, 7, 1, fc); }                  // 圍巾
  }
  function arenaMid(W, H) {
    const f = new Buf(W, H), R = RNG(2202);
    const stone = [0x4a3448, 0x6e4c56, 0x936a64, 0xbc8e74], rimC = 0xffc888;
    const hzAt = y => arSky(Math.max(0, y - 30));
    /* 頂層拱廊（逆光：拱洞透出天空，柱緣金色輪廓光） */
    for (let x = 0; x < W; x++) {
      const m = ((x % 12) + 12) % 12;
      for (let y = 50; y < 70; y++) {
        const hz = hzAt(y), hzT = 0.5;
        if (y < 53) { f.p(x, y, mix(y === 50 ? rimC : y === 52 ? stone[0] : stone[2], hz, hzT)); continue; }
        const inOpen = m >= 4 && (y >= 59 || ((m - 7.5) * (m - 7.5) + (y - 59) * (y - 59) * 1.4) < 15);
        if (y >= 67) { f.p(x, y, mix(y === 67 ? rimC : stone[0], hz, hzT * 0.8)); continue; }
        if (inOpen) continue;
        const edge = (m === 3 || m === 0) && y >= 46;
        f.p(x, y, mix(edge ? mix(stone[1], rimC, m === 3 ? 0.55 : 0.25) : (m === 1 || m === 2) ? stone[1] : stone[0], hz, hzT));
      }
      if (x % 48 === 6) { // 旗桿＋小三角旗
        const top = 32 + ((x * 7) % 9), hz = hzAt(40);
        for (let y = top; y < 50; y++) f.p(x, y, mix(P.ink0, hz, 0.45));
        f.p(x, top - 1, P.gd2);
        const fc = FACL[(x / 48 | 0) % 10];
        for (let i = 0; i < 8; i++) { const yo = Math.round(Math.sin(i * 0.8 + x) * 1); for (let j = 0; j < 4 - (i >> 1); j++) f.p(x + 1 + i, top + yo + j, mix(j === 0 ? lite(fc, 0.3) : fc, hz, 0.4)); }
      }
    }
    /* 五層看台 + 觀眾 */
    const tiers = [[70, 8, 0], [78, 9, 0], [87, 10, 1], [97, 11, 1], [108, 12, 1]];
    tiers.forEach(([ty, th, big], ti) => {
      const haze = 0.56 - ti * 0.08;
      for (let x = 0; x < W; x++) {
        const hz = hzAt(ty);
        f.p(x, ty, mix(rimC, hz, haze)); f.p(x, ty + 1, mix(stone[2], hz, haze));
        for (let y = ty + 2; y < ty + th; y++) f.p(x, y, mix(y > ty + th - 3 ? stone[1] : stone[0], hz, haze));
      }
      const sp = big ? 4 : 3;
      for (let x = 2; x < W; x += sp) {
        const ax = ((x % 96) + 96) % 96; if (ax < 6) continue;                 // 走道
        if (R() < 0.07) continue;
        fan(f, x + (R() < 0.3 ? 1 : 0), ty + th - 1, big, R, hzAt(ty), haze);
      }
      for (let ax = 0; ax < W; ax += 96) {     // 樓梯走道
        for (let y = ty; y < ty + th; y++) for (let i = 0; i < 5; i++) f.p(ax + i, y, mix((y - ty) % 3 === 0 ? stone[3] : stone[2], hzAt(ty), haze));
        if (ti === 2 && (ax / 96) % 2 === 1) { f.r(ax - 3, ty + 2, 11, th - 2, mix(P.out, hzAt(ty), haze)); f.r(ax - 2, ty + 1, 9, 1, mix(P.out, hzAt(ty), haze)); }
      }
    });
    /* 舉起的大布條（兩人合舉） */
    for (let i = 0; i < 9; i++) {
      const x = Math.round(R() * W), t = tiers[2 + Math.floor(R() * 3)], y = t[0] - 3, fi = Math.floor(R() * 10), hz = hzAt(y);
      if (((x % 96) + 96) % 96 < 12 || Math.abs(x - 480) < 50) continue;
      f.p(x, y + 2, mix(P.ink0, hz, 0.2)); f.p(x + 10, y + 2, mix(P.ink0, hz, 0.2));
      f.r(x, y - 3, 11, 5, mix(FAC[fi], hz, 0.25)); f.r(x, y - 3, 11, 1, mix(FACL[fi], hz, 0.2)); f.r(x + 3, y - 1, 5, 1, mix(P.ln2, hz, 0.3));
    }
    /* 中央貴賓包廂：條紋華蓋＋兩側長旗（我方青、敵方朱） */
    const vx = 480;
    for (let y = 72; y < 120; y++) for (let x = vx - 40; x <= vx + 40; x++) {
      const hz = hzAt(y), ax = x - vx;
      if (y < 80) { const sc = 78 + Math.round(2 * Math.abs(Math.sin((ax + 40) * Math.PI / 10))); if (y > sc) continue; f.p(x, y, mix(y === 72 ? P.gd3 : ((ax + 40) >> 2) % 2 ? P.wn1 : P.gd1, hz, 0.15)); if (y === sc) f.p(x, y, P.gd2); continue; }
      if (y < 104) { if (Math.abs(ax) > 36) continue; const col = Math.abs(ax) % 18 === 0 ? 1 : 0; f.p(x, y, col ? mix(stone[3], hz, 0.1) : mix(0x3a2238, hz, 0.15)); continue; }
      f.p(x, y, mix(y === 104 ? P.gd3 : y === 105 ? P.gd1 : y > 116 ? stone[0] : stone[2], hz, 0.12));
      if (y >= 107 && y <= 114 && Math.abs(ax) < 34 && (ax + 34) % 8 < 2) f.p(x, y, mix(stone[1], hz, 0.12));
    }
    for (let i = -2; i <= 2; i++) { // 貴賓剪影
      const x = vx + i * 12, hz = hzAt(96), cl = mix(dark([P.wn1, P.pu1, P.gd1, P.bl1, P.jd1][i + 2], 0.3), hz, 0.15);
      f.r(x - 3, 92, 7, 12, cl); f.r(x - 2, 86, 5, 5, mix(dark(P.skB1, 0.4), hz, 0.15)); f.r(x - 2, 85, 5, 1, mix(P.gd2, hz, 0.1)); if (i === 0) { f.p(x - 2, 84, P.gd2); f.p(x, 84, P.gd2); f.p(x + 2, 84, P.gd2); }
    }
    [[vx - 46, P.bl1, P.bl2], [vx + 40, P.ver1, P.ver2]].forEach(([x, c, cl]) => {
      for (let y = 76; y < 122; y++) for (let i = 0; i < 7; i++) {
        if (y > 116 && Math.abs(i - 3) < y - 116) continue;
        const hz = hzAt(y); f.p(x + i, y, mix(i === 0 ? cl : i === 6 ? dark(c, 0.3) : (y === 78 || y === 113) ? P.gd2 : c, hz, 0.12));
      }
      f.r(x + 2, 88, 3, 3, P.gd2); f.p(x + 3, 87, P.gd3); f.p(x + 3, 92, P.gd1);
    });
    for (let i = -6; i <= 6; i++) f.p(vx + i, 70 + Math.round(Math.abs(i) * 0.4), P.gd2);   // 月桂冠形頂飾
    f.r(vx - 1, 67, 3, 3, P.gd3);
    /* 橫飾帶 + 陣營盾徽 */
    for (let x = 0; x < W; x++) for (let y = 120; y < 127; y++) {
      const hz = hzAt(y); let c = y === 120 ? P.gd2 : y === 121 ? P.gd1 : y === 126 ? stone[0] : (((x + (y & 1) * 3) % 6) < 2 ? stone[3] : stone[2]);
      f.p(x, y, mix(c, hz, 0.12));
    }
    for (let x = 20; x < W; x += 40) { const fi = (x / 40 | 0) % 10; f.e(x, 123, 3, 3, -1, 1, (px, py, dx, dy, q) => q > 0.55 ? P.gd2 : (dx + dy < -0.3 ? FACL[fi] : FAC[fi])); f.p(x, 123, P.gd3); }
    /* 場邊高牆：石塊砌 */
    const wall = [0x56384a, 0x7a5058, 0x9a6c66, 0xb8886e];
    for (let y = 127; y < 152; y++) {
      const course = Math.floor((y - 127) / 6), cy = (y - 127) % 6;
      for (let x = 0; x < W; x++) {
        const off = course % 2 ? 9 : 0, bw = 18, bx = ((x + off) % bw + bw) % bw, n = hash2(Math.floor((x + off) / bw), course, 5);
        let c = cy === 0 ? wall[3] : cy === 5 || bx === 0 ? wall[0] : n < 0.3 ? wall[1] : wall[2];
        if (cy > 0 && cy < 5 && bx > 0 && hash2(x, y, 9) < 0.05) c = wall[1];
        f.p(x, y, mix(c, 0x4a2a48, (y - 127) / 60));
      }
    }
    /* 垂掛陣營布幔 */
    for (let x = 60; x < W; x += 120) { const fi = (x / 120 | 0 + 3) % 10; for (let y = 127; y < 146; y++) for (let i = 0; i < 9; i++) { if (y > 140 && Math.abs(i - 4) < y - 140) continue; f.p(x + i, y, i === 0 ? FACL[fi] : i === 8 ? dark(FAC[fi], 0.35) : y === 129 ? P.gd2 : FAC[fi]); } f.r(x + 3, 134, 3, 3, P.gd2); }
    /* 兩道選手入場門（鐵柵）*/
    [120, 840].forEach(gx => {
      for (let y = 127; y < 152; y++) for (let x = gx - 16; x <= gx + 16; x++) {
        const ax = x - gx, inA = y > 134 ? Math.abs(ax) <= 12 : (ax * ax) / 144 + ((y - 134) * (y - 134)) / 49 <= 1;
        const inF = y > 133 ? Math.abs(ax) <= 16 : (ax * ax) / 256 + ((y - 134) * (y - 134)) / 81 <= 1;
        if (!inF) continue;
        if (!inA) { f.p(x, y, Math.abs(ax) > 14 ? wall[0] : wall[3]); continue; }
        const depth = Math.abs(ax) > 10 ? 0x3d3756 : mix(P.out, 0x2b2640, (y - 127) / 25);
        f.p(x, y, (ax + 13) % 4 === 0 || (y - 128) % 5 === 0 ? 0x4a4458 : depth);
      }
      f.r(gx - 2, 125, 5, 3, P.gd2); f.p(gx, 126, P.ver1);
    });
    /* 牆頂火盆（光暈由引擎疊加） */
    const glows = [];
    [240, 720, 0].forEach(x => { f.r(x - 3, 116, 7, 2, P.gd1); f.r(x - 2, 118, 5, 2, P.gd0); flame(f, x, 116, 1.3); glows.push([x, 111]); });
    /* 彎曲成碗形 */
    const b = new Buf(W, H), K = 0.12, YC = 96;
    for (let x = 0; x < W; x++) {
      const s = (1 - Math.cos(2 * Math.PI * (x - 480) / W)) / 2, k = K * s;
      for (let y = 0; y < H; y++) { const y0 = Math.round((y + YC * k) / (1 + k)); if (y0 < 0 || y0 >= H) continue; const i = f.ix(x, y0); if (f.a[i]) { const o = b.ix(x, y); b.c[o] = f.c[i]; b.a[o] = f.a[i]; } }
    }
    const warpY = (x, y) => { const s = (1 - Math.cos(2 * Math.PI * (x - 480) / W)) / 2; return Math.round(y + (y - YC) * K * s); };
    const c = b.canvas();
    c.glows = glows.map(([x, y]) => ({ x, y: warpY(x, y), col: '#ffb04a', r: 15 }));
    c.lamps = [];
    return c;
  }
  function arenaGround(W, H) {
    const b = new Buf(W, H), R = RNG(3303), top = 140;
    rows(top, H).forEach(r => {
      const t = (r.y - top) / (H - top), A = mix(0xeec690, 0xb48c60, t), B2 = mix(0xe4ba84, 0xaa8258, t);
      for (let y = r.y; y < r.y + r.h; y++) for (let x = 0; x < W; x++) {
        let c = (r.k % 2) ? B2 : A;
        if (y === r.y && bay(x, y) < 0.35) c = mix(c, 0xfff0c8, 0.18);
        const n = hash2(x, y, 31);
        if (n < 0.05) c = mix(c, 0xfff2cc, 0.35); else if (n < 0.1) c = mix(c, 0x7a5a5a, 0.22);
        b.p(x, y, c);
      }
    });
    /* 大尺度沙紋起伏 */
    b.fx(0, top, W, H - top, (c, x, y) => { const n = fbm(x, y * 2.2, 41); return n > 0.62 ? mix(c, 0xfff0c8, dq((n - 0.62) * 2.2, x, y, 3) * 0.25) : n < 0.36 ? mix(c, 0x6a4a58, dq((0.36 - n) * 2.4, x, y, 3) * 0.2) : c; });
    /* 戰車輪轍（橢圓弧，越近越寬） */
    [[330, 70], [346, 75]].forEach(([rx, ry]) => b.ring(480, 206, rx, ry, 1.6, -1, (x, y) => { const c = b.g(x, y); return c < 0 ? -1 : mix(c, 0x6a4a48, 0.25); }));
    /* 夕陽穿過拱廊：放射狀光影條紋，靠牆最明顯 */
    b.fx(0, top, W, 60, (c, x, y) => {
      const a = Math.atan2(x - SUNX, y + 60), s = Math.sin(a * 34), fade = Math.pow(1 - (y - top) / 60, 1.5);
      return s > 0.25 ? mix(c, 0xfff0b0, dq(fade * 0.5, x, y, 4) * 0.35) : mix(c, 0x6a4058, dq(fade * 0.45, x, y, 4) * 0.35);
    });
    /* 牆影 */
    b.fx(0, top, W, 10, (c, x, y) => mix(c, 0x5a3a58, dq(1 - (y - top) / 10, x, y, 4) * 0.4));
    /* 中央陣營圓：外環白粉、十色扇區、內環、八芒陽紋（皆磨損） */
    const CX = 480, CY = 200, wear = (x, y) => fbm(x * 1.3, y * 3, 77) > 0.3 && hash2(x, y, 3) > 0.12;
    const paint = (x, y, col, a) => { const c = b.g(x, y); if (c < 0 || !wear(x, y)) return; b.p(x, y, mix(c, col, a)); };
    for (let y = CY - 56; y <= CY + 56; y++) for (let x = CX - 190; x <= CX + 190; x++) {
      const dx = (x - CX) / 178, dy = (y - CY) / 52, q = Math.sqrt(dx * dx + dy * dy); if (q > 1) continue;
      const ang = Math.atan2(dy, dx), seg = Math.floor(((ang + Math.PI) / (2 * Math.PI)) * 10 + 0.5) % 10;
      if (q > 0.955) paint(x, y, P.ln2, 0.72);
      else if (q > 0.74 && q < 0.92) { paint(x, y, FAC[seg], 0.38); const sp = ((ang + Math.PI) / (2 * Math.PI)) * 10 + 0.5; if (Math.abs(sp - Math.round(sp)) < 0.035 / Math.max(0.3, Math.abs(Math.cos(ang)) + 0.3)) paint(x, y, P.ln2, 0.6); }
      else if (q > 0.7 && q <= 0.74) paint(x, y, P.ln2, 0.6);
      else if (q < 0.34) {
        const a8 = Math.abs(Math.cos(ang * 4)), star = 0.12 + 0.2 * Math.pow(a8, 3);
        if (q < star) paint(x, y, q < 0.08 ? P.gd3 : P.gd2, 0.55);
        else if (q > 0.3) paint(x, y, P.ln2, 0.5);
        else paint(x, y, dx < 0 ? P.wa2 : P.ver2, 0.12);
      }
    }
    /* 散落：彩紙、花瓣、腳印、小石、箭矢 */
    for (let i = 0; i < 760; i++) {
      let y = top + 4 + Math.floor(Math.pow(R(), 0.7) * (H - top - 6)); if (y > 165 && y < 235 && R() < 0.45) y = R() < 0.35 ? top + 4 + Math.floor(R() * 22) : 236 + Math.floor(R() * 30);
      const x = Math.floor(R() * W), s = 1 + Math.floor((y - top) / 50), k = R();
      if (k < 0.45) { const c = FACL[Math.floor(R() * 10)]; b.r(x, y, s + (R() < 0.5 ? 1 : 0), 1, mix(c, b.g(x, y) < 0 ? c : b.g(x, y), 0.25)); }
      else if (k < 0.6) { const c = b.g(x, y); if (c >= 0) { b.r(x, y, s + 1, 1, mix(c, 0x6a4a50, 0.35)); b.r(x, y + 1 + s, s + 1, 1, mix(c, 0x6a4a50, 0.3)); } }
      else if (k < 0.75) { b.r(x, y, s + 1, s, mix(P.ea1, 0x8a6a5a, 0.3)); b.r(x, y - 1, s, 1, 0xf0d0a0); }
      else if (k < 0.77 && y > 180) { const L = 5 + s * 2; b.l(x, y, x + 2, y - L, P.wd1); b.p(x + 2, y - L, P.st2); b.r(x - 1, y - 2, 3, 1, P.ver2); b.r(x, y + 1, 3, 1, 0x8a6a5a); }
      else if (k < 0.9) { const c = b.g(x, y); if (c >= 0) b.p(x, y, mix(c, 0xfff6d8, 0.45)); }
    }
    frontDarken(b, 196, 0.16, 0x4a2a48);
    horizonLip(b, top, 0x6a4058);
    return b.canvas();
  }
  function arenaFg(W, H) {
    const b = new Buf(W, H), R = RNG(4404), glows = [], D0 = P.out, D1 = P.ink0, D2 = P.ink1;
    /* 頂部遮陽帆布：扇形垂邊 + 金飾 + 流蘇 */
    for (let x = 0; x < W; x++) {
      const m = ((x % 40) + 40) % 40, depth = Math.round(5 * Math.sqrt(1 - Math.pow((m - 19.5) / 20, 2))), pan = Math.floor(x / 40) % 2;
      for (let y = 0; y < 7 + depth; y++) b.p(x, y, y === 6 + depth ? 0x8a4a1c : y >= 5 + depth ? 0x5a2a1c : ((m >> 2) % 2 ? (pan ? 0x3a1430 : 0x1c2252) : (pan ? 0x2a1028 : 0x161a40)));
      if (m % 4 === 2) { b.p(x, 7 + depth, D1); b.p(x, 8 + depth, 0x6a3418); }
    }
    /* 彩旗串 */
    for (let ax = 0; ax < W; ax += 160) {
      const bx = ax + 160, ay = 8, sag = 20 + (ax % 320 ? 4 : 0);
      for (let x = ax; x < bx; x++) {
        const t = (x - ax) / 160, y = Math.round(ay + sag * 4 * t * (1 - t)); b.p(x, y, D1);
        if ((x - ax) % 8 === 4) { const fc = mix(FAC[((x / 8) | 0) % 10], D0, 0.18), fl = mix(FACL[((x / 8) | 0) % 10], D0, 0.15); for (let j = 1; j < 6; j++) for (let i = -2 + (j >> 1); i <= 2 - (j >> 1); i++) b.p(x + i, y + j, i < 0 ? fl : fc); }
      }
    }
    /* 斜插旗竿（左右各一，畫面頂端） */
    [[40, 1, 2, P.bl1, P.bl2], [560, 1, 0, P.ver1, P.ver2], [300, -1, 6, P.jd1, P.jd2], [820, -1, 4, P.pu1, P.pu2]].forEach(([x0, dir, fi, c, cl]) => {
      const x1 = x0 + dir * 44, y1 = 30;
      b.l(x0, -2, x1, y1, D2); b.l(x0 + 1, -2, x1 + 1, y1, D1); b.e(x1, y1, 1.5, 1.5, P.gd1); b.p(x1, y1 - 1, P.gd2);
      for (let i = 0; i < 24; i++) {
        const t = 0.25 + i / 24 * 0.6, px = Math.round(x0 + (x1 - x0) * t), py = Math.round(-2 + (y1 + 2) * t) + 1, wv = Math.sin(i * 0.5) * 1.5, h = 16 + Math.round(wv) - (i > 18 ? (i - 18) : 0);
        const sl = Math.cos(i * 0.5), col = sl > 0.4 ? mix(cl, D0, 0.25) : sl < -0.4 ? mix(c, D0, 0.5) : mix(c, D0, 0.3);
        for (let j = 0; j < h; j++) b.p(px, py + j, j === h - 1 ? 0x8a5a1c : (j > 5 && j < 9 && i > 8 && i < 15) ? mix(P.gd2, D0, 0.35) : col);
      }
    });
    /* 火炬石柱（短柱，只框住下緣） */
    [300, 780].forEach(px => {
      for (let y = 232; y < H; y++) for (let i = -5; i <= 5; i++) b.p(px + i, y, i === -5 ? mix(D2, 0xff9a50, 0.35) : i === -4 ? D2 : (i + 5) % 4 === 1 && y > 238 ? D0 : D1);
      b.r(px - 7, 229, 15, 3, D2); b.r(px - 7, 229, 15, 1, mix(D2, 0xffb060, 0.45)); b.r(px - 5, 225, 11, 4, 0x4a2418); b.r(px - 5, 225, 11, 1, P.gd1); b.r(px - 4, 228, 9, 1, P.gd0);
      flame(b, px, 225, 1.8); glows.push({ x: px, y: 218, col: '#ffa040', r: 24 });
    });
    /* 近處觀眾剪影（下緣），揮舞彩旗 */
    for (let x = 2; x < W; x += 7) {
      if (Math.abs(((x % 480) + 480) % 480 - 300) < 9) continue;
      const hy = 255 + Math.round(R() * 3), col = R() < 0.5 ? D0 : D1, rim = mix(col, 0xffa860, 0.3);
      b.e(x, hy + 3, 3, 3, col); b.r(x - 4, hy + 6, 9, H - hy - 6, col); b.p(x - 2, hy, rim); b.p(x - 1, hy, rim); b.p(x - 3, hy + 1, rim);
      const r = R();
      if (r < 0.4) {
        const ax = x + (R() < 0.5 ? 4 : -4), top = hy - 7 - Math.round(R() * 5);
        b.r(ax, top, 2, hy + 7 - top, col);
        if (R() < 0.7) { const fi = Math.floor(R() * 10), fc = mix(FAC[fi], D0, 0.15); b.l(ax, top, ax, top - 6, D2); for (let j = 0; j < 5; j++) for (let i = 0; i < 7 - j; i++) b.p(ax + 1 + i, top - 6 + j, j === 0 ? mix(FACL[fi], D0, 0.1) : fc); }
      }
    }
    const c = b.canvas(); c.glows = glows; return c;
  }

  /* ================= 2. 通天之塔 sky_tower（5 色帶） ================= */
  const TB = [
    { name: '通天之塔', sky: [0x0a0820, 0x141238, 0x1c2252, 0x2c2c6c, 0x4a3c86, 0x8a5a9a, 0xd4887c, 0xf6c27c], cl: [0x262658, 0x46468a, 0x8a78b2, 0xf6cc92], star: 1, body: 'planet', glyph: P.tq2, glyph2: P.gd3, amb: '#b8b0f0', rays: [190, 200, 255], fly: ['#b8f4ff', '#fff09a'] },
    { name: '通天之塔・紫霞', sky: [0x140a2c, 0x26144a, 0x44266e, 0x70388e, 0xa8549c, 0xe282a6, 0xffbca6], cl: [0x34245a, 0x62468a, 0xb886b6, 0xffd0bc], star: 0.65, body: 'moons', glyph: P.pu2, glyph2: P.blush, amb: '#e0b8f0', rays: [255, 190, 230], fly: ['#e060ff', '#ffc8e0'] },
    { name: '通天之塔・朝霞', sky: [0x242662, 0x40368a, 0x7a4890, 0xc8687e, 0xf49e78, 0xffcc90, 0xfff0c4], cl: [0x5e4678, 0x9e6a8e, 0xf0a890, 0xfff0c8], star: 0.25, body: 'sunrise', glyph: P.gd2, glyph2: P.fi3, amb: '#ffd0c0', rays: [255, 200, 160], fly: ['#fff09a', '#ffc8a0'] },
    { name: '通天之塔・金曦', sky: [0x34509e, 0x5874c4, 0x96a4dc, 0xe2b8b0, 0xffd890, 0xfff0c4], cl: [0x8678a8, 0xc6b0c8, 0xffe2b8, 0xfffaf0], star: 0, body: 'sun', glyph: P.gd3, glyph2: P.white, amb: '#fff0c8', rays: [255, 236, 170], fly: ['#fff09a', '#ffffff'] },
    { name: '通天之塔・極光', sky: [0x040a1a, 0x08162c, 0x0c2640, 0x123a54, 0x1a5468, 0x2e7a84], cl: [0x122c48, 0x22486a, 0x468a98, 0xb8f4ff], star: 0.9, body: 'aurora', glyph: P.qz2, glyph2: P.wa3, amb: '#a0e0d0', rays: [150, 255, 210], fly: ['#8ae860', '#b8f4ff'] }
  ];
  const STN = [0x221e38, 0x3d3756, 0x5a5475, 0x827c9c, 0xb3aec6];
  function towerFar(bd) {
    return function (W, H) {
      const b = new Buf(W, H), R = RNG(5500 + TB.indexOf(bd)), sky = y => ramp(bd.sky, y / 150);
      b.vg(0, 0, W, 150, bd.sky); b.r(0, 150, W, H - 150, bd.sky[bd.sky.length - 1]);
      /* 銀河帶（週期正弦走向） */
      if (bd.star > 0.5) b.fx(0, 0, W, 120, (c, x, y) => { const yc = 52 + 26 * Math.sin(2 * Math.PI * x / W + 0.8), d = Math.abs(y - yc) / (16 + 8 * fbm(x, y, 3)); if (d > 1) return c; return mix(c, mix(0x8a7ab8, bd.glyph, 0.2), dq((1 - d) * (0.35 + fbm(x * 2, y * 2, 9) * 0.5), x, y, 4) * 0.4); });
      /* 星 */
      const ns = Math.round(900 * bd.star);
      for (let i = 0; i < ns; i++) { const y = Math.floor(Math.pow(R(), 1.6) * 140), x = Math.floor(R() * W), c = [P.white, P.wa3, P.gd3, P.ink5][Math.floor(R() * 4)]; b.p(x, y, mix(c, sky(y), clamp(y / 150, 0, 0.85) * (0.6 + R() * 0.4))); }
      for (let i = 0; i < Math.round(16 * bd.star); i++) { const x = Math.floor(R() * W), y = 6 + Math.floor(R() * 80), c = R() < 0.5 ? P.white : P.wa3, m = mix(c, sky(y), 0.5); b.p(x, y, c); b.p(x - 1, y, m); b.p(x + 1, y, m); b.p(x, y - 1, m); b.p(x, y + 1, m); if (R() < 0.4) { b.p(x - 2, y, mix(m, sky(y), 0.5)); b.p(x + 2, y, mix(m, sky(y), 0.5)); } }
      /* 天體 */
      if (bd.body === 'planet') {
        const X = 760, Y = 40;
        b.glow(X, Y, 60, 40, 0x8a8ad8, 0.4, 'add');
        b.ring(X, Y + 1, 36, 8, 1.4, -1, (x, y, dx, dy) => dy < 0 ? mix(0xd8c8f0, sky(y), 0.35) : -1);
        b.e(X, Y, 16, 16, -1, 1, (x, y, dx, dy) => { const l = -dx * 0.6 - dy * 0.7; return l > 0.55 ? 0xf0e8ff : l > 0.1 ? 0xc8b8e8 : l > -0.35 ? 0x8a78c0 : 0x4a3a86; });
        for (let i = 0; i < 6; i++) { const a = R() * 6.28, r = R() * 11; b.e(X + Math.cos(a) * r, Y + Math.sin(a) * r, 1.5, 1, 0x9a88c8); }
        b.ring(X, Y + 1, 36, 8, 1.4, -1, (x, y, dx, dy) => dy >= 0 ? (dx < -0.3 ? 0xfff0d8 : 0xb8a8e0) : -1);
      } else if (bd.body === 'moons') {
        b.glow(220, 46, 50, 36, 0xe0a0e0, 0.35, 'add');
        b.e(220, 46, 13, 13, -1, 1, (x, y, dx, dy) => { const l = -dx * 0.8 - dy * 0.4; return l > 0.4 ? 0xfff0f8 : l > -0.1 ? 0xf0c8e8 : 0xb890c8; });
        b.e(226, 42, 11, 11, -1, 1, (x, y, dx, dy) => dx > 0.1 ? mix(sky(y), 0x8a6aa8, 0.2) : -1);
        b.e(270, 28, 5, 5, -1, 1, (x, y, dx, dy) => -dx - dy > 0 ? 0xf8e0f0 : 0xc8a0d0);
      } else if (bd.body === 'sunrise' || bd.body === 'sun') {
        const X = 640, Y = bd.body === 'sun' ? 92 : 124;
        b.fx(X - 420, 0, 840, 150, (c, x, y) => { const dx = x - X, dy = (y - Y) * 1.5, d = Math.sqrt(dx * dx + dy * dy); return mix(c, 0xfff0c0, dq(0.75 * Math.pow(Math.max(0, 1 - d / 400), 2.6), x, y, 6)); });
        b.e(X, Y, 18, 18, 0xfff0c0); b.e(X, Y, 14, 14, 0xfffaf0);
      } else if (bd.body === 'aurora') {
        for (let x = 0; x < W; x++) {
          const top = 18 + Math.round(16 * pw(x, 2, [2, 5, 9]) + 6 * Math.sin(x / 11)), len = 46 + Math.round(20 * pw(x, 5, [3, 7])), br = 0.5 + 0.5 * pw(x, 8, [4, 11, 17]);
          for (let j = 0; j < len; j++) { const t = j / len, c = t < 0.15 ? 0xd0fff0 : t < 0.55 ? P.qz2 : t < 0.8 ? P.tq2 : P.pu2, a = (t < 0.1 ? t * 10 : 1 - t) * br; const ex = b.g(x, top + j); if (ex >= 0) b.p(x, top + j, mix(ex, c, dq(a * 0.7, x, top + j, 5))); }
        }
        b.e(140, 30, 7, 7, -1, 1, (x, y, dx, dy) => -dx - dy > -0.2 ? 0xe8fff8 : 0x9ad8d0);
      }
      /* 遠方光柱 */
      [[250, 6], [538, 4], [830, 8]].forEach(([X, w]) => b.fx(X - w * 3, 0, w * 6, 140, (c, x, y) => { const d = Math.abs(x - X) / (w * 3); return d > 1 ? c : addc(c, bd.glyph, dq((1 - d) * (1 - d) * (0.25 + 0.35 * y / 140), x, y, 5) * 0.55); }));
      /* 遠方浮島＋瀑布 */
      const falls = [];
      [[150, 82, 26, 1], [390, 64, 14, 0], [700, 92, 34, 1], [890, 56, 12, 0]].forEach(([X, Y, hw, wf]) => {
        const hz = 0.55, top = mix(STN[3], sky(Y), hz), rim = mix(bd.cl[3], sky(Y), 0.2), side = mix(STN[1], sky(Y + 8), hz), und = mix(STN[0], sky(Y + 16), hz + 0.1);
        for (let x = X - hw; x <= X + hw; x++) {
          const t = (x - X) / hw, d = Math.round(hw * 0.9 * Math.pow(1 - t * t, 0.8) + hash2(x, Y, 2) * 3), lip = Math.round(hw * 0.12 * Math.sqrt(1 - t * t));
          for (let y = Y - lip; y < Y + 2; y++) b.p(x, y, y === Y - lip ? rim : top);
          for (let y = Y + 2; y < Y + 2 + d; y++) b.p(x, y, y < Y + 4 ? side : und);
        }
        for (let i = 0; i < hw / 6; i++) { const tx = X - hw + 4 + Math.floor(R() * (hw * 2 - 8)), th = 3 + Math.floor(R() * 5); b.r(tx, Y - th - 1, 2, th, mix(STN[2], sky(Y), hz)); b.p(tx, Y - th - 2, rim); }
        if (wf) { const fx = X + Math.round(hw * 0.4); b.r(fx, Y + 2, 2, 128 - Y, mix(0xd8e8ff, sky(Y + 20), 0.55)); falls.push({ x: fx, y0: Y + 2, y1: 128, w: 2 }); }
      });
      /* 雲海：四層，由遠到近越亮越大 */
      for (let L = 0; L < 4; L++) {
        const base = 110 + L * 15, A = 4 + L * 3, hz = 0.45 - L * 0.12;
        for (let x = 0; x < W; x++) {
          const top = Math.round(base - puff(x, L * 3.1 + 1, [9 + L * 2, 17 + L * 3, 31], [A, A * 0.6, 2]));
          const sl = puff(x + 1, L * 3.1 + 1, [9 + L * 2, 17 + L * 3, 31], [A, A * 0.6, 2]) - puff(x - 1, L * 3.1 + 1, [9 + L * 2, 17 + L * 3, 31], [A, A * 0.6, 2]);
          for (let y = top; y < H; y++) {
            const d = y - top, sk = sky(y);
            let c = d === 0 ? bd.cl[3] : d < 3 ? (sl >= 0 ? bd.cl[3] : bd.cl[2]) : d < 7 ? bd.cl[2] : d < 14 ? bd.cl[1] : bd.cl[0];
            if (d >= 2 && d <= 4 && bay(x, y) < 0.5) c = mix(c, bd.cl[2], 0.5);
            if (d >= 6 && d <= 8 && bay(x, y) < 0.5) c = bd.cl[1];
            b.p(x, y, mix(c, sk, hz));
          }
        }
      }
      const cv = b.canvas(); cv.falls = falls; return cv;
    };
  }
  function towerMid(bd) {
    return function (W, H) {
      const b = new Buf(W, H), R = RNG(6600 + TB.indexOf(bd)), glows = [], sky = y => ramp(bd.sky, y / 150);
      const S = STN.map(c => mix(c, bd.cl[2], 0.12)), lit = mix(S[4], bd.cl[3], 0.35);
      /* 遠側尖塔（較淡） */
      [[150, 9, 18], [810, 11, 8], [640, 6, 40]].forEach(([X, r, top]) => {
        for (let y = top; y < 150; y++) for (let x = X - r; x <= X + r; x++) { const n = (x - X) / r; b.p(x, y, mix(n < -0.5 ? S[3] : n < 0.3 ? S[2] : S[1], sky(y), 0.55)); }
        b.poly([[X - r - 2, top], [X + r + 3, top], [X, top - r * 2.6]], mix(S[1], sky(top), 0.5));
        b.l(X - r - 2, top, X, Math.round(top - r * 2.6), mix(lit, sky(top), 0.4));
        for (let y = top + 10; y < 140; y += 22) b.r(X - 1, y, 2, 4, mix(bd.glyph, sky(y), 0.3));
      });
      /* 主塔：圓柱、三段收分、螺旋階梯、符文窗 */
      const CX = 480, segs = [[-40, 44, 38], [44, 96, 46], [96, 152, 54]];
      const helix = (front) => {
        const r0 = 60, pitch = 50;
        for (let turn = -1; turn < 5; turn++) for (let th = -Math.PI; th <= Math.PI; th += 0.004) {
          const cs = Math.cos(th); if ((cs > 0) !== front) continue;
          const x = Math.round(CX + r0 * Math.sin(th)), y = Math.round(150 - turn * pitch - (th + Math.PI) / (2 * Math.PI) * pitch);
          if (y < -6 || y > 150) continue;
          const shade = front ? 1 : 0.55, fr = front ? (Math.sin(th) < -0.2 ? S[3] : Math.sin(th) < 0.5 ? S[2] : S[1]) : S[1];
          b.p(x, y - 1, front ? lit : S[2]); b.p(x, y, fr); b.p(x, y + 1, fr); b.p(x, y + 2, mix(fr, S[0], 0.4)); b.p(x, y + 3, S[0]);
          if (front && ((x % 5) + 5) % 5 === 0) { b.p(x, y - 2, S[0]); b.p(x, y - 3, S[0]); b.p(x, y - 4, lit); }
          if (front) b.p(x, y - 4, mix(S[1], lit, 0.3));
          if (!front && shade) b.p(x, y + 1, S[1]);
        }
      };
      helix(false);
      segs.forEach(([y0, y1, r], si) => {
        for (let y = Math.max(0, y0); y < Math.min(150, y1); y++) for (let x = CX - r; x <= CX + r; x++) {
          const n = (x - CX) / r, th = Math.asin(clamp(n, -1, 1)), lum = 0.62 - 0.5 * n + 0.08 * (1 - n * n);
          let k = clamp(Math.floor(lum * 4 + bay(x, y) * 0.9 - 0.2), 0, 4);
          const course = Math.floor((y - y0) / 6), cy = (y - y0) % 6, ju = (th / Math.PI * 14 + (course % 2) * 0.5);
          if (cy === 0) k = Math.max(0, k - 1); else if (Math.abs(ju - Math.round(ju)) < 0.06 / Math.max(0.25, Math.cos(th))) k = Math.max(0, k - 1);
          let c = S[k]; if (n < -0.93) c = mix(c, bd.cl[3], 0.5);
          b.p(x, y, c);
        }
        const ly = Math.min(149, y1 - 1); // 收分簷口
        for (let x = CX - r - 4; x <= CX + r + 4; x++) { const n = (x - CX) / (r + 4); b.p(x, ly - 2, n < 0.3 ? lit : S[3]); b.p(x, ly - 1, n < -0.2 ? S[3] : S[2]); b.p(x, ly, S[1]); b.p(x, ly + 1, S[0]); }
        /* 符文窗 */
        for (let a = -0.75; a <= 0.76; a += 0.5) {
          const wx = Math.round(CX + r * Math.sin(a)), ww = Math.max(1, Math.round(3 * Math.cos(a))), wy = Math.round((Math.max(0, y0) + y1) / 2) - 4;
          if (wy < 4) continue;
          b.r(wx - ww - 1, wy - 2, ww * 2 + 3, 12, S[0]); b.r(wx - ww, wy, ww * 2 + 1, 9, mix(bd.glyph, P.out, 0.25)); b.r(wx - ww, wy - 1, ww * 2 + 1, 1, mix(bd.glyph, P.out, 0.25));
          b.r(wx - Math.max(0, ww - 1), wy + 1, Math.max(1, ww * 2 - 1), 6, bd.glyph); b.p(wx, wy + 2, P.white);
          glows.push({ x: wx, y: wy + 4, col: HEX(bd.glyph), r: 9 });
        }
        /* 符文環帶 */
        const ry = y1 - 10; if (ry > 6 && si > 0) for (let x = CX - r + 3; x <= CX + r - 3; x++) { const th = Math.asin((x - CX) / r), g = Math.floor((th + 2) * 9); if (hash2(g, si, 4) < 0.6 && ((x + g) % 3 !== 0)) { b.p(x, ry, bd.glyph); if (hash2(x, si, 5) < 0.4) b.p(x, ry - 1, mix(bd.glyph, P.white, 0.4)); } }
      });
      helix(true);
      /* 塔基拱門（符文門） */
      for (let y = 126; y < 152; y++) for (let x = CX - 12; x <= CX + 12; x++) { const ax = x - CX; if (y < 132 && ax * ax / 144 + (y - 132) * (y - 132) / 36 > 1) continue; b.p(x, y, Math.abs(ax) > 9 ? S[3] : mix(bd.glyph, P.out, 0.55 - (y - 126) / 80)); }
      b.r(CX - 1, 134, 3, 8, bd.glyph); b.r(CX - 4, 137, 9, 1, bd.glyph);
      glows.push({ x: CX, y: 136, col: HEX(bd.glyph), r: 16 });
      /* 浮空平台＋飄浮石階 */
      const plats = [[170, 102, 30], [318, 74, 18], [660, 66, 22], [800, 106, 36], [915, 44, 14], [40, 58, 16]];
      plats.forEach(([X, Y, hw], pi) => {
        const ry = Math.max(2, Math.round(hw * 0.2)), hzP = clamp((Y - 40) / 160, 0, 0.3);
        for (let x = X - hw; x <= X + hw; x++) {
          const t = (x - X) / hw, d = Math.round(hw * 0.95 * Math.pow(Math.max(0, 1 - t * t), 0.7) + hash2(x, pi, 6) * 4 - 1), ty = Math.round(Y - ry * Math.sqrt(Math.max(0, 1 - t * t)));
          for (let y = ty; y <= Y; y++) b.p(x, y, mix(y === ty ? lit : (x + y) % 7 === 0 ? S[2] : S[3], sky(Y), hzP));
          for (let y = Y + 1; y <= Y + 3; y++) b.p(x, y, mix(t < -0.4 ? S[3] : S[2], sky(Y), hzP));
          for (let y = Y + 4; y < Y + 4 + d; y++) { const k = (y - Y) / (d + 4); b.p(x, y, mix(k < 0.35 ? S[1] : S[0], sky(y), hzP + k * 0.25)); }
        }
        const tipY = Y + Math.round(hw * 0.95) + 2;
        spike(b, X, tipY + 6, 8, 2, 0, [mix(bd.glyph, P.out, 0.5), bd.glyph, mix(bd.glyph, P.white, 0.5), P.white]);
        glows.push({ x: X, y: tipY + 2, col: HEX(bd.glyph), r: 8 });
        /* 平台上的遺跡：殘柱、方尖碑 */
        for (let i = 0; i < Math.max(1, Math.round(hw / 12)); i++) {
          const cx = X - hw + 6 + Math.floor(R() * (hw * 2 - 12)), h = 6 + Math.floor(R() * (hw * 0.6));
          if (R() < 0.5) { b.r(cx, Y - h, 4, h, mix(S[3], sky(Y), hzP)); b.r(cx, Y - h, 1, h, mix(lit, sky(Y), hzP)); b.r(cx + 3, Y - h, 1, h, mix(S[1], sky(Y), hzP)); b.r(cx - 1, Y - h - 1, 6, 1, mix(lit, sky(Y), hzP)); }
          else { b.poly([[cx, Y], [cx + 5, Y], [cx + 4, Y - h], [cx + 2, Y - h - 3], [cx + 1, Y - h]], mix(S[2], sky(Y), hzP)); b.r(cx + 2, Y - h + 3, 1, 3, bd.glyph); glows.push({ x: cx + 2, y: Y - h + 4, col: HEX(bd.glyph), r: 6 }); }
        }
      });
      const stairs = [[200, 96, 1, 9], [690, 60, -1, 8], [340, 70, 1, 7], [770, 100, -1, 7]];
      stairs.forEach(([x, y, dir, n]) => { for (let i = 0; i < n; i++) { const sx = x + dir * i * 7, sy = y - i * 4 - Math.round(Math.sin(i) * 1); b.r(sx, sy, 6, 1, lit); b.r(sx, sy + 1, 6, 2, S[2]); b.r(sx + 1, sy + 3, 4, 1, S[0]); } });
      /* 下方被雲海吞沒：越低越霧 */
      b.fx(0, 96, W, 60, (c, x, y) => mix(c, bd.cl[2], dq((y - 96) / 60, x, y, 4) * 0.45));
      const cv = b.canvas(); cv.glows = glows; cv.lamps = []; return cv;
    };
  }
  function towerGround(bd) {
    return function (W, H) {
      const b = new Buf(W, H), top = 140, front = 252;
      const S = STN.map(c => mix(c, bd.cl[1], 0.18)), lit = mix(S[3], bd.cl[3], 0.3), G = bd.glyph;
      rows(top, front).forEach(r => {
        const off = (r.k % 2) * 20, t = (r.y - top) / (front - top);
        for (let y = r.y; y < r.y + r.h; y++) for (let x = 0; x < W; x++) {
          const u = uOf(x, y) + off, u2 = uOf(x + 1, y) + off, tile = Math.floor(u / 40), seam = Math.floor(u2 / 40) !== tile;
          const tn = hash2(tile, r.k, 11);
          let c = tn < 0.3 ? S[2] : tn < 0.85 ? mix(S[2], S[3], 0.45) : S[3];
          c = mix(c, S[1], t * 0.35);
          if (y === r.y) c = mix(c, lit, 0.55);
          else if (y === r.y + r.h - 1) c = mix(c, S[0], 0.35);
          if (seam) c = S[0];
          const n = fbm(x, y * 2, 21); if (n < 0.3) c = mix(c, S[1], 0.3);
          b.p(x, y, c);
        }
      });
      /* 裂紋與青苔般的晶屑 */
      const R = RNG(7700 + TB.indexOf(bd));
      for (let i = 0; i < 70; i++) { let x = Math.floor(R() * W), y = top + 6 + Math.floor(R() * (front - top - 10)); for (let k = 0; k < 6 + R() * 10; k++) { b.p(x, y, S[0]); x += R() < 0.5 ? 1 : 2; y += R() < 0.5 ? 0 : (R() < 0.5 ? 1 : -1); if (y >= front - 2 || y <= top) break; } }
      for (let i = 0; i < 160; i++) { const x = Math.floor(R() * W), y = top + 3 + Math.floor(R() * (front - top - 5)); b.p(x, y, R() < 0.5 ? mix(G, S[2], 0.4) : lit); }
      /* 中央符文法陣：凹槽 + 發光線 + 刻印字元 + 繪製泛光 */
      const CX = 480, CY = 198, rings = [[174, 1.5], [154, 1.2], [108, 1.2], [60, 1], [20, 1]], groove = S[0];
      b.glow(CX, CY, 200, 62, G, 0.35, 'mix');
      rings.forEach(([rx, th]) => { b.ring(CX, CY, rx + 1, rx * 0.3 + 1, th + 1, groove); b.ring(CX, CY, rx, rx * 0.3, th, G); });
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + Math.PI / 8; for (let q = 0.36; q < 0.62; q += 0.004) { const x = Math.round(CX + Math.cos(a) * q * 174), y = Math.round(CY + Math.sin(a) * q * 174 * 0.3); b.p(x, y, G); } }
      const dia = [[CX - 104, CY], [CX, CY - 31], [CX + 104, CY], [CX, CY + 31]];
      for (let i = 0; i < 4; i++) b.l(dia[i][0], dia[i][1], dia[(i + 1) % 4][0], dia[(i + 1) % 4][1], G);
      const GLY = [[1, 0, 1, 1, 1, 1, 1, 0, 1], [0, 1, 0, 1, 1, 1, 0, 1, 0], [1, 1, 1, 0, 0, 1, 1, 1, 1], [1, 0, 0, 1, 1, 0, 1, 1, 1], [0, 1, 1, 1, 0, 1, 1, 1, 0], [1, 1, 0, 0, 1, 0, 0, 1, 1]];
      for (let k = 0; k < 28; k++) {
        const a = k / 28 * Math.PI * 2, gx = Math.round(CX + Math.cos(a) * 164), gy = Math.round(CY + Math.sin(a) * 164 * 0.3), g = GLY[k % GLY.length], sy = gy > CY ? 1 : 0;
        for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) if (g[j * 3 + i]) { b.p(gx - 1 + i, gy - 1 + j, G); if (sy) b.p(gx - 1 + i, gy + j, G); }
      }
      b.e(CX, CY, 6, 2, P.white); b.e(CX, CY, 3, 1, mix(G, P.white, 0.6));
      b.glow(CX, CY, 40, 12, P.white, 0.4, 'add');
      /* 後緣：符文界石 */
      for (let x = 40; x < W; x += 120) { b.r(x - 2, 131, 5, 10, S[3]); b.r(x - 2, 131, 1, 10, lit); b.r(x + 2, 131, 1, 10, S[1]); b.r(x - 3, 130, 7, 1, lit); b.r(x, 134, 1, 4, G); b.p(x, 133, mix(G, P.white, 0.5)); b.glow(x, 136, 8, 6, G, 0.6, 'mix'); }
      horizonLip(b, top, mix(bd.cl[3], S[3], 0.3));
      /* 前緣：石台側面 + 底部碎岩（露出雲海） */
      for (let x = 0; x < W; x++) {
        const jag = Math.round(3 + 4 * fbm(x, 3, 8));
        for (let y = front; y < front + 6; y++) b.p(x, y, y === front ? lit : y === front + 2 && (x % 9 < 6) && (x % 9 > 1) ? mix(G, S[1], 0.5) : S[1]);
        for (let y = front + 6; y < Math.min(H, front + 6 + jag + Math.round(6 * vnoise(x, 1, 16, 4))); y++) b.p(x, y, S[0]);
      }
      frontDarken(b, 200, 0.14, mix(P.out, bd.sky[1], 0.4));
      return b.canvas();
    };
  }
  function towerFg(bd) {
    return function (W, H) {
      const b = new Buf(W, H), R = RNG(8800 + TB.indexOf(bd)), glows = [], CL = bd.cl.map(c => mix(c, P.out, 0.3));
      const cloud = (X, Y, rx, ry, al) => {
        const parts = []; for (let i = 0; i < 7; i++) parts.push([X + (R() - 0.5) * rx * 1.6, Y + (R() - 0.3) * ry * 0.8, rx * (0.35 + R() * 0.35), ry * (0.5 + R() * 0.4)]);
        const tmp = new Buf(W, H);
        parts.forEach(([x, y, a, c]) => tmp.e(x, y, a, c, -1, 1, (px, py, dx, dy) => dy < -0.55 ? CL[3] : dy < -0.1 ? CL[2] : dy < 0.45 ? CL[1] : CL[0]));
        for (let i = 0; i < tmp.c.length; i++) if (tmp.a[i]) { const x = i % W, y = (i / W) | 0; b.p(x, y, tmp.c[i], al); }
      };
      [[90, 268, 70, 22], [400, 272, 44, 14], [690, 266, 66, 20], [930, 270, 50, 16]].forEach(([x, y, rx, ry]) => cloud(x, y, rx, ry, 0.82));
      [[210, -4, 70, 12], [760, -2, 90, 14]].forEach(([x, y, rx, ry]) => cloud(x, y, rx, ry, 0.6));
      /* 漂浮晶石 */
      const crys = [[250, 44, 8], [702, 30, 7], [36, 78, 6], [522, 16, 5], [870, 66, 9], [150, 230, 6], [590, 236, 5]];
      crys.forEach(([X, Y, s]) => {
        const cd = [mix(bd.glyph, P.out, 0.72), mix(bd.glyph, P.out, 0.45), mix(bd.glyph, P.out, 0.12), mix(bd.glyph, P.white, 0.6)];
        const h = s * 2.6;
        b.poly([[X - s - 1, Y], [X, Y - h - 1], [X + s + 1, Y], [X, Y + h * 0.6 + 1]], P.out);
        b.poly([[X - s, Y], [X, Y - h], [X, Y + h * 0.6]], cd[2]);
        b.poly([[X, Y - h], [X + s, Y], [X, Y + h * 0.6]], cd[0]);
        b.poly([[X - s, Y], [X, Y - h * 0.3], [X + s, Y], [X, Y + h * 0.6]], cd[1]);
        b.l(X, Y - h + 2, X, Y + h * 0.5 - 1, cd[3]); b.p(X - Math.round(s / 2), Y - 2, P.white);
        b.p(X + s + 4, Y - Math.round(s / 2), cd[3]); b.p(X - s - 3, Y + Math.round(s / 2), cd[2]);
        glows.push({ x: X, y: Y - Math.round(h * 0.2), col: HEX(bd.glyph), r: Math.round(s * 2.6) });
      });
      const c = b.canvas(); c.glows = glows; return c;
    };
  }

  /* ================= 3. 晶石礦坑 crystal_mine ================= */
  const MK = [0x0e0b18, 0x161226, 0x1f1a33, 0x2b2640, 0x3d3756];
  const CRY = { tq: [P.tq0, P.tq1, P.tq2, P.wa3], pu: [P.pu0, P.pu1, P.pu2, 0xf0d0ff], pk: [P.wn1, 0xd0507a, 0xff8fc0, 0xffe0f0], gd: [P.gd0, P.gd1, P.gd2, P.gd3] };
  function mineFar(W, H) {
    const b = new Buf(W, H), R = RNG(9100), falls = [];
    b.vg(0, 0, W, H, [MK[0], MK[1], MK[2], 0x221c38, 0x2a2240]);
    /* 岩壁：層理 + 雜訊塊 */
    b.fx(0, 0, W, H, (c, x, y) => {
      const n = fbm(x, y * 1.6, 61), strata = Math.sin(y * 0.55 + pw(x, 3, [3, 7]) * 6 + n * 4);
      let k = n * 0.9 + (strata > 0.75 ? 0.12 : strata < -0.85 ? -0.1 : 0);
      return mix(c, k > 0.58 ? 0x3a3050 : k < 0.34 ? 0x0c0a14 : c, dq(Math.abs(k - 0.46) * 2.2, x, y, 3) * 0.6);
    });
    /* 深處洞口 */
    [[300, 70, 46, 34], [760, 58, 36, 30]].forEach(([X, Y, rx, ry]) => { b.e(X, Y, rx, ry, -1, 1, (x, y, dx, dy, q) => mix(0x08060e, 0x241c38, dq(q, x, y, 4))); b.glow(X, Y + ry * 0.4, rx * 0.7, ry * 0.5, 0x3a6a8a, 0.35, 'add'); });
    /* 地下瀑布 */
    const FX = 640;
    for (let y = 24; y < 150; y++) for (let i = -3; i <= 3; i++) b.p(FX + i, y, Math.abs(i) === 3 ? 0x1e4a6a : (i + y) % 5 === 0 ? 0x6ab8d8 : 0x2a6a8a);
    b.e(FX, 150, 16, 4, 0x2a6a8a); b.glow(FX, 140, 26, 20, P.tq2, 0.3, 'add');
    falls.push({ x: FX - 2, y0: 26, y1: 148, w: 5 });
    /* 遠方晶簇：發光 */
    const cs = [[90, 132, 'tq', 22], [210, 60, 'pu', 14], [420, 126, 'tq', 18], [520, 40, 'pk', 12], [560, 138, 'pu', 26], [860, 120, 'tq', 24], [930, 46, 'pu', 14], [350, 100, 'gd', 10], [720, 104, 'pk', 14]];
    cs.forEach(([X, Y, k, s]) => {
      const cols = CRY[k].map(c => mix(c, MK[2], 0.32));
      b.glow(X, Y - s * 0.4, s * 3.2, s * 2.2, CRY[k][2], 0.32, 'add');
      cluster(b, X, Y, s, cols, R, 5);
    });
    /* 洞頂鐘乳石 */
    for (let x = 0; x < W; x++) { const L = Math.round(10 + 14 * puff(x, 4, [23, 41, 67], [0.6, 0.5, 0.4]) + 8 * fbm(x, 0, 12)); for (let y = 0; y < L; y++) b.p(x, y, y > L - 2 ? MK[3] : MK[0]); }
    for (let i = 0; i < 40; i++) { const x = Math.floor(R() * W), L = 8 + Math.floor(R() * 26); for (let y = 0; y < L; y++) { const w = Math.max(0, Math.round((1 - y / L) * 3)); b.r(x - w, 10 + y, w * 2 + 1, 1, y > L * 0.7 ? MK[3] : MK[1]); } }
    /* 晶光點 */
    for (let i = 0; i < 160; i++) { const x = Math.floor(R() * W), y = 20 + Math.floor(R() * 130), c = [P.tq2, P.pu2, P.wa3, P.gd3][Math.floor(R() * 4)]; b.p(x, y, mix(c, MK[2], 0.35)); }
    const cv = b.canvas(); cv.falls = falls; return cv;
  }
  function mineMid(W, H) {
    const b = new Buf(W, H), R = RNG(9200), glows = [], lamps = [];
    const ROCK = [0x1a1528, 0x272035, 0x3a2f45, 0x544358], WARM = 0xffb060;
    /* 兩側岩壁與岩架（含晶脈） */
    for (let x = 0; x < W; x++) {
      const wall = 44 + Math.round(70 * Math.pow(Math.abs(Math.sin(Math.PI * x / W * 2 + 0.6)), 3)), ledge = 150 - Math.round(16 + 12 * pw(x, 5, [3, 8]));
      for (let y = ledge; y < H; y++) { const n = fbm(x, y * 1.4, 17); b.p(x, y, y === ledge ? ROCK[3] : n > 0.55 ? ROCK[2] : n < 0.35 ? ROCK[0] : ROCK[1]); }
      if (wall > 70) for (let y = 0; y < 150 - wall; y++) { const n = fbm(x, y * 1.2, 23); b.p(x, y, n > 0.56 ? ROCK[2] : ROCK[1]); }
    }
    for (let i = 0; i < 26; i++) { let x = Math.floor(R() * W), y = 100 + Math.floor(R() * 44); const k = ['tq', 'pu', 'tq', 'gd'][i % 4]; for (let s = 0; s < 18; s++) { if (b.g(x, y) >= 0) { b.p(x, y, CRY[k][2]); if (s % 4 === 0) b.p(x, y - 1, CRY[k][3]); } x += 1; y += R() < 0.5 ? 0 : (R() < 0.5 ? 1 : -1); } }
    /* 木造鷹架：立柱、斜撐、平台、梯子 */
    const scaf = [[60, 180], [560, 690], [820, 900]];
    scaf.forEach(([x0, x1]) => {
      for (let x = x0; x <= x1; x += 30) { beamV(b, x, 70, 150, 4); }
      [72, 104].forEach(py => { beamH(b, x0 - 4, x1 + 8, py, 4); for (let x = x0; x < x1; x += 30) { b.l(x + 3, py + 4, x + 29, py + 26, P.wd0); b.l(x + 4, py + 4, x + 30, py + 26, P.wd1); } });
      for (let y = 76; y < 150; y += 5) b.r(x0 + 12, y, 7, 1, P.wd1); b.r(x0 + 12, 76, 1, 74, P.wd0); b.r(x0 + 18, 76, 1, 74, P.wd0);
      /* 平台上的箱子、木桶 */
      b.r(x0 + 36, 64, 9, 8, P.wd0); b.r(x0 + 37, 65, 7, 6, P.wd1); b.l(x0 + 37, 65, x0 + 43, 70, P.wd0);
      b.e(x1 - 10, 99, 4, 5, -1, 1, (x, y, dx) => dx < -0.4 ? P.wd1 : dx > 0.5 ? P.wd0 : 0x7a4a2c); b.r(x1 - 14, 97, 9, 1, P.st0); b.r(x1 - 14, 101, 9, 1, P.st0);
    });
    /* 礦車軌道棧橋（橫越） */
    const RY = 88;
    for (let x = 0; x < W; x++) { b.p(x, RY, P.st2); b.p(x, RY + 1, P.st1); b.p(x, RY + 2, P.st0); if (x % 6 < 4) b.r(x, RY + 3, 1, 2, x % 6 === 0 ? P.wd1 : P.wd0); b.p(x, RY + 5, P.wd0); }
    for (let x = 0; x < W; x += 40) { if (b.g(x, 120) >= 0 && hash2(x, 1, 1) < 0.3) continue; b.l(x, RY + 6, x + 20, 150, P.wd0); b.l(x + 20, RY + 6, x, 150, P.wd0); b.l(x + 1, RY + 6, x + 21, 150, P.wd1); beamV(b, x, RY + 6, 150, 3); beamV(b, x + 20, RY + 6, 150, 3); }
    /* 礦車：一台載晶石、一台載金礦 */
    [[300, 'tq'], [750, 'gd']].forEach(([X, k]) => {
      cluster(b, X, RY - 8, 9, CRY[k], R, 5);
      b.poly([[X - 12, RY - 11], [X + 12, RY - 11], [X + 10, RY - 2], [X - 10, RY - 2]], P.st0);
      b.r(X - 12, RY - 11, 24, 1, P.st2); b.r(X - 11, RY - 8, 22, 1, P.st1); b.r(X - 10, RY - 5, 20, 1, P.st1);
      [X - 7, X + 7].forEach(wx => { b.e(wx, RY - 1, 2.5, 2.5, P.out); b.p(wx, RY - 1, P.st2); });
      glows.push({ x: X, y: RY - 16, col: k === 'tq' ? '#6ae0c8' : '#ffd23a', r: 12 });
    });
    /* 滑輪與吊繩 */
    [[420, 30], [900, 40]].forEach(([X, Y]) => { b.e(X, Y, 6, 6, P.st0); b.e(X, Y, 4, 4, P.wd1); b.e(X, Y, 1, 1, P.st2); b.l(X - 6, Y, X - 6, 96, 0x8a6a4a); b.l(X + 6, Y, X + 6, 70, 0x8a6a4a); b.r(X + 3, 70, 7, 6, P.wd0); b.r(X + 4, 71, 5, 1, P.wd1); });
    /* 吊燈（暖光）：在冷色晶光中形成冷暖對比 */
    const L = [[96, 60, 82], [250, 0, 64], [400, 0, 58], [560, 60, 84], [640, 0, 46], [860, 60, 86], [10, 0, 50]];
    L.forEach(([X, top, Y]) => {
      b.glow(X, Y + 8, 30, 26, WARM, 0.32, 'add');
      lantern(b, X, Y, top, 0x4a3a30);
      glows.push({ x: X, y: Y, col: '#ffb050', r: 16 }); lamps.push({ x: X, y: Y });
    });
    /* 地面雜物：鎬、木板、石堆 */
    for (let i = 0; i < 14; i++) { const x = Math.floor(R() * W), y = 140 + Math.floor(R() * 8); b.e(x, y, 4 + R() * 4, 2 + R() * 2, -1, 1, (px, py, dx, dy) => dy < -0.3 ? ROCK[3] : ROCK[2]); }
    const cv = b.canvas(); cv.glows = glows; cv.lamps = lamps; return cv;
  }
  function mineGround(W, H) {
    const b = new Buf(W, H), R = RNG(9300), top = 140;
    /* 由後到前：泥土 → 岩石 → 花崗岩 → 晶石基岩（越深越暗越多彩） */
    const L = [
      { y: 140, c: [0x4a3428, 0x5c4232, 0x765640] },
      { y: 168, c: [0x3a3446, 0x4a4458, 0x625a70] },
      { y: 200, c: [0x2e2840, 0x3a3350, 0x4e4664] },
      { y: 234, c: [0x211b31, 0x2b2340, 0x3a3052] }
    ];
    const layerAt = (x, y) => { let k = 0; for (let i = 1; i < L.length; i++) if (y >= L[i].y + Math.round(6 * pw(x, i * 2.3, [5, 11, 23]))) k = i; return k; };
    rows(top, H).forEach(r => {
      for (let y = r.y; y < r.y + r.h; y++) for (let x = 0; x < W; x++) {
        const k = layerAt(x, y), cc = L[k].c, n = fbm(x, y * 2.5, 33 + k);
        let c = n > 0.6 ? cc[2] : n < 0.36 ? cc[0] : cc[1];
        if (y === r.y && bay(x, y) < 0.3) c = mix(c, cc[2], 0.5);
        if (k === 0 && hash2(x, y, 7) < 0.035) c = mix(c, 0x9a7a5a, 0.4);
        if (k === 1 && hash2(x, y, 8) < 0.02) c = mix(c, 0x7a7290, 0.6);
        if (k === 2 && hash2(x, y, 9) < 0.016) c = mix(c, [0xc0a0c0, 0x8a8aa8, 0xe8c8d8][Math.floor(hash2(x, y, 10) * 3)], 0.55);
        if (k === 3 && hash2(x, y, 11) < 0.014) c = mix(c, [P.tq2, P.pu2, 0xff8fc0, P.gd2][Math.floor(hash2(x, y, 12) * 4)], 0.7);
        b.p(x, y, c);
        if (k > 0 && layerAt(x, y - 1) !== k) b.p(x, y, mix(c, cc[2], 0.6));
      }
    });
    /* 晶石基岩的晶脈 */
    for (let i = 0; i < 40; i++) { let x = Math.floor(R() * W), y = 236 + Math.floor(R() * 30); const k = ['tq', 'pu', 'pk', 'tq'][i % 4]; for (let s = 0; s < 10 + R() * 18; s++) { b.p(x, y, CRY[k][1]); if (s % 3 === 0) b.p(x, y - 1, CRY[k][2]); x += 1 + (R() < 0.3 ? 1 : 0); y += R() < 0.4 ? (R() < 0.5 ? 1 : -1) : 0; if (y >= H) break; } }
    /* 後方礦車軌道（橫向，枕木越近越粗） */
    const TY = 150;
    for (let x = 0; x < W; x++) { if (x % 7 < 4) { b.r(x, TY - 1, 1, 5, x % 7 === 0 ? P.wd1 : P.wd0); } b.p(x, TY, P.st2); b.p(x, TY + 1, P.st0); b.p(x, TY + 3, P.st2); b.p(x, TY + 4, P.st0); }
    /* 支線軌道：右側斜向前方（透視收斂） */
    for (let y = TY + 5; y < H; y++) {
      const s = (y - VPY) / (TH - VPY), uL = 820, uR = 860, xl = Math.round(VPX + (uL - VPX) * s), xr = Math.round(VPX + (uR - VPX) * s);
      if ((y - TY) % Math.max(3, Math.round(2 + (y - 150) / 18)) === 0) b.r(xl - 2, y, xr - xl + 5, Math.max(1, Math.round((y - 150) / 45)), P.wd0);
      b.p(xl, y, P.st2); b.p(xl + 1, y, P.st0); b.p(xr, y, P.st2); b.p(xr + 1, y, P.st0);
    }
    /* 暖燈光池（後方）與冷晶光（前方） */
    [100, 340, 600, 860].forEach(X => b.glow(X, 150, 70, 18, 0xffb060, 0.28, 'add'));
    [[180, 252], [520, 262], [800, 248]].forEach(([X, Y]) => b.glow(X, Y, 90, 20, P.tq2, 0.18, 'add'));
    /* 散落：礦石閃光、碎石、木板、十字鎬、水窪 */
    for (let i = 0; i < 380; i++) {
      const y = top + 6 + Math.floor(Math.pow(R(), 0.8) * (H - top - 8)), x = Math.floor(R() * W), s = 1 + Math.floor((y - top) / 45), k0 = R(), k = k0 < 0.2 ? k0 * 0.75 : 0.15 + (k0 - 0.2) * 0.75;
      if (k < 0.15) { const c = [P.tq2, P.pu2, P.gd2, P.wa3, 0xff8fc0][Math.floor(R() * 5)]; b.r(x, y, s, s, dark(c, 0.3)); b.p(x, y, c); if (s > 1) b.p(x + 1, y - 1, P.white); }
      else if (k < 0.7) { const c = b.g(x, y); if (c >= 0) { b.r(x, y, s + 2, s, dark(c, 0.3)); b.r(x, y - 1, s + 1, 1, mix(c, 0xb0a0c0, 0.3)); } }
      else if (k < 0.72 && y > 170) { b.r(x, y, 10 + s * 4, s + 1, P.wd0); b.r(x, y, 10 + s * 4, 1, P.wd1); }
      else if (k < 0.735 && y > 180) { b.l(x, y, x + 8 + s * 2, y - 4 - s, P.wd1); b.l(x + 6 + s * 2, y - 8 - s, x + 10 + s * 2, y - 2, P.st1); b.p(x + 6 + s * 2, y - 8 - s, P.st2); }
      else if (k < 0.75 && y > 190) { b.e(x, y, 8 + s * 3, 1 + s, -1, 1, (px, py, dx, dy) => dy < 0 ? mix(P.tq1, 0x1a1628, 0.45) : mix(P.tq2, 0x1a1628, 0.4)); }
    }
    frontDarken(b, 200, 0.1);
    horizonLip(b, top, 0x2a1e24);
    return b.canvas();
  }
  function mineFg(W, H) {
    const b = new Buf(W, H), R = RNG(9400), glows = [], D0 = P.out, D1 = P.ink0;
    /* 頂部支撐木樑 + 斜撐 */
    for (let x = 0; x < W; x++) for (let y = 0; y < 9; y++) b.p(x, y, y === 8 ? D0 : y === 7 ? 0x3a2418 : ((x * 3 + y * 7) % 19 === 0 ? D0 : y < 2 ? 0x2a1a14 : 0x24160f));
    for (let x = 0; x < W; x += 120) { b.r(x, 0, 2, 9, 0x4a2a1c); b.p(x, 4, P.st1); }
    [[230, 1], [750, -1], [480 + 240, 1]].slice(0, 2).forEach(([X, dir]) => { for (let i = 0; i < 34; i++) { const x = X + dir * i, y = 8 + i; b.r(x - 2, y, 6, 2, i % 6 === 0 ? D0 : 0x24160f); b.p(x + (dir > 0 ? 3 : -2), y, 0x3a2418); } });
    /* 掛鏈＋小礦燈 */
    [[170, 34], [610, 26], [880, 44]].forEach(([X, Y]) => { for (let y = 9; y < Y; y += 3) { b.p(X, y, P.ink1); b.p(X, y + 1, P.ink2); } lantern(b, X, Y + 3, Y, null); glows.push({ x: X, y: Y + 3, col: '#ffb050', r: 14 }); });
    /* 鐘乳尖（頂） */
    for (let i = 0; i < 26; i++) { const x = Math.floor(R() * W), L = 6 + Math.floor(R() * 16); for (let y = 0; y < L; y++) { const w = Math.round((1 - y / L) * 2.5); b.r(x - w, 9 + y, w * 2 + 1, 1, D0); } }
    /* 前景晶簇（下緣，暗身亮芯） */
    const cl = [[200, 'tq', 26, 6], [692, 'pu', 22, 5], [950, 'tq', 30, 6], [430, 'pk', 12, 3], [80, 'pu', 16, 4]];
    cl.forEach(([X, k, s, n]) => {
      const cols = [mix(CRY[k][0], D0, 0.55), mix(CRY[k][0], D0, 0.25), mix(CRY[k][1], D0, 0.2), CRY[k][3]];
      for (let x = X - s; x <= X + s; x++) { const t = (x - X) / s, h = Math.round(6 * Math.sqrt(Math.max(0, 1 - t * t))); for (let y = H - h; y < H; y++) b.p(x, y, D1); }
      cluster(b, X, H - 2, s, cols, R, n, D0);
      glows.push({ x: X, y: H - Math.round(s * 0.6), col: HEX(CRY[k][2]), r: Math.round(s * 1.1) });
    });
    /* 下緣碎石 */
    for (let x = 0; x < W; x++) { const h = Math.round(2 + 3 * puff(x, 2, [41, 77], [0.7, 0.5])); for (let y = H - h; y < H; y++) b.p(x, y, D0); }
    const c = b.canvas(); c.glows = glows; return c;
  }

  /* ================= 4. 試煉秘庫 treasure_vault（5 變體） ================= */
  const VW = [0x1c1216, 0x2c1c1c, 0x402a24, 0x5a3c2e, 0x7a5440, 0xa07656];
  const VARS = {
    gold: { key: 'treasure_vault', name: '試煉秘庫・黃金寶庫', glyph: P.gd2, fly: ['#fff09a', '#f0b42e'], rays: [255, 210, 120] },
    exp: { key: 'treasure_vault_exp', name: '試煉秘庫・修煉道場', glyph: P.jd2, fly: ['#6ad09a', '#fff09a'], rays: [220, 255, 200] },
    gear: { key: 'treasure_vault_gear', name: '試煉秘庫・兵器庫', glyph: P.fi1, fly: ['#ff7a1e', '#ffd23a'], rays: [255, 180, 110] },
    scroll: { key: 'treasure_vault_scroll', name: '試煉秘庫・古卷書庫', glyph: P.wa2, fly: ['#fff6c0', '#b8f4ff'], rays: [220, 230, 255] },
    star: { key: 'treasure_vault_star', name: '試煉秘庫・星辰神殿', glyph: P.pu2, fly: ['#b06ae0', '#b8f4ff'], rays: [210, 180, 255] }
  };
  let vaultFarCache = null;
  function vaultFar(W, H) {
    if (vaultFarCache) return vaultFarCache;
    const b = new Buf(W, H), R = RNG(9900);
    b.vg(0, 0, W, H, [VW[0], VW[1], VW[2], VW[2]]);
    /* 背牆石塊 */
    for (let y = 30; y < 152; y++) { const course = Math.floor(y / 8), cy = y % 8; for (let x = 0; x < W; x++) { const off = course % 2 ? 12 : 0, bx = ((x + off) % 24 + 24) % 24, n = hash2(Math.floor((x + off) / 24), course, 3); b.p(x, y, cy === 7 || bx === 0 ? VW[1] : cy === 0 ? VW[4] : n < 0.4 ? VW[2] : VW[3]); } }
    /* 拱頂：每 240px 一跨，肋拱 */
    for (let bay0 = 0; bay0 < W; bay0 += 240) {
      const cx = bay0, rx = 120, ry = 40, cyA = 46;
      for (let x = cx - rx; x <= cx + rx; x++) {
        const t = (x - cx) / rx, ay = Math.round(cyA - ry * Math.sqrt(Math.max(0, 1 - t * t)));
        for (let y = 0; y < ay; y++) b.p(x, y, mix(VW[0], VW[1], dq(y / 46, x, y, 3)));
        for (let j = 0; j < 5; j++) b.p(x, ay + j, j === 4 ? VW[5] : j === 3 ? VW[4] : j === 0 ? VW[1] : VW[3]);
        b.p(x, ay + 5, VW[1]);
      }
      for (let k = -3; k <= 3; k++) { if (!k) continue; b.l(cx, 2, cx + k * 34, 30, VW[2]); }
      b.e(cx, 4, 4, 3, P.gd1); b.p(cx, 3, P.gd3);
    }
    /* 壁柱 */
    for (let px = 120; px < W + 120; px += 240) {
      for (let y = 40; y < 152; y++) for (let i = -11; i <= 11; i++) { const n = i / 11, k = clamp(Math.floor((0.65 - 0.55 * n) * 4 + bay(px + i, y) * 0.8 - 0.2), 0, 3); b.p(px + i, y, [VW[2], VW[3], VW[4], VW[5]][k]); }
      for (let i = -14; i <= 14; i++) { b.p(px + i, 40, P.gd2); b.p(px + i, 41, P.gd1); b.p(px + i, 42, P.gd0); b.p(px + i, 146, P.gd1); b.p(px + i, 147, VW[1]); }
      /* 壁燈：火焰 + 繪製光暈 */
      b.glow(px, 78, 60, 44, 0xffa050, 0.42, 'add');
      b.r(px - 3, 82, 7, 3, P.gd1); b.r(px - 1, 85, 3, 4, P.gd0); flame(b, px, 82, 1.4);
    }
    /* 側跨：高拱壁龕＋寶瓶 */
    [240, 720].forEach(cx => {
      for (let y = 56; y < 146; y++) for (let x = cx - 34; x <= cx + 34; x++) { const ax = x - cx; if (y < 90 && ax * ax / 1156 + (y - 90) * (y - 90) / 1156 > 1) continue; b.p(x, y, Math.abs(ax) > 31 || (y < 90 && ax * ax / 961 + (y - 90) * (y - 90) / 961 > 1) ? VW[5] : mix(VW[0], VW[1], (y - 56) / 120)); }
      b.e(cx, 128, 10, 13, -1, 1, (x, y, dx, dy) => dx < -0.4 ? P.gd2 : dx > 0.5 ? P.gd0 : P.gd1); b.r(cx - 4, 113, 9, 3, P.gd1); b.r(cx - 6, 141, 13, 4, VW[4]);
      b.glow(cx - 3, 124, 8, 8, P.gd3, 0.5, 'add');
      for (let y = 60; y < 108; y++) for (let i = -10; i <= 10; i++) { if (y > 100 && Math.abs(i) < y - 100) continue; b.p(cx + i, y, i === -10 ? P.wn2 : i === 10 ? P.wn0 : (y === 62 || y === 96) ? P.gd2 : P.wn1); }
      b.e(cx, 78, 4, 4, P.gd2); b.e(cx, 78, 2, 2, P.wn0);
    });
    /* 中央巨門 */
    const DX = 480;
    for (let y = 44; y < 146; y++) for (let x = DX - 62; x <= DX + 62; x++) {
      const ax = x - DX, outer = y >= 104 ? Math.abs(ax) <= 62 : ax * ax + (y - 104) * (y - 104) <= 62 * 62, inner = y >= 104 ? Math.abs(ax) <= 52 : ax * ax + (y - 104) * (y - 104) <= 52 * 52;
      if (!outer) continue;
      if (!inner) { const rr = Math.sqrt(ax * ax + Math.pow(Math.min(0, y - 104), 2)); b.p(x, y, rr > 60 ? P.gd0 : rr > 58.5 ? P.gd2 : rr < 53.5 ? P.gd1 : ((Math.atan2(y - 104, ax) * 12 | 0) % 2 ? VW[4] : VW[5])); continue; }
      const leaf = ax < 0 ? -1 : 1, lx = Math.abs(ax), py = (y - 56) % 18, pxx = (lx - 4) % 16;
      let c = 0x3a2014;
      if (lx > 4 && lx < 50 && py > 2 && pxx > 1 && pxx < 14) c = py === 3 || pxx === 2 ? 0x6a3c22 : py === 17 || pxx === 13 ? 0x24120c : 0x4a2a18;
      if ((y - 56) % 18 === 0) c = P.st0; if ((y - 56) % 18 === 1) c = P.st1;
      if ((y - 56) % 18 === 1 && lx % 8 === 4) c = P.st2;
      if (lx <= 1) c = 0x1a0e08;
      b.p(x, y, c);
    }
    /* 門縫透出的光 + 封印紋章 */
    for (let y = 60; y < 146; y++) { b.p(DX, y, P.gd3); b.p(DX - 1, y, P.gd2); }
    b.glow(DX, 104, 26, 50, P.gd2, 0.55, 'add');
    b.e(DX, 98, 17, 17, -1, 1, (x, y, dx, dy, q) => { const a = Math.atan2(dy, dx), teeth = Math.cos(a * 12) > 0.3; return q > 0.8 ? (teeth ? P.gd2 : -1) : q > 0.62 ? P.gd1 : q > 0.5 ? P.gd3 : q > 0.15 ? (dx + dy < 0 ? P.gd2 : P.gd1) : P.out; });
    b.r(DX - 1, 99, 3, 5, P.out); b.p(DX, 104, P.out);
    b.glow(DX, 98, 30, 30, P.gd3, 0.35, 'add');
    /* 門前階梯 */
    for (let s = 0; s < 3; s++) { const y = 146 + s * 2, w = 70 + s * 10; b.r(DX - w, y, w * 2 + 1, 1, VW[5]); b.r(DX - w, y + 1, w * 2 + 1, 1, VW[3]); }
    /* 高窗斜光 */
    b.fx(0, 0, W, 150, (c, x, y) => { const u = ((x - y * 0.55) % 240 + 240) % 240; const d = Math.abs(u - 60) / 14; return d < 1 ? addc(c, 0xffc070, dq((1 - d) * 0.55 * (1 - y / 170), x, y, 4) * 0.35) : c; });
    for (let i = 0; i < 120; i++) { const x = Math.floor(R() * W), y = 10 + Math.floor(R() * 130); b.p(x, y, mix(P.gd3, b.g(x, y) < 0 ? 0 : b.g(x, y), 0.4)); }
    vaultFarCache = b.canvas();
    return vaultFarCache;
  }
  function pile(b, X, Y, rx, ry, R) {   // 金幣堆
    b.e(X, Y, rx, ry, -1, 1, (x, y, dx, dy) => {
      if (dy > 0.2) return -1;
      const n = hash2(x, y, 51); let c = dx + dy * 1.2 < -0.5 ? P.gd2 : dx > 0.45 || dy > 0 ? P.gd0 : P.gd1;
      if (n < 0.22 && y % 2 === 0) c = dx + dy < 0 ? P.gd3 : P.gd2; if (n > 0.97) c = P.white;
      return c;
    });
    for (let i = 0; i < rx * 0.8; i++) { const x = Math.round(X + (R() - 0.5) * rx * 2.6), y = Math.round(Y + ry * 0.2 + R() * 3); b.r(x, y, 2, 1, P.gd2); b.p(x, y + 1, P.gd0); }
    if (R() < 0.7) { const gx = Math.round(X + (R() - 0.5) * rx), gy = Math.round(Y - ry * 0.6); b.r(gx, gy, 2, 2, [P.ver2, P.tq2, P.pu2, P.jd2][Math.floor(R() * 4)]); b.p(gx, gy, P.white); }
  }
  function chest(b, X, Y, w, h, open, D) {
    const wood = D ? [D, D, mix(D, P.wd0, 0.3)] : [P.wd0, 0x74462a, P.wd1], gold = D ? [P.gd0, P.gd1] : [P.gd1, P.gd2];
    b.r(X, Y - h, w, h, wood[1]); b.r(X, Y - h, w, 1, wood[2]); b.r(X, Y - 1, w, 1, wood[0]);
    b.r(X + 2, Y - h, 2, h, gold[0]); b.r(X + w - 4, Y - h, 2, h, gold[0]); b.r(X + (w >> 1) - 1, Y - h + 1, 3, 3, gold[1]);
    if (open) { b.r(X, Y - h - Math.round(h * 0.8), w, Math.round(h * 0.8), wood[0]); b.r(X, Y - h - Math.round(h * 0.8), w, 1, gold[1]); b.r(X + 1, Y - h - 2, w - 2, 3, P.gd2); b.r(X + 2, Y - h - 3, w - 4, 1, P.gd3); b.p(X + 3, Y - h - 4, P.white); }
    else { b.r(X - 1, Y - h - 4, w + 2, 4, wood[1]); b.r(X - 1, Y - h - 4, w + 2, 1, wood[2]); b.r(X + 2, Y - h - 4, 2, 4, gold[0]); b.r(X + w - 4, Y - h - 4, 2, 4, gold[0]); }
  }
  function dummy(b, X, Y) {  // 木人樁
    b.r(X - 1, Y - 30, 3, 30, P.wd0); b.r(X - 1, Y - 30, 1, 30, P.wd1);
    b.r(X - 8, Y - 22, 17, 2, P.wd1); b.r(X - 8, Y - 21, 17, 1, P.wd0);
    b.e(X, Y - 15, 5, 7, -1, 1, (x, y, dx) => dx < -0.4 ? P.ln2 : dx > 0.4 ? P.ln0 : P.ln1); b.r(X - 5, Y - 18, 11, 1, P.wd0); b.r(X - 5, Y - 12, 11, 1, P.wd0);
    b.e(X, Y - 30, 4, 4, -1, 1, (x, y, dx, dy) => dx < -0.3 ? P.ln2 : P.ln1); b.e(X, Y - 30, 2, 2, P.ver1); b.p(X, Y - 30, P.ln2);
    b.r(X - 5, Y - 1, 11, 2, P.wd0); b.r(X - 5, Y - 1, 11, 1, P.wd1);
  }
  function target(b, X, Y, r) { b.l(X - r + 2, Y + r + 6, X, Y, P.wd0); b.l(X + r - 2, Y + r + 6, X, Y, P.wd0); b.e(X, Y, r, r, -1, 1, (x, y, dx, dy, q) => { const k = Math.sqrt(q); return k > 0.85 ? P.ln1 : k > 0.65 ? P.ver1 : k > 0.45 ? P.ln2 : k > 0.22 ? P.ver1 : P.gd2; }); }
  function scrollRack(b, X, Y, w, h) {
    b.r(X, Y - h, w, h, 0x3a2216); b.r(X, Y - h, w, 1, P.wd1);
    for (let y = Y - h + 2; y < Y - 2; y += 6) { b.r(X + 1, y + 5, w - 2, 1, P.wd1); for (let x = X + 2; x < X + w - 3; x += 4) { const c = [P.ln2, P.ln1, 0xf0e0c0][(x + y) % 3]; b.e(x + 1, y + 2, 1.5, 1.5, c); b.p(x + 1, y + 2, P.ln0); if ((x + y) % 5 === 0) b.p(x + 2, y + 4, [P.ver1, P.jd1, P.bl1][(x >> 2) % 3]); } }
  }
  function weaponRack(b, X, Y, n) {
    b.r(X, Y - 26, n * 6 + 4, 2, P.wd1); b.r(X, Y - 8, n * 6 + 4, 2, P.wd1); b.r(X, Y - 26, 2, 26, P.wd0); b.r(X + n * 6 + 2, Y - 26, 2, 26, P.wd0);
    for (let i = 0; i < n; i++) {
      const x = X + 4 + i * 6, k = i % 3;
      if (k === 0) { b.r(x, Y - 34, 1, 26, P.st2); b.r(x + 1, Y - 34, 1, 26, P.st1); b.r(x - 2, Y - 10, 5, 1, P.gd2); b.r(x, Y - 9, 2, 6, P.wd0); }
      else if (k === 1) { b.r(x, Y - 36, 1, 34, P.wd1); b.poly([[x - 2, Y - 36], [x + 3, Y - 36], [x + 0.5, Y - 43]], P.st2); b.p(x, Y - 38, P.white); }
      else { b.r(x, Y - 32, 1, 30, P.wd1); b.e(x + 3, Y - 30, 3, 3, -1, 1, (px, py, dx) => dx > -0.2 ? (dx > 0.6 ? P.st2 : P.st1) : -1); }
    }
  }
  function anvil(b, X, Y) { b.poly([[X - 10, Y - 10], [X + 8, Y - 10], [X + 14, Y - 8], [X + 6, Y - 6], [X + 4, Y - 3], [X + 7, Y], [X - 7, Y], [X - 4, Y - 3], [X - 6, Y - 6], [X - 10, Y - 7]], P.st0); b.r(X - 9, Y - 10, 18, 1, P.st2); b.r(X - 9, Y - 9, 16, 1, P.st1); }
  function forge(b, X, Y, glows) {
    b.r(X - 18, Y - 26, 36, 26, VW[3]); for (let y = Y - 26; y < Y; y += 5) for (let x = X - 18 + ((y / 5) % 2) * 4; x < X + 18; x += 8) b.r(x, y, 1, 5, VW[1]); b.r(X - 18, Y - 26, 36, 1, VW[5]);
    b.r(X - 8, Y - 70, 16, 44, VW[2]); b.r(X - 8, Y - 70, 2, 44, VW[4]); b.r(X - 10, Y - 72, 20, 3, VW[4]);
    b.e(X, Y - 10, 10, 9, -1, 1, (x, y, dx, dy, q) => dy > 0.5 ? -1 : q < 0.25 ? P.fi3 : q < 0.5 ? P.fi2 : q < 0.8 ? P.fi1 : P.ver1);
    b.glow(X, Y - 8, 40, 26, P.fi1, 0.5, 'add');
    glows.push({ x: X, y: Y - 10, col: '#ff8a30', r: 20 });
  }
  function shelf(b, X, Y, w, h) { b.r(X, Y - h, w, h, 0x2a1810); b.r(X, Y - h, w, 2, P.wd1); for (let y = Y - h + 3; y < Y - 2; y += 9) { b.r(X + 1, y + 7, w - 2, 1, P.wd1); for (let x = X + 2; x < X + w - 2; x += 2) { const hh = 5 + ((x * 7 + y) % 3), c = [P.ver1, P.jd1, P.bl1, P.wn1, P.gd1, P.pu1, P.tq1][(x * 3 + y) % 7]; b.r(x, y + 7 - hh, 2, hh, c); b.p(x, y + 7 - hh, lite(c, 0.3)); } } }
  function armillary(b, X, Y, glows) {
    b.r(X - 6, Y - 14, 13, 14, VW[4]); b.r(X - 8, Y - 16, 17, 2, P.gd1); b.r(X - 8, Y - 2, 17, 2, VW[5]);
    const cy = Y - 34; b.glow(X, cy, 26, 26, P.pu2, 0.5, 'add');
    b.ring(X, cy, 16, 16, 1, P.gd2); b.ring(X, cy, 16, 5, 1, P.gd1); b.ring(X, cy, 6, 16, 1, P.gd1);
    b.e(X, cy, 5, 5, -1, 1, (x, y, dx, dy) => dx + dy < -0.4 ? P.white : dx + dy < 0.3 ? 0xd8b8ff : P.pu2);
    glows.push({ x: X, y: cy, col: '#b06ae0', r: 18 });
  }
  function vaultMid(vk) {
    return function (W, H) {
      const b = new Buf(W, H), R = RNG(10100 + Object.keys(VARS).indexOf(vk)), glows = [], V = VARS[vk];
      /* 前方大柱（中景，與背牆錯開視差） */
      [180, 780].forEach(px => {
        for (let y = 0; y < 150; y++) for (let i = -14; i <= 14; i++) { const n = i / 14, k = clamp(Math.floor((0.7 - 0.6 * n) * 5 + bay(px + i, y) * 0.8 - 0.2), 0, 4); b.p(px + i, y, [VW[1], VW[2], VW[3], VW[4], VW[5]][k]); }
        [[30, 4], [124, 3]].forEach(([y, h]) => { for (let i = -17; i <= 17; i++) for (let j = 0; j < h; j++) b.p(px + i, y + j, j === 0 ? P.gd3 : j === h - 1 ? P.gd0 : P.gd1); });
        for (let y = 36; y < 110; y++) for (let i = -9; i <= 9; i++) { if (y > 102 && Math.abs(i) < y - 102) continue; b.p(px + i, y, i === -9 ? P.wn2 : i === 9 ? P.wn0 : (y === 38 || y === 98 || Math.abs(i) === 7) ? P.gd1 : P.wn1); }
        b.e(px, 62, 5, 5, -1, 1, (x, y, dx, dy, q) => q > 0.6 ? P.gd2 : P.gd1); b.r(px - 1, 60, 3, 4, P.wn0);
      });
      /* 後方台座（台階邊金飾） */
      for (let x = 0; x < W; x++) { b.p(x, 133, P.gd2); b.p(x, 134, P.gd1); for (let y = 135; y < 150; y++) b.p(x, y, (y - 135) % 5 === 0 ? VW[4] : VW[2]); }
      /* 火盆 */
      [60, 330, 630, 900].forEach(X => { b.r(X - 4, 126, 9, 2, P.gd1); b.r(X - 3, 128, 7, 2, P.gd0); b.r(X - 1, 130, 3, 4, VW[4]); flame(b, X, 126, 1.4); b.glow(X, 120, 24, 18, P.fi1, 0.35, 'add'); glows.push({ x: X, y: 120, col: '#ffa040', r: 15 }); });
      if (vk === 'gold') {
        [[420, 132, 46, 22], [560, 134, 40, 18], [270, 134, 28, 12], [700, 133, 30, 14], [80, 134, 24, 10], [880, 134, 30, 12], [490, 136, 20, 8]].forEach(([x, y, rx, ry]) => pile(b, x, y, rx, ry, R));
        [[330, 132, 0], [610, 134, 1], [740, 128, 1], [120, 132, 0]].forEach(([x, y, o]) => { chest(b, x, y, 18, 9, o); if (o) { b.glow(x + 9, y - 12, 18, 12, P.gd3, 0.5, 'add'); glows.push({ x: x + 9, y: y - 12, col: '#fff09a', r: 10 }); } });
        [[455, 104], [520, 110], [250, 120]].forEach(([x, y]) => { b.r(x - 2, y, 5, 1, P.gd2); b.r(x - 1, y + 1, 3, 3, P.gd1); b.r(x, y + 4, 1, 3, P.gd1); b.r(x - 2, y + 7, 5, 1, P.gd0); b.p(x - 1, y + 1, P.gd3); });
        [[480, 92], [400, 108]].forEach(([x, y]) => { b.r(x - 4, y, 9, 2, P.gd1); for (let i = -4; i <= 4; i += 2) b.p(x + i, y - 2, P.gd2); b.p(x, y - 1, P.ver2); });
      } else if (vk === 'exp') {
        [250, 300, 650, 700, 880].forEach(x => dummy(b, x, 134));
        [[420, 104, 14], [560, 106, 12]].forEach(([x, y, r]) => target(b, x, y, r));
        scrollRack(b, 70, 132, 40, 40); scrollRack(b, 470, 132, 30, 24); scrollRack(b, 790, 132, 36, 36);
        [[360, 70], [520, 56], [610, 80], [140, 60], [930, 74]].forEach(([x, y]) => { b.r(x - 5, y, 11, 4, P.ln2); b.r(x - 6, y - 1, 2, 6, P.ln1); b.r(x + 5, y - 1, 2, 6, P.ln1); b.r(x - 3, y + 1, 7, 1, P.jd1); b.glow(x, y + 2, 16, 12, P.jd2, 0.5, 'add'); glows.push({ x, y: y + 2, col: '#6ad09a', r: 10 }); });
        for (let x = 20; x < W; x += 160) { b.r(x, 40, 2, 1, P.wd0); for (let y = 41; y < 90; y++) b.r(x - 6, y, 14, 1, y > 84 ? -1 : y === 41 ? P.gd2 : 0xe8dcc0); for (let k = 0; k < 4; k++) b.r(x - 2 + (k % 2) * 3, 48 + k * 9, 3 + (k % 3), 2, P.ink0); b.r(x - 1, 78, 3, 3, P.ver1); }
      } else if (vk === 'gear') {
        weaponRack(b, 230, 134, 7); weaponRack(b, 620, 134, 6); weaponRack(b, 860, 134, 5);
        forge(b, 450, 134, glows); anvil(b, 520, 134); anvil(b, 120, 134);
        [[330, 134], [740, 134]].forEach(([x, y]) => { b.r(x - 1, y - 30, 3, 30, P.wd0); b.e(x, y - 34, 4, 4, -1, 1, (px, py, dx, dy) => dy > 0.4 ? -1 : dx < -0.2 ? P.st2 : P.st1); b.r(x - 6, y - 28, 13, 10, P.st1); b.r(x - 6, y - 28, 13, 1, P.st2); b.r(x - 6, y - 28, 1, 10, P.st2); b.r(x + 6, y - 28, 1, 10, P.st0); b.r(x - 5, y - 19, 11, 2, P.wd0); });
        [[40, 80], [960 - 60, 90], [560, 70]].forEach(([x, y]) => b.e(x, y, 8, 9, -1, 1, (px, py, dx, dy, q) => q > 0.7 ? P.gd1 : q < 0.1 ? P.gd2 : (dx < 0 ? P.ver1 : P.ver0)));
        for (let i = 0; i < 30; i++) { const x = 450 + (R() - 0.5) * 50, y = 80 + R() * 40; b.p(x, y, R() < 0.5 ? P.fi2 : P.fi1); }
        for (let i = 0; i < 6; i++) glows.push({ x: 440 + i * 4, y: 86 + i * 6, col: '#ff7a1e', r: 4 });
      } else if (vk === 'scroll') {
        [60, 130, 270, 340, 620, 690, 830, 900].forEach(x => shelf(b, x - 26, 134, 52, 100));
        [[200, 94], [470, 76], [560, 96], [760, 84]].forEach(([x, y]) => { b.r(x - 2, y, 5, 6, P.out); b.r(x - 1, y + 1, 3, 4, P.fi2); b.p(x, y + 2, P.fi3); b.glow(x, y + 3, 14, 12, P.fi2, 0.5, 'add'); glows.push({ x, y: y + 3, col: '#ffd070', r: 10 }); });
        [[460, 132], [520, 132]].forEach(([x, y]) => { b.r(x - 8, y - 6, 16, 6, P.wn1); b.r(x - 7, y - 10, 14, 4, P.bl1); b.r(x - 9, y - 13, 18, 3, P.jd1); b.r(x - 9, y - 13, 18, 1, P.jd2); });
      } else if (vk === 'star') {
        armillary(b, 480, 134, glows); armillary(b, 280, 134, glows); armillary(b, 690, 134, glows);
        const stars = [[360, 40], [400, 62], [440, 34], [520, 48], [580, 30], [610, 66], [150, 50], [840, 44], [880, 70]];
        for (let i = 0; i + 1 < stars.length; i++) if (i !== 5) b.l(stars[i][0], stars[i][1], stars[i + 1][0], stars[i + 1][1], mix(P.pu2, VW[1], 0.4));
        stars.forEach(([x, y]) => { b.p(x, y, P.white); b.p(x - 1, y, P.pu2); b.p(x + 1, y, P.pu2); b.p(x, y - 1, P.pu2); b.p(x, y + 1, P.pu2); glows.push({ x, y, col: '#d0b0ff', r: 6 }); });
        [[380, 132], [600, 132]].forEach(([x, y]) => cluster(b, x, y, 14, [P.pu0, P.pu1, P.pu2, 0xf0d0ff], R, 4));
      }
      const cv = b.canvas(); cv.glows = glows; cv.lamps = [{ x: 330, y: 0 }, { x: 630, y: 0 }]; return cv;
    };
  }
  function vaultGround(vk) {
    return function (W, H) {
      const b = new Buf(W, H), R = RNG(10200 + Object.keys(VARS).indexOf(vk)), top = 140, V = VARS[vk], G = V.glyph;
      const T1 = [0x4a3634, 0x5e4640, 0x76584c], T2 = [0x34262a, 0x433236, 0x58423e];
      rows(top, H).forEach(r => {
        const tr = Math.floor(r.k / 2);
        for (let y = r.y; y < r.y + r.h; y++) for (let x = 0; x < W; x++) {
          const u = uOf(x, y), u2 = uOf(x + 1, y), tile = Math.floor(u / 48), seam = Math.floor(u2 / 48) !== tile;
          const T = (tile + tr) % 2 ? T1 : T2, n = fbm(x * 1.5, y * 3, 91);
          let c = n > 0.6 ? T[2] : n < 0.35 ? T[0] : T[1];
          if (r.k % 2 === 0 && y === r.y) c = mix(P.gd1, T[1], 0.4);
          else if (r.k % 2 === 0 && y === r.y + 1 && bay(x, y) < 0.5) c = mix(T[1], P.gd0, 0.5);
          if (seam) c = (r.k % 2 === 0 && y <= r.y + 1) ? mix(P.gd2, T[1], 0.2) : mix(P.gd0, T[0], 0.55);
          b.p(x, y, c);
        }
        if (r.k % 2 === 0) for (let x = 0; x < W; x++) { const u = uOf(x, r.y), u2 = uOf(x + 1, r.y); if (Math.floor(u2 / 48) !== Math.floor(u / 48)) { const s = Math.max(1, Math.round(r.h / 3)); b.r(x - s, r.y - 1, s * 2 + 1, 1, P.gd2); b.r(x - s + 1, r.y - 2, s * 2 - 1, 1, P.gd1); b.p(x, r.y - 1, P.gd3); } }
      });
      /* 拋光反射：遠方光源的倒影（縱向光帶） */
      const refl = [[120, 0xffa050], [360, 0xffa050], [480, P.gd3], [600, 0xffa050], [840, 0xffa050]];
      refl.forEach(([X, col]) => b.fx(X - 16, top, 32, 60, (c, x, y) => { const d = Math.abs(x - X) / (6 + (y - top) * 0.15); return d < 1 ? addc(c, col, dq((1 - d) * (1 - (y - top) / 60) * 0.5, x, y, 4) * 0.4) : c; }));
      /* 中央魔法陣（金屬鑲嵌） */
      const CX = 480, CY = 202;
      b.glow(CX, CY, 190, 58, G, 0.2, 'mix');
      [[170, 2], [150, 1], [96, 1], [44, 1]].forEach(([rx, th]) => { b.ring(CX, CY, rx + 1, rx * 0.3 + 1, th + 1, mix(P.gd0, P.out, 0.3)); b.ring(CX, CY, rx, rx * 0.3, th, (x, y) => 0, (x, y, dx, dy) => dy < 0 ? mix(G, P.white, 0.25) : G); });
      for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, r0 = k % 2 ? 0.58 : 0.3, r1 = 0.88; for (let q = r0; q < r1; q += 0.004) b.p(Math.round(CX + Math.cos(a) * q * 170), Math.round(CY + Math.sin(a) * q * 51), G); }
      for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2, x = Math.round(CX + Math.cos(a) * 160), y = Math.round(CY + Math.sin(a) * 48); b.r(x - 1, y - 1, 3, 2 + (y > CY ? 1 : 0), G); b.p(x, y - 1, P.white); }
      b.e(CX, CY, 14, 4, -1, 1, (x, y, dx, dy, q) => q < 0.3 ? P.white : mix(G, P.white, 0.3));
      b.glow(CX, CY, 50, 15, G, 0.45, 'add');
      /* 散落 */
      for (let i = 0; i < (vk === 'gold' ? 340 : 200); i++) {
        /* 戰鬥帶中段（y 165–235）保持乾淨：多數散落物推到後緣與前緣 */
        let y = top + 4 + Math.floor(Math.pow(R(), 0.8) * (H - top - 6)); if (y > 165 && y < 235 && R() < 0.6) y = R() < 0.4 ? top + 4 + Math.floor(R() * 22) : 236 + Math.floor(R() * 30);
        const x = Math.floor(R() * W), s = 1 + Math.floor((y - top) / 50), k = R();
        if (vk === 'gold' && k < 0.6) { b.r(x, y, s + 1, s, P.gd1); b.r(x, y, s + 1, 1, P.gd2); if (R() < 0.15) b.p(x, y, P.white); }
        else if (vk === 'gear' && k < 0.4) { b.r(x, y, s + 2, 1, P.st1); b.p(x, y, P.st2); }
        else if (vk === 'exp' && k < 0.4) { b.r(x, y, s + 2, 1, P.ln1); b.p(x + 1, y + 1, P.ln0); }
        else if (vk === 'scroll' && k < 0.3) { b.r(x, y, s + 3, s + 1, P.ln2); b.r(x, y + s, s + 3, 1, P.ln0); }
        else if (vk === 'star' && k < 0.4) { b.p(x, y, mix(P.pu2, P.white, R())); }
        else if (k < 0.75) { const c = b.g(x, y); if (c >= 0) b.r(x, y, s * 2, 1, mix(c, P.gd3, 0.25)); }
      }
      frontDarken(b, 196, 0.16);
      horizonLip(b, top, VW[0]);
      return b.canvas();
    };
  }
  function vaultFg(vk) {
    return function (W, H) {
      const b = new Buf(W, H), R = RNG(10300 + Object.keys(VARS).indexOf(vk)), glows = [], D0 = P.out, D1 = P.ink0, D2 = P.ink1;
      /* 鐵鏈 */
      const chain = (X, L, end) => {
        for (let y = 0; y < L; y += 6) { if (((y / 6) | 0) % 2) { b.r(X, y, 1, 7, D2); b.p(X, y + 1, P.st0); } else { b.r(X - 1, y, 3, 7, D1); b.p(X - 1, y + 1, P.st0); b.clear(X, y + 2, 1, 3); } }
        if (end === 'lock') { b.r(X - 4, L, 9, 8, D1); b.r(X - 4, L, 9, 1, P.gd0); b.e(X, L - 1, 3, 3, -1, 1, (x, y, dx, dy, q) => q > 0.4 && dy < 0.3 ? D2 : -1); b.p(X, L + 3, P.gd1); }
        if (end === 'lamp') { lantern(b, X, L + 4, L, null); glows.push({ x: X, y: L + 4, col: '#ffb050', r: 14 }); }
      };
      chain(40, 70, 'lock'); chain(52, 46); chain(338, 30, 'lamp'); chain(626, 56); chain(640, 84, 'lamp'); chain(910, 62, 'lock');
      /* 垂掛旗幟 */
      [[180, P.wn1, P.wn2], [760, P.bl1, P.bl2]].forEach(([X, c, cl]) => {
        const cd = mix(c, D0, 0.35), cld = mix(cl, D0, 0.35);
        b.r(X - 12, 0, 25, 2, D2);
        for (let y = 2; y < 70; y++) for (let i = -10; i <= 10; i++) { if (y > 60 && Math.abs(i) < (y - 60) * 1.3) continue; b.p(X + i, y, i === -10 ? cld : i === 10 ? mix(cd, D0, 0.3) : (y === 6 || y === 56 || Math.abs(i) === 8) ? mix(P.gd1, D0, 0.25) : cd); }
        b.e(X, 30, 6, 6, -1, 1, (x, y, dx, dy, q) => q > 0.55 ? mix(P.gd2, D0, 0.2) : q < 0.12 ? mix(P.gd3, D0, 0.1) : -1); b.r(X - 1, 22, 3, 16, mix(P.gd1, D0, 0.25)); b.r(X - 5, 29, 11, 3, mix(P.gd1, D0, 0.25));
      });
      /* 下緣寶箱剪影（開箱透金光） */
      [[90, 0, 1], [560, 1, 0], [860, 1, 1]].forEach(([X, big, open]) => {
        const w = big ? 34 : 26, h = big ? 16 : 12;
        chest(b, X, H, w, h, open, D1);
        if (open) { glows.push({ x: X + (w >> 1), y: H - h - 4, col: '#ffd86a', r: 20 }); b.r(X + 2, H - h - 3, w - 4, 2, P.gd2); b.r(X + 4, H - h - 4, w - 8, 1, P.gd3); }
      });
      /* 下緣：散落物（依變體） */
      for (let x = 0; x < W; x++) { const h = Math.round(2 + 2 * puff(x, 3, [37, 71], [0.6, 0.6])); for (let y = H - h; y < H; y++) b.p(x, y, D0); }
      if (vk === 'gold') for (let i = 0; i < 60; i++) { const x = Math.floor(R() * W), y = H - 3 - Math.floor(R() * 6); b.r(x, y, 3, 2, mix(P.gd1, D0, 0.35)); b.r(x, y, 3, 1, mix(P.gd2, D0, 0.25)); if (i % 12 === 0) glows.push({ x: x + 1, y, col: '#fff09a', r: 5 }); }
      if (vk === 'gear') { anvil(b, 380, H - 2); b.fx(360, H - 20, 40, 20, c => mix(c, D0, 0.55)); for (let i = 0; i < 8; i++) glows.push({ x: 300 + i * 50 + Math.round(R() * 20), y: H - 6 - Math.round(R() * 14), col: '#ff7a1e', r: 4 }); }
      if (vk === 'exp') { for (let x = 300; x < 420; x += 8) { b.r(x, H - 8, 6, 8, mix(P.ln1, D0, 0.55)); b.r(x, H - 8, 6, 1, mix(P.ln2, D0, 0.45)); } }
      if (vk === 'scroll') { for (let i = 0; i < 5; i++) { const x = 330 + i * 12, w = 10, y = H - 6 - i * 3; b.r(x, y, w, 3, mix([P.ver1, P.jd1, P.bl1, P.wn1, P.gd1][i], D0, 0.5)); } }
      if (vk === 'star') { [[380, 'pu'], [720, 'tq']].forEach(([X, k]) => { cluster(b, X, H - 2, 14, [mix(CRY[k][0], D0, 0.5), mix(CRY[k][0], D0, 0.2), mix(CRY[k][1], D0, 0.15), CRY[k][3]], R, 4, D0); glows.push({ x: X, y: H - 10, col: HEX(CRY[k][2]), r: 14 }); }); }
      const c = b.canvas(); c.glows = glows; return c;
    };
  }

  /* ================= 註冊 ================= */
  ART.themes.colosseum_arena = {
    name: '英靈競技場', sky: [AS[0], AS[2], AS[3], AS[4], AS[6], AS[7]].map(HEX),
    rays: { col: [255, 196, 120], a: 0.15, from: -0.28, n: 5 }, fly: ['#ffd23a', '#f86a4a', '#62a0e8', '#6ad09a'], ambient: '#ffc890',
    far: arenaFar, mid: arenaMid, ground: arenaGround, fg: arenaFg
  };
  TB.forEach((bd, i) => {
    ART.themes[i ? 'sky_tower_' + i : 'sky_tower'] = {
      name: bd.name, band: i, sky: bd.sky.slice(0, 6).map(HEX), rays: { col: bd.rays, a: 0.15, from: -0.08, n: 6 }, fly: bd.fly, ambient: bd.amb,
      far: towerFar(bd), mid: towerMid(bd), ground: towerGround(bd), fg: towerFg(bd)
    };
  });
  ART.themes.crystal_mine = {
    name: '晶石礦坑', sky: ['#0e0b18', '#161226', '#1f1a33', '#2b2640'],
    rays: { col: [150, 230, 255], a: 0.08, from: 0.05, n: 3 }, fly: ['#6ae0c8', '#b06ae0', '#ffc070'], ambient: '#b8b0e0',
    far: mineFar, mid: mineMid, ground: mineGround, fg: mineFg
  };
  Object.keys(VARS).forEach(vk => {
    const V = VARS[vk];
    ART.themes[V.key] = {
      name: V.name, variant: vk, sky: ['#1c1216', '#2c1c1c', '#402a24', '#5a3c2e'],
      rays: { col: V.rays, a: 0.12, from: 0.18, n: 4 }, fly: V.fly, ambient: '#ffe0a8',
      far: vaultFar, mid: vaultMid(vk), ground: vaultGround(vk), fg: vaultFg(vk)
    };
  });
  /* 變體選擇輔助：通天之塔每 10 層換色帶（5 帶循環）；秘庫依 dungeons.list[].key */
  ART.themeFor = ART.themeFor || {};
  ART.themeFor.tower = function (floor) { const k = Math.floor(Math.max(0, (floor | 0) - 1) / 10) % 5; return k ? 'sky_tower_' + k : 'sky_tower'; };
  ART.themeFor.dungeon = function (key) { return ({ gold_vault: 'treasure_vault', training_hall: 'treasure_vault_exp', armory: 'treasure_vault_gear', scroll_library: 'treasure_vault_scroll', star_shrine: 'treasure_vault_star' })[key] || 'treasure_vault'; };
})();
