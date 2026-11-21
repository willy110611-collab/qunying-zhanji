/* 群英戰記 — 戰場環境美術 #1
   中原竹海 bamboo_valley｜櫻花城郭 sakura_castle｜蒼狼草原 steppe_sky｜黃金沙海 desert_dunes｜愛琴神殿 aegean_ruins
   原創 HD-2D 像素場景。所有圖層以自有像素緩衝（Buf）逐點繪製，最後以「整數 fillRect 行程」輸出到 Canvas，
   不使用任何平滑或非整數縮放。所有圖層水平 960px 無縫循環（引擎以 mod 960 捲動）。 */
(function () {
  'use strict';
  window.ART = window.ART || {}; const ART = window.ART; ART.themes = ART.themes || {};
  const TW = 960;

  /* ================= 基礎工具 ================= */
  const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const mod = (a, b) => ((a % b) + b) % b;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, t) => a + (b - a) * t;
  const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
  const bay = (x, y) => BAY[(y & 3) * 4 + (x & 3)];
  function rng(seed) { let s = (seed * 2654435761) >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const CC = {};
  const K = c => typeof c === 'number' ? c : (CC[c] !== undefined ? CC[c] : (CC[c] = parseInt(c.slice(1, 7), 16)));
  const IH = n => '#' + (0x1000000 | n).toString(16).slice(1);
  function mixI(a, b, t) {
    const ar = a >> 16, ag = (a >> 8) & 255, ab = a & 255, br = b >> 16, bg = (b >> 8) & 255, bb = b & 255;
    return (Math.round(ar + (br - ar) * t) << 16) | (Math.round(ag + (bg - ag) * t) << 8) | Math.round(ab + (bb - ab) * t);
  }
  const mix = (a, b, t) => mixI(K(a), K(b), t);
  /* 多色 ramp 取色（t 0..1） */
  function ramp(cols, t) { t = clamp(t, 0, 1) * (cols.length - 1); const i = Math.min(cols.length - 2, Math.floor(t)); return mix(cols[i], cols[i + 1], t - i); }
  /* 抖色量化：把連續 t 量化成 n 階並以 Bayer 抖色 */
  const dq = (t, x, y, n) => clamp(Math.floor(clamp(t, 0, 1) * n + bay(x, y)) / n, 0, 1);
  function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; }
  /* 週期雜訊（x 方向以 960 為週期，保證無縫） */
  function vnoise(x, y, cell, seed) {
    const nx = Math.max(1, Math.round(TW / cell)), gx = x / TW * nx, gy = y / cell, x0 = Math.floor(gx), y0 = Math.floor(gy);
    let fx = gx - x0, fy = gy - y0; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const g = (i, j) => hash(mod(i, nx) * 57.31 + j * 131.7 + seed * 17.13);
    return lerp(lerp(g(x0, y0), g(x0 + 1, y0), fx), lerp(g(x0, y0 + 1), g(x0 + 1, y0 + 1), fx), fy);
  }
  function fbm(x, y, cell, seed, oct) { let s = 0, a = 1, t = 0; for (let o = 0; o < (oct || 3); o++) { s += a * vnoise(x, y, cell, seed + o * 7.7); t += a; a *= 0.5; cell /= 2; } return s / t; }
  function per(i, seed, ks) { let s = 0, t = 0; (ks || [2, 3, 5, 9]).forEach((k, n) => { s += Math.sin(2 * Math.PI * k * i / TW + hash(seed * 9.1 + n) * 6.283) / (n + 1); t += 1 / (n + 1); }); return s / t; }
  const wdist = (a, b) => { let d = mod(a - b, TW); if (d > TW / 2) d -= TW; return d; };

  /* ---------- 像素緩衝：RGB + alpha，x 方向自動循環 ---------- */
  function Buf(w, h) { this.w = w; this.h = h; this.c = new Int32Array(w * h); this.a = new Uint8Array(w * h); }
  Buf.prototype.idx = function (x, y) { y = Math.round(y); if (y < 0 || y >= this.h) return -1; x = Math.round(x); x = ((x % this.w) + this.w) % this.w; return y * this.w + x; };
  Buf.prototype.px = function (x, y, col, al) {
    const i = this.idx(x, y); if (i < 0) return; const v = K(col);
    if (al === undefined || al >= 1) { this.c[i] = v; this.a[i] = 255; return; }
    if (al <= 0.004) return;
    const A = this.a[i] / 255;
    if (A === 0) { this.c[i] = v; this.a[i] = Math.round(al * 255); return; }
    const oa = al + A * (1 - al); this.c[i] = mixI(this.c[i], v, al / oa); this.a[i] = Math.min(255, Math.round(oa * 255));
  };
  Buf.prototype.rect = function (x, y, w, h, col, al) { x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h); for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.px(i, j, col, al); };
  Buf.prototype.get = function (x, y) { const i = this.idx(x, y); return i < 0 || !this.a[i] ? -1 : this.c[i]; };
  Buf.prototype.alpha = function (x, y) { const i = this.idx(x, y); return i < 0 ? 0 : this.a[i]; };
  Buf.prototype.tint = function (x, y, col, t) { const i = this.idx(x, y); if (i < 0 || !this.a[i]) return; this.c[i] = mixI(this.c[i], K(col), clamp(t, 0, 1)); };
  Buf.prototype.clear = function (x, y) { const i = this.idx(x, y); if (i >= 0) this.a[i] = 0; };
  /* 疊印另一個緩衝 */
  Buf.prototype.stamp = function (src) { for (let i = 0; i < this.c.length; i++) { const a = src.a[i]; if (!a) continue; if (a === 255 || !this.a[i]) { this.c[i] = src.c[i]; this.a[i] = Math.max(this.a[i], a); } else { const al = a / 255, A = this.a[i] / 255, oa = al + A * (1 - al); this.c[i] = mixI(this.c[i], src.c[i], al / oa); this.a[i] = Math.round(oa * 255); } } };
  Buf.prototype.canvas = function () {
    const [c, x] = cv(this.w, this.h), W = this.w;
    for (let y = 0; y < this.h; y++) {
      const row = y * W; let i = 0;
      while (i < W) {
        const a = this.a[row + i]; if (!a) { i++; continue; }
        const v = this.c[row + i]; let j = i + 1;
        while (j < W && this.a[row + j] === a && this.c[row + j] === v) j++;
        x.fillStyle = a === 255 ? IH(v) : 'rgba(' + (v >> 16) + ',' + ((v >> 8) & 255) + ',' + (v & 255) + ',' + (a / 255).toFixed(3) + ')';
        x.fillRect(i, y, j - i, 1); i = j;
      }
    }
    return c;
  };

  /* ---------- 形狀 ---------- */
  function disc(b, cx, cy, r, col, al, yMax) { cx = Math.round(cx); cy = Math.round(cy); for (let j = -r; j <= r; j++) { if (yMax !== undefined && cy + j > yMax) break; const w = Math.floor(Math.sqrt(r * r - j * j) + 0.35); b.rect(cx - w, cy + j, w * 2 + 1, 1, col, al); } }
  function ell(b, cx, cy, rx, ry, col, al) { cx = Math.round(cx); cy = Math.round(cy); for (let j = -ry; j <= ry; j++) { const w = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (j * j) / (ry * ry))) + 0.35); b.rect(cx - w, cy + j, w * 2 + 1, 1, col, al); } }
  function line(b, x0, y0, x1, y1, col, al) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
    for (let n = 0; n < 2000; n++) { b.px(x0, y0, col, al); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
  }
  /* 光暈圈（像素化同心圓，HD-2D 太陽） */
  function halo(b, cx, cy, rings) { rings.forEach(r => disc(b, cx, cy, r[0], r[1], r[2])); }
  /* 水平霧帶 */
  function mist(b, y0, y1, col, amax, seed, onlyOpaque, x0, x1) {
    x0 = x0 === undefined ? 0 : x0; x1 = x1 === undefined ? TW : x1;
    for (let y = y0; y < y1; y++) {
      const k = (y - y0) / Math.max(1, y1 - y0), prof = Math.sin(k * Math.PI);
      for (let x = x0; x < x1; x++) {
        if (onlyOpaque && !b.alpha(x, y)) continue;
        const n = 0.55 + 0.45 * per(x + y * 3, seed, [3, 5, 11, 17]);
        const a = Math.round(amax * prof * n * 12) / 12;
        if (a > 0) b.px(x, y, col, a);
      }
    }
  }
  /* 山脈：peaks=[{x,h,w,s:'karst'|'cone'|'bell'|'dune'|'fuji'}]，逐點受光（左上光）＋空氣透視 */
  const SHAPE = {
    karst: u => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.2)), 0.5),
    cone: u => Math.max(0, 1 - Math.abs(u)),
    bell: u => (1 + Math.cos(Math.PI * Math.min(1, Math.abs(u)))) / 2,
    dune: u => u < 0 ? Math.pow(Math.max(0, 1 + u), 1.7) : Math.pow(Math.max(0, 1 - u), 0.75),
    fuji: u => { const a = Math.abs(u); return a < 0.07 ? 1 - a * 0.4 : Math.pow(Math.max(0, 1 - a), 1.85) * 1.14; }
  };
  function heights(o) {
    const H = new Float32Array(TW);
    for (let i = 0; i < TW; i++) {
      let h = o.floor || 0;
      for (const p of o.peaks) { const u = wdist(i, p.x) / p.w; if (Math.abs(u) < 1) h = Math.max(h, p.h * SHAPE[p.s || o.shape || 'bell'](u)); }
      if (o.rough) h += o.rough * (per(i, o.seed || 1, [7, 13, 23, 41]) * 0.5 + 0.5);
      H[i] = h;
    }
    return H;
  }
  function range(b, o) {
    const H = o.H || heights(o), cols = o.cols, bot = o.bottom;
    for (let i = 0; i < TW; i++) {
      const top = Math.round(o.base - H[i]);
      const sl = (H[mod(i + 2, TW)] - H[mod(i - 2, TW)]) / 4;
      for (let y = top; y < bot; y++) {
        const d = y - top;
        if (o.dissolve) { const k = (y - (bot - o.dissolve)) / o.dissolve; if (k > 0 && bay(i, y) < k) continue; }
        let L = clamp(sl * (o.sl || 0.8), -1, 1) - d * (o.ao || 0) + (o.tex ? (fbm(i, y * (o.texY || 0.25), 24, o.seed || 3, 2) - 0.5) * o.tex : 0);
        let c;
        const elev = o.base - y;
        if (o.snow && elev > o.snow.alt + per(i, 7, [11, 19, 31]) * o.snow.jag) {
          c = L > 0.15 ? o.snow.cols[2] : L > -0.25 ? o.snow.cols[1] : o.snow.cols[0];
        } else {
          c = L > 0.5 ? cols[3] : L > 0.12 ? cols[2] : L > -0.3 ? cols[1] : cols[0];
          if (d === 0 && cols[4] && sl > 0.15) c = cols[4];
        }
        let c2 = K(c);
        if (o.fog) { const t = clamp((y - o.fogY0) / (o.fogY1 - o.fogY0), 0, 1) * (o.fogMax === undefined ? 1 : o.fogMax); if (t > 0) c2 = mixI(c2, K(o.fog), dq(t, i, y, 6)); }
        b.px(i, y, c2);
      }
    }
    return H;
  }
  /* 積雲：陰影→中間→受光→高光 四遍圓團疊畫（左上光） */
  function cumulus(b, cx, cy, w, h, seed, C, flat) {
    const r = rng(seed), blobs = [], n = Math.max(4, Math.round(w / 7));
    for (let k = 0; k < n; k++) {
      const u = (k / (n - 1)) * 2 - 1, bx = cx + u * w * 0.5 + (r() - 0.5) * 6;
      const top = h * Math.pow(Math.max(0, 1 - u * u), 0.8) * (0.6 + r() * 0.5);
      const rad = Math.max(3, Math.round(4 + top * 0.45 + r() * 3));
      blobs.push([bx, cy - top * 0.7, rad]);
      if (top > h * 0.55 && r() < 0.7) blobs.push([bx + (r() - 0.5) * 10, cy - top * 0.7 - rad * 0.8, Math.max(3, Math.round(rad * 0.7))]);
    }
    const yMax = flat === false ? undefined : cy + 2;
    blobs.forEach(q => disc(b, q[0], q[1], q[2], C[0], undefined, yMax));
    blobs.forEach(q => disc(b, q[0] - 1, q[1] - 1, q[2] - 1, C[1], undefined, yMax - 2));
    blobs.forEach(q => disc(b, q[0] - 2, q[1] - 3, Math.max(1, q[2] - 3), C[2], undefined, yMax - 4));
    blobs.forEach(q => { if (q[2] > 6) disc(b, q[0] - 3, q[1] - 5, Math.max(1, q[2] - 6), C[3], undefined, yMax - 6); });
    return blobs;
  }
  /* 鏡面倒影：把 src 中 y∈[y0-ry, y0) 的像素翻到水面下 */
  function reflect(dst, src, y0, y1, x0, x1, water, t, wob) {
    for (let y = y0; y < y1; y++) {
      const sy = 2 * y0 - y - 1, off = Math.round(Math.sin(y * 1.7) * (wob || 1));
      for (let x = x0; x < x1; x++) { const v = src.get(x + off, sy); if (v < 0) continue; if ((y - y0) % 3 === 2 && bay(x, y) < 0.35) continue; dst.px(x, y, mixI(v, K(water), t)); }
    }
  }
  /* 草叢一撮：由底向上若干葉片，底暗頂亮，lean 為風向 */
  function tuft(b, x, y, s, cols, lean, seed) {
    const r = rng(seed), n = 3 + Math.floor(s * 1.6);
    for (let k = 0; k < n; k++) {
      const h = Math.max(2, Math.round(s * (1.6 + r() * 2.2))), dx0 = Math.round((r() - 0.5) * s * 2.2), bend = lean + (r() - 0.5) * 0.8;
      for (let j = 0; j < h; j++) { const t = j / h, X = x + dx0 + Math.round(bend * t * t * h * 0.6); b.px(X, y - j, t < 0.34 ? cols[0] : t < 0.75 ? cols[1] : cols[2]); }
    }
  }
  /* 竹竿 */
  function stalk(b, x, yb, yt, w, C, lean, seed) {
    const seg = 9 + Math.floor(hash(seed) * 6), ph = Math.floor(hash(seed + 1) * seg);
    for (let y = yb; y >= yt; y--) {
      const k = yb - y, X = Math.round(x + lean * k), ni = (k + ph) % seg;
      for (let i = 0; i < w; i++) {
        let c = w === 1 ? C[1] : i === 0 ? C[2] : (i === w - 1 ? C[0] : C[1]);
        if (ni === 0) c = C[3]; else if (ni === 1 && w > 1) c = C[0];
        b.px(X + i, y, c);
      }
      if (ni === 0 && w > 2) { b.px(X - 1, y, C[0]); b.px(X + w, y, C[0]); }
    }
  }
  /* 竹葉扇：從 (x,y) 向外下垂的披針形葉 */
  function leafFan(b, x, y, n, C, seed, dir, size) {
    const r = rng(seed); size = size || 1;
    for (let k = 0; k < n; k++) {
      const sgn = dir === undefined ? (r() < 0.5 ? -1 : 1) : (r() < 0.12 ? -dir : dir);
      const ang = 0.1 + r() * 1.15, ux = Math.cos(ang) * sgn, uy = Math.sin(ang) - (r() < 0.15 ? 0.55 : 0);
      const L = Math.round((4 + r() * 5) * size), ci = r(), col = ci < 0.3 ? C[2] : ci < 0.75 ? C[1] : C[0];
      for (let t = 0; t <= L; t++) {
        const X = x + ux * t, Y = y + uy * t + (t * t) / (L * 5);
        b.px(X, Y, col);
        if (t > L * 0.2 && t < L * 0.62) b.px(X, Y - 1, (t < L * 0.4 && col !== C[0]) ? C[2] : col);
      }
    }
  }
  /* 燈籠（紅紙燈籠，7×10） */
  function lantern(b, x, y, P) {
    const rows = ['..ggg..', '.rrrrr.', 'rRRYRRr', 'RRYYYRr', 'RRYYYRr', 'rRRYRRr', '.rrrrr.', '..ggg..', '...t...', '..t.t..'];
    rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const ch = row[i]; if (ch === '.') continue; b.px(x - 3 + i, y + j, P[ch]); } });
  }
  function finish(b, extra) { const c = b.canvas(); if (extra) Object.assign(c, extra); return c; }

  /* ================================================================
     1. 中原竹海 bamboo_valley — 晨霧玉色水墨山、竹海、寶塔、石拱橋
     ================================================================ */
  const BV = {
    fog: '#eaf4ea', fog2: '#dcecdc',
    lp: { g: '#f0b42e', r: '#8a2030', R: '#c8323a', Y: '#ffd23a', t: '#f0b42e' }
  };
  function bvFar(W, H) {
    const b = new Buf(W, H), F = BV.fog;
    /* 晨光：低垂的淡日與像素光圈 */
    halo(b, 132, 56, [[64, '#fff4d8', 0.08], [46, '#fff2d4', 0.12], [32, '#fff6dc', 0.18], [20, '#fffaf0', 0.3], [13, '#fffaf0', 0.55]]);
    disc(b, 132, 56, 9, '#fffaf0');
    /* 細長晨雲 */
    const r = rng(11);
    for (let k = 0; k < 9; k++) { const x = r() * TW, y = 20 + r() * 40, w = 40 + r() * 90; for (let j = 0; j < 3; j++) { const ww = w * (1 - j * 0.3); b.rect(x - ww / 2 + j * 6, y + j, ww, 1, j === 0 ? '#fffaf0' : '#f4f2e4', 0.55 - j * 0.12); } }
    /* 四層玉色喀斯特山（遠→近），每層底部溶入晨霧 */
    const pk = (seed, n, h0, h1, w0, w1, s) => { const q = rng(seed), out = []; for (let k = 0; k < n; k++) out.push({ x: (k + 0.2 + q() * 0.6) * TW / n, h: h0 + q() * (h1 - h0), w: w0 + q() * (w1 - w0), s: s || 'karst' }); return out; };
    range(b, { peaks: pk(3, 11, 34, 70, 16, 30), base: 112, bottom: 126, floor: 12, rough: 3, seed: 3, cols: ['#a9c8c4', '#b8d4ce', '#c8e0d8', '#d6e8e0', '#e4f0ea'], fog: F, fogY0: 60, fogY1: 118, fogMax: 0.9, dissolve: 10, tex: 0.5, texY: 0.12 });
    mist(b, 86, 116, F, 0.55, 2, true);
    range(b, { peaks: pk(7, 9, 36, 70, 14, 26), base: 118, bottom: 132, floor: 8, rough: 3, seed: 7, cols: ['#7aa89c', '#8cb8aa', '#a2c8b8', '#b8d8c8', '#d2e8d8'], fog: F, fogY0: 84, fogY1: 126, fogMax: 0.85, dissolve: 10, tex: 0.7, texY: 0.12 });
    mist(b, 98, 122, F, 0.6, 5, true);
    const H3 = range(b, { peaks: pk(13, 8, 28, 54, 12, 22).concat([{ x: 300, h: 60, w: 17, s: 'karst' }]), base: 124, bottom: 138, floor: 6, rough: 2, seed: 13, cols: ['#4a8272', '#5c9482', '#72a892', '#8cbca4', '#b8dcc4'], fog: F, fogY0: 96, fogY1: 136, fogMax: 0.75, dissolve: 10, tex: 0.8, texY: 0.14 });
    /* 山頂小松（墨點） */
    for (let i = 0; i < TW; i += 1) { if (hash(i * 3.7) < 0.16 && H3[i] > 14) { const y = Math.round(124 - H3[i]); b.px(i, y - 1, '#4e8270'); if (hash(i * 1.3) < 0.5) { b.px(i, y - 2, '#4e8270'); b.px(i - 1, y - 1, '#5a8e7c'); b.px(i + 1, y - 1, '#5a8e7c'); } } }
    /* 瀑布：x≈300 的高峰右側 */
    const fx = 304, fy0 = Math.round(124 - H3[fx]) + 6, fy1 = 128;
    for (let y = fy0; y < fy1; y++) { b.px(fx, y, '#f4fbf8'); b.px(fx + 1, y, y % 3 ? '#e2f2ee' : '#f4fbf8'); b.px(fx + 2, y, '#c4e0d8', 0.7); }
    ell(b, fx + 1, fy1, 6, 2, '#f4faf6', 0.6);
    mist(b, 110, 132, F, 0.6, 9, true);
    /* 丹頂鶴群（遠方 V 字） */
    const crane = (x, y, up) => {
      const C = { w: '#fbf8f0', k: '#4a4a5a', r: '#c8323a', g: '#c8ccc8' };
      const rows = up ? ['k.......k', '.wk...kw.', '..wwwww..', '.k.ggg.wr', 'k........'] : ['.........', '..wwwww.r', 'kwwgggww.', 'k.k...wk.', '.......k.'];
      rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] !== '.') b.px(x + i, y + j, C[row[i]]); });
    };
    [[196, 30, 1], [212, 36, 0], [226, 42, 1], [240, 34, 0], [182, 38, 0], [602, 24, 1], [618, 30, 0], [860, 46, 1]].forEach(c => crane(c[0], c[1], c[2]));
    return finish(b, { falls: [{ x: fx, y0: fy0, y1: fy1, w: 2 }] });
  }
  function bvMid(W, H) {
    const b = new Buf(W, H), F = BV.fog, glows = [];
    /* (1) 寶塔：從竹海中升起（底座被林冠遮住） */
    const P = { wall: '#ece0c4', wallS: '#c4b49c', pil: '#c8323a', pilS: '#86303e', roof: '#465066', roofL: '#7a8aa0', roofS: '#2e3046', gold: '#f0b42e', goldS: '#b8701c', win: '#3d3756' };
    const tb = new Buf(W, H);
    const cx = 392, by = 122;
    tb.rect(cx - 16, by - 7, 33, 7, '#c8c0ac');
    let y = by - 7;
    for (let f = 0; f < 5; f++) {
      const hw = 12 - f * 2, bh = f < 2 ? 10 : 9;
      for (let j = 0; j < bh; j++) for (let i = -hw; i <= hw; i++) {
        let c = i < hw * 0.35 ? P.wall : P.wallS;
        if (i === -hw || i === hw || (hw > 8 && Math.abs(i) === Math.round(hw / 2))) c = i > 0 ? P.pilS : P.pil;
        if (Math.abs(i) <= 1 && j > 2 && j < bh - 2) c = P.win;
        if (j === bh - 2) c = i > hw * 0.35 ? P.pilS : P.pil;
        if (j === 0) c = P.roofS;
        tb.px(cx + i, y - bh + j + 1, c);
      }
      y -= bh;
      const rw = [hw + 2, hw + 4, hw + 6];
      for (let r2 = 0; r2 < 3; r2++) for (let i = -rw[r2]; i <= rw[r2]; i++) tb.px(cx + i, y - 2 + r2, r2 === 0 ? P.roofL : r2 === 1 ? (i < 0 ? P.roof : P.roofS) : P.roofS);
      tb.px(cx - hw - 7, y - 1, P.roofL); tb.px(cx + hw + 7, y - 1, P.roof); tb.px(cx - hw - 8, y - 2, P.roofL); tb.px(cx + hw + 8, y - 2, P.roof);
      if (y < 96) { for (const s of [-1, 1]) { const lx = cx + s * (hw + 6), ly = y + 1; tb.px(lx, ly, '#2b2640'); tb.px(lx, ly + 1, '#c8323a'); tb.px(lx, ly + 2, '#ffd23a'); glows.push({ x: lx, y: ly + 2, col: '#ffb060', r: 6 }); } }
      y -= 3;
    }
    for (let j = 0; j < 12; j++) tb.px(cx, y - j, j % 3 === 0 ? P.gold : P.goldS);
    for (const j of [2, 5, 8]) { tb.px(cx - 1, y - j, P.gold); tb.px(cx + 1, y - j, P.goldS); }
    tb.px(cx, y - 13, '#fff09a');
    for (let i = 0; i < tb.c.length; i++) if (tb.a[i]) tb.c[i] = mixI(tb.c[i], K(F), 0.18);
    b.stamp(tb);
    /* (2) 遠竹林：團狀林冠（霧中層層疊疊），寶塔處留出林隙 */
    const gTop = x => 98 + per(x, 21, [3, 7, 13]) * 7 + Math.max(0, 9 - Math.abs(wdist(x, cx)) * 0.18);
    const DG = ['#7aa688', '#8cb698', '#a2c8a8', '#bcdabc'].map(c => mix(c, F, 0.35));
    for (let i = 0; i < TW; i++) { const top = Math.round(gTop(i)) + 18; for (let y2 = top; y2 < 142; y2++) { let c = mixI(K(DG[1]), K(F), dq(0.2 + (y2 - top) / 70, i, y2, 5)); if (hash(i * 0.913) < 0.22 && y2 > top + 3) c = mixI(K(DG[3]), K(F), 0.3); b.px(i, y2, c); } }
    const qg = rng(23);
    /* 三層細竹：後層最淡最高，前層較清晰；竿頂羽狀竹葉 */
    [[0.55, -12, 260, 0.62], [0.38, -4, 230, 0.75], [0.2, 4, 200, 0.9]].forEach((Lr, li) => {
      const fogT = Lr[0], C3 = ['#5e9070', '#76a684', '#94bc98', '#b4d4b0'].map(c => mix(c, F, fogT));
      for (let k = 0; k < Lr[2]; k++) {
        const x = qg() * TW, dP = Math.abs(wdist(x, cx)), top = Math.round(Math.max(gTop(x) + Lr[1] - qg() * 12, dP < 24 ? 104 + li * 4 - dP * 0.3 : 0)), ln = (qg() - 0.5) * 0.08;
        stalk(b, x, 142, top, li === 2 && qg() < 0.4 ? 2 : 1, [C3[0], C3[1], C3[2], C3[3]], ln, 600 + li * 300 + k);
        const tx = x + ln * (142 - top);
        for (let f = 0; f < 3; f++) leafFan(b, tx + (qg() - 0.5) * 6, top + f * 5 + qg() * 4, 4, [C3[0], C3[1], C3[2]], 900 + li * 500 + k * 3 + f, undefined, Lr[3]);
      }
      if (li < 2) mist(b, 96 + li * 6, 142, F, 0.35, 31 + li, true);
    });
    mist(b, 100, 142, F, 0.55, 31, true);
    /* (3) 河道與石拱橋（x 40..330） */
    const wy = 125, wb = 142;
    for (let x = 20; x < 352; x++) {
      const edge = 6 + Math.round(per(x, 5, [11, 23]) * 3), inside = Math.min(x - 20, 352 - x);
      for (let y2 = wy; y2 < wb; y2++) {
        if (inside < edge - (y2 - wy) * 0.4) continue;
        const t = (y2 - wy) / (wb - wy);
        let c = ramp(['#e4f2ec', '#bcdcd4', '#94c4bc', '#78aea8'], t);
        b.px(x, y2, c);
      }
    }
    /* 拱橋（先畫到暫存緩衝，以便做倒影） */
    const br = new Buf(W, H), bx = 176, hs = 52, hump = 12, deck = wy - 3;
    const S = { cap: '#d8d2c0', capL: '#f0ece0', st: '#b4ae9c', stL: '#c8c2b0', stS: '#8e8a80', mor: '#9c968a', rim: '#e0dacb', rimS: '#7c786e' };
    const ra = 19, ry = 9;
    for (let dx = -hs; dx <= hs; dx++) {
      const u = dx / hs, top = Math.round(deck - hump * (1 - u * u));
      for (let y2 = top; y2 < wy + 1; y2++) {
        const e = (dx / ra) ** 2 + ((y2 - wy) / ry) ** 2;
        if (e < 1) continue;
        let c;
        const d = y2 - top;
        if (d === 0) c = S.capL; else if (d === 1) c = S.cap; else if (d === 2) c = S.stS;
        else if (e < 1.35) c = dx < 0 ? S.rim : S.rimS;
        else { c = (d % 4 === 2) ? S.mor : (((Math.floor((dx + (Math.floor(d / 4) % 2) * 3) / 6)) % 2 === 0 && mod(dx + (Math.floor(d / 4) % 2) * 3, 6) === 0) ? S.mor : (dx < -10 ? S.stL : dx > 16 ? S.stS : S.st)); }
        br.px(bx + dx, y2, c);
      }
      if (mod(dx, 8) === 0 && Math.abs(dx) < hs - 2) { br.px(bx + dx, top - 1, S.stL); br.px(bx + dx, top - 2, S.capL); }
    }
    for (const s of [-1, 1]) { const px2 = bx + s * (hs - 3), py = Math.round(deck - hump * (1 - ((hs - 3) / hs) ** 2)); br.rect(px2 - 1, py - 6, 3, 6, S.st); br.px(px2 - 1, py - 6, S.capL); br.px(px2 - 1, py - 9, '#2b2640'); br.rect(px2 - 1, py - 8, 3, 3, '#c8323a'); br.px(px2, py - 7, '#ffd23a'); glows.push({ x: px2, y: py - 7, col: '#ffb060', r: 9 }); }
    b.stamp(br);
    reflect(b, br, wy + 1, wb, bx - hs - 2, bx + hs + 3, '#9cc8c0', 0.45, 1);
    /* 水面亮紋 */
    for (let k = 0; k < 90; k++) { const x = 30 + hash(k * 7.3) * 312, y2 = wy + 2 + Math.floor(hash(k * 3.1) * 14); if (b.get(x, y2) < 0) continue; b.rect(x, y2, 2 + Math.floor(hash(k) * 5), 1, '#f6fcf8', 0.85); }
    /* 河岸石 */
    for (let k = 0; k < 14; k++) { const x = 22 + hash(k * 9.1) * 330, y2 = wb - 3 - hash(k * 2.2) * 4, s = 2 + Math.floor(hash(k * 5.5) * 3); ell(b, x, y2, s + 1, s, '#7e8a82'); ell(b, x - 1, y2 - 1, s, s - 1, '#a2aca0'); b.px(x - s + 1, y2 - s + 1, '#c4ccbc'); }
    /* (4) 近處竹叢（強綠，畫面兩側框景） */
    const G = ['#2f6844', '#3f8250', '#62a45c', '#a8d878'], LF = ['#2c6040', '#4a8a4c', '#7cbc64'];
    const grove = (x0, x1, seed, tall) => {
      const q = rng(seed); const n = Math.round((x1 - x0) / 7);
      const tops = [];
      for (let k = 0; k < n; k++) {
        const x = x0 + q() * (x1 - x0), yt = Math.round(tall + q() * 40), w = q() < 0.4 ? 3 : 2, ln = (q() - 0.5) * 0.06;
        stalk(b, x, 142, yt, w, G, ln, seed * 7 + k);
        tops.push([x + ln * (142 - yt), yt]);
      }
      for (let k = 0; k < n * 4; k++) { const t = tops[Math.floor(q() * tops.length)], yy = t[1] + q() * 50; leafFan(b, t[0] + (q() - 0.5) * 18, yy, 5, LF, seed * 31 + k, undefined, 0.9 + q() * 0.4); }
    };
    grove(456, 600, 3, 8);
    grove(690, 780, 5, 26);
    grove(868, 1000, 7, 4);
    /* (5) 竹林間斜射的晨光（靜態光帶） */
    for (const lx of [470, 540, 720, 900]) for (let y2 = 0; y2 < 142; y2++) { const X = lx + Math.round(y2 * 0.45); for (let i = 0; i < 7; i++) { if (!b.alpha(X + i, y2)) continue; b.tint(X + i, y2, '#fff6d0', 0.18 * (1 - y2 / 160)); } }
    mist(b, 126, 142, F, 0.35, 51, true);
    return finish(b, { glows, lamps: [{ x: 392, y: 60 }] });
  }
  function bvGround(W, H) {
    const b = new Buf(W, H), T0 = 140;
    const pathC = x => 196 + 12 * per(x, 61, [2, 3]) + 4 * per(x, 62, [7]);
    const pathW = x => 30 + 7 * per(x, 63, [3, 5]);
    const GR = ['#7a9c5c', '#86a864', '#94b46e'], GN = ['#5e8048', '#6a8c50', '#789a5a'];
    const ER = ['#b49c76', '#c0aa82', '#ccb68e'], EN = ['#94805e', '#a08a68', '#ae9874'];
    /* 透視條帶：每帶高度後 3px → 前 8px */
    const bandOf = new Int16Array(H); { let y = T0, k = 0; while (y < H) { const h = Math.max(3, Math.round(3 + (y - T0) / 24)); for (let j = 0; j < h && y + j < H; j++) bandOf[y + j] = k; y += h; k++; } }
    for (let y = T0; y < H; y++) {
      const t = (y - T0) / (H - T0);
      for (let x = 0; x < TW; x++) {
        const n = fbm(x, y * 2.2, 48, 5, 3), dc = Math.abs(y - pathC(x)) - pathW(x) * (0.55 + 0.45 * t) - (n - 0.5) * 14;
        let c;
        if (dc < 0) {
          const L = (bandOf[y] % 2 ? 0.08 : 0) + (n - 0.5) * 1.2 + (dc > -3 ? -0.35 : 0);
          const ci = L > 0.22 ? 2 : L > -0.15 ? 1 : 0;
          c = mix(ER[ci], EN[ci], t);
        } else {
          const n2 = fbm(x, y * 3, 10, 9, 2), L = (bandOf[y] % 2 ? 0.08 : -0.04) + (n - 0.5) * 1.1 + (n2 - 0.5) * 0.9 + (dc < 4 ? -0.3 : 0);
          const ci = L > 0.25 ? 2 : L > -0.2 ? 1 : 0;
          c = mix(GR[ci], GN[ci], t);
        }
        b.px(x, y, mixI(c, K('#3a3448'), t * 0.1));
      }
    }
    /* 小徑上的車轍淺溝（透視收斂向 240,-220） */
    for (const off of [-0.32, 0.32]) for (let y = 150; y < H; y++) { for (let x = 0; x < TW; x += 1) { const c0 = pathC(x); if (Math.abs(y - (c0 + off * pathW(x) * 1.3)) < 0.6 + (y - T0) / 120 && hash(x * 0.37 + y) < 0.7) b.tint(x, y, '#5a4a40', 0.22); } }
    /* 晨光光斑（竹影縫隙投下的暖光） */
    const q = rng(77);
    for (let k = 0; k < 26; k++) { const x = q() * TW, y = 150 + q() * 100, s = 1 + (y - T0) / 60, rx = Math.round((8 + q() * 16) * s), ry = Math.max(2, Math.round(rx * 0.28)); for (let j = -ry; j <= ry; j++) { const w = Math.floor(rx * Math.sqrt(1 - (j * j) / (ry * ry))); for (let i = -w; i <= w; i++) { const e = (i * i) / (rx * rx) + (j * j) / (ry * ry); if (bay(x + i, y + j) < (1 - e) * 0.9) b.tint(x + i, y + j, '#fff0c0', 0.2); } } }
    /* 斜長竹影 */
    for (let k = 0; k < 14; k++) { const x0 = q() * TW, len = 50 + q() * 70; for (let s2 = 0; s2 < len; s2++) { const X = x0 + s2 * 1.6, Y = 142 + s2 * 0.5 + q() * 0.3; b.tint(X, Y, '#2a3a30', 0.16); b.tint(X + 1, Y, '#2a3a30', 0.1); } }
    /* 苔石 */
    const stone = (x, y, s, seed) => {
      const rx = s + 1, ry = Math.max(2, Math.round(s * 0.7));
      ell(b, x + 1, y + 1, rx, Math.max(1, ry - 1), '#4a5048', 0.55);
      ell(b, x, y, rx, ry, '#6e7270'); ell(b, x - 1, y - 1, rx - 1, ry - 1, '#8c8e86'); ell(b, x - 2, y - 2, Math.max(1, rx - 3), Math.max(1, ry - 2), '#a8a898');
      const r2 = rng(seed); for (let k = 0; k < s * 3; k++) { const dx = Math.round((r2() - 0.6) * rx * 1.4), dy = -ry + Math.round(r2() * ry * 0.8); b.px(x + dx, y + dy, r2() < 0.5 ? '#6a9a48' : '#8cbc5a'); }
    };
    for (let k = 0; k < 34; k++) { const x = q() * TW, y = 146 + Math.pow(q(), 0.9) * 120; if (Math.abs(y - pathC(x)) < pathW(x) * 0.6) continue; stone(x, y, Math.round(1 + (y - T0) / 30 + q() * 2), 900 + k); }
    /* 小石子 */
    for (let k = 0; k < 420; k++) { const x = q() * TW, y = 145 + q() * 124, s = (y - T0) / 70; if (Math.abs(y - pathC(x)) > pathW(x) * 0.8) continue; b.px(x, y, '#d8c8a4'); if (s > 1) { b.px(x + 1, y, '#8a765a'); b.px(x, y + 1, '#8a765a'); } }
    /* 落竹葉（黃綠枯葉，近大遠小） */
    for (let k = 0; k < 520; k++) {
      const x = q() * TW, y = 144 + q() * 126, s = 1 + (y - T0) / 45, L = Math.round(2 + s * 1.6 * (0.6 + q() * 0.6)), a = (q() - 0.5) * 1.4;
      const col = ['#d8c070', '#c8b060', '#b0a050', '#9ab05a', '#e4d08a'][Math.floor(q() * 5)];
      for (let t = 0; t < L; t++) { b.px(x + Math.cos(a) * t, y + Math.sin(a) * t * 0.5, t === 0 ? mix(col, '#5a4a30', 0.3) : col); }
    }
    /* 草叢：越近越大 */
    for (let k = 0; k < 260; k++) { const x = q() * TW, y = 146 + Math.pow(q(), 0.7) * 124; if (Math.abs(y - pathC(x)) < pathW(x) * 0.55) continue; const s = 0.8 + (y - T0) / 34; tuft(b, x, y, s, ['#4e7440', '#6a9a4c', '#9cc464'], 0.3, 2000 + k); }
    /* 野花點綴 */
    for (let k = 0; k < 90; k++) { const x = q() * TW, y = 150 + q() * 116; if (Math.abs(y - pathC(x)) < pathW(x) * 0.7) continue; const c = ['#fffaf0', '#f8e070', '#e8a0c0'][k % 3]; b.px(x, y, c); if (y > 210) { b.px(x + 1, y, c); b.px(x, y - 1, '#fff6c0'); } }
    /* 上緣草邊（穿出 140 的地平線） */
    for (let x = 0; x < TW; x++) { const h = 1 + Math.round(hash(x * 0.37) * 3 + (per(x, 71, [9, 23]) + 1) * 1.2); for (let j = 0; j < h; j++) b.px(x, T0 - j, j === h - 1 ? '#a8c878' : '#7a9c5c'); }
    for (let k = 0; k < 120; k++) { const x = hash(k * 5.7) * TW; tuft(b, x, T0 + 2, 1, ['#6a8c50', '#86a864', '#b0d07a'], 0.2, 3000 + k); }
    /* 前方漸暗（壓住前排，讓角色站得穩） */
    for (let y = 228; y < H; y++) for (let x = 0; x < TW; x++) b.tint(x, y, '#2b2640', dq((y - 228) / 42 * 0.22, x, y, 5));
    return finish(b);
  }
  function bvFg(W, H) {
    const b = new Buf(W, H), glows = [], D = ['#1d1a2a', '#26283a', '#33403e', '#4a5e4e'], DL = [D[0], D[1], D[2]];
    /* 上緣竹枝垂掛：短竿段從畫面上方伸入，末端沒入葉叢（戰鬥帶保持淨空） */
    const bough = (x0, x1, y1, seed, n) => {
      const q = rng(seed);
      line(b, x0, -1, x1, y1, D[1]); line(b, x0 + 1, -1, x1 + 1, y1, D[0]);
      for (let k = 0; k < n; k++) { const t = 0.25 + q() * 0.75, X = lerp(x0, x1, t), Y = lerp(-1, y1, t); leafFan(b, X, Y, 6, DL, seed * 13 + k, q() < 0.5 ? -1 : 1, 1.35); }
    };
    bough(4, 70, 40, 3, 16); bough(20, 120, 22, 4, 12); bough(-20, 30, 52, 5, 10);
    bough(360, 410, 18, 6, 9); bough(372, 330, 24, 7, 8);
    bough(628, 690, 38, 9, 14); bough(626, 570, 30, 10, 12);
    bough(880, 930, 16, 11, 8);
    /* 紙燈籠 */
    for (const L of [[196, 24], [488, 14], [790, 30]]) {
      for (let j = 0; j < L[1]; j++) b.px(L[0], j, D[1]);
      lantern(b, L[0], L[1], BV.lp);
      glows.push({ x: L[0], y: L[1] + 4, col: '#ffb050', r: 12 });
    }
    /* 底部：草叢剪影、竹筍、石塊 */
    for (let x = 0; x < TW; x++) { const h = Math.max(0, Math.round(3 + per(x, 81, [5, 11, 23]) * 4 + hash(x) * 2)); for (let j = 0; j < h; j++) b.px(x, H - 1 - j, j > h - 2 ? D[1] : D[0]); }
    const shoot = (x, h, w) => { for (let j = 0; j < h; j++) { const ww = Math.max(1, Math.round(w * (1 - j / h))); for (let i = 0; i < ww; i++) b.px(x - (ww >> 1) + i, H - 4 - j, (j % 4 === 0) ? D[2] : i === 0 ? D[1] : D[0]); } };
    shoot(40, 20, 7); shoot(52, 13, 5); shoot(660, 17, 6); shoot(902, 12, 5);
    for (const R2 of [[100, 9, 4], [600, 12, 5], [430, 7, 3]]) { ell(b, R2[0], H - 3, R2[1], R2[2], D[0]); ell(b, R2[0] - 2, H - 4, R2[1] - 3, R2[2] - 2, D[1]); }
    for (let k = 0; k < 80; k++) { const x = hash(k * 9.7) * TW, near = Math.min(Math.abs(wdist(x, 40)), Math.abs(wdist(x, 650))) < 50; tuft(b, x, H - 1, near ? 4 : 1.8 + hash(k) * 1.6, [D[0], D[1], D[2]], 0.4, 4000 + k); }
    return finish(b, { glows });
  }
  ART.themes.bamboo_valley = {
    name: '中原竹海',
    sky: ['#9fd0e2', '#c6e6ea', '#e6f2e4', '#f8ecd2', '#fce2c8'],
    rays: { col: [255, 238, 188], a: 0.15, from: 0.32, n: 5 },
    fly: ['#eaff9a', '#fff6c0'],
    ambient: '#f2f4dc',
    far: bvFar, mid: bvMid, ground: bvGround, fg: bvFg
  };

  /* ================================================================
     2. 櫻花城郭 sakura_castle — 黃昏雪峰、白色天守、滿開櫻、朱色鳥居、枯山水
     ================================================================ */
  const SK = { fog: '#e8a6bc', bl: ['#9a4a78', '#d27494', '#f2a4ba', '#ffd2dc'] };
  /* 天守：石垣＋四層白壁＋黑瓦（黃昏邊光） */
  function keep(b, cx, by, P) {
    for (let j = 0; j < 16; j++) {
      const hw = Math.round(30 - j * 0.55), y = by - j;
      for (let i = -hw; i <= hw; i++) {
        const rr = j >> 2, sh = (rr % 2) * 3, blk = (rr + Math.floor((i + 40 + sh) / 6)) % 2;
        let c = i < -hw + 3 ? P.stL : i > hw - 6 ? P.stS : (blk ? P.st : P.st2);
        if (j % 4 === 3 || mod(i + sh, 6) === 0) c = P.stS;
        b.px(cx + i, y, c);
      }
    }
    let y = by - 16;
    const tiers = [[21, 10], [17, 9], [13, 8], [9, 8]];
    tiers.forEach((t, f) => {
      const hw = t[0], bh = t[1];
      for (let j = 0; j < bh; j++) for (let i = -hw; i <= hw; i++) {
        let c = i < hw * 0.3 ? P.wall : P.wallS;
        if (j >= bh - 2) c = i < hw * 0.3 ? P.skirt : P.roofS;
        if (j === 3 && mod(i + hw, 5) === 2 && Math.abs(i) < hw - 1) c = (hash(i * 3 + f) < 0.35) ? P.lit : P.win;
        if (j === 4 && mod(i + hw, 5) === 2 && Math.abs(i) < hw - 1) c = P.win;
        b.px(cx + i, y - bh + j + 1, c);
      }
      y -= bh;
      const rw = [hw + 2, hw + 4, hw + 6];
      for (let r = 0; r < 3; r++) for (let i = -rw[r]; i <= rw[r]; i++) b.px(cx + i, y - 2 + r, r === 0 ? (i < 0 ? P.rim : P.roofL) : r === 1 ? P.roof : P.roofS);
      b.px(cx - hw - 7, y - 1, P.rim); b.px(cx - hw - 8, y - 2, P.rim); b.px(cx + hw + 7, y - 1, P.roofL); b.px(cx + hw + 8, y - 2, P.roofL);
      if (f === 0 || f === 2) { for (let j = 0; j < 5; j++) for (let i = -j; i <= j; i++) b.px(cx + i, y - 7 + j, j === 0 || Math.abs(i) === j ? (i <= 0 ? P.rim : P.roof) : P.wall); }
      y -= 3;
    });
    for (let j = 0; j < 3; j++) for (let i = -7 + j; i <= 7 - j; i++) b.px(cx + i, y - j, j === 2 ? P.rim : P.roof);
    b.px(cx - 6, y - 3, P.gold); b.px(cx - 6, y - 4, P.gold); b.px(cx + 6, y - 3, P.gold); b.px(cx + 6, y - 4, P.gold);
  }
  /* 原創朱色鳥居門（雙橫梁、上梁兩端上翹、黑冠、無字金額） */
  function gate(b, cx, by, s, P) {
    const Hh = Math.round(46 * s), hw = Math.round(17 * s), pw = Math.max(2, Math.round(4 * s));
    for (const sd of [-1, 1]) {
      const px0 = cx + sd * hw - (sd < 0 ? 0 : pw - 1);
      for (let j = 0; j < Hh; j++) for (let i = 0; i < pw; i++) { let c = i === 0 ? P.vL : i === pw - 1 ? P.vS : P.v; if (j < Math.round(4 * s)) c = P.k; b.px(px0 + i, by - j, c); }
    }
    const ty = by - Hh, ow = hw + Math.round(8 * s);
    for (let i = -ow; i <= ow; i++) {
      const u = Math.abs(i) / ow, lift = Math.round(Math.pow(u, 3) * 4 * s);
      b.px(cx + i, ty - 1 - lift, P.kL);
      for (let j = 0; j < Math.max(2, Math.round(2 * s)); j++) b.px(cx + i, ty + j - lift, P.k);
      for (let j = 0; j < Math.max(2, Math.round(3 * s)); j++) b.px(cx + i, ty + Math.round(2 * s) + j - lift, j === 0 ? P.vL : P.v);
    }
    const ny = ty + Math.round(10 * s), nw = hw + Math.round(4 * s);
    for (let i = -nw; i <= nw; i++) for (let j = 0; j < Math.max(2, Math.round(3 * s)); j++) b.px(cx + i, ny + j, j === 0 ? P.vL : P.vS);
    const pl = Math.max(1, Math.round(3 * s));
    b.rect(cx - pl, ty + Math.round(5 * s), pl * 2 + 1, Math.round(5 * s), P.gS);
    b.rect(cx - pl + 1, ty + Math.round(5 * s) + 1, pl * 2 - 1, Math.max(1, Math.round(5 * s) - 2), P.g);
  }
  /* 石燈籠 */
  function toro(b, x, by, P, glows) {
    b.rect(x - 3, by - 2, 7, 2, P.s); b.rect(x - 1, by - 9, 3, 7, P.s); b.px(x - 1, by - 9, P.sL);
    b.rect(x - 3, by - 11, 7, 2, P.s); b.rect(x - 2, by - 15, 5, 4, P.s); b.rect(x - 1, by - 14, 3, 2, '#ffd23a'); b.px(x, by - 14, '#fff6c0');
    b.rect(x - 4, by - 17, 9, 2, P.sS); b.rect(x - 3, by - 17, 6, 1, P.sL); b.px(x, by - 18, P.s);
    glows.push({ x, y: by - 13, col: '#ffb060', r: 9 });
  }
  /* 櫻樹 */
  function cherry(b, x, by, s, C, seed, T) {
    const q = rng(seed), th = Math.round(18 * s), lean = (q() - 0.5) * 8 * s;
    for (let j = 0; j < th; j++) { const t = j / th, w = Math.max(2, Math.round(lerp(4.5 * s, 2 * s, t))), X = Math.round(x + lean * t * t); for (let i = 0; i < w; i++) b.px(X - (w >> 1) + i, by - j, i === 0 ? T[2] : i === w - 1 ? T[0] : T[1]); }
    const tx = x + lean, ty = by - th, ends = [[tx, ty - 6 * s]];
    const nb = 3 + Math.floor(q() * 3);
    for (let k = 0; k < nb; k++) {
      const a = -Math.PI / 2 + (k / (nb - 1) - 0.5) * 2.4 + (q() - 0.5) * 0.3, L = (10 + q() * 10) * s, ex = tx + Math.cos(a) * L, ey = ty + Math.sin(a) * L * 0.7;
      line(b, tx, ty, ex, ey, T[1]); line(b, tx + 1, ty, ex + 1, ey, T[0]); ends.push([ex, ey]);
    }
    ends.forEach((e, k) => cumulus(b, e[0], e[1] + 4 * s, (16 + q() * 10) * s, (7 + q() * 6) * s, seed * 17 + k, C, false));
    for (let k = 0; k < 60 * s; k++) { const e = ends[Math.floor(q() * ends.length)], X = e[0] + (q() - 0.5) * 30 * s, Y = e[1] + (q() - 0.3) * 16 * s; if (b.alpha(X, Y)) continue; b.px(X, Y, q() < 0.5 ? C[2] : C[1]); }
    for (let k = 0; k < 4; k++) { const e = ends[1 + Math.floor(q() * (ends.length - 1))]; line(b, lerp(tx, e[0], 0.4), lerp(ty, e[1], 0.4) + 3 * s, lerp(tx, e[0], 0.8), lerp(ty, e[1], 0.8) + 3 * s, T[0]); }
  }
  function skFar(W, H) {
    const b = new Buf(W, H), F = SK.fog;
    for (let k = 0; k < 70; k++) {
      const x = hash(k * 3.1) * TW, y = 4 + hash(k * 7.7) * 42; b.px(x, y, '#fff0f8', 0.35 + hash(k) * 0.5);
      if (k % 9 === 0) { b.px(x - 1, y, '#fff0f8', 0.3); b.px(x + 1, y, '#fff0f8', 0.3); b.px(x, y - 1, '#fff0f8', 0.3); b.px(x, y + 1, '#fff0f8', 0.3); }
    }
    halo(b, 92, 108, [[78, '#ffb088', 0.07], [58, '#ffbc90', 0.1], [40, '#ffcc9c', 0.15], [27, '#ffdcaa', 0.25], [17, '#ffecc0', 0.45]]);
    disc(b, 92, 108, 11, '#fff6c8');
    /* 黃昏層雲：暗紫雲身＋底部受光金邊 */
    const q = rng(31);
    for (let k = 0; k < 12; k++) {
      const cx = q() * TW, cy = 46 + q() * 44, w = 40 + q() * 80, h = 2 + Math.floor(q() * 3);
      for (let j = -h; j <= h; j++) {
        const ww = Math.round(w * Math.sqrt(1 - (j * j) / ((h + 0.6) * (h + 0.6))));
        for (let i = -ww; i <= ww; i++) {
          const near = Math.max(0, 1 - Math.abs(wdist(cx + i, 92)) / 360);
          b.px(cx + i, cy + j, j >= h ? mix('#e88a8a', '#ffd0a0', near) : j >= h - 1 ? mix('#b0608a', '#f0a090', near) : mix('#7a4a86', '#a05a8a', near), 0.85);
        }
      }
    }
    /* 雪峰（左側受夕照，右側冷紫） */
    range(b, { peaks: [{ x: 318, h: 84, w: 150, s: 'fuji' }, { x: 760, h: 40, w: 90, s: 'cone' }], base: 122, bottom: 132, floor: 10, rough: 2, seed: 4, sl: 1.4, cols: ['#5a4686', '#6a5696', '#8a68a8', '#b07cb4', '#e8a2b8'], snow: { alt: 56, jag: 5, cols: ['#a89ccc', '#d8c8e6', '#ffeaf0'] }, fog: F, fogY0: 84, fogY1: 130, fogMax: 0.7, tex: 0.5, texY: 0.4 });
    for (let k = 0; k < 26; k++) { const x0 = 318 + (k - 13) * 7 + (hash(k) - 0.5) * 4, u = Math.abs(x0 - 318) / 150, top = Math.round(122 - 84 * SHAPE.fuji(u)) + 3; const len = 10 + hash(k * 3) * 22; for (let j = 0; j < len; j++) { const X = Math.round(x0 + (x0 - 318) * j * 0.012), Y = top + j; const v = b.get(X, Y); if (v < 0) continue; b.px(X, Y, mixI(v, K(x0 < 318 ? '#c8a8d0' : '#8a7ab0'), 0.5)); } }
    mist(b, 96, 126, F, 0.45, 3, true);
    const Hh = new Float32Array(TW); for (let i = 0; i < TW; i++) Hh[i] = 12 + per(i, 61, [3, 5, 9, 17]) * 7 + Math.max(0, 10 - Math.abs(wdist(i, 196)) * 0.25);
    range(b, { H: Hh, base: 124, bottom: 134, seed: 6, cols: ['#4e3a6a', '#5a4476', '#6c5084', '#82609a', '#c88aa8'], fog: F, fogY0: 100, fogY1: 134, fogMax: 0.6 });
    const P = { stS: '#5a4870', st: '#7a6886', st2: '#867494', stL: '#c8a0b0', wall: '#f4e4ee', wallS: '#a894b8', win: '#3d3756', lit: '#ffd23a', skirt: '#4a4064', roof: '#3d3756', roofL: '#5c5078', roofS: '#2b2640', rim: '#f0a8b8', gold: '#f0b42e' };
    const kb = new Buf(W, H); keep(kb, 196, 114, P);
    for (let i = 0; i < kb.c.length; i++) if (kb.a[i]) kb.c[i] = mixI(kb.c[i], K(F), 0.14);
    b.stamp(kb);
    mist(b, 108, 134, F, 0.5, 8, true);
    for (const L of [[150, 40], [166, 36], [800, 28]]) { const C2 = '#4a3a5a'; b.px(L[0], L[1], C2); b.px(L[0] - 1, L[1] - 1, C2); b.px(L[0] + 1, L[1] - 1, C2); b.px(L[0] - 2, L[1] - 1, C2, 0.5); b.px(L[0] + 2, L[1] - 1, C2, 0.5); }
    return finish(b);
  }
  function skMid(W, H) {
    const b = new Buf(W, H), F = SK.fog, glows = [], q = rng(41);
    /* 遠方林線（暗紫＋零星櫻色） */
    const tl = x => 104 + per(x, 71, [4, 9, 19, 37]) * 8;
    for (let i = 0; i < TW; i++) { const top = Math.round(tl(i)); for (let y = top; y < 142; y++) { const n = fbm(i, y, 10, 2, 2); b.px(i, y, mixI(K(n > 0.62 ? '#a86a96' : n > 0.45 ? '#7a5486' : '#664676'), K(F), dq(0.35 + (y - top) / 60, i, y, 5))); } }
    const TC = ['#8a5a8e', '#b0739e', '#d08eae', '#e8aac0'].map(c => mix(c, F, 0.42));
    for (let k = 0; k < 60; k++) { const x = q() * TW; cumulus(b, x, tl(x) + 4, 18 + q() * 16, 6 + q() * 6, 50 + k, TC, false); }
    mist(b, 100, 140, F, 0.4, 5, true);
    /* 城壁：石垣＋白漆喰＋黑瓦頂 */
    const wall = (x0, x1) => {
      for (let x = x0; x < x1; x++) {
        for (let y = 122; y < 142; y++) { const r = Math.floor((y - 122) / 4), blk = mod(x + (r % 2) * 4, 8); const c = blk === 0 || (y - 122) % 4 === 3 ? '#5a4a6a' : (hash(Math.floor((x + (r % 2) * 4) / 8) * 7 + r) < 0.5 ? '#86749a' : '#7a6a8c'); b.px(x, y, mixI(K(c), K(F), 0.2)); }
        for (let y = 111; y < 122; y++) b.px(x, y, mixI(K(y === 121 ? '#9a88aa' : '#eadcea'), K(F), 0.15));
        b.px(x, 108, '#8a7aa0'); b.px(x, 109, '#3d3756'); b.px(x, 110, '#2b2640');
        if (mod(x, 14) === 0) b.rect(x, 114, 2, 3, '#3d3756');
      }
    };
    wall(430, 640); wall(760, 1010);
    /* 參道石階與三重鳥居（由遠而近） */
    const GP = { v: '#c8323a', vL: '#f86a4a', vS: '#7a2232', k: '#2b2640', kL: '#6a5a86', g: '#f0b42e', gS: '#b8701c' };
    const fogP = t => { const o = {}; Object.keys(GP).forEach(k => o[k] = IH(mix(GP[k], F, t))); return o; };
    gate(b, 262, 128, 0.62, fogP(0.35));
    gate(b, 262, 134, 0.82, fogP(0.18));
    for (let j = 0; j < 6; j++) { const w = 20 + j * 4, y = 136 + j; b.rect(262 - w, y, w * 2 + 1, 1, j % 2 ? '#8a7a96' : '#b4a2b8'); }
    gate(b, 262, 141, 1.08, GP);
    const TP = { s: '#8a7a92', sL: '#c4b0c0', sS: '#5a4a6a' };
    toro(b, 222, 141, TP, glows); toro(b, 302, 141, TP, glows);
    toro(b, 470, 122, TP, glows); toro(b, 820, 122, TP, glows);
    /* 滿開櫻樹 */
    const T = ['#3a2438', '#5a3448', '#8a5468'];
    [[110, 0.7], [600, 0.75], [720, 0.68], [820, 0.72]].forEach((t, k) => cherry(b, t[0], 126, t[1], SK.bl.map(c => IH(mix(c, F, 0.3))), 300 + k * 7, T.map(c => IH(mix(c, F, 0.35)))));
    [[40, 1.25], [150, 1.0], [356, 1.35], [540, 1.15], [660, 1.4], [905, 1.05]].forEach((t, k) => cherry(b, t[0], 141, t[1], SK.bl, 100 + k * 13, T));
    /* 落英 */
    for (let k = 0; k < 260; k++) { const x = q() * TW, y = 108 + q() * 34; if (!b.alpha(x, y)) continue; b.px(x, y, q() < 0.6 ? '#ffd2dc' : '#f2a4ba'); }
    mist(b, 128, 142, F, 0.3, 9, true);
    return finish(b, { glows });
  }
  function skGround(W, H) {
    const b = new Buf(W, H), T0 = 140, q = rng(51);
    const G = ['#8a7e94', '#998ca0', '#a89aac'], GN = ['#6e6480', '#7c708c', '#8a7e98'];
    for (let y = T0; y < H; y++) { const t = (y - T0) / (H - T0); for (let x = 0; x < TW; x++) { const n = fbm(x, y * 2, 40, 3, 3) + (hash(x * 3.7 + y * 11.1) - 0.5) * 0.25; const ci = n > 0.6 ? 2 : n > 0.42 ? 1 : 0; b.px(x, y, mix(G[ci], GN[ci], t)); } }
    /* 砂礫顆粒 */
    for (let y = T0; y < H; y++) for (let x = 0; x < TW; x++) { const h = hash(x * 12.9898 + y * 78.233), s = (y - T0) / 130; if (h < 0.035) b.px(x, y, mix('#c4b8c8', '#a89cb0', s)); else if (h > 0.975) b.px(x, y, mix('#6e6282', '#5a5070', s)); }
    /* 枯山水耙紋：條距由後 3px 漸增至前 8px，遇庭石改為同心環 */
    const rocks = [[120, 158, 10, 3], [560, 162, 12, 4], [860, 250, 20, 7], [400, 256, 16, 6]];
    const inRock = (x, y, m) => rocks.some(r => { const dx = wdist(x, r[0]) / (r[2] * m), dy = (y - r[1]) / (r[3] * m); return dx * dx + dy * dy < 1; });
    { let y = T0 + 2, k = 0; while (y < H) { const sp = Math.max(3, Math.round(3 + (y - T0) / 24)); for (let x = 0; x < TW; x++) { const yy = Math.round(y + Math.sin(x / 47 + k * 0.7) * 0.8 * (1 + (y - T0) / 80)); if (inRock(x, yy, 2.5)) continue; const wl = 0.5 + 0.5 * Math.sin(2 * Math.PI * (x - 120) / TW); b.tint(x, yy, '#3e3458', 0.42); if (sp > 4) b.tint(x, yy + 1, '#4e4466', 0.18); b.tint(x, yy - 1, wl > 0.5 ? '#f4d4d4' : '#d8c8dc', 0.34); } y += sp; k++; } }
    rocks.forEach(r => { const st = 0.35 + (r[1] - T0) / 500; for (let m = 1.4; m < 2.5; m += st) { const rx = Math.round(r[2] * m), ry = Math.max(2, Math.round(r[3] * m)), seen = {}; for (let a = 0; a < 900; a++) { const t = a / 900 * Math.PI * 2, x = r[0] + Math.round(Math.cos(t) * rx), y = r[1] + Math.round(Math.sin(t) * ry), kk = x + ',' + y; if (seen[kk]) continue; seen[kk] = 1; b.tint(x, y, '#3e3458', 0.42); b.tint(x, y - 1, '#f0d4d8', 0.3); } } });
    /* 參道石板（向 240,-220 收斂） */
    const pc = 240;
    { let y = T0 + 1, row = 0; while (y < H) { const hh = Math.max(3, Math.round(3 + (y - T0) / 22)), k = (y + 220) / 490, hw = Math.round(64 * k * 0.8), n = 3 + (row % 2); for (let j = 0; j < hh && y + j < H; j++) for (let x = -hw; x <= hw; x++) { const u = (x + hw) / (2 * hw), v = u * n + (row % 2) * 0.5, ti = Math.floor(v), seam = Math.abs(v - Math.round(v)) * (2 * hw) / n < 0.6; const tone = hash(ti * 7.3 + row * 3.1); let c = tone < 0.33 ? '#a49aa8' : tone < 0.66 ? '#b0a6b2' : '#9a90a0'; if (j === 0 || seam || Math.abs(x) === hw) c = '#5e5470'; else if (j === 1) c = '#d4c4c8'; b.px(pc + x, y + j, mix(c, '#3a3448', (y - T0) / (H - T0) * 0.15)); } y += hh; row++; } }
    /* 後方橫向石板道（沿城牆） */
    for (let y = 141; y < 152; y++) for (let x = 0; x < TW; x++) { if (Math.abs(wdist(x, pc)) < 34) continue; const r = Math.floor((y - 141) / 4), seam = mod(x + r * 5, 13) === 0 || (y - 141) % 4 === 3; b.px(x, y, seam ? '#6a6078' : (y - 141) % 4 === 0 ? '#c4b8c4' : '#a89eae'); }
    /* 庭石（頂部覆苔、受夕照粉邊） */
    rocks.forEach(r => { const rx = r[2], ry = r[3] + 2; ell(b, r[0] + 2, r[1] + 1, rx, Math.max(1, ry - 2), '#4a3e5c', 0.6); ell(b, r[0], r[1] - ry + 2, rx, ry, '#5e5270'); ell(b, r[0] - 1, r[1] - ry + 1, rx - 2, ry - 1, '#7a6c88'); ell(b, r[0] - 3, r[1] - ry, Math.max(1, rx - 6), Math.max(1, ry - 3), '#a08aa0'); for (let i = 0; i < rx * 2; i++) { const xx = r[0] - rx + Math.round(q() * rx * 2), yy = r[1] - ry * 2 + 3 + Math.round(q() * 2); b.px(xx, yy, q() < 0.5 ? '#6a8a58' : '#8aa86a'); } });
    /* 庭石周圍苔蘚 */
    rocks.forEach(r => { for (let k = 0; k < r[2] * 5; k++) { const a = q() * Math.PI * 2, m = 1 + q() * 0.35, x = r[0] + Math.cos(a) * r[2] * m, y = r[1] + Math.sin(a) * r[3] * m * 0.9; if (Math.sin(a) < -0.2) continue; b.px(x, y, q() < 0.5 ? '#5e7a58' : '#7a9a62'); if (q() < 0.4) b.px(x + 1, y, '#4a6450'); } });
    /* 飛石：由前方斜向右後方 */
    for (let k = 0; k < 8; k++) { const t = k / 7, X = Math.round(640 + t * 150 + Math.sin(t * 7) * 14), Y = Math.round(262 - t * 108), s = (Y - T0) / 130, rx = Math.round(4 + s * 8), ry = Math.max(1, Math.round(rx / 3.2));
      ell(b, X + 1, Y + 1, rx, ry, '#3e3458', 0.5); ell(b, X, Y, rx, ry, '#7c7088'); ell(b, X - 1, Y - 1, Math.max(1, rx - 2), Math.max(1, ry - 1), '#9c8ea2'); b.rect(X - rx + 3, Y - ry, Math.max(1, rx - 4), 1, '#d8bcc4'); if (k % 3 === 1) { b.px(X + rx - 2, Y + ry, '#6a8a58'); b.px(X + rx - 1, Y + ry, '#5e7a58'); } }
    /* 夕照：一側暖光、一側冷影（大尺度明暗） */
    for (let y = T0; y < H; y++) for (let x = 0; x < TW; x++) { const w = 0.5 + 0.5 * Math.sin(2 * Math.PI * (x - 120) / TW); b.tint(x, y, w > 0.5 ? '#ffc8a8' : '#5a4a7a', Math.abs(w - 0.5) * 0.14); }
    /* 夕陽拉長的樹影（向右下斜） */
    for (const sx of [40, 150, 356, 540, 660, 905]) { for (let k = 0; k < 120; k++) { const X = sx + k * 1.8, Y = 142 + k * 0.42, w = 10 + k * 0.12; for (let i = -w; i <= w; i++) { const n = fbm(X + i, Y * 3, 16, sx, 2); if (n > 0.45) b.tint(X + i * 0.3, Y + i * 0.12, '#3a2a5a', 0.12 * (1 - k / 120)); } } }
    /* 花瓣：近大遠小，偶成小堆 */
    for (let k = 0; k < 900; k++) { const x = q() * TW, y = T0 + 2 + Math.pow(q(), 0.85) * (H - T0 - 2), s = (y - T0) / 60, c = ['#ffd2dc', '#f2a4ba', '#e888a6', '#fff0f4'][Math.floor(q() * 4)]; b.px(x, y, c); if (s > 0.8 && q() < 0.7) b.px(x + 1, y, c); if (s > 1.6 && q() < 0.5) b.px(x, y - 1, '#ffe6ec'); }
    for (let k = 0; k < 70; k++) { const x = q() * TW, y = 150 + q() * 115, n = 8 + q() * 18; for (let i = 0; i < n; i++) b.px(x + (q() - 0.5) * 8, y + (q() - 0.5) * 3, q() < 0.5 ? '#f2a4ba' : '#ffd2dc'); }
    for (let x = 0; x < TW; x++) { const h = 1 + Math.round(hash(x * 0.53) * 2); for (let j = 0; j < h; j++) b.px(x, T0 - j, j === h - 1 ? '#8aa070' : '#5e7a58'); }
    for (let y = 228; y < H; y++) for (let x = 0; x < TW; x++) b.tint(x, y, '#2b2640', (y - 228) / 42 * 0.24);
    return finish(b);
  }
  function skFg(W, H) {
    const b = new Buf(W, H), glows = [], D = ['#1d1a2a', '#2b2032', '#3a2640'];
    const BL = ['#2e1830', '#4a2240', '#6e2e52', '#9a4a6c'], TB = new Buf(W, H);
    const branch = (x0, y0, x1, y1, seed, n, sz) => {
      const q = rng(seed); line(b, x0, y0, x1, y1, D[1]); line(b, x0, y0 + 1, x1, y1 + 1, D[0]); line(b, x0, y0 + 2, x1, y1 + 2, D[0]);
      for (let k = 0; k < n; k++) { const t = q(), X = lerp(x0, x1, t), Y = lerp(y0, y1, t); if (q() < 0.4) line(b, X, Y, X + (q() - 0.5) * 20, Y + 4 + q() * 10, D[1]); cumulus(TB, X + (q() - 0.5) * 10, Y + 4 + q() * 8, (9 + q() * 10) * sz, (4 + q() * 4) * sz, seed * 31 + k, BL, false); }
    };
    branch(-30, -2, 120, 30, 1, 8, 1.05); branch(20, -4, 64, 40, 2, 4, 0.9);
    branch(700, -3, 600, 22, 3, 6, 0.95); branch(660, -4, 712, 30, 4, 3, 0.85);
    /* 花簇：鋸齒花緣＋夕照粉色輪廓光（左上）＋零星花朵 */
    { const qq = rng(77);
      for (let k = 0; k < 2600; k++) { const x = Math.floor(qq() * W), y = Math.floor(qq() * 60); if (!TB.alpha(x, y)) continue; const dx = Math.round((qq() - 0.5) * 4), dy = Math.round((qq() - 0.5) * 4); if (!TB.alpha(x + dx, y + dy)) TB.px(x + dx, y + dy, qq() < 0.6 ? BL[1] : BL[2]); }
      const rim = [];
      for (let y = 0; y < 70; y++) for (let x = 0; x < W; x++) { if (!TB.alpha(x, y)) continue; if (!TB.alpha(x - 1, y) || !TB.alpha(x, y - 1)) rim.push([x, y, !TB.alpha(x - 1, y - 1) && !TB.alpha(x, y - 1)]); }
      rim.forEach(r => TB.px(r[0], r[1], r[2] ? (hash(r[0] * 1.3 + r[1] * 7.1) < 0.4 ? '#f2a4ba' : '#c86a88') : '#a85478'));
      for (let k = 0; k < 160; k++) { const x = Math.floor(qq() * W), y = Math.floor(qq() * 60); if (!TB.alpha(x, y) || !TB.alpha(x + 1, y) || !TB.alpha(x, y + 1)) continue; TB.px(x, y, '#e888a6'); TB.px(x + 1, y, '#c86a88'); TB.px(x, y + 1, '#c86a88'); if (qq() < 0.5) TB.px(x + 1, y + 1, '#ffd2dc'); }
      b.stamp(TB); }
    /* 祭典燈籠串（懸鏈線） */
    const string = (x0, x1, sag, n, seed) => {
      const yAt = x => Math.round(sag * (1 - Math.pow((2 * (x - x0) / (x1 - x0) - 1), 2)));
      for (let x = x0; x <= x1; x++) b.px(x, yAt(x), D[1]);
      for (let k = 1; k <= n; k++) {
        const x = Math.round(x0 + (x1 - x0) * k / (n + 1)), y = yAt(x) + 1, red = (k + seed) % 3 !== 0;
        const C = red ? ['#6e1a2c', '#c8323a', '#f86a4a', '#ffd23a'] : ['#86705a', '#f8ecd0', '#fffaf0', '#ffd23a'];
        b.px(x, y, D[0]); b.rect(x - 2, y + 1, 5, 1, D[0]);
        for (let j = 0; j < 6; j++) { const w = j === 0 || j === 5 ? 1 : 2; for (let i = -w; i <= w; i++) b.px(x + i, y + 2 + j, i === -w ? C[2] : i === w ? C[0] : (j >= 2 && j <= 3 && Math.abs(i) <= 1 ? C[3] : C[1])); }
        b.rect(x - 1, y + 8, 3, 1, D[0]); b.px(x, y + 9, C[0]);
        glows.push({ x, y: y + 5, col: red ? '#ff9060' : '#ffd890', r: 8 });
      }
    };
    string(150, 420, 22, 6, 0); string(780, 940, 14, 4, 1);
    /* 底部：灌木剪影與散落花瓣 */
    for (let x = 0; x < TW; x++) { const h = Math.max(0, Math.round(3 + per(x, 91, [4, 9, 21]) * 3 + hash(x) * 1.5)); for (let j = 0; j < h; j++) b.px(x, H - 1 - j, j > h - 2 ? D[1] : D[0]); }
    for (const S of [[30, 26, 12], [560, 20, 9], [880, 16, 7]]) cumulus(b, S[0], H - 2, S[1] * 2, S[2], S[0], [D[0], D[1], D[2], '#4a2a48'], true);
    for (let k = 0; k < 60; k++) { const x = hash(k * 5.1) * TW, y = H - 1 - hash(k * 2.7) * 8; if (b.alpha(x, y)) b.px(x, y, k % 2 ? '#8a3a5c' : '#c86a88'); }
    return finish(b, { glows });
  }
  ART.themes.sakura_castle = {
    name: '櫻花城郭',
    sky: ['#3a2a68', '#68408a', '#ac5c9c', '#e47a98', '#f8a88a', '#ffd2a2'],
    rays: { col: [255, 186, 150], a: 0.13, from: 0.42, n: 5 },
    fly: ['#ffc0d8', '#ffe4ee'],
    ambient: '#ffd6cc',
    far: skFar, mid: skMid, ground: skGround, fg: skFg
  };

  /* ================================================================
     3. 蒼狼草原 steppe_sky — 巨大積雲、遠山、白色氈帳、敖包藍布、風吹草浪
     ================================================================ */
  const SP = { fog: '#d6eaf6', cl: ['#a2b6da', '#d2def0', '#f2f6fc', '#fffaf0'] };
  /* 氈帳（白色圓帳，頂環、彩門、腰帶） */
  function ger(b, x, by, s, P) {
    const hw = Math.round(9 * s), wh = Math.round(6 * s), rh = Math.round(5 * s);
    for (let j = 0; j < wh; j++) for (let i = -hw; i <= hw; i++) { let c = i < -hw * 0.2 ? P.w : i < hw * 0.5 ? P.w2 : P.wS; if (j === 1 || j === wh - 2) c = i < 0 ? P.band : P.bandS; b.px(x + i, by - j, c); }
    for (let j = 0; j < rh; j++) { const w = Math.round(hw + 1 - (j + 1) * (hw - 1) / rh); for (let i = -w; i <= w; i++) b.px(x + i, by - wh - j, i < -w * 0.1 ? P.w : P.wS); }
    b.rect(x - 1, by - wh - rh, 3, 1, P.band);
    const dw = Math.max(2, Math.round(3 * s)); b.rect(x - dw + 1, by - Math.round(4 * s) + 1, dw, Math.round(4 * s), P.door); b.px(x - dw + 1, by - Math.round(4 * s) + 1, P.doorL);
    ell(b, x + 2, by + 1, hw + 2, 1, P.shadow, 0.5);
  }
  function stFar(W, H) {
    const b = new Buf(W, H), F = SP.fog, q = rng(61);
    halo(b, 118, 16, [[70, '#ffffff', 0.06], [48, '#fffaf0', 0.1], [30, '#fffaf0', 0.18], [18, '#fffaf0', 0.35]]);
    disc(b, 118, 16, 8, '#fffaf0');
    /* 卷雲絲 */
    for (let k = 0; k < 16; k++) { const x = q() * TW, y = 8 + q() * 40, L = 30 + q() * 80, sl = 0.08 + q() * 0.1; for (let t = 0; t < L; t++) b.px(x + t, y + t * sl - Math.sin(t / L * Math.PI) * 3, '#f4f8fc', 0.45 * Math.sin(t / L * Math.PI)); }
    /* 遠山（藍灰、雪頂） */
    range(b, { peaks: (() => { const o = []; for (let k = 0; k < 12; k++) o.push({ x: (k + q() * 0.7) * 80, h: 14 + q() * 22, w: 22 + q() * 26, s: q() < 0.5 ? 'cone' : 'bell' }); return o; })(), base: 122, bottom: 132, floor: 6, rough: 2, seed: 8, sl: 1.2, cols: ['#6e8cbc', '#7e9cc8', '#94b0d4', '#aac4e0', '#cce0f0'], snow: { alt: 24, jag: 4, cols: ['#b8c8e4', '#dce6f4', '#fbfdff'] }, fog: F, fogY0: 96, fogY1: 130, fogMax: 0.65 });
    /* 巨大積雲群：底部平、塔狀向上，受光在上 */
    const C = SP.cl;
    const tower = (cx, base, w, h, seed) => { cumulus(b, cx, base, w, h, seed, C, true); cumulus(b, cx + (hash(seed) - 0.5) * w * 0.3, base - h * 0.55, w * 0.55, h * 0.7, seed + 1, C, false); };
    tower(240, 98, 190, 46, 11); tower(470, 104, 120, 30, 21); tower(700, 94, 170, 52, 31); tower(900, 102, 110, 26, 41); tower(60, 102, 120, 32, 51);
    for (let k = 0; k < 14; k++) { const x = q() * TW; cumulus(b, x, 112 + q() * 6, 30 + q() * 40, 6 + q() * 6, 70 + k, C.map(c => IH(mix(c, F, 0.4))), true); }
    /* 雲底陰影線 */
    mist(b, 100, 118, F, 0.35, 4, true);
    /* 風痕 */
    for (let k = 0; k < 26; k++) { const x = q() * TW, y = 20 + q() * 80, L = 18 + q() * 50; for (let t = 0; t < L; t++) b.px(x + t, y + Math.round(Math.sin(t / 9) * 1), '#ffffff', 0.32 * Math.sin(t / L * Math.PI)); }
    /* 燕子 */
    const sw = (x, y, f) => { const rows = f ? ['k...k', '.k.k.', '..k..'] : ['.....', 'kk.kk', '..k..']; rows.forEach((r, j) => { for (let i = 0; i < 5; i++) if (r[i] === 'k') b.px(x + i, y + j, '#2b3456'); }); };
    [[180, 40, 1], [196, 46, 0], [520, 30, 1], [536, 34, 0], [560, 28, 1], [810, 50, 0]].forEach(s => sw(s[0], s[1], s[2]));
    return finish(b);
  }
  function stMid(W, H) {
    const b = new Buf(W, H), F = SP.fog, q = rng(71);
    const hill = (base, amp, ks, seed, cols, fogT, shadowSeed) => {
      const Hh = new Float32Array(TW); for (let i = 0; i < TW; i++) Hh[i] = amp * (0.55 + 0.45 * per(i, seed, ks));
      for (let i = 0; i < TW; i++) {
        const top = Math.round(base - Hh[i]), sl = (Hh[mod(i + 3, TW)] - Hh[mod(i - 3, TW)]) / 6;
        for (let y = top; y < 142; y++) {
          const d = y - top, n = fbm(i, y * 2, 24, seed, 2);
          let ci = clamp(Math.round(1 + sl * 2.2 + (n - 0.5) * 1.4 - d * 0.02), 0, 3);
          let c = K(cols[ci]);
          if (d === 0) c = K(cols[3]);
          const cs = fbm(i, y * 3, 160, shadowSeed, 2); if (cs > 0.62) c = mixI(c, K('#2a4a6a'), 0.22);
          b.px(i, y, mixI(c, K(F), fogT));
        }
      }
      return Hh;
    };
    hill(112, 18, [2, 3, 7], 81, ['#5e8a6a', '#6e9a72', '#82ac7c', '#a2c494'], 0.45, 3);
    mist(b, 98, 120, F, 0.35, 2, true);
    const Hm = hill(124, 20, [2, 5, 9], 82, ['#4e8048', '#5e9050', '#74a45c', '#9cc478'], 0.18, 5);
    /* 氈帳群與炊煙 */
    const GP = { w: '#fbf4e4', w2: '#ece2ce', wS: '#bcb4a8', band: '#c8323a', bandS: '#86303e', door: '#e8945a', doorL: '#f0b42e', shadow: '#2a4a3a' };
    for (const g of [[318, 1.0], [352, 0.85], [384, 0.75], [612, 0.9], [640, 0.7], [860, 0.8]]) {
      const by = Math.round(124 - Hm[mod(g[0], TW)]) + 3; ger(b, g[0], by, g[1], GP);
      if (g[1] >= 0.85) for (let t = 0; t < 40; t++) { const X = g[0] + t * 1.2, Y = by - 12 * g[1] - t * 0.35 - Math.sin(t / 5) * 1.5; b.px(X, Y, '#f4f6f8', 0.5 * (1 - t / 40)); if (t < 20) b.px(X + 1, Y, '#e4e8ee', 0.35 * (1 - t / 40)); }
    }
    /* 敖包（石堆＋藍布＋長桿） */
    const ox = 168, oy = Math.round(124 - Hm[ox]) + 2;
    for (let j = 0; j < 11; j++) { const w = Math.round(9 - j * 0.75); for (let i = -w; i <= w; i++) { const n = hash((ox + i) * 3.1 + j * 7.7); b.px(ox + i, oy - j, i < -w * 0.3 ? (n < 0.5 ? '#b8b0a0' : '#a09888') : n < 0.5 ? '#7a7468' : '#8a8478'); } }
    for (let j = 0; j < 30; j++) b.px(ox, oy - 10 - j, j < 2 ? '#5a3420' : '#8e5a34');
    b.px(ox, oy - 41, '#f0b42e');
    const cloth = ['#46b8f0', '#62a0e8', '#fffaf0', '#46b8f0', '#b8f4ff'];
    for (let k = 0; k < 9; k++) { const y0 = oy - 38 + k * 3, L = 8 + (k % 3) * 3; for (let t = 1; t < L; t++) b.px(ox + t, y0 + Math.round(t * 0.25 + Math.sin(t / 2 + k) * 0.8), cloth[k % 5]); }
    for (let k = 0; k < 7; k++) { const a = -1.2 + k * 0.4, L = 6 + (k % 3) * 2; line(b, ox, oy - 9, ox + Math.cos(a) * L * 0.6, oy - 9 + Math.sin(a) * L, k % 2 ? '#5a3420' : '#8e5a34'); }
    { const x0 = ox, y0 = oy - 26, x1 = ox + 34, y1 = oy + 2; b.rect(x1, y1 - 8, 1, 8, '#5a3420'); for (let t = 0; t <= 34; t++) { const u = t / 34, X = Math.round(lerp(x0, x1, u)), Y = Math.round(lerp(y0, y1 - 8, u) + Math.sin(u * Math.PI) * 4); b.px(X, Y, '#5a3420'); if (t % 3 === 1) { const c = ['#46b8f0', '#fffaf0', '#f86a4a', '#6ad09a', '#f0b42e'][(t / 3 | 0) % 5]; b.px(X, Y + 1, c); b.px(X + 1, Y + 1, c); b.px(X, Y + 2, c); b.px(X + 1, Y + 2, c); } } }
    /* 吃草的馬與羊群 */
    const horse = (x, y, c, cs) => { const rows = ['.......c.', 'cccccccc.', 'ccccccc..', '.c.c.c.c.']; rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === 'c') b.px(x + i, y + j, j === 0 || i < 2 ? cs : c); }); b.px(x - 1, y + 1, c); b.px(x + 7, y + 3, c); b.px(x + 8, y + 3, c); };
    horse(470, Math.round(124 - Hm[470]) + 4, '#6a4028', '#8e5a34'); horse(486, Math.round(124 - Hm[486]) + 6, '#3d3036', '#5a4a48'); horse(760, Math.round(124 - Hm[760]) + 5, '#a8784a', '#c89a68');
    for (let k = 0; k < 26; k++) { const x = 520 + q() * 70, y = Math.round(124 - Hm[Math.round(x) % TW]) + 4 + q() * 8; b.rect(x, y, 2, 1, '#fbf6ec'); b.px(x, y + 1, '#c8c0b0'); }
    /* 近丘（強綠、帶花） */
    hill(136, 10, [3, 7, 13], 83, ['#467a3e', '#548a44', '#6a9c50', '#8cba64'], 0.05, 7);
    for (let k = 0; k < 400; k++) { const x = q() * TW, y = 118 + q() * 24; const v = b.get(x, y); if (v < 0) continue; b.px(x, y, ['#f8e070', '#fffaf0', '#b06ae0', '#f86a4a'][k % 4]); }
    return finish(b);
  }
  function stGround(W, H) {
    const b = new Buf(W, H), T0 = 140, q = rng(91);
    const GF = ['#5a8c46', '#689a4e', '#7aaa5a', '#94be6a'], GN = ['#46783a', '#548642', '#64964a', '#7aa858'];
    const track = x => 186 + 10 * per(x, 93, [2, 3]);
    for (let y = T0; y < H; y++) {
      const t = (y - T0) / (H - T0), sc = 1 + t * 2.2;
      for (let x = 0; x < TW; x++) {
        const n = fbm(x, y * 2.4, 48, 7, 3);
        const wave = Math.sin(x * 0.045 / sc - y * 0.22 + per(x, 95, [3, 7]) * 2.2 + n * 2.5);
        const blade = hash(Math.floor(x / Math.max(1, Math.round(sc))) * 3.3 + Math.floor((y + x * 0.35) / Math.max(1, Math.round(sc))) * 1.7);
        let L = (n - 0.5) * 1.4 + wave * 0.45 + (blade - 0.5) * 0.6;
        let ci = L > 0.55 ? 3 : L > 0.05 ? 2 : L > -0.45 ? 1 : 0;
        let c = mix(GF[ci], GN[ci], t);
        const dt = Math.abs(y - track(x)) - (2 + t * 6);
        if (dt < 0 && Math.abs(dt) > 1 + t) { const e = hash(x * 1.7 + y * 3.1); c = mix(e < 0.5 ? '#a08868' : '#8a7458', '#6a5240', t * 0.5); }
        else if (dt < 0) c = mix(c, K('#8a7458'), 0.5);
        const cs = fbm(x, y * 2.5, 240, 13, 2); if (cs > 0.6) c = mixI(c, K('#24405a'), 0.18);
        b.px(x, y, mixI(mixI(c, K('#6e7a6c'), 0.14), K('#2b3a40'), t * 0.12));
      }
    }
    /* 風吹草撮（全部向右傾） */
    for (let k = 0; k < 520; k++) { const x = q() * TW, y = 144 + Math.pow(q(), 0.75) * 126; if (Math.abs(y - track(x)) < 5) continue; const s = 0.7 + (y - T0) / 30; tuft(b, x, y, s, ['#3e6a34', '#6a9c4c', '#b4d880'], 1.4, 5000 + k); }
    /* 野花：黃、白、紫、紅 */
    for (let k = 0; k < 300; k++) {
      const x = q() * TW, y = q() < 0.5 ? 142 + q() * 16 : 226 + q() * 44, s = (y - T0) / 50, c = ['#f8e070', '#fffaf0', '#b06ae0', '#f86a4a', '#62a0e8'][Math.floor(q() * 5)];
      if (Math.abs(y - track(x)) < 5) continue;
      b.px(x, y, c); if (s > 1.2) { b.px(x + 1, y, c); b.px(x, y + 1, '#3e6a34'); } if (s > 2) { b.px(x, y - 1, c); b.px(x + 1, y - 1, '#fff6c0'); }
    }
    /* 石塊 */
    for (let k = 0; k < 16; k++) { const x = q() * TW, y = 150 + q() * 110, s = 1 + Math.round((y - T0) / 40); ell(b, x, y, s + 1, s, '#6a6e72'); ell(b, x - 1, y - 1, s, Math.max(1, s - 1), '#9a9c98'); }
    for (let x = 0; x < TW; x++) { const h = 1 + Math.round(hash(x * 0.71) * 3); for (let j = 0; j < h; j++) b.px(x + Math.round(j * 0.5), T0 - j, j === h - 1 ? '#a2c878' : '#6a9c50'); }
    for (let y = 230; y < H; y++) for (let x = 0; x < TW; x++) b.tint(x, y, '#1d2a2a', (y - 230) / 40 * 0.2);
    return finish(b);
  }
  function stFg(W, H) {
    const b = new Buf(W, H), D = ['#14261c', '#1d3424', '#2a4a30', '#3e6a3a'];
    /* 底部被風吹彎的長草葉 */
    for (let x = 0; x < TW; x++) { const h = Math.max(0, Math.round(4 + per(x, 97, [5, 11, 23]) * 3 + hash(x) * 2)); for (let j = 0; j < h; j++) b.px(x, H - 1 - j, D[0]); }
    const blade = (x, h, bend, c) => { for (let j = 0; j < h; j++) { const t = j / h, X = x + Math.round(bend * t * t * h); b.px(X, H - 1 - j, t > 0.75 ? c[2] : t > 0.4 ? c[1] : c[0]); if (t < 0.5) b.px(X + 1, H - 1 - j, c[0]); } };
    const q = rng(99);
    for (let k = 0; k < 260; k++) { const x = q() * TW, cl = Math.min(Math.abs(wdist(x, 30)), Math.abs(wdist(x, 470)), Math.abs(wdist(x, 760))); const h = cl < 50 ? 14 + q() * 24 : 4 + q() * 9; blade(x, Math.round(h), 0.5 + q() * 0.5, [D[0], D[1], q() < 0.3 ? D[3] : D[2]]); }
    /* 木柵 */
    const W0 = ['#1d1a2a', '#2e2420', '#5a3420'];
    for (const px of [650, 690, 730, 770]) { const h = 30 + (px % 3) * 2; for (let j = 0; j < h; j++) { b.px(px, H - 1 - j, W0[2]); b.px(px + 1, H - 1 - j, W0[1]); b.px(px + 2, H - 1 - j, W0[0]); } b.px(px + 1, H - h, W0[2]); }
    for (const ry of [H - 14, H - 24]) for (let x = 640; x < 784; x++) { const y = ry + Math.round((x - 640) * 0.03); b.px(x, y, W0[2]); b.px(x, y + 1, W0[0]); }
    for (let k = 0; k < 40; k++) { const x = 640 + q() * 140; blade(x, Math.round(6 + q() * 10), 0.6, [D[0], D[1], D[2]]); }
    /* 掠過的近景燕子 */
    const rows = ['kk.......kk', '.kkk...kkk.', '...kkkkk...', '....kkk....', '.....k.....'];
    rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === 'k') b.px(300 + i, 22 + j, j === 2 && i === 7 ? '#c8323a' : '#1d2340'); });
    return finish(b, { glows: [] });
  }
  ART.themes.steppe_sky = {
    name: '蒼狼草原',
    sky: ['#2a66c4', '#3a84d8', '#5aa4e8', '#8cc6f0', '#c2e2f6', '#e8f6fa'],
    rays: { col: [255, 252, 236], a: 0.08, from: 0.08, n: 3 },
    fly: ['#fffaf0', '#f8f0c0'],
    ambient: null,
    far: stFar, mid: stMid, ground: stGround, fg: stFg
  };

  /* ================================================================
     4. 黃金沙海 desert_dunes — 白熾烈日、金色巨丘、金字塔、青金石柱、綠洲
     ================================================================ */
  const DS = { fog: '#fce6c0', sand: ['#a06a40', '#c48848', '#e6b26a', '#f6cc8a', '#fff0c0'] };
  /* 原創象形符號（3×3 小紋：圓、波、三角、杖、點） */
  const GLY = [['.g.', 'g.g', '.g.'], ['g..', '.g.', '..g'], ['...', 'ggg', '.g.'], ['.g.', '.g.', 'ggg'], ['g.g', '...', 'g.g'], ['ggg', 'g..', 'g..'], ['.g.', 'ggg', '.g.'], ['g.g', 'g.g', '.g.']];
  function glyphBand(b, x, y, w, h, P, seed) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) b.px(x + i, y + j, j === 0 || j === h - 1 ? P.gold : (i < w * 0.35 ? P.lap : P.lapS));
    if (h >= 5) for (let gx = 1; gx + 3 <= w; gx += 4) { const g = GLY[Math.floor(hash(seed + gx * 1.7) * GLY.length)]; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) if (g[j][i] === 'g') b.px(x + gx + i, y + 1 + j + ((h - 5) >> 1), P.gold); }
  }
  /* 砂岩柱（蓮花柱頭、青金石紋帶） */
  function pillar(b, x, by, h, w, P, broken, seed) {
    b.rect(x - 1, by - 2, w + 2, 2, P.sS); b.rect(x - 1, by - 2, w + 2, 1, P.sL);
    const top = broken ? Math.round(h * broken) : h;
    for (let j = 2; j < top; j++) for (let i = 0; i < w; i++) {
      let c = i === 0 ? P.sL : i < w * 0.45 ? P.s : i < w - 1 ? P.sS : P.sD;
      if (i % 2 === 1 && i < w - 1 && j % 7 !== 0) c = IH(mix(c, P.sD, 0.18));
      b.px(x + i, by - j, c);
    }
    for (const f of [0.3, 0.62]) if (f * h + 5 < top) glyphBand(b, x, by - Math.round(f * h) - 5, w, 5, P, seed + f * 10);
    if (broken) { for (let i = 0; i < w; i++) { const d = Math.round(hash(seed + i) * 3); for (let j = 0; j < d; j++) b.clear(x + i, by - top + j + 1); b.px(x + i, by - top + d, P.sL); } return; }
    for (let j = 0; j < 6; j++) { const ww = w + Math.round(j * 1.1); for (let i = 0; i < ww; i++) { const X = x - Math.round((ww - w) / 2) + i; b.px(X, by - h - j, j === 5 ? P.sL : (i % 3 === 0 ? P.tq : i < ww * 0.5 ? P.s : P.sS)); } }
    b.rect(x - 4, by - h - 8, w + 8, 2, P.sS); b.rect(x - 4, by - h - 8, w + 8, 1, P.sL);
  }
  function palmTree(b, x, by, h, P, seed, lean) {
    const q = rng(seed); lean = lean === undefined ? (q() - 0.5) * 16 : lean;
    let cx = x, cy = by;
    for (let j = 0; j < h; j++) { const t = j / h; cx = x + Math.round(lean * t * t); cy = by - j; const ring = j % 3 === 0; b.px(cx - 1, cy, ring ? P.tS : P.tL); b.px(cx, cy, ring ? P.tS : P.t); b.px(cx + 1, cy, P.tS); }
    const n = 8 + Math.floor(q() * 3);
    for (let k = 0; k < n; k++) {
      const a = -Math.PI + (k / (n - 1)) * Math.PI + (q() - 0.5) * 0.35, L = 12 + q() * 8, dr = 0.9 + q() * 0.6;
      for (let t = 0; t < L; t++) {
        const X = cx + Math.cos(a) * t, Y = cy + Math.sin(a) * t * 0.55 + dr * t * t / L * 0.9;
        b.px(X, Y, t < 3 ? P.f2 : P.f1);
        const ll = Math.max(0, Math.round((1 - t / L) * 4));
        for (let d = 1; d <= ll; d++) b.px(X + (Math.cos(a) > 0 ? 1 : -1) * Math.round(d * 0.3), Y + d, d === 1 ? P.f1 : P.f0);
        if (t % 2 === 0 && Math.sin(a) < -0.3) b.px(X, Y - 1, P.f2);
      }
    }
    for (let k = 0; k < 5; k++) b.px(cx - 2 + Math.floor(q() * 5), cy + 1 + Math.floor(q() * 2), k % 2 ? '#6a3418' : '#a8582e');
  }
  function dsFar(W, H) {
    const b = new Buf(W, H), F = DS.fog;
    halo(b, 252, 36, [[96, '#fff4d4', 0.06], [70, '#fff2cc', 0.09], [50, '#fff6dc', 0.15], [34, '#fffaf0', 0.26], [22, '#fffaf0', 0.5]]);
    disc(b, 252, 36, 14, '#fffaf0');
    for (let i = -170; i <= 170; i++) { const a = 0.4 * (1 - Math.abs(i) / 170); b.px(252 + i, 36, '#fffaf0', a); if (Math.abs(i) < 90) { b.px(252 + i, 35, '#fffaf0', a * 0.4); b.px(252 + i, 37, '#fffaf0', a * 0.4); } }
    for (let j = -60; j <= 60; j++) b.px(252, 36 + j, '#fffaf0', 0.3 * (1 - Math.abs(j) / 60));
    /* 遠方巨丘 */
    const q = rng(101), pk = (n, h0, h1, w0, w1) => { const o = []; for (let k = 0; k < n; k++) o.push({ x: (k + q() * 0.7) * TW / n, h: h0 + q() * (h1 - h0), w: w0 + q() * (w1 - w0), s: 'dune' }); return o; };
    range(b, { peaks: pk(7, 26, 52, 90, 150), base: 120, bottom: 132, floor: 6, rough: 1, seed: 21, sl: 2.2, cols: ['#d29a5e', '#e2b070', '#eec484', '#f8d698', '#fff0c8'], fog: F, fogY0: 70, fogY1: 128, fogMax: 0.75 });
    /* 金字塔（左受光面、右陰影面、層理） */
    const pyr = (cx, by, hw, hh) => {
      for (let j = 0; j < hh; j++) { const w = Math.round(hw * (1 - j / hh)); for (let i = -w; i <= w; i++) { let c = i < 0 ? '#f6d08e' : '#c48e5a'; if (j % 3 === 0) c = i < 0 ? '#e8bc7c' : '#b07e50'; if (i === -w) c = '#fff0c4'; if (i === 0) c = '#fce2a8'; b.px(cx + i, by - j, mixI(K(c), K(F), 0.3 + (1 - j / hh) * 0.15)); } }
      b.px(cx, by - hh, '#fff09a'); b.px(cx - 1, by - hh + 1, '#fff09a'); b.px(cx, by - hh + 1, '#f0b42e');
    };
    pyr(150, 118, 46, 46); pyr(222, 120, 30, 30); pyr(318, 121, 36, 36); pyr(700, 122, 22, 22);
    range(b, { peaks: pk(6, 10, 26, 70, 120), base: 128, bottom: 136, floor: 4, rough: 1, seed: 23, sl: 2.4, cols: ['#c48848', '#d8a060', '#e8b874', '#f4cc8a', '#fff0c0'], fog: F, fogY0: 100, fogY1: 136, fogMax: 0.5 });
    /* 熱浪：地平線附近波動的亮紋 */
    for (let y = 112; y < 136; y++) for (let x = 0; x < TW; x++) { if (!b.alpha(x, y)) continue; const w = Math.sin(x * 0.11 + y * 1.9) * Math.sin(x * 0.023 + y * 0.4); if (w > 0.55) b.tint(x, y, '#fff6dc', 0.35); }
    mist(b, 108, 136, F, 0.4, 9, true);
    return finish(b);
  }
  function dsMid(W, H) {
    const b = new Buf(W, H), F = DS.fog, q = rng(111), glows = [];
    /* 近丘 */
    range(b, { peaks: (() => { const o = []; for (let k = 0; k < 6; k++) o.push({ x: (k + q() * 0.6) * 160, h: 10 + q() * 16, w: 70 + q() * 60, s: 'dune' }); return o; })(), base: 142, bottom: 143, floor: 6, rough: 1, seed: 25, sl: 2.5, cols: ['#b67c44', '#cc9454', '#e0ac68', '#f0c47e', '#ffe6b0'], fog: F, fogY0: 110, fogY1: 150, fogMax: 0.35 });
    const P = { s: '#e0b478', sL: '#f8dcaa', sS: '#b88452', sD: '#8a5e3c', lap: '#33479c', lapS: '#1c2252', gold: '#f0b42e', tq: '#1e8aa0' };
    /* 塔門（左）與柱廊 */
    const py0 = 140;
    for (let j = 0; j < 58; j++) { const hw = Math.round(22 - j * 0.09); for (let i = -hw; i <= hw; i++) { let c = i < -hw + 2 ? P.sL : i < 6 ? P.s : P.sS; if (j % 6 === 5) c = IH(mix(c, P.sD, 0.35)); const brk = 52 + Math.round(hash(i * 3.1) * 4); if (j > brk && i > 4) continue; b.px(338 + i, py0 - j, c); } }
    glyphBand(b, 318, py0 - 40, 40, 7, P, 5); glyphBand(b, 318, py0 - 28, 40, 5, P, 9);
    for (let j = 0; j < 14; j++) for (let i = -5; i <= 5; i++) b.px(338 + i, py0 - j, j > 11 ? P.sS : '#3a2430');
    for (let j = 0; j < 3; j++) b.rect(366 - j * 2, py0 - 3 + j, 150 + j * 4, 1, j === 0 ? P.sL : j === 1 ? P.s : P.sS);
    const cols = [[372, 44, 0], [394, 46, 0], [416, 46, 0], [438, 44, 0.55], [460, 46, 0], [482, 44, 0.35]];
    cols.forEach((c, k) => pillar(b, c[0], py0 - 3, c[1], 8, P, c[2], 40 + k * 7));
    for (let i = 366; i < 430; i++) { b.px(i, py0 - 3 - 54, P.sL); for (let j = 1; j < 6; j++) b.px(i, py0 - 3 - 54 + j, j === 5 ? P.sD : i < 380 ? P.s : P.sS); }
    glyphBand(b, 370, py0 - 3 - 53, 56, 4, P, 77);
    pillar(b, 780, 140, 40, 7, P, 0, 90); pillar(b, 800, 140, 42, 7, P, 0.4, 91); pillar(b, 822, 140, 40, 7, P, 0.7, 92);
    /* 綠洲：水池＋棕櫚＋蘆葦 */
    const wy0 = 128, wy1 = 142;
    const pal = new Buf(W, H);
    const PP = { t: '#8e5a34', tL: '#c88a54', tS: '#5a3420', f0: '#1a4a46', f1: '#2a8a6c', f2: '#8ac860' };
    [[120, 40, 1], [148, 30, 2], [212, 46, 3], [248, 28, 4], [92, 24, 5], [600, 36, 6], [900, 42, 7], [930, 26, 8]].forEach(t => palmTree(pal, t[0], 136, t[1], PP, t[2]));
    for (let x = 70; x < 280; x++) { const e = Math.min(x - 70, 280 - x), d = 5 + Math.round(per(x, 113, [9, 17]) * 2); for (let y = wy0; y < wy1; y++) { if (e < d - (y - wy0) * 0.8) continue; b.px(x, y, ramp(['#b8f4ff', '#6ae0c8', '#1e8aa0', '#1e64b8'], (y - wy0) / (wy1 - wy0) * 0.9)); } }
    b.stamp(pal);
    reflect(b, pal, wy0 + 1, wy1, 70, 280, '#1e8aa0', 0.5, 1);
    for (let k = 0; k < 40; k++) { const x = 80 + q() * 190, y = wy0 + 2 + Math.floor(q() * 11); if (b.get(x, y) >= 0) b.rect(x, y, 2 + Math.floor(q() * 4), 1, '#e8fcff', 0.9); }
    for (let k = 0; k < 70; k++) { const x = 66 + q() * 220, edge = x < 90 || x > 255; if (!edge && q() < 0.7) continue; tuft(b, x, wy0 + 2 + q() * 10, 1.4, ['#1a4a46', '#2a8a6c', '#8ac860'], 0.2, 6000 + k); }
    for (const t of [[600, 1], [900, 1]]) for (let k = 0; k < 12; k++) tuft(b, t[0] - 14 + q() * 28, 138 + q() * 3, 1.2, ['#3a5a14', '#5a8a2a', '#9ac860'], 0.2, 6200 + k + t[0]);
    /* 熱浪 */
    for (let y = 100; y < 142; y++) for (let x = 0; x < TW; x++) { if (!b.alpha(x, y)) continue; if (Math.sin(x * 0.09 + y * 2.3) * Math.sin(x * 0.031 - y * 0.5) > 0.7) b.tint(x, y, '#fff6dc', 0.22); }
    return finish(b, { glows });
  }
  function dsGround(W, H) {
    const b = new Buf(W, H), T0 = 140, q = rng(121);
    const SF = ['#c8965c', '#d8a86c', '#e6ba7e', '#f2cc92'], SN = ['#a8743e', '#ba864c', '#ca985c', '#d8aa6c'];
    for (let y = T0; y < H; y++) { const t = (y - T0) / (H - T0); for (let x = 0; x < TW; x++) { const n = fbm(x, y * 2, 120, 31, 3); const ci = clamp(Math.round((n - 0.2) * 5), 0, 3); b.px(x, y, mixI(mix(SF[ci], SN[ci], t), K('#5a3a30'), t * 0.08)); } }
    /* 風紋：波狀沙脊，間距由後 3px 漸增至前 9px；脊上受光、脊下陰影 */
    { let y = T0 + 2, k = 0; while (y < H + 4) { const sp = Math.max(3, Math.round(3 + (y - T0) / 22)), amp = 1 + (y - T0) / 40; for (let x = 0; x < TW; x++) { const yy = Math.round(y + Math.sin(x / (18 + (y - T0) * 0.25) + k * 1.3 + per(x, k, [5, 11]) * 1.5) * amp); b.tint(x, yy, '#fff0c8', 0.45); b.tint(x, yy + 1, '#8a5a38', 0.28); if (sp > 5) b.tint(x, yy + 2, '#8a5a38', 0.12); } y += sp; k++; } }
    /* 半埋石像頭（後方）：條紋頭巾、斷鼻 */
    const SH = { s: '#c89a62', sL: '#ecc88e', sS: '#8a6440', st: '#2e4a8c', stL: '#4a6ab0', gold: '#e0a63a' };
    const hx = 620, hy = 166;
    for (let j = 0; j < 26; j++) {
      const w = j < 8 ? Math.round(8 + j * 0.9) : j < 12 ? 15 : 17;
      for (let i = -w; i <= w; i++) {
        let c;
        if (j < 12) c = (j >> 1) % 2 ? (i < 2 ? SH.stL : SH.st) : (i < 2 ? SH.gold : '#a8782a');
        else c = (Math.floor((i + 40) / 3) % 2) ? (i < 0 ? SH.stL : SH.st) : (i < 0 ? SH.gold : '#a8782a');
        if (j === 0 || i === -w) c = '#f8dca8';
        b.px(hx + i, hy - 26 + j, c);
      }
    }
    for (let j = 0; j < 14; j++) for (let i = -8; i <= 8; i++) { let c = i < -4 ? SH.sL : i < 3 ? SH.s : SH.sS; if (j === 0) c = SH.gold; if (j === 5 && (i === -4 || i === -3 || i === 3 || i === 4)) c = '#5a3a2a'; if (j === 4 && (i === -4 || i === -3 || i === 3 || i === 4)) c = '#8a5a3a'; if (j >= 7 && j <= 9 && i >= 0 && i <= 1) c = SH.sS; if (j === 11 && Math.abs(i) < 3) c = '#8a5a3a'; b.px(hx + i, hy - 14 + j, c); }
    for (let i = -20; i <= 20; i++) { const d = Math.round(2 + Math.cos(i / 20 * 1.5) * 3); for (let j = 0; j < d; j++) b.px(hx + i, hy - 1 - j + 2, j === d - 1 ? '#f2cc92' : '#d8a86c'); }
    /* 前景：巨石手指與倒臥柱段 */
    /* 傾倒半埋的方尖碑 */
    { const x0 = 40, y0 = 262, L = 120, sl = -0.12; for (let t = 0; t < L; t++) { const X = x0 + t, Yc = Math.round(y0 + t * sl), hw = t > L - 8 ? Math.max(0, Math.round((L - t) * 0.7)) : 6; for (let j = -hw; j <= hw; j++) { let c = j < -hw + 2 ? SH.sL : j < 2 ? SH.s : j < hw - 1 ? SH.sS : '#6a4a30'; if (t < L - 10 && t > 3 && j >= -1 && j <= 1) c = j === 0 && t % 5 === 2 ? SH.gold : j === -1 ? '#4a6ab0' : '#2e4a8c'; if (t < L - 10 && t > 3 && (j === -2 || j === 2)) c = SH.gold; b.px(X, Yc + j, c); } if (t === L - 8) for (let j = -6; j <= 6; j++) b.px(X, Yc + j, '#fff0c0'); } for (let i = -6; i < L + 6; i++) { const d = 3 + Math.round(Math.sin(i / 7) * 2 + hash(i) * 1.2), Y = Math.round(y0 + i * sl) + 7; for (let j = 0; j < d; j++) b.px(x0 + i, Y - j, j === d - 1 ? '#f2cc92' : '#c8965c'); } }
    const drum = (x, y, r, L) => { for (let i = 0; i < L; i++) for (let j = -r; j <= r; j++) b.px(x + i, y + j, j < -r / 2 ? SH.sL : j < r / 3 ? SH.s : SH.sS); ell(b, x + L, y, Math.max(1, Math.round(r * 0.45)), r, '#d8b07a'); ell(b, x + L, y, Math.max(1, Math.round(r * 0.3)), r - 2, '#c89a62'); ell(b, x + L / 2, y + r + 1, L / 2 + 2, 1, '#8a5a38', 0.5); };
    drum(860, 156, 4, 16); drum(884, 158, 4, 10); drum(420, 250, 7, 26);
    /* 沙中碎石、枯灌叢 */
    for (let k = 0; k < 40; k++) { const x = q() * TW, y = 146 + q() * 120, s = 1 + Math.round((y - T0) / 50); ell(b, x, y, s + 1, s, '#9a6e48'); b.px(x - 1, y - 1, '#e8c890'); }
    for (let k = 0; k < 14; k++) { const x = q() * TW, y = 150 + q() * 115, s = 1 + (y - T0) / 50; for (let a = 0; a < 7; a++) line(b, x, y, x + Math.cos(-0.3 - a * 0.42) * 5 * s, y + Math.sin(-0.3 - a * 0.42) * 4 * s, a % 2 ? '#6a5a2a' : '#8a7038'); }
    /* 沙粒閃光 */
    for (let k = 0; k < 360; k++) b.px(q() * TW, T0 + q() * 130, '#fffaf0', 0.6 + q() * 0.4);
    for (let x = 0; x < TW; x++) { const h = 1 + Math.round(hash(x * 0.41) * 1.5); for (let j = 0; j < h; j++) b.px(x, T0 - j, '#e6ba7e'); }
    /* 大尺度沙丘陰影（冷紫）與受光脊（白金）：HD-2D 冷暖對比 */
    for (let y = T0 + 2; y < H; y++) for (let x = 0; x < TW; x++) { const n = fbm(x + y * 1.6, y * 3, 170, 41, 2); if (n > 0.54) b.tint(x, y, '#8a5a72', dq((n - 0.54) * 6, x, y, 4) * 0.4); else if (n > 0.49 && n < 0.525) b.tint(x, y, '#fff4d0', 0.26); }
    for (let y = 232; y < H; y++) for (let x = 0; x < TW; x++) b.tint(x, y, '#4a2a3a', (y - 232) / 38 * 0.2);
    return finish(b);
  }
  function dsFg(W, H) {
    const b = new Buf(W, H), glows = [], D = ['#1d1a2a', '#2e2030', '#3a2a30'];
    /* 條紋布篷（背光半透：深靛與深紅相間，金邊、扇形下緣、流蘇） */
    const awning = (x0, x1, y0, sag, seed) => {
      const C = [['#1c2252', '#2c3470'], ['#5a1a2a', '#7a2a34']];
      for (let x = x0; x <= x1; x++) {
        const u = (x - x0) / (x1 - x0), yb = Math.round(y0 + sag * Math.sin(u * Math.PI) + (mod(x - x0, 14) < 7 ? 0 : 0)) + Math.round(Math.abs(Math.sin((x - x0) / 14 * Math.PI)) * 3);
        const st = Math.floor((x - x0) / 9) % 2, cc = C[st];
        for (let y = 0; y <= yb; y++) b.px(x, y, y > yb - 2 ? '#b8701c' : (y < 3 ? D[0] : cc[y % 7 < 1 ? 1 : 0]));
        if (mod(x - x0, 14) === 7) { for (let j = 1; j < 5; j++) b.px(x, yb + j, j === 4 ? '#f0b42e' : '#b8701c'); }
      }
    };
    awning(-40, 230, 10, 10, 1); awning(560, 760, 6, 8, 2);
    /* 吊掛銅油燈 */
    for (const L of [[110, 26], [660, 22]]) {
      for (let j = 14; j < L[1]; j++) b.px(L[0], j, D[1]);
      const y = L[1]; b.rect(L[0] - 2, y, 5, 1, '#b8701c'); b.rect(L[0] - 3, y + 1, 7, 4, '#6a3418'); b.rect(L[0] - 2, y + 2, 5, 2, '#ffd23a'); b.px(L[0], y + 2, '#fff6c0'); b.rect(L[0] - 2, y + 5, 5, 1, '#b8701c'); b.px(L[0], y + 6, '#f0b42e');
      glows.push({ x: L[0], y: y + 3, col: '#ffb040', r: 11 });
    }
    /* 陶罐（左光邊） */
    const pot = (x, h, w, seed) => {
      for (let j = 0; j < h; j++) { const t = j / h, ww = Math.round(w * (t < 0.15 ? 0.45 + t * 2 : t < 0.7 ? Math.sin((t - 0.05) / 0.75 * Math.PI) * 0.4 + 0.6 : 0.6 - (t - 0.7) * 1.2) + (t > 0.85 ? 1 : 0)); for (let i = -ww; i <= ww; i++) b.px(x + i, H - 1 - j, i === -ww ? '#a8582e' : i < -ww + 2 ? '#5a2a1c' : D[0]); }
      b.rect(x - Math.round(w * 0.35), H - h - 1, Math.round(w * 0.7) + 1, 1, '#c86a3a');
      for (let i = -Math.round(w * 0.6); i < 0; i++) b.px(x + i, H - 1 - Math.round(h * 0.55), '#7a3a22');
      void seed;
    };
    pot(30, 30, 12, 1); pot(56, 20, 9, 2); pot(612, 24, 10, 3); pot(632, 16, 7, 4);
    /* 底部沙脊剪影 */
    for (let x = 0; x < TW; x++) { const h = Math.max(0, Math.round(3 + per(x, 131, [3, 7, 13]) * 3)); for (let j = 0; j < h; j++) if (!b.alpha(x, H - 1 - j)) b.px(x, H - 1 - j, j === h - 1 ? '#5a3a2a' : D[0]); }
    return finish(b, { glows });
  }
  ART.themes.desert_dunes = {
    name: '黃金沙海',
    sky: ['#c87848', '#e0985a', '#f0bc7c', '#f8d8a4', '#fdeccc', '#fff6e2'],
    rays: { col: [255, 228, 168], a: 0.12, from: 0.1, n: 4 },
    fly: ['#fff0c0', '#f0d080'],
    ambient: '#ffe4b8',
    far: dsFar, mid: dsMid, ground: dsGround, fg: dsFg
  };

  /* ================================================================
     5. 愛琴神殿 aegean_ruins — 午後碧海、群島、三列槳戰船、斷崖上的白色大理石神殿廢墟、橄欖樹
     ================================================================ */
  const AG = {
    fog: '#dff0f2',
    sea: ['#c8eaee', '#8fd6dc', '#4cb8c8', '#2598b0', '#1e7aa0', '#1a5e8a'],
    mar: ['#8c8a9e', '#b0aab0', '#d0c8bc', '#e8e0d0', '#fbf4e6'],
    rock: ['#6e6a86', '#948e98', '#bcae9a', '#d8c8ac', '#f0e2c6']
  };
  /* 多立克柱：C=[陰,中,亮,高光]，fl=凹槽；broken=殘高比例 */
  function dcol(b, x, by, h, w, C, broken, seed, noCap) {
    const top = broken ? Math.max(2, Math.round(h * broken)) : h;
    for (let j = 0; j < top; j++) for (let i = 0; i < w; i++) {
      const u = w === 1 ? 0.5 : i / (w - 1);
      let c = u < 0.15 ? C[3] : u < 0.42 ? C[2] : u < 0.78 ? C[1] : C[0];
      if (w >= 5 && i > 0 && i < w - 1 && i % 2 === 0) c = IH(mix(c, C[0], u < 0.42 ? 0.45 : 0.3));
      b.px(x + i, by - 1 - j, c);
    }
    if (broken) {
      for (let i = 0; i < w; i++) { const d = Math.round(hash(seed * 3.3 + i * 1.7) * Math.min(4, top - 1)); for (let j = 0; j < d; j++) b.clear(x + i, by - top + j); b.px(x + i, by - top + d, i < w * 0.6 ? C[3] : C[2]); }
      return;
    }
    if (noCap) return;
    const ey = by - 1 - h;
    for (let i = -1; i <= w; i++) b.px(x + i, ey, i < w * 0.4 ? C[2] : C[0]);
    for (let j = 1; j <= 2; j++) for (let i = -2; i <= w + 1; i++) b.px(x + i, ey - j, j === 2 ? C[3] : (i < w * 0.4 ? C[2] : C[1]));
  }
  /* 橄欖樹：扭曲雙幹＋銀綠透氣樹冠 */
  function olive(b, x, by, s, P, seed) {
    const q = rng(seed), T = new Buf(b.w, b.h), th = Math.round(9 * s);
    for (const side of [-1, 1]) {
      for (let j = 0; j < th + 3; j++) {
        const t = j / th, X = x + side * Math.round(t * 3 * s) + Math.round(Math.sin(j * 0.7 + seed) * 0.8);
        T.px(X - 1, by - j, P.tL); T.px(X, by - j, P.t); if (s > 1.2 || j < 4) T.px(X + 1, by - j, P.tS);
      }
    }
    T.px(x - 2, by, P.tS); T.px(x + 2, by, P.tS);
    const blobs = [], n = 4 + Math.round(s * 3);
    for (let k = 0; k < n; k++) blobs.push([x + (q() - 0.5) * 18 * s, by - th - 2 - q() * 7 * s, Math.max(2, Math.round((3.5 + q() * 2.5) * s))]);
    blobs.forEach(o => ell(T, o[0], o[1], o[2] + 1, Math.max(1, Math.round(o[2] * 0.7)), P.l0));
    blobs.forEach(o => ell(T, o[0] - 1, o[1] - 1, o[2], Math.max(1, Math.round(o[2] * 0.62)), P.l1));
    blobs.forEach(o => ell(T, o[0] - 2, o[1] - 2, Math.max(1, o[2] - 2), Math.max(1, Math.round(o[2] * 0.42)), P.l2));
    /* 透光孔與銀葉點 */
    blobs.forEach(o => {
      for (let k = 0; k < o[2] * 3; k++) {
        const X = Math.round(o[0] + (q() - 0.5) * o[2] * 2), Y = Math.round(o[1] + (q() - 0.5) * o[2] * 1.3);
        if (!T.alpha(X, Y)) continue;
        if (q() < 0.35) { T.clear(X, Y); if (q() < 0.5) T.clear(X + 1, Y); } else T.px(X, Y, q() < 0.6 ? P.l3 : P.l1);
      }
    });
    b.stamp(T);
  }
  /* 絲柏：火焰形深綠 */
  function cypress(b, x, by, h, P) {
    for (let j = 0; j < h; j++) {
      const t = j / h, w = Math.max(0, Math.round((t < 0.25 ? 0.6 + t * 1.6 : Math.pow(1 - t, 0.8) * 1.25) * h * 0.11));
      for (let i = -w; i <= w; i++) { const sh = (j + Math.abs(i) * 2) % 5 === 0; b.px(x + i, by - j, i < -w * 0.3 ? (sh ? P.c1 : P.c2) : i < w * 0.4 ? (sh ? P.c0 : P.c1) : P.c0); }
    }
    b.px(x, by - h, P.c1);
  }
  /* 海岬：平台頂＋石灰岩斷崖（柱狀節理、岩棚、懸垂灌叢）＋浪花 */
  function headland(b, x0, x1, topY, seaY, seed, maqu) {
    const R = AG.rock, F = AG.fog, len = x1 - x0, tops = [];
    const ledge = y => ((y - topY) % 11 === 0 && y - topY > 4);
    for (let x = x0; x <= x1; x++) {
      const e = Math.min(x - x0, x1 - x), sh = 22 + hash(seed + (x > (x0 + x1) / 2 ? 1 : 0)) * 18;
      const top = Math.round(topY + per(x, seed, [17, 29, 43]) * 1.6 + (e < sh ? Math.pow((sh - e) / sh, 1.5) * (seaY - topY) : 0));
      tops.push(top);
      const leftSide = x < x0 + len * 0.5, slope = e < sh ? (leftSide ? 1 : -1) : 0;
      const joint = vnoise(x, 0, 5, seed) , joint2 = vnoise(x, 0, 2.5, seed + 9);
      for (let y = top; y < seaY + 2; y++) {
        const d = y - top;
        let c;
        if (d < 2 && slope === 0) c = d === 0 ? maqu[2] : maqu[1];
        else {
          let L = slope * 0.75 + (joint - 0.5) * 1.5 + (joint2 - 0.5) * 0.6 + (fbm(x, y * 1.5, 14, seed, 2) - 0.5) * 0.9 - d * 0.01 + 0.15;
          if (joint2 > 0.8) L -= 0.9; else if (joint2 > 0.74) L += 0.5;
          const ly = (y - topY) % 11;
          if (ly === 0 && d > 4) L += 0.7; else if (ly === 1 && d > 4) L -= 0.8;
          if (y > seaY - 4) L -= 0.6;
          c = L > 0.7 ? R[4] : L > 0.3 ? R[3] : L > -0.12 ? R[2] : L > -0.55 ? R[1] : R[0];
        }
        const ft = clamp((y - (seaY - 16)) / 20, 0, 1) * 0.4 + 0.05;
        b.px(x, y, mixI(K(c), K(F), dq(ft, x, y, 5)));
      }
      /* 平台頂灌木 */
      if (e >= 4 && hash(x * 0.77 + seed) < 0.35) { const y = top - 1; b.px(x, y, maqu[1]); if (hash(x * 1.3) < 0.5) b.px(x, y - 1, maqu[2]); }
    }
    /* 懸垂灌叢與岩棚上的綠點 */
    const q = rng(seed * 7);
    for (let k = 0; k < len / 9; k++) {
      const x = x0 + 4 + q() * (len - 8), ti = Math.round(x - x0), top = tops[clamp(ti, 0, tops.length - 1)];
      const onTop = q() < 0.5, y = onTop ? top + 1 : top + 4 + Math.floor(q() * (seaY - top - 8) / 11) * 11 + (topY - top) % 11 + 11;
      if (y > seaY - 3) continue;
      const s = 2 + Math.floor(q() * 3);
      ell(b, x, y, s + 1, Math.max(1, s - 1), maqu[0]); ell(b, x - 1, y - 1, s, Math.max(1, s - 2), maqu[1]); b.px(x - 2, y - 1, maqu[2]); b.px(x - 1, y - 2, maqu[2]);
      if (onTop) for (let j = 0; j < 2 + q() * 5; j++) b.px(x + Math.round((q() - 0.5) * s * 2), y + 1 + j, maqu[0]);
    }
    /* 浪花 */
    for (let x = x0 - 6; x <= x1 + 6; x++) {
      const w = Math.sin(x * 0.4 + seed) > 0.2 ? 1 : 0;
      b.px(x, seaY + 1 - w, '#fbfdfa', 0.95); if (hash(x * 2.1 + seed) < 0.5) b.px(x, seaY + 2, '#e8f8f8', 0.75);
      if (hash(x * 1.3 + seed) < 0.25) b.px(x + 2, seaY + 3, '#e8fcff', 0.55);
    }
    return tops;
  }
  function agFar(W, H) {
    const b = new Buf(W, H), F = AG.fog, HZ = 104;
    /* 午後太陽（左上） */
    halo(b, 206, 30, [[86, '#fffaf0', 0.05], [60, '#fffaf0', 0.08], [40, '#fffaf0', 0.13], [26, '#fffaf0', 0.24], [16, '#fffaf0', 0.5]]);
    disc(b, 206, 30, 9, '#fffaf0');
    /* 卷雲 */
    const r = rng(501);
    for (let k = 0; k < 14; k++) { const x = r() * TW, y = 10 + r() * 52, w = 50 + r() * 120; for (let j = 0; j < 4; j++) { const ww = w * (1 - j * 0.22); b.rect(x - ww / 2 + j * 10, y + j, ww, 1, '#fffaf0', 0.4 - j * 0.08); } }
    /* 地平線積雲 */
    const CL = ['#a8c4dc', '#c8deec', '#eaf4fa', '#fffaf0'];
    [[40, 99, 80, 20, 1], [236, 100, 110, 26, 2], [430, 99, 70, 18, 3], [640, 99, 90, 22, 4], [860, 100, 80, 18, 5]].forEach(c => cumulus(b, c[0], c[1], c[2], c[3], c[4], CL));
    mist(b, 80, HZ + 1, F, 0.55, 3, true);
    /* 海：近深遠淺，抖色分帶 */
    for (let y = HZ; y < H; y++) {
      const t = Math.pow(clamp((y - HZ) / 46, 0, 1), 0.8);
      for (let x = 0; x < TW; x++) {
        let c = K(ramp(AG.sea, dq(t, x, y, 10)));
        const wv = Math.sin(x * (0.09 - t * 0.04) + y * 2.7 + per(x, y, [5, 9]) * 2.5);
        if (wv > 0.86 - t * 0.06) c = mixI(c, K('#e8fcff'), 0.35 + t * 0.2);
        else if (wv < -0.9) c = mixI(c, K('#12506e'), 0.25 * t);
        /* 日光波光：太陽下方 */
        const dx = Math.abs(wdist(x, 206)), spread = 6 + (y - HZ) * 1.1;
        if (dx < spread && wv > 0.4 && hash(x * 0.37 + y * 7.1) < 0.75 * (1 - dx / spread)) c = K(dx < spread * 0.35 ? '#fffaf0' : '#e8fcff');
        b.px(x, y, c);
      }
    }
    /* 遠島群（霧藍） */
    const isl = (o) => range(b, Object.assign({ shape: 'bell', sl: 1.3, cols: ['#7c98b4', '#8eaac2', '#a2bccf', '#b6ccda', '#cadce6'], fog: F, fogY0: HZ - 30, fogY1: HZ + 2, fogMax: 0.55 }, o));
    isl({ peaks: [{ x: 120, h: 9, w: 44 }, { x: 290, h: 15, w: 58 }, { x: 330, h: 10, w: 40 }, { x: 470, h: 7, w: 46 }, { x: 640, h: 12, w: 50 }, { x: 900, h: 10, w: 44 }], base: HZ + 1, bottom: HZ + 1, seed: 31 });
    /* 近島：赭綠山脊＋白色小村落 */
    const H2 = range(b, { peaks: [{ x: 150, h: 17, w: 44 }, { x: 178, h: 11, w: 34 }, { x: 30, h: 20, w: 60 }, { x: 930, h: 12, w: 50 }, { x: 560, h: 18, w: 54 }], shape: 'bell', base: HZ + 5, bottom: HZ + 5, seed: 33, sl: 1.6, tex: 0.6, texY: 0.3, cols: ['#6a8a8c', '#7c9c8e', '#98ae94', '#b4c2a2', '#d2dabc'], fog: F, fogY0: HZ - 40, fogY1: HZ + 6, fogMax: 0.42 });
    for (const vx of [[136, 166], [12, 44], [548, 572]]) for (let x = vx[0]; x < vx[1]; x++) { if (hash(x * 3.7) < 0.45) { const y = Math.round(HZ + 5 - H2[mod(x, TW)] * (0.25 + hash(x) * 0.45)); b.rect(x, y, 2, 2, '#f4f2ea'); b.px(x + 1, y + 1, '#a8b4c0'); if (hash(x * 9.1) < 0.2) b.px(x, y - 1, '#c86a4a'); } }
    for (let x = 0; x < TW; x++) if (H2[x] > 0.5) for (let j = 0; j < 3; j++) b.px(x, HZ + 6 + j, mixI(K(b.get(x, HZ + 6 + j) < 0 ? '#8fd6dc' : b.get(x, HZ + 6 + j)), K('#5a8a96'), 0.3 - j * 0.08));
    /* 三列槳戰船（原創帆紋：浪捲日輪） */
    const sx = 248, wy = 123;
    const S = new Buf(W, H);
    for (let i = -24; i <= 22; i++) {
      const u = (i + 24) / 46, d = Math.round(4 - Math.pow(Math.abs(u - 0.45) * 2, 2) * 2);
      for (let j = 0; j < d; j++) S.px(sx + i, wy - j, j === d - 1 ? '#a8582e' : j === d - 2 ? '#c8323a' : '#5a3420');
      if (i % 3 === 0 && i > -18 && i < 16) { S.px(sx + i - 1, wy + 1, '#5a3420'); S.px(sx + i - 2, wy + 2, '#5a3420'); }
    }
    for (let j = 0; j < 7; j++) S.px(sx - 24 - Math.round(j * j * 0.12), wy - 2 - j, j > 4 ? '#c8a070' : '#8e5a34');
    for (let j = 0; j < 3; j++) S.px(sx + 23 + j, wy - j, '#8e5a34');
    S.rect(sx + 24, wy, 4, 1, '#a8b8d8'); S.px(sx + 18, wy - 2, '#fffaf0'); S.px(sx + 19, wy - 2, '#1d1a2a');
    for (let j = 4; j < 30; j++) S.px(sx - 1, wy - j, '#5a3420');
    S.rect(sx - 13, wy - 29, 26, 1, '#5a3420');
    for (let j = 0; j < 17; j++) { const bow = Math.round(Math.sin(j / 16 * Math.PI) * 2); for (let i = -12 + bow; i <= 12 + bow; i++) { const u = (i - bow + 12) / 24; S.px(sx + i, wy - 28 + j, u < 0.2 ? '#fffaf0' : u < 0.7 ? '#f0e6d2' : '#c8bca8'); } }
    disc(S, sx + 1, wy - 20, 4, '#c8323a'); disc(S, sx + 1, wy - 20, 2, '#f86a4a');
    for (let i = -10; i <= 12; i++) { const y = wy - 14 + Math.round(Math.sin(i * 0.9) * 1); S.px(sx + i + 2, y, '#33479c'); }
    for (let j = 0; j < 4; j++) S.px(sx - 1, wy - 33 + j, j === 0 ? '#f86a4a' : '#c8323a');
    S.px(sx, wy - 33, '#f86a4a'); S.px(sx + 1, wy - 32, '#c8323a');
    for (let i = 0; i < S.c.length; i++) if (S.a[i]) S.c[i] = mixI(S.c[i], K(F), 0.22);
    b.stamp(S);
    reflect(b, S, wy + 1, wy + 9, sx - 30, sx + 30, '#2598b0', 0.6, 1);
    for (let i = -30; i < 34; i++) { if (hash(i * 4.3) < 0.5) b.px(sx + i, wy + 3 + Math.round(hash(i) * 2), '#fbfdfa', 0.85); }
    for (let i = 26; i < 60; i += 1) if (hash(i * 7.7) < 0.55) b.px(sx - i, wy + 1 + Math.round((i - 26) * 0.08 + hash(i) * 1.5), '#e8fcff', 0.8 - (i - 26) / 50);
    /* 遠帆 */
    for (const v of [[180, 108], [520, 107], [790, 109]]) { for (let j = 0; j < 5; j++) b.rect(v[0] - Math.floor(j / 2), v[1] - j, 1 + Math.floor(j / 2), 1, '#fbf6ea'); b.px(v[0], v[1] + 1, '#5a7a8c'); }
    /* 海鷗 */
    for (const g of [[200, 52], [214, 46], [228, 56], [520, 40], [760, 60]]) { b.px(g[0] - 2, g[1] - 1, '#6a7890'); b.px(g[0] - 1, g[1], '#6a7890'); b.px(g[0], g[1] - 1, '#5a6480'); b.px(g[0] + 1, g[1], '#6a7890'); b.px(g[0] + 2, g[1] - 1, '#6a7890'); }
    return finish(b);
  }
  function agMid(W, H) {
    const b = new Buf(W, H), F = AG.fog, glows = [], M = AG.mar;
    const MQ = ['#4a6a4a', '#6a8a5a', '#8aa86a'];
    const OP = { t: '#6a5a4a', tL: '#9a8a72', tS: '#4a3e3a', l0: '#4a6658', l1: '#6a8a72', l2: '#94ac8c', l3: '#c4d2b4' };
    const CP = { c0: '#2a4a3e', c1: '#3e6050', c2: '#5e8060' };
    /* 左岬：圓形神廟遺跡＋絲柏 */
    headland(b, -110, 100, 96, 134, 41, MQ);
    /* 右主岬：大神殿 */
    const tops = headland(b, 300, 590, 100, 138, 47, MQ);
    /* 低岩岸（延伸到循環接縫） */
    headland(b, 600, 840, 124, 138, 53, MQ);
    void tops;
    const MC = [M[1], M[2], M[3], M[4]].map(c => IH(mix(c, F, 0.12)));
    /* 主神殿：三階基座 */
    const sx0 = 330, sx1 = 520, sy = 100;
    for (let k = 0; k < 3; k++) { const x0 = sx0 + k * 3, x1 = sx1 - k * 3, y = sy - k * 2; for (let x = x0; x <= x1; x++) { b.px(x, y - 1, x < x0 + 30 ? MC[3] : MC[2]); b.px(x, y, IH(mix(MC[0], '#7a7488', 0.3))); } }
    /* 柱列（部分斷裂）：x, 殘高 */
    const colsA = [[340, 0], [358, 0], [376, 0], [394, 0], [412, 0], [430, 0.55], [448, 0.32], [466, 0], [484, 0.7], [502, 0.18]];
    const cy = sy - 5, ch = 34;
    colsA.forEach((c, k) => dcol(b, c[0], cy + 1, ch, 7, MC, c[1], 70 + k));
    /* 柱楣（左五柱上方），三槽板紋 */
    const ey = cy - ch - 3;
    for (let x = 336; x <= 424; x++) {
      for (let j = 1; j <= 6; j++) { let c = j === 1 ? MC[0] : j < 4 ? MC[2] : MC[1]; if (j >= 4 && (x - 336) % 9 < 3 && (x - 336) % 9 !== 1) c = MC[0]; if (x < 342) c = j === 1 ? MC[1] : MC[3]; b.px(x, ey - j, c); }
      b.px(x, ey - 7, MC[3]);
    }
    /* 山牆（破損三角楣） */
    for (let j = 0; j < 14; j++) { const hw = Math.round((14 - j) * 3.3); for (let i = -hw; i <= hw; i++) { const X = 380 + i; if (X > 418 - j * 0.5 && j > 2) continue; let c = (i === -hw || i === hw) ? MC[3] : j < 2 ? MC[2] : (i < -hw + 3 ? MC[2] : MC[1]); if (j >= 2 && Math.abs(i) < hw - 2 && j < 12) c = IH(mix(MC[1], '#8a90a8', 0.25)); b.px(X, ey - 8 - j, c); } }
    /* 山牆內原創浮雕：橄欖枝與浪紋 */
    for (let i = -20; i <= 18; i++) { const y = ey - 12 + Math.round(Math.sin(i * 0.6) * 1.5); b.px(380 + i, y, MC[3]); if (i % 4 === 0) b.px(380 + i, y - 1, MC[2]); }
    /* 殘柱楣塊與斷塊碎石 */
    for (const d of [[444, sy - 4, 10, 4], [470, sy - 3, 6, 3], [520, sy + 2, 8, 3], [326, sy + 1, 6, 3]]) { b.rect(d[0], d[1] - d[3], d[2], d[3], MC[1]); b.rect(d[0], d[1] - d[3], d[2], 1, MC[3]); b.rect(d[0] + d[2] - 2, d[1] - d[3] + 1, 2, d[3] - 1, MC[0]); }
    /* 橄欖樹與絲柏（主岬） */
    cypress(b, 528, sy + 1, 34, CP); cypress(b, 538, sy + 2, 24, CP); cypress(b, 326, sy + 2, 28, CP);
    olive(b, 556, sy + 4, 1.5, OP, 81); olive(b, 312, sy + 6, 1.2, OP, 82); olive(b, 454, sy + 1, 0.9, OP, 83);
    /* 左岬：圓形神廟（四柱＋殘頂） */
    const tx = 30, ty = 96;
    for (let k = 0; k < 2; k++) for (let x = tx - 26 + k * 3; x <= tx + 26 - k * 3; x++) { b.px(x, ty - k * 2 - 1, k ? MC[3] : MC[2]); b.px(x, ty - k * 2, MC[0]); }
    [[-20, 0], [-8, 0], [4, 0], [16, 0.6]].forEach((c, k) => dcol(b, tx + c[0], ty - 3, 26, 6, MC, c[1], 90 + k));
    for (let x = tx - 23; x <= tx + 12; x++) { const j0 = ty - 3 - 29; b.px(x, j0, MC[0]); b.px(x, j0 - 1, MC[2]); b.px(x, j0 - 2, MC[2]); b.px(x, j0 - 3, MC[3]); }
    for (let i = -18; i <= 8; i++) { const h = Math.round(Math.sqrt(Math.max(0, 1 - Math.pow((i + 5) / 15, 2))) * 6); for (let j = 0; j < h; j++) b.px(tx + i, ty - 36 - j, j === h - 1 ? MC[3] : i < -6 ? MC[2] : MC[1]); }
    cypress(b, -40, ty + 1, 40, CP); cypress(b, -30, ty + 2, 30, CP); cypress(b, 66, ty + 1, 34, CP); cypress(b, 76, ty + 2, 22, CP);
    olive(b, 88, ty + 6, 1.1, OP, 84); olive(b, -62, ty + 4, 1.3, OP, 85);
    /* 低岸：漁村白屋與小燈塔 */
    for (const h of [[660, 122, 8], [672, 121, 6], [690, 123, 7]]) { b.rect(h[0], h[1] - h[2], h[2] + 2, h[2], '#f2eee4'); b.rect(h[0] + h[2] - 1, h[1] - h[2], 3, h[2], '#c8c4c4'); b.rect(h[0], h[1] - h[2] - 1, h[2] + 2, 1, '#c86a4a'); b.px(h[0] + 2, h[1] - 3, '#4a6a8c'); }
    for (let j = 0; j < 22; j++) { const w = j < 3 ? 4 : 3; for (let i = 0; i < w; i++) b.px(760 + i - (j < 3 ? 0 : 0), 124 - j, i === 0 ? '#fbf4e6' : '#d0c8bc'); }
    b.rect(759, 98, 6, 2, '#c8323a'); b.px(761, 96, '#ffd23a'); b.px(762, 96, '#ffd23a'); b.px(761, 97, '#fff6c0');
    olive(b, 720, 126, 0.9, OP, 86); olive(b, 806, 128, 1, OP, 87);
    /* 空氣透視霧層 */
    mist(b, 104, 140, F, 0.32, 13, true);
    /* 大理石受光（bloom 點）與海面閃光 */
    glows.push({ x: 352, y: 62, col: '#fff8e8', r: 18 }, { x: 22, y: 70, col: '#fff8e8', r: 14 }, { x: 762, y: 97, col: '#ffd890', r: 8 });
    for (const s of [[196, 112], [206, 121], [214, 132]]) glows.push({ x: s[0], y: s[1], col: '#fff6dc', r: 5 });
    return finish(b, { glows });
  }
  function agGround(W, H) {
    const b = new Buf(W, H), T0 = 142, q = rng(601), mask = new Uint8Array(W * H);
    const SL = ['#a29a8e', '#aca496', '#b4ac9e', '#a6a09c', '#b0aaa0'];
    const SEAM = '#7a7484', BEV = '#d6cebe';
    const rowId = new Int16Array(H).fill(-1), rowTop = new Int16Array(H);
    { let y = T0, k = 0; while (y < H) { const h = Math.round(3 + (y - T0) / (H - T0) * 5.5); for (let j = 0; j < h && y + j < H; j++) { rowId[y + j] = k; rowTop[y + j] = y; } y += h; k++; } }
    const SW = 30;
    for (let y = T0; y < H; y++) {
      const k = rowId[y], jy = y - rowTop[y], t = (y - T0) / (H - T0), sc = 360 / (y + 220), offs = hash(k * 7.3) * SW;
      for (let x = 0; x < W; x++) {
        const wd = wdist(x, 240), u = wd * sc + offs, si = Math.floor(u / SW), fu = u - si * SW, sid = k * 1000 + si;
        const hv = hash(sid * 1.37 + 0.5);
        /* 接縫帶：x≈720 長滿草的裂隙（也是透視接縫） */
        const d720 = Math.abs(wdist(x, 720)), gw = 5 + t * 12 + per(y * 5, 3, [5, 9, 17]) * 4 + hash(sid * 0.7) * 3;
        const missing = hash(sid * 3.11 + 0.2) < 0.045 || d720 < gw;
        let c;
        if (missing) {
          const n = fbm(x, y * 2, 10, 5, 2);
          c = K(n > 0.55 ? '#5a7a3a' : n > 0.42 ? '#6a6a44' : '#6e5c48');
          mask[y * W + x] = 1;
        } else {
          c = K(SL[Math.floor(hv * SL.length)]);
          const v = fbm(x * 0.7 + k * 13, y * 2.4, 30, 7 + (sid % 5), 2);
          if (v > 0.62) c = mixI(c, K('#d8d0c2'), 0.35);
          else if (v < 0.3) c = mixI(c, K('#8e8a94'), 0.25);
          const w = fbm(x, y * 2, 90, 17, 3);
          if (w > 0.6) c = mixI(c, K('#8a8a6c'), dq((w - 0.6) * 3, x, y, 3) * 0.35);
          if (jy === 0 || fu < sc) { c = K(SEAM); mask[y * W + x] = 2; }
          else if (jy === 1 || fu < 2 * sc) c = mixI(c, K(BEV), 0.55);
          else if (fu > SW - sc) c = mixI(c, K('#8a8494'), 0.35);
        }
        /* 樹影（冷色斑駁） */
        const sh = fbm(x, y * 2.2, 70, 99, 3);
        if (sh > 0.6) c = mixI(c, K('#5a6688'), dq((sh - 0.6) * 5, x, y, 3) * 0.28);
        c = mixI(c, K('#4a4458'), t * 0.12);
        b.px(x, y, c);
      }
    }
    /* 馬賽克圓盤（褪色、缺片）：浪捲紋外環＋八瓣花心 */
    { const mx = 480, my = 206, rx = 54, ry = 18;
      for (let y = my - ry; y <= my + ry; y++) for (let x = mx - rx; x <= mx + rx; x++) {
        const dx = (x - mx) / rx, dy = (y - my) / ry, r = Math.sqrt(dx * dx + dy * dy); if (r > 1) continue;
        if (fbm(x, y * 2, 12, 77, 2) > 0.66) continue;
        const a = Math.atan2(dy, dx); let c = null;
        if (r > 0.9) c = '#8a7462';
        else if (r > 0.72) c = Math.sin(a * 14 + r * 30) > 0.2 ? '#33479c' : '#d6c098';
        else if (r > 0.66) c = '#a8582e';
        else if (r > 0.3) c = (Math.floor((a + Math.PI) / (Math.PI / 8)) % 2) ? '#c8a070' : '#d6c098';
        else c = Math.cos(a * 8) * 0.5 + 0.5 > r * 2.2 ? '#c8323a' : '#f0b42e';
        if ((x + y) % 2 === 0 && r < 0.9) c = IH(mix(c, '#7a7484', 0.18));
        b.tint(x, y, c, 0.45);
      } }
    /* 裂紋 */
    for (let k = 0; k < 34; k++) {
      let x = q() * W, y = T0 + 6 + q() * (H - T0 - 8), dir = (q() - 0.5) * 2; const n = 8 + q() * 36;
      for (let i = 0; i < n; i++) { if (mask[Math.round(y) * W + mod(Math.round(x), W)] === 1) break; b.px(x, y, '#5e5a6a'); b.px(x, y + 1, '#d0c8b8', 0.6); x += dir > 0 ? 1 : -1; if (q() < 0.4) y += q() < 0.5 ? 1 : -1; if (y < T0 + 2 || y > H - 2) break; if (q() < 0.12) { let bx = x, by = y; for (let m = 0; m < 6; m++) { bx += dir > 0 ? 1 : -1; by += 1; b.px(bx, by, '#6a6474'); } } }
    }
    /* 缺磚中的草、花、月桂 */
    const G = ['#2a6438', '#5aa040', '#8ac860'];
    for (let k = 0; k < 2600; k++) {
      const x = Math.floor(q() * W), y = T0 + 2 + Math.floor(q() * (H - T0 - 2)), m = mask[y * W + x];
      const s = 0.6 + (y - T0) / (H - T0) * 1.6;
      if (m === 1 && q() < 0.5) { tuft(b, x, y, s, G, (q() - 0.5) * 0.6, 7000 + k); if (q() < 0.15) { const fc = ['#f86a4a', '#fff09a', '#fffaf0', '#b06ae0'][Math.floor(q() * 4)]; b.px(x + 1, y - Math.round(s * 3), fc); if (s > 1.4) b.px(x + 2, y - Math.round(s * 3), fc); } }
      else if (m === 2 && q() < 0.18) { b.px(x, y, q() < 0.5 ? '#4a7a3a' : '#5aa040'); if (q() < 0.3) b.px(x + 1, y - 1, '#8ac860'); }
    }
    /* 常春藤沿縫攀爬 */
    for (let k = 0; k < 16; k++) {
      let x = q() * W, y = T0 + 4 + q() * 110; const n = 20 + q() * 50, s = 1 + (y - T0) / 110;
      for (let i = 0; i < n; i++) { b.px(x, y, '#2a4a30'); if (i % 3 === 0) { const sd = (i / 3) % 2 ? -1 : 1; b.px(x, y + sd, '#2a6438'); b.px(x + 1, y + sd, '#5aa040'); if (s > 1.6) b.px(x, y + sd * 2, '#2a6438'); } x += 1; y += Math.round(Math.sin(i * 0.35 + k) * 0.8); if (y < T0 + 2) y = T0 + 2; }
    }
    /* 月桂叢 */
    const laurel = (x, y, s, seed) => {
      const r = rng(seed), n = Math.round(5 + s * 4);
      for (let i = 0; i < n; i++) { const bx = x + (r() - 0.5) * 14 * s, by = y - r() * 6 * s, rr = Math.max(2, Math.round((2.5 + r() * 2) * s)); ell(b, bx, by, rr + 1, Math.max(1, Math.round(rr * 0.75)), '#163628'); ell(b, bx - 1, by - 1, rr, Math.max(1, Math.round(rr * 0.6)), '#2a6438'); ell(b, bx - 2, by - 2, Math.max(1, rr - 2), Math.max(1, Math.round(rr * 0.35)), '#5aa040'); }
      for (let i = 0; i < n * 4; i++) { const lx = x + (r() - 0.5) * 18 * s, ly = y - r() * 10 * s; if (b.get(lx, ly) === K('#2a6438') || b.get(lx, ly) === K('#5aa040')) { b.px(lx, ly, r() < 0.5 ? '#8ac860' : '#163628'); if (r() < 0.08) b.px(lx, ly, '#3a1430'); } }
      ell(b, x, y + 1, Math.round(10 * s), Math.max(1, Math.round(1.5 * s)), '#5a5a6a', 0.35);
    };
    /* 後緣：殘缺的大理石矮牆 */
    { let x = 0; while (x < W) { const w = 14 + Math.floor(q() * 18), gap = q() < 0.22; if (!gap) { const h = 3 + Math.floor(q() * 3); for (let i = 0; i < w - 1; i++) for (let j = 0; j < h; j++) { const c = j === h - 1 ? '#e4dccc' : i === 0 ? '#d0c8b8' : i > w - 4 ? '#9a94a0' : '#bab2a4'; b.px(x + i, T0 - j, c); } b.px(x + w - 1, T0, SEAM); } else for (let i = 0; i < w; i += 2) tuft(b, x + i, T0, 0.7, G, 0.3, 9100 + x + i); x += w; } }
    /* 殘柱樁與倒臥柱段（後排） */
    const MC = [AG.mar[0], AG.mar[1], AG.mar[2], AG.mar[3]];
    [[96, 0.7, 30], [116, 0.35, 30], [548, 0.55, 32], [812, 0.8, 30], [830, 0.3, 30]].forEach((c, k) => { dcol(b, c[0], T0 + 2, c[2], 9, MC, c[1], 300 + k); ell(b, c[0] + 4, T0 + 2, 7, 1, '#6a6478', 0.4); });
    const drum = (x, y, r, L) => { ell(b, x + L / 2 + 2, y + r, L / 2 + 3, Math.max(1, Math.round(r * 0.3)), '#5a5a70', 0.45); for (let i = 0; i < L; i++) for (let j = -r; j <= r; j++) { let c = j < -r * 0.45 ? MC[3] : j < r * 0.2 ? MC[2] : j < r * 0.7 ? MC[1] : MC[0]; if ((j + r) % 3 === 0 && Math.abs(j) < r - 1) c = IH(mix(c, MC[0], 0.25)); b.px(x + i, y + j, c); } ell(b, x + L, y, Math.max(1, Math.round(r * 0.4)), r, MC[3]); ell(b, x + L, y, Math.max(1, Math.round(r * 0.25)), Math.max(1, r - 2), MC[2]); };
    drum(150, T0 + 6, 3, 14); drum(640, T0 + 8, 3, 18); drum(870, 244, 7, 38); drum(300, 258, 6, 26);
    /* 月桂與野花叢分佈：後緣多、兩側多、中央少 */
    [[40, T0 + 6, 0.8], [210, T0 + 5, 0.7], [380, T0 + 6, 0.7], [600, T0 + 7, 0.8], [712, T0 + 10, 1], [730, T0 + 40, 1.1], [716, T0 + 78, 1.3], [728, 236, 1.5], [910, T0 + 6, 0.8], [20, 258, 1.6], [700, 262, 1.8], [760, 266, 1.4], [560, 262, 1.3], [930, 214, 1.2], [120, 230, 1.2]].forEach((l, k) => laurel(l[0], l[1], l[2], 400 + k));
    /* 罌粟與白花 */
    for (let k = 0; k < 90; k++) { const x = q() * W, y = T0 + 3 + q() * 124; if (mask[Math.round(y) * W + mod(Math.round(x), W)] !== 1 && q() < 0.75) continue; const s = (y - T0) / 124; b.px(x, y - 1, '#2a6438'); b.px(x, y - 2, q() < 0.6 ? '#f86a4a' : '#fffaf0'); if (s > 0.5) { b.px(x + 1, y - 2, '#c8323a'); b.px(x, y - 3, '#f86a4a'); } }
    /* 海側落差的小陰影線、底部加深 */
    for (let x = 0; x < W; x++) b.tint(x, T0 + 1, '#6a6478', 0.25);
    for (let y = 236; y < H; y++) for (let x = 0; x < W; x++) b.tint(x, y, '#3a3448', (y - 236) / 34 * 0.16);
    return finish(b);
  }
  function agFg(W, H) {
    const b = new Buf(W, H), glows = [], D = ['#1d1a2a', '#2b2640', '#3d3756', '#4e4c62'];
    /* 自角落垂下的橄欖枝：粗枝→細枝→成簇下垂的窄葉（剪影＋銀色葉背＋暖邊光） */
    const leaf = (q, px, py, a, L) => {
      for (let t = 0; t <= L; t++) {
        const X = px + Math.cos(a) * t, Y = py + Math.sin(a) * t + t * t * 0.05;
        const c = t === 0 ? D[1] : (Math.cos(a) < -0.2 && t < L - 1) ? D[3] : t > L - 2 ? D[1] : D[0];
        b.px(X, Y, c); if (t > 0 && t < L - 1) b.px(X + (Math.sin(a) > 0.6 ? 1 : 0), Y + (Math.sin(a) > 0.6 ? 0 : 1), D[0]);
      }
    };
    const spray = (q, x, y, n, dir) => {
      for (let m = 0; m < n; m++) { const a = Math.PI / 2 + dir * (0.2 + q() * 1.1) + (q() - 0.5) * 0.5; leaf(q, x + (q() - 0.5) * 3, y + (q() - 0.5) * 2, a, 4 + Math.floor(q() * 4)); }
      if (q() < 0.4) { b.rect(x - 1, y + 3, 2, 2, '#2a1838'); b.px(x - 1, y + 3, '#5a3a6a'); }
    };
    const branch = (x0, y0, x1, y1, bend, lw, seed) => {
      const q = rng(seed), n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)), pts = [], dir = x1 > x0 ? 1 : -1;
      for (let s = 0; s <= n; s++) { const t = s / n, X = Math.round(lerp(x0, x1, t)), Y = Math.round(lerp(y0, y1, t) + Math.sin(t * Math.PI) * bend); pts.push([X, Y, t]); const w = Math.max(1, Math.round(lw * (1 - t * 0.8))); for (let i = 0; i < w; i++) b.px(X, Y + i, i === 0 ? D[3] : D[1]); }
      /* 細枝 */
      for (let k = 0; k < 7; k++) {
        const p = pts[Math.floor((0.25 + q() * 0.75) * (pts.length - 1))], L = 6 + q() * 12, a = Math.PI / 2 - dir * (0.3 + q() * 0.9);
        let ex = p[0], ey = p[1];
        for (let s = 0; s < L; s++) { ex = p[0] + Math.cos(a) * s; ey = p[1] + Math.sin(a) * s + s * s * 0.02; b.px(ex, ey, D[1]); if (s > 3 && s % 4 === 0) spray(q, ex, ey, 2, dir); }
        spray(q, ex, ey, 5 + Math.floor(q() * 4), dir);
      }
      const e = pts[pts.length - 1]; spray(q, e[0], e[1], 7, dir);
      for (let k = 0; k < 10; k++) { const p = pts[Math.floor((0.3 + q() * 0.7) * (pts.length - 1))]; spray(q, p[0], p[1] + 1, 2, dir); }
    };
    branch(560, -6, 430, 22, 8, 5, 11);
    branch(-34, -6, 84, 18, 6, 5, 13);
    branch(700, -6, 806, 20, 6, 4, 14);
    glows.push({ x: 452, y: 10, col: '#fff4d0', r: 14 }, { x: 60, y: 6, col: '#fff4d0', r: 12 }, { x: 786, y: 8, col: '#fff4d0', r: 12 });
    /* 低矮殘柱段（≤22px，鏡頭平移時不遮擋前排） */
    const stump = (x, w, h, seed) => {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let c = i < 2 ? D[3] : i < w * 0.45 ? D[2] : D[1]; if (i % 3 === 2 && i < w - 2) c = D[0]; if (i === w - 1) c = D[0]; b.px(x + i, H - 1 - j, c); }
      for (let i = 0; i < w; i++) { const d = Math.round(hash(seed + i * 1.3) * 4); for (let j = 0; j < d; j++) b.clear(x + i, H - h + j); b.px(x + i, H - h + d, i < w / 2 ? '#5a5672' : D[3]); }
      for (let j = 0; j < h - 4; j += 2) { const X = x + w - 4 + Math.round(Math.sin(j * 0.5 + seed) * 2); b.px(X, H - 1 - j, '#1a2a26'); if (j % 4 === 0) { b.px(X - 1, H - 2 - j, '#24382e'); b.px(X - 2, H - 2 - j, '#1a2a26'); } }
    };
    stump(-4, 24, 22, 21);
    /* 陶罐（雙耳細頸） */
    const amph = (x, h, w, lean) => {
      for (let j = 0; j < h; j++) { const t = j / h; let ww; if (t < 0.12) ww = w * (0.18 + t * 1.2); else if (t < 0.6) ww = w * (0.35 + Math.sin((t - 0.12) / 0.48 * Math.PI * 0.5) * 0.65); else if (t < 0.82) ww = w * (1 - (t - 0.6) / 0.22 * 0.72); else ww = w * 0.28; ww = Math.round(ww); const X = x + Math.round(lean * t * h);
        for (let i = -ww; i <= ww; i++) b.px(X + i, H - 1 - j, i === -ww ? '#5a3a40' : i < -ww + 2 ? '#3a2430' : (t > 0.4 && t < 0.5) ? '#4a2e30' : D[0]); }
      const X = x + Math.round(lean * h); b.rect(X - Math.round(w * 0.38), H - h - 1, Math.round(w * 0.76) + 1, 1, '#5a3a40');
      for (const s of [-1, 1]) for (let j = 0; j < 6; j++) b.px(X + s * (Math.round(w * 0.3) + (j > 1 && j < 5 ? 2 : 1)), H - h + 2 + j, D[1]);
    };
    amph(34, 22, 7, 0.06); amph(48, 15, 5, -0.12); amph(684, 18, 6, 0.05);
    /* 傾倒的陶罐（橫躺） */
    for (let i = 0; i < 18; i++) { const t = i / 18, r = Math.round(t < 0.2 ? 2 + t * 10 : t < 0.75 ? 4 + Math.sin((t - 0.2) / 0.55 * Math.PI) * 2 : 2); for (let j = -r; j <= r; j++) b.px(176 + i, H - 6 + j, j === -r ? '#5a3a40' : D[0]); }
    /* 倒臥柱頭（底） */
    for (let i = 0; i < 34; i++) for (let j = 0; j < 8; j++) b.px(304 + i, H - 1 - j, j === 7 ? '#5a5672' : (i < 4 ? D[2] : D[1]));
    for (let i = 4; i < 30; i++) for (let j = 8; j < 11; j++) b.px(304 + i, H - 1 - j, j === 10 ? '#5a5672' : D[1]);
    for (let i = 0; i < 26; i++) for (let j = 0; j < 7; j++) b.px(820 + i, H - 1 - j, j === 6 ? '#5a5672' : (i % 3 === 1 ? D[0] : D[1]));
    /* 底部碎石與草剪影 */
    for (let x = 0; x < TW; x++) { const h = Math.max(0, Math.round(2 + per(x, 141, [5, 11, 23]) * 3 + (hash(x * 0.71) < 0.15 ? 3 : 0))); for (let j = 0; j < h; j++) if (!b.alpha(x, H - 1 - j)) b.px(x, H - 1 - j, j === h - 1 ? D[2] : D[0]); if (hash(x * 1.7) < 0.2) { const gh = 3 + Math.floor(hash(x) * 6); for (let j = 0; j < gh; j++) b.px(x + Math.round(j * 0.3), H - 1 - h - j, D[1]); } }
    return finish(b, { glows });
  }
  ART.themes.aegean_ruins = {
    name: '愛琴神殿',
    sky: ['#2a6ec8', '#3a86da', '#58a4e8', '#8ccaf2', '#c4e8f6', '#eef8f8'],
    rays: { col: [255, 250, 228], a: 0.1, from: -0.2, n: 4 },
    fly: ['#ffffff', '#e8fcff'],
    ambient: '#fff4e2',
    far: agFar, mid: agMid, ground: agGround, fg: agFg
  };

  /* 匯出工具給同系列檔案（fields_2…）或除錯 */
  ART.fieldKit = ART.fieldKit || { Buf, disc, ell, line, halo, mist, range, heights, cumulus, reflect, tuft, stalk, leafFan, hash, per, fbm, rng, mix, ramp, dq, bay };
})();
