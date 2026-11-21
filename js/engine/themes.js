/* 群英戰記 — 戰場主題：讀 ART.themes，缺檔時用程式繪製四層景深（遠景／中景／地面／前景） */
(function () {
  'use strict';
  const QY = window.QY, U = QY.U, PAL = QY.PAL, ART = QY.ART;
  const TW = 960, TH = 270, cache = {};
  const hash = U.hash, bay = U.bay, mod = U.mod;
  function R(x, c, X, Y, w, h) { x.fillStyle = c; x.fillRect(Math.round(X), Math.round(Y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); }
  function disc(x, cx, cy, r, col) { x.fillStyle = col; for (let j = -r; j <= r; j++) { const w = Math.floor(Math.sqrt(r * r - j * j) + 0.3); x.fillRect(Math.round(cx - w), Math.round(cy + j), w * 2 + 1, 1); } }
  function ell(x, cx, cy, rx, ry, col) { x.fillStyle = col; for (let j = -ry; j <= ry; j++) { const w = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (j * j) / (ry * ry))) + 0.3); x.fillRect(Math.round(cx - w), Math.round(cy + j), w * 2 + 1, 1); } }
  function wrap(fn) { fn(0); fn(-TW); fn(TW); }
  function ridge(x, base, amp, col, seed, freqs) {
    x.fillStyle = col;
    for (let i = 0; i < TW; i++) { let h = 0; (freqs || [1, 3, 7]).forEach((k, n) => { h += Math.sin(2 * Math.PI * k * i / TW + seed * (n + 1)) / (n + 1); }); x.fillRect(i, Math.round(base - amp * (0.5 + h * 0.42)), 1, TH); }
  }
  function sharpRidge(x, base, amp, col, seed, n, snow) {
    const pts = []; for (let i = 0; i <= n; i++) pts.push([i * TW / n, base - amp * (0.35 + 0.65 * hash(seed * 31 + i % n))]);
    for (let i = 0; i < TW; i++) { const k = i / (TW / n), a = Math.floor(k), f = k - a, y = pts[a][1] + (pts[Math.min(n, a + 1)][1] - pts[a][1]) * f; x.fillStyle = col; x.fillRect(i, Math.round(y), 1, TH); if (snow) { x.fillStyle = snow; const sy = Math.round(y); if (sy < base - amp * 0.55) x.fillRect(i, sy, 1, Math.round((base - amp * 0.55 - sy) * 0.6) + 1); } }
  }
  function haze(x, y0, y1, col, a) { for (let j = y0; j < y1; j++) { const k = (j - y0) / (y1 - y0); x.globalAlpha = a * Math.sin(k * Math.PI); R(x, col, 0, j, TW, 1); } x.globalAlpha = 1; }
  function ditherBand(x, y0, y1, c1, c2) { for (let j = y0; j < y1; j++) { const f = (j - y0) / (y1 - y0); for (let i = 0; i < TW; i += 1) { if (bay(i, j) < f) { x.fillStyle = c2; x.fillRect(i, j, 1, 1); } } } }
  function cloud(x, cx, cy, s, c1, c2) { disc(x, cx, cy, 6 * s, c1); disc(x, cx + 8 * s, cy + 2 * s, 5 * s, c1); disc(x, cx - 8 * s, cy + 2 * s, 4 * s, c1); R(x, c1, cx - 12 * s, cy + 2 * s, 24 * s, 4 * s); R(x, c2, cx - 12 * s, cy + 5 * s, 24 * s, 1 * s); }
  /* 植物 */
  function roundTree(x, X, Y, s, c0, c1, c2, trunk) { R(x, trunk || '#5a3420', X - 1, Y - 7 * s, 3, 7 * s); disc(x, X, Y - 11 * s, Math.round(6 * s), c0); disc(x, X - 1, Y - 12 * s, Math.round(5 * s), c1); disc(x, X - 3, Y - 14 * s, Math.round(2.5 * s), c2); }
  function pine(x, X, Y, s, c0, c1, snow) { R(x, '#3a2418', X, Y - 4 * s, 2, 4 * s); for (let j = 0; j < 4; j++) { const w = (4 - j) * 3 * s, y = Y - 4 * s - j * 5 * s; for (let k = 0; k < 6 * s; k++) R(x, k < 2 && snow ? snow : (k % 3 === 0 ? c1 : c0), X + 1 - w * (k / (6 * s)) / 1, y - k, Math.max(1, w * 2 * (k / (6 * s)) / 1), 1); } }
  function bamboo(x, X, Y, h, c0, c1, c2) { for (let j = 0; j < h; j++) { R(x, j % 9 === 0 ? c2 : c1, X, Y - j, 2, 1); R(x, c0, X + 2, Y - j, 1, 1); if (j % 9 === 4 && j > 10) { R(x, c1, X + 3, Y - j, 4, 1); R(x, c1, X + 6, Y - j + 1, 2, 1); R(x, c2, X - 4, Y - j - 2, 4, 1); } } }
  function palm(x, X, Y, h, c0, c1, trunk) { for (let j = 0; j < h; j++) R(x, j % 4 ? trunk : '#4a2a18', X + Math.round(Math.sin(j / h * 1.6) * 3), Y - j, 2, 1); const tx = X + Math.round(Math.sin(1.6) * 3), ty = Y - h; for (let a = 0; a < 6; a++) { const ang = Math.PI * (0.1 + a / 5 * 0.8) + Math.PI, L = 12; for (let k = 0; k < L; k++) R(x, k % 3 ? c1 : c0, tx + Math.cos(ang) * k * (a % 2 ? 1 : -1) * -1, ty + Math.sin(ang) * k * 0.5 + k * k * 0.03 * 3, 2, 1); } }
  function sakura(x, X, Y, s, c0, c1, c2) { R(x, '#4a2a30', X - 1, Y - 8 * s, 3, 8 * s); R(x, '#4a2a30', X + 1, Y - 10 * s, 6, 2); disc(x, X - 3, Y - 12 * s, Math.round(6 * s), c0); disc(x, X + 5, Y - 13 * s, Math.round(5 * s), c0); disc(x, X, Y - 15 * s, Math.round(6 * s), c1); disc(x, X - 2, Y - 17 * s, Math.round(3 * s), c2); }
  /* 建築 */
  function pagoda(x, X, Y, s, wall, roof, roof2) { for (let f = 0; f < 4; f++) { const w = (14 - f * 2.5) * s, y = Y - f * 9 * s; R(x, wall, X - w * 0.6, y - 7 * s, w * 1.2, 7 * s); R(x, roof, X - w - 3, y - 9 * s, w * 2 + 6, 2 * s); R(x, roof2, X - w - 3, y - 9 * s, w * 2 + 6, 1); R(x, roof, X - w - 5, y - 10 * s, 3, 2); R(x, roof, X + w + 2, y - 10 * s, 3, 2); } R(x, roof, X - 1, Y - 44 * s, 2, 8 * s); }
  function castle(x, X, Y, s, wall, dark, roof) { R(x, wall, X - 20 * s, Y - 16 * s, 40 * s, 16 * s); for (let i = -20; i < 20; i += 5) R(x, wall, X + i * s, Y - 19 * s, 3 * s, 3 * s); R(x, wall, X - 6 * s, Y - 34 * s, 12 * s, 18 * s); R(x, roof, X - 8 * s, Y - 38 * s, 16 * s, 4 * s); R(x, wall, X - 22 * s, Y - 26 * s, 7 * s, 26 * s); R(x, wall, X + 15 * s, Y - 26 * s, 7 * s, 26 * s); R(x, roof, X - 23 * s, Y - 30 * s, 9 * s, 4 * s); R(x, roof, X + 14 * s, Y - 30 * s, 9 * s, 4 * s); R(x, dark, X - 2 * s, Y - 8 * s, 4 * s, 8 * s); R(x, dark, X - 1, Y - 28 * s, 2, 3); }
  function pyramid(x, X, Y, w, c0, c1) { for (let j = 0; j < w * 0.6; j++) { const hw = w - j / 0.6; R(x, c1, X - hw, Y - j, hw, 1); R(x, c0, X, Y - j, hw, 1); } }
  function temple(x, X, Y, s, c0, c1, c2) { R(x, c1, X - 22 * s, Y - 4 * s, 44 * s, 4 * s); for (let i = 0; i < 6; i++) { R(x, c2, X - 19 * s + i * 7.4 * s, Y - 22 * s, 3 * s, 18 * s); R(x, c0, X - 19 * s + i * 7.4 * s + 2 * s, Y - 22 * s, 1, 18 * s); } R(x, c1, X - 23 * s, Y - 25 * s, 46 * s, 3 * s); for (let j = 0; j < 7 * s; j++) R(x, c2, X - 22 * s + j * 3, Y - 25 * s - j, 44 * s - j * 6, 1); }
  function yurt(x, X, Y, s, c0, c1, c2) { R(x, c1, X - 10 * s, Y - 8 * s, 20 * s, 8 * s); for (let j = 0; j < 6 * s; j++) R(x, c2, X - 10 * s + j * 1.6, Y - 8 * s - j, 20 * s - j * 3.2, 1); R(x, c0, X - 2 * s, Y - 6 * s, 4 * s, 6 * s); R(x, c0, X - 10 * s, Y - 5 * s, 20 * s, 1); }
  function clocktower(x, X, Y, s, c0, c1, face) { R(x, c1, X - 6 * s, Y - 50 * s, 12 * s, 50 * s); R(x, c0, X + 3 * s, Y - 50 * s, 3 * s, 50 * s); for (let j = 0; j < 8 * s; j++) R(x, c0, X - 7 * s + j * 0.9, Y - 50 * s - j, 14 * s - j * 1.8, 1); disc(x, X, Y - 40 * s, Math.round(4 * s), face); R(x, c0, X, Y - 43 * s, 1, 3 * s); R(x, c0, X, Y - 40 * s, 3 * s, 1); }
  function gear(x, X, Y, r, c0, c1) { disc(x, X, Y, r, c0); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; R(x, c0, X + Math.cos(a) * (r + 1) - 1, Y + Math.sin(a) * (r + 1) - 1, 3, 3); } disc(x, X, Y, Math.max(1, r - 3), c1); disc(x, X, Y, Math.max(1, Math.round(r / 3)), c0); }
  function column(x, X, Y, h, c0, c1, broken) { R(x, c1, X, Y - h, 6, h); R(x, c0, X + 4, Y - h, 2, h); for (let j = Y - h; j < Y; j += 3) R(x, c0, X + 2, j, 1, 2); if (!broken) R(x, c1, X - 2, Y - h - 2, 10, 2); }
  function crystal(x, X, Y, h, c0, c1, c2) { for (let j = 0; j < h; j++) { const w = Math.max(1, Math.round((h - j) / h * 4)); R(x, c1, X - w, Y - j, w, 1); R(x, c0, X, Y - j, w, 1); } R(x, c2, X - 1, Y - h + 2, 1, h / 2); }

  /* ---------- 主題規格（程式繪製替代美術） ---------- */
  const SPEC = {
    bamboo_valley: { sky: ['#8ccbe8', '#b8e2ee', '#e4f2e4', '#fbe8c8'], far: 'jade_mts', mid: 'bamboo', gr: ['#6e5a3e', '#7c6846', '#8a7652', '#5f8a46'], fg: 'bamboo', rays: { col: [255, 240, 190], a: 0.13, from: -0.25, n: 5 }, fly: ['#eaff8a', '#c8ff9a'], ambient: null, mood: 'morning' },
    sakura_castle: { sky: ['#5a4a8a', '#c87aa8', '#f8a8a0', '#ffd8b8'], far: 'castle', mid: 'sakura', gr: ['#7a6a6a', '#8a7a78', '#9a8a86', '#c89aa8'], fg: 'sakura', rays: { col: [255, 190, 170], a: 0.12, from: -0.35, n: 4 }, fly: ['#ffc8e0', '#ffe8f0'], ambient: '#ffd8d0', mood: 'dusk', petals: 1 },
    steppe_sky: { sky: ['#3a7ad8', '#62a0e8', '#a8d4f4', '#e8f4f8'], far: 'hills', mid: 'yurts', gr: ['#5a8a3a', '#6a9a46', '#7aa852', '#8ab85a'], fg: 'grass', rays: { col: [255, 250, 230], a: 0.08, from: -0.1, n: 3 }, fly: ['#f8f8d0'], ambient: null, mood: 'noon', clouds: 1 },
    desert_dunes: { sky: ['#e8a050', '#f8c878', '#fce0a8', '#fff0d0'], far: 'pyramids', mid: 'dunes', gr: ['#c89a58', '#d8aa68', '#e4ba78', '#b88a48'], fg: 'rocks', rays: { col: [255, 220, 150], a: 0.12, from: -0.05, n: 4 }, fly: ['#fff0c0'], ambient: '#ffe0b0', mood: 'hot' },
    aegean_ruins: { sky: ['#2a7ad0', '#5ab0e8', '#a8e0f4', '#e8f8fc'], far: 'sea', mid: 'temple', gr: ['#a8a090', '#b8b0a0', '#c8c0b0', '#8a9a6a'], fg: 'olive', rays: { col: [255, 252, 230], a: 0.1, from: -0.2, n: 4 }, fly: ['#ffffff'], ambient: null, mood: 'noon' },
    gothic_highland: { sky: ['#3a3a6a', '#7a6a9a', '#e89a78', '#f8d0a0'], far: 'castle_hill', mid: 'pines', gr: ['#4a6a3a', '#5a7a46', '#6a8a52', '#8a7a9a'], fg: 'stones', rays: { col: [255, 200, 150], a: 0.14, from: -0.4, n: 5 }, fly: ['#ffd88a', '#fff0b0'], ambient: '#ffd0b0', mood: 'dusk' },
    frozen_tundra: { sky: ['#1c2252', '#33479c', '#62a0e8', '#b8e4f4'], far: 'snow_mts', mid: 'snow_pines', gr: ['#c8d8e8', '#d8e4f0', '#e8f0f8', '#a8b8d8'], fg: 'ice', rays: { col: [190, 230, 255], a: 0.1, from: 0.2, n: 3 }, fly: ['#d0f0ff', '#ffffff'], ambient: '#d8e4ff', mood: 'cold', aurora: 1, snow: 1 },
    jungle_temple: { sky: ['#4a9a7a', '#8ac8a0', '#c8e8c0', '#f0f8d8'], far: 'jungle_pyr', mid: 'jungle', gr: ['#4a5a2a', '#5a6a32', '#6a7a3a', '#3a6a3a'], fg: 'leaves', rays: { col: [230, 255, 190], a: 0.15, from: -0.2, n: 6 }, fly: ['#d0ff8a', '#ffffa0'], ambient: '#e0ffd0', mood: 'humid' },
    coral_seas: { sky: ['#4a3a8a', '#d86a7a', '#f8a868', '#ffe0a0'], far: 'ocean', mid: 'stacks', gr: ['#d8c098', '#e4cca4', '#f0d8b0', '#c8a878'], fg: 'palms', rays: { col: [255, 200, 140], a: 0.14, from: -0.45, n: 5 }, fly: ['#fff0c0'], ambient: '#ffd8b8', mood: 'dusk' },
    clockwork_rift: { sky: ['#140c2a', '#2a1848', '#5a2e8c', '#8a4ab0'], far: 'void_gears', mid: 'clocktowers', gr: ['#3a3456', '#4a4466', '#5a5476', '#6a4a8a'], fg: 'gears', rays: { col: [220, 120, 255], a: 0.1, from: 0.1, n: 4 }, fly: ['#e060ff', '#b8f4ff'], ambient: '#c8b0ff', mood: 'night', glowCracks: 1 },
    colosseum_arena: { sky: ['#3a8ad8', '#6ab0ec', '#b0dcf4', '#f0f4f0'], far: 'arena_wall', mid: 'arena_stands', gr: ['#c8a878', '#d4b484', '#e0c090', '#b8986a'], fg: 'banners', rays: { col: [255, 248, 220], a: 0.12, from: -0.15, n: 5 }, fly: ['#ffffff'], ambient: null, mood: 'noon' },
    sky_tower: { sky: ['#4a5ab8', '#7a9ae8', '#b8d0f8', '#f0f0ff'], far: 'cloudsea', mid: 'floating', gr: ['#8a8aa8', '#9a9ab8', '#aaaac8', '#7a7a9a'], fg: 'cloudfg', rays: { col: [255, 255, 230], a: 0.16, from: -0.1, n: 6 }, fly: ['#ffffff', '#fff09a'], ambient: null, mood: 'heaven' },
    crystal_mine: { sky: ['#140c20', '#1c1430', '#2a2040', '#3a2a50'], far: 'cave', mid: 'crystals', gr: ['#3a3040', '#4a3e50', '#5a4c60', '#2a2236'], fg: 'stalactite', rays: { col: [140, 220, 255], a: 0.08, from: 0, n: 3, lamps: 1 }, fly: ['#6ae0c8', '#b06ae0'], ambient: '#a0a0d0', mood: 'cave' },
    treasure_vault: { sky: ['#2a1810', '#4a2a18', '#6a3a1c', '#8a5a2a'], far: 'vault_wall', mid: 'vault', gr: ['#6a5040', '#7a5e4a', '#8a6c56', '#b8901c'], fg: 'coins', rays: { col: [255, 210, 120], a: 0.12, from: 0, n: 4, lamps: 1 }, fly: ['#fff09a', '#f0b42e'], ambient: '#ffe0a0', mood: 'vault' }
  };

  function genFar(key, sp) {
    const [c, x] = U.cv(TW, TH), sk = sp.sky;
    switch (sp.far) {
      case 'jade_mts': ridge(x, 98, 60, '#a8cfc8', 1.3, [2, 5, 9]); ridge(x, 112, 44, '#88b8b0', 2.2, [3, 7]); haze(x, 90, 128, '#f0f8f0', 0.5); for (let i = 0; i < 6; i++) wrap(o => { const X = 80 + i * 160 + o; R(x, '#e8f0e8', X, 50 + (i % 3) * 6, 2, 1); R(x, '#e8f0e8', X + 3, 49 + (i % 3) * 6, 2, 1); }); break;
      case 'castle': ridge(x, 108, 40, '#8a6a9a', 0.7, [2, 4]); wrap(o => castle(x, 520 + o, 104, 1.1, '#6a5a8a', '#3a2a5a', '#4a3a6a')); haze(x, 92, 125, '#ffc8c8', 0.4); break;
      case 'hills': ridge(x, 118, 26, '#8ab8a0', 0.4, [1, 2, 5]); ridge(x, 126, 18, '#76a888', 1.9, [2, 3]); break;
      case 'pyramids': ridge(x, 128, 10, '#e8c890', 0.4, [1, 3]); wrap(o => { pyramid(x, 300 + o, 126, 46, '#c8985a', '#e8bc7a'); pyramid(x, 390 + o, 126, 30, '#c8985a', '#e8bc7a'); pyramid(x, 760 + o, 126, 36, '#c8985a', '#e8bc7a'); }); haze(x, 100, 130, '#fff0d0', 0.5); break;
      case 'sea': R(x, '#3a8ac8', 0, 112, TW, 40); for (let j = 112; j < 150; j += 3) for (let i = (j * 7) % 11; i < TW; i += 22) R(x, '#7ac0e8', i, j, 6, 1); ridge(x, 114, 22, '#7a9ab8', 3.1, [3, 5]); x.fillStyle = '#3a8ac8'; break;
      case 'castle_hill': ridge(x, 112, 50, '#5a5a8a', 1.7, [1, 3, 6]); wrap(o => castle(x, 200 + o, 80, 0.9, '#4a4470', '#2a2448', '#3a3460')); haze(x, 95, 130, '#f8c8a8', 0.35); break;
      case 'snow_mts': sharpRidge(x, 124, 80, '#7a8ac0', 3, 9, '#e8f0ff'); sharpRidge(x, 132, 48, '#9aaad0', 7, 13, '#f8fcff'); haze(x, 100, 138, '#e0f0ff', 0.45); break;
      case 'jungle_pyr': ridge(x, 118, 30, '#6aa888', 2.3, [2, 6]); wrap(o => { for (let s = 0; s < 6; s++) R(x, s % 2 ? '#7a9a7a' : '#6a8a6a', 420 + o - 30 + s * 5, 112 - s * 8, 60 - s * 10, 8); R(x, '#5a7a5a', 444 + o, 56, 12, 8); }); haze(x, 90, 125, '#e0f8e0', 0.5); break;
      case 'ocean': R(x, '#4a6ab8', 0, 108, TW, 50); for (let j = 108; j < 160; j += 2) for (let i = (j * 13) % 17; i < TW; i += 30) R(x, j < 118 ? '#f8b888' : '#8aa8e0', i, j, 8 + (j % 5), 1); wrap(o => { R(x, '#3a2a5a', 640 + o, 98, 14, 8); R(x, '#3a2a5a', 646 + o, 82, 1, 16); R(x, '#e8d8c8', 647 + o, 84, 6, 8); }); break;
      case 'void_gears': for (let i = 0; i < 90; i++) R(x, i % 3 ? '#b8f4ff' : '#e060ff', hash(i) * TW, hash(i + 9) * 120, 1, 1); wrap(o => { gear(x, 200 + o, 70, 22, '#3a2a5a', '#2a1848'); gear(x, 620 + o, 50, 30, '#3a2a5a', '#2a1848'); gear(x, 820 + o, 100, 14, '#3a2a5a', '#2a1848'); }); break;
      case 'arena_wall': R(x, '#c8a07a', 0, 70, TW, 80); for (let i = 0; i < TW; i += 24) { R(x, '#a8805a', i, 78, 14, 18); R(x, '#a8805a', i, 104, 14, 18); R(x, '#8a6a4a', i, 78, 14, 2); } R(x, '#e0c090', 0, 68, TW, 4); break;
      case 'cloudsea': for (let i = 0; i < 14; i++) wrap(o => cloud(x, i * 70 + o, 120 + (i % 3) * 8, 1.6, '#ffffff', '#d8e0f8')); R(x, '#f0f4ff', 0, 128, TW, 30); break;
      case 'cave': R(x, '#241a30', 0, 0, TW, TH); for (let i = 0; i < 40; i++) disc(x, hash(i) * TW, 30 + hash(i * 3) * 100, 8 + hash(i * 7) * 14, '#2e2240'); break;
      case 'vault_wall': R(x, '#3a2418', 0, 0, TW, TH); for (let j = 0; j < 150; j += 12) for (let i = (j / 12 % 2) * 12; i < TW; i += 24) { R(x, '#4a2e1e', i, j, 22, 10); R(x, '#5a3a24', i, j, 22, 1); } break;
    }
    if (sp.aurora) for (let i = 0; i < TW; i++) { const y = 30 + Math.sin(i / 80) * 12 + Math.sin(i / 23) * 4; x.globalAlpha = 0.35; R(x, '#6ae0a8', i, y, 1, 10 + Math.sin(i / 31) * 5); x.globalAlpha = 0.2; R(x, '#b06ae0', i, y + 10, 1, 8); } x.globalAlpha = 1;
    if (sp.clouds) for (let i = 0; i < 6; i++) wrap(o => cloud(x, 80 + i * 160 + o, 30 + (i % 3) * 14, 1.4, '#ffffff', '#d0e4f4'));
    return c;
  }
  function genMid(key, sp) {
    const [c, x] = U.cv(TW, TH);
    const base = 142;
    switch (sp.mid) {
      case 'bamboo': ridge(x, base, 14, '#5a8a50', 0.9, [3, 8]); for (let i = 0; i < 60; i++) { const X = hash(i * 3.3) * TW; bamboo(x, X, base + 2, 40 + hash(i) * 50, '#2a5a30', i % 3 ? '#4a8a40' : '#5a9a48', '#8ac860'); } wrap(o => pagoda(x, 700 + o, 128, 0.8, '#c86a4a', '#3a2a3a', '#8a4a4a')); break;
      case 'sakura': ridge(x, base, 10, '#8a6a7a', 1.2, [2, 6]); for (let i = 0; i < 14; i++) wrap(o => sakura(x, i * 70 + 20 + o, base, 1.3 + hash(i) * 0.4, '#e888a8', '#f8b0c8', '#ffd8e8')); break;
      case 'yurts': ridge(x, base, 8, '#6a9a50', 2.4, [2, 5]); for (let i = 0; i < 5; i++) wrap(o => yurt(x, 90 + i * 190 + o, base - 2, 1.2, '#8a5a3a', '#e8dcc8', '#c8b8a0')); break;
      case 'dunes': for (let k = 0; k < 2; k++) ridge(x, base - k * 6, 14, k ? '#e8c088' : '#d8aa70', 1.1 + k, [2, 3]); for (let i = 0; i < 7; i++) wrap(o => palm(x, 40 + i * 140 + o, base - 4, 26, '#3a6a2a', '#5a9a3a', '#8a6a4a')); break;
      case 'temple': ridge(x, base, 6, '#9a9a80', 0.3, [2, 5]); wrap(o => temple(x, 300 + o, base - 2, 1.3, '#a8a898', '#d8d4c8', '#f0ece0')); for (let i = 0; i < 6; i++) wrap(o => column(x, 560 + i * 50 + o, base, 20 + (i % 3) * 8, '#b8b4a8', '#e8e4d8', i % 2)); for (let i = 0; i < 5; i++) wrap(o => roundTree(x, 120 + i * 190 + o, base, 1.1, '#5a7a4a', '#7a9a5a', '#9aba6a')); break;
      case 'pines': for (let i = 0; i < 26; i++) wrap(o => pine(x, i * 37 + o + (i % 3) * 7, base + 2, 1.3 + hash(i) * 0.5, '#2a4a3a', '#3a5a46')); break;
      case 'snow_pines': ridge(x, base, 8, '#d8e4f4', 1.5, [3, 7]); for (let i = 0; i < 24; i++) wrap(o => pine(x, i * 40 + o + (i % 4) * 5, base + 2, 1.2 + hash(i) * 0.6, '#2a4a5a', '#3a5a6a', '#f0f8ff')); break;
      case 'jungle': for (let i = 0; i < 30; i++) wrap(o => roundTree(x, i * 32 + o, base + 4, 1.5 + hash(i) * 0.7, '#1e4a2a', '#2e6a36', '#4a8a40', '#3a2a1a')); for (let i = 0; i < 40; i++) R(x, '#2a5a30', hash(i * 5) * TW, 40 + hash(i * 9) * 50, 1, 30 + hash(i) * 40); break;
      case 'stacks': for (let i = 0; i < 5; i++) wrap(o => { const X = 100 + i * 200 + o, h = 30 + (i % 3) * 14; R(x, '#5a4a6a', X, base - h, 22, h); R(x, '#6a5a7a', X, base - h, 8, h); R(x, '#4a8a50', X - 2, base - h - 3, 26, 4); }); break;
      case 'clocktowers': for (let i = 0; i < 4; i++) wrap(o => clocktower(x, 120 + i * 240 + o, base + 2, 1 + (i % 2) * 0.3, '#2a2040', '#3a3054', '#fff09a')); for (let i = 0; i < 8; i++) wrap(o => gear(x, 60 + i * 120 + o, base - 20 - (i % 3) * 18, 7 + i % 3 * 3, '#4a3a6a', '#2a2048')); break;
      case 'arena_stands': for (let j = 0; j < 4; j++) for (let i = 0; i < TW; i += 3) R(x, ['#8a3a3a', '#3a5a8a', '#c8a03a', '#4a7a4a'][(i * 7 + j * 3) % 4], i, 112 + j * 7, 2, 3); R(x, '#a8805a', 0, 134, TW, 10); R(x, '#c8a07a', 0, 132, TW, 2); break;
      case 'floating': for (let i = 0; i < 5; i++) wrap(o => { const X = 90 + i * 190 + o, Y = 90 + (i % 3) * 14; ell(x, X, Y, 26, 6, '#8a8aa8'); R(x, '#5a8a4a', X - 26, Y - 6, 52, 3); for (let k = 0; k < 3; k++) column(x, X - 14 + k * 12, Y - 6, 14, '#b8b8d0', '#e8e8f8', k === 1); }); break;
      case 'crystals': for (let i = 0; i < 18; i++) wrap(o => crystal(x, i * 54 + o + 10, base + 2, 14 + hash(i) * 26, i % 2 ? '#3a6ab0' : '#6a3ab0', i % 2 ? '#6ae0c8' : '#b06ae0', '#ffffff')); break;
      case 'vault': for (let i = 0; i < 8; i++) wrap(o => { column(x, 40 + i * 120 + o, base, 60, '#8a6a3a', '#c89a4a'); }); for (let i = 0; i < 10; i++) wrap(o => { ell(x, 100 + i * 95 + o, base - 2, 14, 5, '#f0b42e'); ell(x, 100 + i * 95 + o, base - 5, 9, 4, '#fff09a'); }); break;
    }
    const lamps = [], glows = [];
    if (key === 'bamboo_valley' || key === 'sakura_castle') for (let i = 0; i < 4; i++) { const X = 120 + i * 240, Y = 112; R(x, '#3a2418', X, Y - 2, 1, 4); R(x, '#f86a4a', X - 2, Y + 2, 5, 6); R(x, '#ffd23a', X - 1, Y + 3, 3, 3); glows.push({ x: X, y: Y + 5, col: '#ffb060', r: 14 }); }
    if (sp.rays && sp.rays.lamps) for (let i = 0; i < 4; i++) lamps.push({ x: 120 + i * 240, y: 40 });
    if (key === 'crystal_mine') for (let i = 0; i < 18; i += 2) glows.push({ x: i * 54 + 10, y: base - 14, col: i % 4 ? '#6ae0c8' : '#b06ae0', r: 16 });
    if (key === 'clockwork_rift') for (let i = 0; i < 4; i++) glows.push({ x: 120 + i * 240, y: base - 40, col: '#fff09a', r: 10 });
    c.lamps = lamps; c.glows = glows;
    return c;
  }
  function genGround(key, sp) {
    const [c, x] = U.cv(TW, TH), g = sp.gr, top = 140;
    let y = top, k = 0;
    while (y < TH) { const h = Math.max(3, Math.round(3 + (y - top) / 22)); R(x, k % 2 ? g[1] : g[0], 0, y, TW, h); y += h; k++; }
    /* 抖色過渡：兩色帶之間 */
    for (let j = top; j < TH; j++) for (let i = 0; i < TW; i += 2) if (bay(i, j) < 0.22) R(x, g[2], i + (j % 2), j, 1, 1);
    /* 細節：越近越大 */
    for (let i = 0; i < 520; i++) {
      const Y = top + 4 + Math.pow(hash(i * 1.7), 0.8) * (TH - top - 6), X = hash(i * 3.1) * TW, s = 1 + Math.floor((Y - top) / 45);
      const v = hash(i * 9.7);
      if (v < 0.5) { R(x, g[3], X, Y, s, 1); R(x, g[3], X + s, Y - s, 1, s); }
      else if (v < 0.75) { R(x, U.shade(g[0], -0.25), X, Y, s + 1, s); R(x, g[2], X, Y - 1, s, 1); }
      else R(x, g[2], X, Y, s * 2, 1);
    }
    /* 上緣：與中景交接的草邊 */
    for (let i = 0; i < TW; i++) { const h = 1 + Math.round(hash(i * 0.37) * 3); R(x, g[3], i, top - h + 1, 1, h); }
    R(x, U.shade(g[0], -0.2), 0, top, TW, 1);
    if (sp.glowCracks) for (let i = 0; i < 16; i++) { let X = hash(i) * TW, Y = 160 + hash(i * 2) * 100; for (let k2 = 0; k2 < 14; k2++) { R(x, '#b06ae0', X, Y, 2, 1); X += 2; Y += hash(i * 7 + k2) > 0.5 ? 1 : -1; } }
    if (sp.snow) for (let i = 0; i < 200; i++) R(x, '#ffffff', hash(i * 4.1) * TW, top + hash(i * 2.3) * 130, 2, 1);
    /* 前方略暗 */
    for (let j = 200; j < TH; j++) { x.globalAlpha = (j - 200) / 70 * 0.18; R(x, '#1d1a2a', 0, j, TW, 1); } x.globalAlpha = 1;
    return c;
  }
  function genFg(key, sp) {
    const [c, x] = U.cv(TW, TH), dk = '#1d1a2a', dk2 = '#2b2640';
    const glows = [];
    for (let i = 0; i < TW; i++) { const h = 3 + Math.round((Math.sin(i / 17) + 1) * 2 + hash(i) * 3); R(x, dk, i, TH - h, 1, h); }
    switch (sp.fg) {
      case 'bamboo': wrap(o => { for (let k = 0; k < 3; k++) { const X = 10 + k * 9 + o; for (let j = 0; j < TH; j++) R(x, j % 14 === 0 ? dk2 : dk, X, j, 3, 1); } for (let k = 0; k < 2; k++) { const X = 520 + k * 11 + o; for (let j = 0; j < 90; j++) R(x, dk, X, j, 3, 1); } }); for (let i = 0; i < 3; i++) wrap(o => { const X = 160 + i * 300 + o; R(x, dk, X, 0, 1, 18); R(x, '#c8323a', X - 3, 18, 7, 9); R(x, '#ffd23a', X - 1, 20, 3, 5); glows.push({ x: X, y: 22, col: '#ffb050', r: 18 }); }); break;
      case 'sakura': wrap(o => { for (let k = 0; k < 40; k++) disc(x, 20 + k * 4 + o, 6 + Math.sin(k / 3) * 6, 5, k % 3 ? dk : '#4a2a40'); }); break;
      case 'grass': for (let i = 0; i < TW; i += 3) { const h = 6 + hash(i * 1.3) * 12; for (let j = 0; j < h; j++) R(x, dk, i + Math.round(Math.sin(j / 4) * 1), TH - j, 1, 1); } break;
      case 'rocks': for (let i = 0; i < 6; i++) wrap(o => ell(x, 80 + i * 160 + o, TH - 3, 22, 9, dk)); break;
      case 'olive': wrap(o => { for (let k = 0; k < 30; k++) { ell(x, 900 + k * 3 + o - 60, 8 + Math.sin(k) * 4, 4, 2, dk); } R(x, dk, 840 + o, 0, 120, 3); }); break;
      case 'stones': for (let i = 0; i < 5; i++) wrap(o => { R(x, dk, 100 + i * 190 + o, TH - 26, 10, 26); R(x, '#6c2248', 103 + i * 190 + o, TH - 50, 1, 24); R(x, '#c0505a', 104 + i * 190 + o, TH - 50, 10, 7); }); break;
      case 'ice': for (let i = 0; i < 60; i++) { const X = i * 16 + hash(i) * 8, L = 4 + hash(i * 3) * 14; for (let j = 0; j < L; j++) R(x, j < 2 ? '#3a4a7a' : dk, X + j / L * 2, j, Math.max(1, 3 - j / L * 3), 1); } break;
      case 'leaves': wrap(o => { for (let k = 0; k < 24; k++) ell(x, 10 + k * 7 + o, 4 + (k % 4) * 5, 6, 3, dk); for (let k = 0; k < 20; k++) ell(x, 800 + k * 8 + o, 2 + (k % 3) * 5, 6, 3, dk); }); break;
      case 'palms': wrap(o => palm(x, 920 + o, TH, 60, dk, dk2, dk)); for (let i = 0; i < 4; i++) wrap(o => R(x, dk, i * 240 + o, 0, 1, 30 + (i % 2) * 20)); break;
      case 'gears': wrap(o => { gear(x, 30 + o, 20, 24, dk, dk2); gear(x, 930 + o, 250, 30, dk, dk2); }); break;
      case 'banners': for (let i = 0; i < 4; i++) wrap(o => { R(x, dk, 60 + i * 240 + o, 0, 2, 40); R(x, i % 2 ? '#6c2248' : '#1c2252', 62 + i * 240 + o, 4, 12, 28); }); break;
      case 'cloudfg': for (let i = 0; i < 8; i++) wrap(o => cloud(x, i * 130 + o, TH - 6, 2, '#e8ecff', '#c8d0f0')); break;
      case 'stalactite': for (let i = 0; i < 50; i++) { const X = i * 20 + hash(i) * 10, L = 8 + hash(i * 3) * 24; for (let j = 0; j < L; j++) R(x, dk, X + j / L * 3, j, Math.max(1, 6 - j / L * 6), 1); } break;
      case 'coins': for (let i = 0; i < 10; i++) wrap(o => { ell(x, 50 + i * 100 + o, TH - 2, 16, 6, dk); }); break;
    }
    c.glows = glows;
    return c;
  }
  function skyCanvas(cols, W, H) {
    const [c, x] = U.cv(W, H), n = cols.length - 1;
    for (let y = 0; y < H; y++) { const t = Math.min(1, y / (H * 0.62)) * n, i = Math.min(n - 1, Math.floor(t)), f = t - i; for (let xx = 0; xx < W; xx += 1) { x.fillStyle = bay(xx, y) < f ? cols[i + 1] : cols[i]; x.fillRect(xx, y, 1, 1); } }
    return c;
  }
  /* 讀取 ART 主題函式（W,H）->canvas，任何一層失敗就用替代 */
  function callLayer(fn, W, H, name) {
    try { const r = fn(W, H); if (r && (r instanceof HTMLCanvasElement || r.getContext)) return r; if (r && r.c) return r.c; } catch (e) { console.warn('[art] 主題圖層失敗', name, e); }
    return null;
  }
  function get(key) {
    return cache[key] || (cache[key] = (() => {
      const A = ART.themes && ART.themes[key], sp = SPEC[key] || SPEC.bamboo_valley;
      const T = { key, src: A ? 'art' : 'gen', name: (QY.IDX.theme[key] || {}).name || key };
      T.skyCols = (A && Array.isArray(A.sky) ? A.sky.map(QY.col) : null) || sp.sky;
      T.rays = (A && A.rays) || sp.rays; T.fly = (A && A.fly) || sp.fly; T.ambient = A ? (A.ambient !== undefined ? A.ambient : null) : sp.ambient; T.petals = sp.petals; T.snow = sp.snow;
      T.sky = (A && A.sky && (A.sky instanceof HTMLCanvasElement)) ? A.sky : skyCanvas(T.skyCols, 480, 270);
      T.far = (A && typeof A.far === 'function' && callLayer(A.far, TW, TH, key + '.far')) || genFar(key, sp);
      T.mid = (A && typeof A.mid === 'function' && callLayer(A.mid, TW, TH, key + '.mid')) || genMid(key, sp);
      T.ground = (A && typeof A.ground === 'function' && callLayer(A.ground, TW, TH, key + '.ground')) || genGround(key, sp);
      T.fg = (A && typeof A.fg === 'function' && callLayer(A.fg, TW, TH, key + '.fg')) || genFg(key, sp);
      T.glows = [].concat(T.far.glows || [], T.mid.glows || [], T.ground.glows || []).map(g => Object.assign({ layer: 'mid' }, g));
      T.fgGlows = T.fg.glows || [];
      T.lamps = [].concat(T.far.lamps || [], T.mid.lamps || []);
      T.falls = [].concat(T.far.falls || [], T.mid.falls || []);
      T.tw = T.ground.width || TW;
      return T;
    })());
  }
  QY.THEMES = { get, TW, TH, SPEC, clear() { Object.keys(cache).forEach(k => delete cache[k]); } };
})();
