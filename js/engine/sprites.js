/* 群英戰記 — 精靈圖：ART 合約讀取 + 程式繪製替代美術（英雄／兵種／怪物／Boss／圖示／像素字） */
(function () {
  'use strict';
  const QY = window.QY, U = QY.U, PAL = QY.PAL, ART = QY.ART, IDX = QY.IDX;
  const cache = {};
  const memo = (k, f) => cache[k] || (cache[k] = f());
  QY.on('artchange', () => Object.keys(cache).forEach(k => delete cache[k]));

  /* ---------- 由字串列建立像素貼圖（自動 1px 描邊 + 閃白版本） ---------- */
  function build(rows, pal, outline) {
    const h = rows.length, w = Math.max.apply(null, rows.map(r => r.length));
    const pad = outline === false ? 0 : 1, W = w + pad * 2, H = h + pad * 2;
    const [c, x] = U.cv(W, H);
    const img = x.createImageData(W, H), d = img.data, cc = {};
    const rgbOf = k => { if (cc[k] !== undefined) return cc[k]; const v = QY.col(pal[k]); let r = null; if (v && v[0] === '#') { const n = parseInt(v.length === 4 ? v[1] + v[1] + v[2] + v[2] + v[3] + v[3] : v.slice(1, 7), 16); r = [n >> 16, (n >> 8) & 255, n & 255, v.length >= 9 ? parseInt(v.slice(7, 9), 16) : 255]; } else if (v && /^rgba?\(/.test(v)) { const m = v.match(/[\d.]+/g).map(Number); r = [m[0], m[1], m[2], m[3] == null ? 255 : Math.round(m[3] * 255)]; } return (cc[k] = r); };
    for (let j = 0; j < h; j++) { const row = rows[j]; for (let i = 0; i < row.length; i++) { const ch = row[i]; if (ch === '.' || ch === ' ') continue; const col = rgbOf(ch); if (!col) continue; const o = ((j + pad) * W + i + pad) * 4; d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = col[3]; } }
    if (pad) {
      const oc = U.rgb(typeof outline === 'string' ? QY.col(outline) : QY.OUT), solid = (i, j) => i >= 0 && j >= 0 && i < W && j < H && d[(j * W + i) * 4 + 3] > 40;
      const add = [];
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (!solid(i, j) && (solid(i - 1, j) || solid(i + 1, j) || solid(i, j - 1) || solid(i, j + 1))) add.push((j * W + i) * 4);
      add.forEach(o => { d[o] = oc[0]; d[o + 1] = oc[1]; d[o + 2] = oc[2]; d[o + 3] = 255; });
    }
    x.putImageData(img, 0, 0);
    const [wc, wx] = U.cv(W, H); wx.drawImage(c, 0, 0); wx.globalCompositeOperation = 'source-in'; wx.fillStyle = '#fffaf0'; wx.fillRect(0, 0, W, H);
    return { c, w: W, h: H, white: wc, pad };
  }
  /* 發光像素（pal 的 e/E）另外抽成一張圖，給引擎加法光暈 */
  function emissive(rows, pal, pad) {
    let any = false; const pts = [];
    rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === 'e' || r[i] === 'E') { any = true; pts.push([i + pad, j + pad]); } });
    if (!any) return null;
    let sx = 0, sy = 0; pts.forEach(p => { sx += p[0]; sy += p[1]; });
    return { x: sx / pts.length, y: sy / pts.length, n: pts.length, col: QY.col(pal.e || pal.E) || '#fff09a' };
  }

  /* ---------- 像素字（數字與少量英文） ---------- */
  const GL = {
    '0': ['.###.', '#..##', '#.#.#', '##..#', '.###.'], '1': ['..#..', '.##..', '..#..', '..#..', '.###.'], '2': ['####.', '....#', '.###.', '#....', '#####'], '3': ['####.', '....#', '.###.', '....#', '####.'],
    '4': ['#..#.', '#..#.', '#####', '...#.', '...#.'], '5': ['#####', '#....', '####.', '....#', '####.'], '6': ['.###.', '#....', '####.', '#...#', '.###.'], '7': ['#####', '...#.', '..#..', '.#...', '.#...'],
    '8': ['.###.', '#...#', '.###.', '#...#', '.###.'], '9': ['.###.', '#...#', '.####', '....#', '.###.'], '+': ['.....', '..#..', '.###.', '..#..', '.....'], '-': ['.....', '.....', '.###.', '.....', '.....'],
    '!': ['..#..', '..#..', '..#..', '.....', '..#..'], '%': ['#...#', '...#.', '..#..', '.#...', '#...#'], '.': ['.....', '.....', '.....', '.....', '..#..'], '/': ['....#', '...#.', '..#..', '.#...', '#....'], ' ': ['..', '..', '..', '..', '..'],
    ':': ['.....', '..#..', '.....', '..#..', '.....'], 'x': ['.....', '#...#', '.#.#.', '..#..', '.#.#.'], '★': ['..#..', '.###.', '#####', '.###.', '.#.#.'],
    A: ['.###.', '#...#', '#####', '#...#', '#...#'], B: ['####.', '#...#', '####.', '#...#', '####.'], C: ['.####', '#....', '#....', '#....', '.####'], D: ['####.', '#...#', '#...#', '#...#', '####.'], E: ['#####', '#....', '####.', '#....', '#####'],
    F: ['#####', '#....', '####.', '#....', '#....'], G: ['.####', '#....', '#..##', '#...#', '.###.'], H: ['#...#', '#...#', '#####', '#...#', '#...#'], I: ['.###.', '..#..', '..#..', '..#..', '.###.'], K: ['#..#.', '#.#..', '##...', '#.#..', '#..#.'],
    L: ['#....', '#....', '#....', '#....', '#####'], M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'], N: ['#...#', '##..#', '#.#.#', '#..##', '#...#'], O: ['.###.', '#...#', '#...#', '#...#', '.###.'], P: ['####.', '#...#', '####.', '#....', '#....'],
    R: ['####.', '#...#', '####.', '#..#.', '#...#'], S: ['.####', '#....', '.###.', '....#', '####.'], T: ['#####', '..#..', '..#..', '..#..', '..#..'], U: ['#...#', '#...#', '#...#', '#...#', '.###.'], V: ['#...#', '#...#', '#...#', '.#.#.', '..#..'],
    W: ['#...#', '#...#', '#.#.#', '##.##', '#...#'], X: ['#...#', '.#.#.', '..#..', '.#.#.', '#...#'], Y: ['#...#', '.#.#.', '..#..', '..#..', '..#..'], Z: ['#####', '...#.', '..#..', '.#...', '#####']
  };
  function text(str, col) {
    str = String(str);
    return memo('txt|' + str + '|' + col, () => {
      const rows = ['', '', '', '', ''];
      for (const ch0 of str) { const ch = GL[ch0] ? ch0 : ch0.toUpperCase(); const g = GL[ch] || GL[' ']; for (let j = 0; j < 5; j++) rows[j] += g[j].replace(/#/g, j < 2 ? 'L' : 'C') + '.'; }
      return build(rows, { L: U.shade(col, 0.5), C: col });
    });
  }

  /* ---------- 字元格繪圖器 ---------- */
  /* 多字元色名 → 單一字元（列字串每格只能一個字元） */
  const TOK = { X0: '1', X1: '2', X2: '3', cp0: '4', cp1: '5', ink: '6', ink1: '7', ink4: '8', ink5: '9', lf1: 'l', lf2: 'L', ver: 'v', tq: 'q', cu0: '0', cu1: 'i', cu2: 'I', ea0: 'J', ea1: 'K', ea2: 'n', coral: 'O', bl1: 'R', wa3: 'W', eye: 'y', stn: 'Z', stn0: 'V', gem: 'b', wd: 'd', gd: '#', fi: '%', fi2: '&', hk: '+', hc: '*', sh2: '!' };
  function normPal(p) { Object.keys(p).forEach(k => { if (k.length > 1 && TOK[k]) p[TOK[k]] = p[k]; }); Object.keys(p).forEach(k => { const v = p[k]; if (typeof v === 'string' && v.length === 1 && p[v] && p[v] !== v) p[k] = p[v]; }); return p; }
  function grid(w, h) {
    const a = []; for (let y = 0; y < h; y++) a.push(new Array(w).fill('.'));
    const g = {
      w, h, a,
      p(x, y, c) { x = Math.round(x); y = Math.round(y); if (c && c.length > 1) c = TOK[c] || 'A'; if (c && x >= 0 && y >= 0 && x < w && y < h) a[y][x] = c; },
      g(x, y) { x = Math.round(x); y = Math.round(y); return (x >= 0 && y >= 0 && x < w && y < h) ? a[y][x] : '.'; },
      r(x, y, ww, hh, c) { for (let j = 0; j < hh; j++) for (let i = 0; i < ww; i++) g.p(x + i, y + j, c); },
      e(cx, cy, rx, ry, c, fn) { for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) { const dx = (x - cx) / (rx + 0.35), dy = (y - cy) / (ry + 0.35); if (dx * dx + dy * dy <= 1) g.p(x, y, fn ? fn(x, y, dx, dy) : c); } },
      l(x0, y0, x1, y1, c) { x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1); const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let er = dx + dy; for (;;) { g.p(x0, y0, c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * er; if (e2 >= dy) { er += dy; x0 += sx; } if (e2 <= dx) { er += dx; y0 += sy; } } },
      rep(from, to) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (from.indexOf(a[y][x]) >= 0) a[y][x] = to; },
      rows() { return a.map(r => r.join('')); }
    };
    return g;
  }
  /* 去掉四周空白列，保留腳底錨點 */
  function trim(rows, ax, ay) {
    let top = 0, bot = rows.length - 1, l = rows[0].length, r = 0;
    while (top < bot && !/[^.]/.test(rows[top])) top++;
    while (bot > top && !/[^.]/.test(rows[bot])) bot--;
    rows.forEach((row, j) => { if (j < top || j > bot) return; const m = row.match(/[^.]/); if (m) { l = Math.min(l, m.index); r = Math.max(r, row.search(/[^.]\.*$/)); } });
    if (r < l) { l = 0; r = rows[0].length - 1; }
    const out = rows.slice(top, Math.max(bot, ay) + 1).map(row => row.slice(l, r + 1));
    return { rows: out, ax: ax - l, ay: ay - top };
  }

  /* ---------- 色票工具 ---------- */
  const RAMP = {
    ln: ['ln0', 'ln1', 'ln2'], jd: ['jd0', 'jd1', 'jd2'], ver: ['ver0', 'ver1', 'ver2'], bl: ['bl0', 'bl1', 'bl2'], wn: ['wn0', 'wn1', 'wn2'], pu: ['pu0', 'pu1', 'pu2'],
    tq: ['tq0', 'tq1', 'tq2'], fr: ['fr0', 'fr1', 'fr2'], qz: ['qz0', 'qz1', 'qz2'], st: ['st0', 'st1', 'st2'], gd: ['gd1', 'gd2', 'gd3'], cu: ['cu0', 'cu1', 'cu2'],
    lf: ['lf0', 'lf1', 'lf2'], ea: ['ea0', 'ea1', 'ea2'], wa: ['wa1', 'wa2', 'wa3'], ink: ['ink0', 'ink1', 'ink2'], inkL: ['ink2', 'ink3', 'ink4'], fi: ['gd1', 'fi1', 'fi2'],
    wht: ['ink4', 'ink5', 'white'], gold: ['gd0', 'gd1', 'gd2'], sw: ['#2a4a2a', '#3e7a3a', '#6ab050'], gob: ['#3e6a2a', '#68a040', '#9ad060'], bone: ['ink3', 'ink4', 'ink5'],
    slime: ['#2a8a7a', '#5ad0b0', '#a8f8dc'], ice: ['wa1', 'wa3', 'white'], stone: ['ea0', 'ea1', 'ea2'], brass: ['gd0', 'gd1', 'gd2'], rift: ['pu0', 'pu1', 'pu2'], sand: ['ln0', 'ln1', 'ln2'],
    coral: ['ver0', 'ver2', '#ffb08a'], lilac: ['#6a5a9a', '#9a86c8', '#d8ccf0'], orange: ['cu1', 'fi1', 'fi2'], teal: ['tq0', 'tq1', 'tq2']
  };
  const HAIR = { hk: ['hk0', 'hk1'], wd: ['wd0', 'wd1'], gd: ['gd1', 'gd2'], cu: ['cu1', 'cu2'], wht: ['ink4', 'ink5'], gry: ['ink1', 'ink2'], tq: ['tq0', 'tq1'], ver: ['ver0', 'ver1'], lil: ['#9a86c8', '#d8ccf0'], none: ['hk0', 'hk1'] };
  const SKIN = { A: ['skA0', 'skA1', 'skA2'], B: ['skB0', 'skB1', 'skB2'], C: ['skC0', 'skC1', 'skC2'], D: ['skD0', 'skD1', 'skD2'], G: ['#3e6a2a', '#68a040', '#9ad060'], W: ['ink3', 'ink4', 'ink5'], S: ['ea0', 'ea1', 'ea2'], M: ['gd0', 'gd1', 'gd2'] };
  const R3 = n => (RAMP[n] || [n, n, n]).map(QY.col);
  function basePal(sp) {
    const sk = (SKIN[sp.sk || 'B']).map(QY.col), hr = (HAIR[sp.hair || 'hk']).map(QY.col), m = R3(sp.main || 'bl'), s = R3(sp.sec || 'ln'), met = R3(sp.metal || 'st'), gd = R3('gold'), pr = R3(sp.prop || 'wd2');
    return {
      k: PAL.out, w: PAL.white, r: PAL.blush, o: PAL.wd0,
      z: sk[0], s: sk[1], S: sk[2], h: hr[0], H: hr[1], a: m[0], A: m[1], B: m[2], c: s[0], C: s[1], D: s[2],
      m: met[0], M: met[1], N: met[2], g: gd[0], G: gd[1], Y: gd[2],
      p: QY.col(sp.prop ? R3(sp.prop)[0] : 'wd0'), P: QY.col(sp.prop ? R3(sp.prop)[1] : 'wd1'), Q: QY.col(sp.prop ? R3(sp.prop)[2] : 'fr2'),
      e: QY.col(sp.glow || 'gd3'), E: QY.col(sp.glow2 || 'white'), T: '#62a0e8', t: '#33479c',
      f: QY.col(R3(sp.fur || 'fr')[0]), F: QY.col(R3(sp.fur || 'fr')[1]), j: QY.col(R3(sp.fur || 'fr')[2]),
      u: QY.col(sp.scarf ? R3(sp.scarf)[1] : 'ink3'), U: QY.col(sp.scarf ? R3(sp.scarf)[2] : 'ink4')
    };
  }

  /* ---------- 英雄外觀規格（替代美術用；美術檔到位後不使用） ---------- */
  const HS = {
    zhuge: { sk: 'A', hair: 'hk', hs: 'long', hat: 'cap', beard: 'thin', main: 'ln', sec: 'jd', wpn: 'fan', robe: 1, glow: 'jd2' },
    guanyu: { sk: 'C', hair: 'hk', hs: 'short', hat: 'scarf', hatc: 'jd', beard: 'long', main: 'jd', sec: 'gd', wpn: 'glaive', cape: 'jd' },
    mulan: { sk: 'A', hair: 'hk', hs: 'pony', hat: 'ribbon', main: 'ver', sec: 'st', wpn: 'sword2', metal: 'st' },
    zhenghe: { sk: 'B', hair: 'hk', hs: 'short', hat: 'official', main: 'bl', sec: 'gd', wpn: 'board', robe: 1 },
    nobunaga: { sk: 'B', hair: 'hk', hs: 'bun', main: 'ink', sec: 'ver', wpn: 'gun', cape: 'ver', metal: 'st' },
    yisunsin: { sk: 'B', hair: 'hk', hs: 'short', hat: 'wide', beard: 'short', main: 'bl', sec: 'gd', wpn: 'roundshield', wpn2: 'sword', armor: 1 },
    trung: { sk: 'B', hair: 'hk', hs: 'long', main: 'ver', sec: 'gd', wpn: 'spear', mount: 'elephant', fur: 'inkL' },
    koxinga: { sk: 'B', hair: 'hk', hs: 'short', hat: 'official', main: 'ver', sec: 'st', wpn: 'spyglass', cape: 'ink' },
    monarudao: { sk: 'C', hair: 'hk', hs: 'short', hat: 'band', hatc: 'ver', main: 'ln', sec: 'ver', wpn: 'sword' },
    genghis: { sk: 'B', hair: 'hk', hs: 'short', hat: 'spike', beard: 'short', main: 'bl', sec: 'gd', wpn: 'bow', mount: 'horse', fur: 'fr' },
    pachacuti: { sk: 'C', hair: 'hk', hs: 'short', hat: 'band', hatc: 'ver', main: 'ver', sec: 'gd', wpn: 'sunshield', wpn2: 'mace', armor: 0 },
    kohaku: { sk: 'A', hair: 'cu', hs: 'bob', main: 'lf', sec: 'fr', wpn: 'staff', mount: 'wolf', fur: 'inkL', glow: 'qz2' },
    lakshmibai: { sk: 'C', hair: 'hk', hs: 'long', hat: 'turban', hatc: 'fi', main: 'fi', sec: 'wn', wpn: 'sword', mount: 'horse', fur: 'wht' },
    cyrus: { sk: 'C', hair: 'hk', hs: 'short', hat: 'tallcrown', beard: 'curly', main: 'pu', sec: 'gd', wpn: 'scepter', robe: 1 },
    cleopatra: { sk: 'C', hair: 'hk', hs: 'bob', hat: 'diadem', main: 'ln', sec: 'tq', wpn: 'scepter', robe: 1, glow: 'po2' },
    hannibal: { sk: 'C', hair: 'hk', hs: 'short', hat: 'crest', beard: 'short', main: 'cu', sec: 'pu', wpn: 'spear', mount: 'elephant', fur: 'inkL', metal: 'cu', cape: 'pu' },
    suleiman: { sk: 'B', hair: 'hk', hs: 'short', hat: 'turban', hatc: 'wht', beard: 'short', main: 'jd', sec: 'gd', wpn: 'book', robe: 1 },
    mansamusa: { sk: 'D', hair: 'hk', hs: 'short', hat: 'tallcrown', main: 'wht', sec: 'bl', wpn: 'scepter', robe: 1 },
    nzinga: { sk: 'D', hair: 'hk', hs: 'short', hat: 'band', hatc: 'cu', main: 'ver', sec: 'cu', wpn: 'axe' },
    leonidas: { sk: 'B', hair: 'hk', hs: 'short', hat: 'crest', beard: 'short', main: 'cu', sec: 'ver', wpn: 'roundshield', wpn2: 'spear', cape: 'ver', metal: 'cu' },
    archimedes: { sk: 'A', hair: 'wht', hs: 'bald', hat: 'laurel', beard: 'long', bc: 'wht', main: 'wa', sec: 'ln', wpn: 'mirror', robe: 1, glow: 'fi2' },
    caesar: { sk: 'B', hair: 'wd', hs: 'short', hat: 'laurel', main: 'gd', sec: 'ver', wpn: 'sword', cape: 'ver', armor: 1, metal: 'gold' },
    alexander: { sk: 'A', hair: 'gd', hs: 'wavy', main: 'ln', sec: 'pu', wpn: 'sword', mount: 'horse', fur: 'ink', cape: 'pu' },
    joan: { sk: 'A', hair: 'wd', hs: 'bob', main: 'st', sec: 'wht', wpn: 'banner', armor: 1 },
    napoleon: { sk: 'A', hair: 'wd', hs: 'short', hat: 'bicorne', main: 'bl', sec: 'wht', wpn: 'spyglass' },
    elcid: { sk: 'B', hair: 'wd', hs: 'short', hat: 'nasal', beard: 'short', main: 'st', sec: 'ver', wpn: 'sword', wpn2: 'kite', armor: 1 },
    nightingale: { sk: 'A', hair: 'wd', hs: 'bun', hat: 'nurse', main: 'inkL', sec: 'wht', wpn: 'lamp', robe: 1, glow: 'fi2' },
    beethoven: { sk: 'A', hair: 'gry', hs: 'wild', main: 'jd', sec: 'wht', wpn: 'baton', glow: 'pu2' },
    peter: { sk: 'A', hair: 'wd', hs: 'short', hat: 'tricorne', main: 'jd', sec: 'ver', wpn: 'axe', tall: 1 },
    davinci: { sk: 'A', hair: 'wht', hs: 'long', hat: 'beret', hatc: 'wn', beard: 'long', bc: 'wht', main: 'wn', sec: 'ln', wpn: 'gear', robe: 1 },
    tesla: { sk: 'A', hair: 'hk', hs: 'parted', beard: 'stache', main: 'ink', sec: 'wht', wpn: 'bulb', glow: 'lt2', tall: 1 },
    curie: { sk: 'A', hair: 'wd', hs: 'bun', main: 'ink', sec: 'wht', wpn: 'tube', robe: 1, glow: 'po2' },
    einstein: { sk: 'A', hair: 'wht', hs: 'wild', beard: 'stache', bc: 'wht', main: 'inkL', sec: 'wht', wpn: 'chalk', glow: 'tq2' },
    homaru: { sk: 'A', hair: 'ver', hs: 'wild', main: 'ink', sec: 'ver', wpn: 'dagger2', scarf: 'inkL', glow: 'fi2' },
    raiga: { sk: 'B', hair: 'tq', hs: 'braid', hat: 'horn', main: 'bl', sec: 'ver', wpn: 'fist', glow: 'wa3' },
    breya: { sk: 'A', hair: 'tq', hs: 'short', hat: 'tricorne', hatc: 'ver', main: 'coral', sec: 'bl', wpn: 'fist', metal: 'brass' },
    mira: { sk: 'A', hair: 'lil', hs: 'sidepony', main: 'pu', sec: 'bl', wpn: 'starwand', glow: 'gd3' },
    jin: { sk: 'B', hair: 'wd', hs: 'short', hat: 'goggles', main: 'tq', sec: 'ink', wpn: 'fist', metal: 'st', glow: 'tq2' },
    oboro: { sk: 'A', hair: 'wht', hs: 'long', hat: 'hood', hatc: 'bl', main: 'ink', sec: 'wn', wpn: 'katana', scarf: 'wn' },
    chizuru: { sk: 'A', hair: 'hk', hs: 'long', main: 'wht', sec: 'ver', wpn: 'gohei', robe: 1, glow: 'white' }
  };
  const TS = {
    shield: { sk: 'B', hair: 'wd', hat: 'kettle', main: 'team', sec: 'st', wpn: 'tower' },
    spear: { sk: 'B', hair: 'wd', hat: 'plume', main: 'team', sec: 'ln', wpn: 'pike' },
    archer: { sk: 'B', hair: 'wd', hat: 'hood', hatc: 'lf', main: 'team', sec: 'fr', wpn: 'bow' },
    cavalry: { sk: 'B', hair: 'wd', hat: 'plume', main: 'team', sec: 'st', wpn: 'lance', mount: 'horse', fur: 'fr' },
    apprentice: { sk: 'A', hair: 'wd', hat: 'pointy', hatc: 'team', main: 'team', sec: 'ln', wpn: 'staff', robe: 1, glow: 'ver2' },
    monk: { sk: 'B', hair: 'wd', hat: 'hood', hatc: 'ln', main: 'ln', sec: 'team', wpn: 'bell', robe: 1, glow: 'gd3' },
    musketeer: { sk: 'A', hair: 'wd', hat: 'wide', hatc: 'ink', main: 'team', sec: 'wht', wpn: 'gun' },
    ninja: { sk: 'B', hair: 'hk', hat: 'mask', main: 'ink', sec: 'team', wpn: 'dagger2', scarf: 'team' },
    elephant: { sk: 'C', hair: 'hk', hat: 'plume', main: 'team', sec: 'gd', wpn: 'spear', mount: 'elephant', fur: 'inkL' },
    clone: { sk: 'W', hair: 'gry', hs: 'wild', main: 'ink', sec: 'pu', wpn: 'dagger2', scarf: 'pu' },
    skeleton: { sk: 'W', hair: 'none', hs: 'bald', hat: 'kettle', main: 'wd', sec: 'fr', wpn: 'sword', wpn2: 'buckler', skel: 1, metal: 'ea' },
    goblin_archer: { sk: 'G', hair: 'wd', hat: 'cap2', hatc: 'fr', main: 'fr', sec: 'wd', wpn: 'bow', ears: 1 },
    clockwork_drone: { sk: 'M', hair: 'none', hs: 'bald', hat: 'lens', main: 'brass', sec: 'st', wpn: 'gun', metal: 'brass', glow: 'tq2' }
  };
  const SIZE = { hero: { hw: 12, hh: 11, bw: 8, bh: 6, lh: 4 }, troop: { hw: 10, hh: 9, bw: 7, bh: 5, lh: 3 } };

  /* ---------- 姿勢 ---------- */
  const POSES = {
    idle: [{ bob: 0 }, { bob: 0, cape: 1 }, { bob: 1, cape: 1 }, { bob: 1 }],
    walk: [{ lf: 1, lb: -1, bob: 0, cape: 1 }, { lf: 0, lb: 0, liftB: 1, bob: 1, cape: 1 }, { lf: -1, lb: 1, bob: 0 }, { lf: -1, lb: 1, bob: 0, cape: 1 }, { lf: 0, lb: 0, liftF: 1, bob: 1, cape: 1 }, { lf: 1, lb: -1, bob: 0 }],
    attack: [{ arm: 'back', eyes: 'angry', lean: -1 }, { arm: 'fwd', eyes: 'angry', lean: 1, swing: 1 }, { arm: 'fwd', eyes: 'angry', lean: 1, hit: 1 }, { arm: 'down', eyes: 'angry' }],
    skill: [{ arm: 'up', glow: 1, bob: 1 }, { arm: 'high', glow: 1 }, { arm: 'fwd', glow: 1, lean: 1, swing: 1 }, { arm: 'down' }],
    ultimate: [{ arm: 'back', bob: 1, glow: 1, eyes: 'angry' }, { arm: 'up', glow: 1, eyes: 'angry' }, { arm: 'high', glow: 1, eyes: 'angry', big: 1 }, { arm: 'high', glow: 1, eyes: 'angry', big: 1 }, { arm: 'fwd', glow: 1, lean: 1, swing: 1, eyes: 'angry' }, { arm: 'down' }],
    hurt: [{ eyes: 'hurt', lean: -1 }, { eyes: 'hurt', lean: -1, bob: 1 }],
    die: [{ eyes: 'hurt', lean: -1 }, { eyes: 'x', lean: -1, bob: 1 }, { eyes: 'x', bob: 1 }, { eyes: 'x', bob: 1 }],
    victory: [{ arm: 'up', eyes: 'happy', jump: 2 }, { arm: 'up', eyes: 'happy', jump: 1 }, { arm: 'high', eyes: 'happy', jump: 0 }, { arm: 'up', eyes: 'happy', jump: 1 }]
  };
  const MS = { idle: [180, 180, 180, 180], walk: [90, 90, 90, 90, 90, 90], attack: [90, 60, 120, 140], skill: [120, 80, 160, 160], ultimate: [160, 120, 120, 200, 200, 160], hurt: [60, 120], die: [100, 100, 140, 400], victory: [160, 160, 160, 160] };
  QY.ANIM_MS = MS;

  /* ---------- 坐騎 ---------- */
  function drawMount(g, kind, cx, by, f, legPh) {
    const lp = legPh || 0;
    if (kind === 'horse') {
      g.e(cx - 1, by - 7, 8, 3, 'F', (x, y, dx, dy) => dy < -0.45 ? 'j' : dy > 0.5 ? 'f' : 'F');
      g.r(cx + 5, by - 12, 3, 5, 'F'); g.r(cx + 5, by - 12, 1, 5, 'f');
      g.r(cx + 6, by - 14, 5, 3, 'F'); g.p(cx + 10, by - 12, 'f'); g.p(cx + 9, by - 13, 'k'); g.p(cx + 6, by - 15, 'F'); g.p(cx + 7, by - 15, 'f');
      g.r(cx + 4, by - 14, 2, 6, 'h'); // 鬃毛
      g.l(cx - 9, by - 8, cx - 11, by - 4 + lp % 2, 'h'); g.p(cx - 10, by - 8, 'h');
      const L = [[cx - 7, -lp], [cx - 5, lp], [cx + 3, lp], [cx + 5, -lp]];
      L.forEach(([x, d], i) => { const hh = 4 - (d > 0 ? 1 : 0); g.r(x + (i % 2 ? d : 0), by - 4, 1, hh, i % 2 ? 'F' : 'f'); g.p(x + (i % 2 ? d : 0), by - 4 + hh, 'k'); });
      g.r(cx - 5, by - 10, 8, 2, 'T'); g.r(cx - 5, by - 8, 8, 1, 't'); g.p(cx - 1, by - 10, 'G');
      return { seat: by - 9, ox: cx - 1 };
    }
    if (kind === 'wolf') {
      g.e(cx - 1, by - 7, 9, 4, 'F', (x, y, dx, dy) => dy < -0.4 ? 'j' : dy > 0.55 ? 'f' : 'F');
      for (let i = -8; i <= 6; i += 2) g.p(cx + i, by - 11 + (i % 4 === 0 ? 0 : 1), 'j');
      g.e(cx + 8, by - 11, 3, 3, 'F', (x, y, dx, dy) => dy < -0.3 ? 'j' : 'F'); g.r(cx + 10, by - 10, 3, 2, 'F'); g.p(cx + 12, by - 10, 'k'); g.p(cx + 9, by - 12, 'k');
      g.p(cx + 7, by - 15, 'F'); g.p(cx + 8, by - 14, 'F'); g.p(cx + 6, by - 14, 'F');
      g.l(cx - 10, by - 8, cx - 13, by - 11 + lp % 2, 'j'); g.l(cx - 10, by - 7, cx - 13, by - 10 + lp % 2, 'F');
      [[cx - 6, -lp], [cx - 4, lp], [cx + 3, lp], [cx + 5, -lp]].forEach(([x, d], i) => { g.r(x + (i % 2 ? d : 0), by - 4, 2, 4 - (d > 0 ? 1 : 0), 'f'); });
      return { seat: by - 10, ox: cx - 1 };
    }
    if (kind === 'elephant') {
      g.e(cx - 1, by - 9, 10, 6, 'F', (x, y, dx, dy) => dy < -0.5 ? 'j' : dy > 0.55 ? 'f' : 'F');
      g.e(cx + 9, by - 12, 4, 4, 'F', (x, y, dx, dy) => dy < -0.4 ? 'j' : 'F');
      g.r(cx + 12, by - 11, 2, 7, 'F'); g.p(cx + 13, by - 4, 'f'); g.p(cx + 11, by - 13, 'k');
      g.l(cx + 11, by - 9, cx + 14, by - 8, 'w'); g.e(cx + 6, by - 12, 2, 3, 'f');
      [[cx - 8, -lp], [cx - 5, lp], [cx + 3, lp], [cx + 6, -lp]].forEach(([x, d], i) => g.r(x + (i % 2 ? d : 0), by - 4, 3, 4 - (d > 0 ? 1 : 0), 'f'));
      g.r(cx - 7, by - 15, 12, 3, 'T'); g.r(cx - 7, by - 12, 12, 1, 't'); g.p(cx - 1, by - 14, 'G'); g.p(cx - 4, by - 14, 'G'); g.p(cx + 2, by - 14, 'G');
      return { seat: by - 14, ox: cx - 1 };
    }
    return null;
  }

  /* ---------- 頭飾 ---------- */
  function drawHat(g, sp, hx, hy, hw, hh, P) {
    const hat = sp.hat, H = (sp.hatc ? 'hc' : 'c');
    const cx = hx + hw / 2;
    switch (hat) {
      case 'cap': g.r(hx + 2, hy - 3, hw - 4, 3, 'k'); g.r(hx + 3, hy - 3, hw - 6, 1, 'C'); g.p(hx, hy + 2, 'C'); g.p(hx - 1, hy + 3, 'C'); g.p(hx - 1, hy + 4, 'C'); break;
      case 'scarf': g.r(hx, hy, hw, 3, 'X1'); g.r(hx + 1, hy - 1, hw - 3, 1, 'X1'); g.p(hx - 1, hy + 2, 'X0'); g.p(hx - 2, hy + 3, 'X0'); g.r(hx + 1, hy, hw - 3, 1, 'X2'); break;
      case 'ribbon': g.p(hx - 1, hy + 2, 'r'); g.p(hx - 2, hy + 1, 'r'); g.p(hx - 2, hy + 3, 'r'); break;
      case 'official': g.r(hx + 1, hy - 3, hw - 2, 4, 'k'); g.r(hx + 2, hy - 3, hw - 4, 1, 'ink'); g.r(hx - 3, hy, 4, 1, 'k'); g.r(hx + hw - 1, hy, 4, 1, 'k'); break;
      case 'wide': g.r(hx - 2, hy + 2, hw + 4, 1, 'X0'); g.r(hx + 2, hy - 1, hw - 4, 3, 'X1'); g.r(hx + 3, hy - 1, hw - 6, 1, 'X2'); if (!sp.hatc) { g.r(hx - 2, hy + 2, hw + 4, 1, 'k'); g.r(hx + 2, hy - 1, hw - 4, 3, 'k'); g.p(cx, hy - 2, 'r'); g.p(cx, hy - 3, 'ver'); } break;
      case 'helm': case 'nasal': case 'kettle': case 'crest': case 'plume': {
        const met = sp.metal === 'cu' ? ['cu0', 'cu1', 'cu2'] : sp.metal === 'ea' ? ['ea0', 'ea1', 'ea2'] : ['m', 'M', 'N'];
        g.e(cx - 0.5, hy + 3, hw / 2, 4, 'x', (x, y, dx, dy) => y > hy + 3 ? null : dy < -0.5 && dx < 0.2 ? met[2] : dx > 0.6 ? met[0] : met[1]);
        g.r(hx, hy + 3, hw, 1, met[0]);
        if (hat === 'nasal') g.r(hx + hw - 3, hy + 4, 1, 3, met[1]);
        if (hat === 'kettle') g.r(hx - 2, hy + 3, hw + 4, 1, met[1]);
        if (hat === 'crest') { for (let i = 0; i < hw - 2; i++) g.p(hx + 1 + i, hy - 2 - (i > 1 && i < hw - 4 ? 1 : 0), i % 2 ? 'C' : 'D'); g.r(hx + 1, hy - 1, hw - 2, 1, 'C'); }
        if (hat === 'plume') { g.p(cx, hy - 2, 'T'); g.p(cx - 1, hy - 3, 'T'); g.p(cx - 2, hy - 3, 't'); }
        break;
      }
      case 'crown': case 'diadem': g.r(hx + 1, hy + 2, hw - 2, 1, 'G'); g.r(hx + 1, hy + 1, hw - 2, 1, 'g'); if (hat === 'crown') for (let i = 1; i < hw - 1; i += 3) g.p(hx + i, hy, 'Y'); else { g.p(hx + hw - 2, hy, 'G'); g.p(hx + hw - 2, hy - 1, 'tq'); } break;
      case 'tallcrown': g.r(hx + 2, hy - 4, hw - 4, 6, 'G'); g.r(hx + 2, hy - 4, 1, 6, 'g'); g.r(hx + 3, hy - 4, hw - 7, 1, 'Y'); for (let i = 2; i < hw - 2; i += 2) g.p(hx + i, hy - 5, 'G'); g.p(cx, hy - 1, 'e'); break;
      case 'turban': g.e(cx, hy, hw / 2 + 0.5, 4, 'X1', (x, y, dx, dy) => dy < -0.3 && dx < 0 ? 'X2' : dx > 0.5 ? 'X0' : 'X1'); g.p(cx + 1, hy - 1, 'e'); g.p(cx + 1, hy - 3, 'w'); g.p(cx + 2, hy - 4, 'w'); break;
      case 'hood': g.e(cx - 1, hy + 4, hw / 2 + 1, 6, 'X1', (x, y, dx, dy) => (y > hy + 4 && x > hx + 3) ? null : dx < -0.3 && dy < 0 ? 'X2' : dx > 0.4 && dy > 0 ? 'X0' : 'X1'); break;
      case 'bicorne': g.r(hx - 3, hy - 1, hw + 6, 3, 'k'); g.r(hx - 1, hy - 3, hw + 2, 2, 'k'); g.r(hx - 2, hy, hw + 4, 1, 'ink1'); g.p(hx + hw - 3, hy - 1, 'G'); break;
      case 'tricorne': g.r(hx - 1, hy - 1, hw + 2, 3, sp.hatc ? 'X1' : 'k'); g.p(hx - 2, hy - 2, sp.hatc ? 'X1' : 'k'); g.p(hx + hw + 1, hy - 2, sp.hatc ? 'X1' : 'k'); g.r(hx, hy + 1, hw, 1, 'G'); if (sp.key === 'breya') { g.p(hx + hw - 3, hy - 3, 'w'); g.p(hx + hw - 2, hy - 4, 'w'); } break;
      case 'laurel': for (let i = 0; i < hw; i += 2) { g.p(hx + i, hy + 2, sp.key === 'caesar' ? 'G' : 'lf2'); g.p(hx + i + 1, hy + 1, sp.key === 'caesar' ? 'Y' : 'lf1'); } break;
      case 'spike': g.r(hx - 1, hy + 2, hw + 2, 2, 'F'); g.r(hx - 1, hy + 2, hw + 2, 1, 'j'); g.e(cx, hy + 1, hw / 2 - 1, 3, 'M', (x, y, dx, dy) => y > hy + 1 ? null : dy < -0.4 ? 'N' : 'M'); g.r(Math.round(cx), hy - 4, 1, 3, 'N'); g.r(hx - 2, hy + 4, 2, 4, 'F'); break;
      case 'band': g.r(hx, hy + 3, hw, 1, 'X1'); g.p(hx - 1, hy + 3, 'X1'); g.p(hx - 2, hy + 4, 'X0'); if (sp.key === 'pachacuti') { g.p(cx, hy + 1, 'G'); g.p(cx, hy, 'Y'); g.p(cx - 1, hy - 1, 'Y'); } break;
      case 'goggles': g.r(hx + 1, hy + 2, hw - 2, 2, 'k'); g.r(hx + hw - 6, hy + 2, 2, 2, 'e'); g.r(hx + hw - 3, hy + 2, 2, 2, 'e'); break;
      case 'nurse': g.r(hx + 1, hy - 1, hw - 3, 3, 'w'); g.r(hx + 1, hy + 1, hw - 3, 1, 'ink4'); break;
      case 'beret': g.e(cx - 1, hy, hw / 2 + 1, 2, 'X1', (x, y, dx, dy) => dy < -0.3 ? 'X2' : 'X1'); g.p(cx, hy - 3, 'X0'); break;
      case 'horn': g.r(hx + 1, hy + 2, hw - 2, 1, 'G'); g.p(hx + 2, hy + 1, 'ink5'); g.p(hx + 2, hy, 'ink5'); g.p(hx + 1, hy - 1, 'ink5'); g.p(hx + hw - 3, hy + 1, 'ink5'); g.p(hx + hw - 3, hy, 'ink5'); g.p(hx + hw - 2, hy - 1, 'ink5'); break;
      case 'pointy': for (let j = 0; j < 7; j++) g.r(Math.round(cx - 5 + j * 0.6), hy + 2 - j, Math.max(1, 11 - j * 1.6 | 0), 1, j === 0 ? 'X0' : 'X1'); g.r(hx - 2, hy + 2, hw + 4, 1, 'X0'); g.p(cx - 2, hy - 6, 'X1'); g.p(cx - 3, hy - 6, 'X1'); break;
      case 'mask': break;
      case 'cap2': g.r(hx + 1, hy, hw - 2, 3, 'X1'); g.r(hx + 1, hy, hw - 2, 1, 'X2'); g.p(hx + 3, hy + 1, 'X0'); break;
      case 'lens': g.r(hx + 1, hy, hw - 2, 2, 'g'); break;
      default: break;
    }
  }
  /* ---------- 武器／標誌道具 ---------- */
  function drawWeapon(g, w, hx, hy, pose, P, sp) {
    const sw = pose.swing, hi = pose.arm === 'high' || pose.arm === 'up', fw = pose.arm === 'fwd', glowC = pose.glow ? 'e' : null;
    switch (w) {
      case 'sword': case 'sword2': case 'katana': {
        const L = w === 'katana' ? 9 : 7;
        if (fw) { g.l(hx + 1, hy, hx + L, hy - (sw ? 1 : 0), 'N'); g.l(hx + 1, hy + 1, hx + L - 1, hy + 1 - (sw ? 1 : 0), 'M'); g.p(hx, hy, 'G'); if (sw) { g.p(hx + 3, hy - 3, 'w'); g.p(hx + 5, hy - 3, 'w'); g.p(hx + 6, hy - 2, 'w'); } }
        else if (hi) { g.l(hx, hy - 1, hx + 2, hy - L, 'N'); g.l(hx + 1, hy - 1, hx + 3, hy - L + 1, 'M'); g.r(hx - 1, hy, 3, 1, 'G'); }
        else if (pose.arm === 'back') { g.l(hx, hy, hx - 5, hy - 5, 'N'); g.l(hx + 1, hy, hx - 4, hy - 5, 'M'); g.p(hx, hy + 1, 'G'); }
        else { g.l(hx + 1, hy - 1, hx + 4, hy - L + 1, 'N'); g.l(hx + 2, hy, hx + 5, hy - L + 2, 'M'); g.r(hx, hy, 2, 1, 'G'); }
        if (w === 'sword2') { g.l(hx - 9, hy, hx - 9 + 2, hy - 5, 'N'); }
        break;
      }
      case 'glaive': case 'spear': case 'pike': case 'lance': {
        const L = w === 'glaive' ? 15 : w === 'pike' ? 14 : 12;
        let x1 = hx + 3, y1 = hy - L, x0 = hx - 2, y0 = hy + 4;
        if (fw) { x0 = hx - 5; y0 = hy; x1 = hx + L - 2; y1 = hy - 1; } else if (pose.arm === 'back') { x0 = hx + 2; y0 = hy + 3; x1 = hx - 6; y1 = hy - L + 2; }
        g.l(x0, y0, x1, y1, w === 'lance' ? 'T' : 'p');
        const ang = Math.atan2(y1 - y0, x1 - x0), tx = Math.cos(ang), ty = Math.sin(ang);
        if (w === 'glaive') { for (let i = 0; i < 5; i++) { g.p(x1 - tx * i + (-ty) * 1, y1 - ty * i + tx * 1, 'N'); g.p(x1 - tx * i + (-ty) * 2, y1 - ty * i + tx * 2, i < 4 ? 'M' : null); } g.p(x1 + tx, y1 + ty, 'N'); g.p(x1 - tx * 5, y1 - ty * 5, 'G'); }
        else { g.p(x1, y1, 'N'); g.p(x1 + tx, y1 + ty, 'N'); g.p(x1 - tx + ty, y1 - ty - tx, 'M'); if (w === 'lance') { g.p(x1 - tx * 3 - ty, y1 - ty * 3 + tx, 'w'); g.p(x1 - tx * 4 - ty, y1 - ty * 4 + tx, 'T'); } }
        break;
      }
      case 'bow': {
        const bx = hx + (pose.arm === 'back' ? 0 : 1), pts = [0, 1, 2, 2, 2, 2, 2, 1, 0];
        pts.forEach((d, i) => g.p(bx + d, hy - 4 + i, 'P')); g.p(bx + 2, hy - 1, 'p'); g.p(bx + 2, hy + 1, 'p');
        const pull = pose.arm === 'back' ? 3 : 0; g.l(bx, hy - 4, bx - pull, hy, 'w'); g.l(bx - pull, hy, bx, hy + 4, 'w');
        if (pull) g.l(bx - pull, hy, bx + 4, hy, 'N');
        break;
      }
      case 'staff': case 'starwand': case 'gohei': case 'bell': {
        const top = hi ? hy - 10 : hy - 8, x = hx + (fw ? 2 : 0);
        g.r(x, top, 1, hy - top + 4, w === 'gohei' ? 'P' : 'p');
        if (w === 'starwand') { g.p(x, top - 1, 'e'); g.p(x - 1, top, 'e'); g.p(x + 1, top, 'e'); g.p(x, top + 1, 'Y'); g.p(x, top - 2, 'E'); }
        else if (w === 'gohei') { g.p(x + 1, top, 'w'); g.p(x + 2, top + 1, 'w'); g.p(x + 1, top + 2, 'w'); g.p(x + 2, top + 3, 'w'); g.p(x - 1, top + 1, 'w'); }
        else if (w === 'bell') { g.r(x - 1, top - 1, 3, 2, 'G'); g.p(x, top + 1, 'g'); }
        else { g.r(x - 1, top - 2, 3, 3, glowC || 'e'); g.p(x, top - 3, 'E'); }
        break;
      }
      case 'fan': { const fx = hx + (fw ? 2 : 0), fy = hi ? hy - 5 : hy - 3; for (let j = 0; j < 5; j++) g.r(fx - 1 + (j > 2 ? 1 : 0), fy - j, 3 - (j > 3 ? 1 : 0), 1, j === 4 ? 'ink4' : 'w'); g.p(fx, fy + 1, 'p'); g.p(fx + 1, fy - 2, 'ink4'); break; }
      case 'tower': { const sx = hx - 1; g.r(sx, hy - 7, 5, 11, 'T'); g.r(sx, hy - 7, 5, 1, 'N'); g.r(sx, hy + 3, 5, 1, 'm'); g.r(sx + 4, hy - 7, 1, 11, 'm'); g.r(sx + 1, hy - 3, 2, 2, 'Y'); break; }
      case 'roundshield': case 'sunshield': case 'buckler': case 'kite': {
        const r = w === 'buckler' ? 2 : 4, cxs = hx + (w === 'buckler' ? 1 : 2), cys = hy - 1;
        if (w === 'kite') { g.r(hx, hy - 6, 4, 7, 'D'); g.r(hx + 1, hy + 1, 2, 2, 'D'); g.r(hx + 1, hy - 4, 2, 3, 'C'); g.r(hx + 3, hy - 6, 1, 8, 'c'); }
        else { const sun = w === 'sunshield'; g.e(cxs, cys, r, r + 1, 'x', (x, y, dx, dy) => (dx * dx + dy * dy > 0.6) ? (sun ? 'g' : sp.metal === 'cu' ? 'cu0' : 'm') : dx < -0.2 && dy < -0.2 ? (sun ? 'Y' : sp.metal === 'cu' ? 'cu2' : 'N') : (sun ? 'G' : sp.metal === 'cu' ? 'cu1' : 'M')); if (sun) g.p(cxs, cys, 'e'); else g.p(cxs, cys, 'G'); }
        break;
      }
      case 'dagger2': g.l(hx + 1, hy, hx + 4, hy - (fw ? 0 : 3), 'N'); g.p(hx, hy, 'k'); g.l(hx - 7, hy + 1, hx - 9, hy - 2, 'N'); break;
      case 'gun': { const y = fw || pose.arm === 'back' ? hy - 1 : hy - 1; g.r(hx - 4, y, 13, 1, 'p'); g.r(hx + 3, y - 1, 7, 1, 'm'); g.p(hx - 4, y + 1, 'p'); g.p(hx - 5, y + 1, 'p'); if (pose.hit) { g.p(hx + 10, y - 1, 'e'); g.p(hx + 11, y - 1, 'E'); g.p(hx + 10, y - 2, 'e'); } break; }
      case 'lamp': { const ly = hi ? hy - 4 : hy; g.r(hx, ly, 3, 3, 'G'); g.p(hx + 1, ly - 1, 'g'); g.p(hx + 1, ly + 1, 'e'); g.p(hx + 1, ly, 'E'); break; }
      case 'book': case 'board': g.r(hx, hy - 2, 4, 4, w === 'board' ? 'G' : 'C'); g.r(hx + 1, hy - 2, 2, 4, w === 'board' ? 'g' : 'D'); if (pose.glow) g.p(hx + 1, hy - 3, 'e'); break;
      case 'scepter': case 'mace': { const t = hi ? hy - 9 : hy - 7; g.r(hx + 1, t, 1, hy - t + 3, 'G'); g.r(hx, t - 2, 3, 2, w === 'mace' ? 'Y' : 'e'); g.p(hx + 1, t - 3, 'Y'); break; }
      case 'axe': { const t = hi ? hy - 8 : hy - 6, x = fw ? hx + 2 : hx; g.r(x, t, 1, hy - t + 3, 'p'); g.r(x + 1, t, 3, 4, 'M'); g.r(x + 3, t - 1, 1, 6, 'N'); break; }
      case 'spyglass': if (hi || fw) { g.r(hx, hy - 1, 6, 2, 'G'); g.r(hx + 4, hy - 1, 2, 2, 'g'); g.p(hx + 6, hy - 1, 'w'); } else { g.r(hx, hy - 3, 2, 5, 'G'); } break;
      case 'mirror': g.e(hx + 2, hy - 2, 2, 3, 'G', (x, y, dx, dy) => dx < 0 && dy < 0 ? 'Y' : 'G'); if (pose.glow) g.p(hx + 2, hy - 2, 'e'); break;
      case 'baton': g.l(hx, hy, hx + 4, hy - (hi ? 5 : 2), 'w'); if (pose.glow) g.p(hx + 4, hy - 6, 'e'); break;
      case 'gear': g.e(hx + 2, hy - 2, 2, 2, 'p'); g.p(hx + 2, hy - 5, 'p'); g.p(hx + 5, hy - 2, 'p'); g.p(hx + 2, hy + 1, 'p'); g.p(hx - 1, hy - 2, 'p'); g.p(hx + 2, hy - 2, glowC || 'G'); break;
      case 'bulb': { const y = hi ? hy - 5 : hy - 2; g.e(hx + 1, y, 1.5, 2, 'e'); g.p(hx + 1, y, 'E'); g.r(hx, y + 2, 3, 1, 'G'); if (pose.glow) { g.p(hx + 4, y - 2, 'E'); g.p(hx - 2, y - 3, 'E'); } break; }
      case 'tube': { const y = hi ? hy - 6 : hy - 3; g.r(hx + 1, y, 2, 5, 'e'); g.r(hx + 1, y, 2, 1, 'w'); g.p(hx + 1, y + 4, 'E'); break; }
      case 'chalk': g.r(hx + 1, hy - 1, 2, 1, 'w'); break;
      case 'fist': g.r(hx - 1, hy - 2, 4, 4, 'M'); g.r(hx - 1, hy - 2, 4, 1, 'N'); g.p(hx + 2, hy, 'm'); if (pose.glow) { g.p(hx + 3, hy - 3, 'e'); g.p(hx + 4, hy - 1, 'e'); } break;
      case 'banner': { const t = hy - 13; g.r(hx + 1, t, 1, 17, 'P'); g.r(hx + 2, t, 6, 5, 'w'); g.r(hx + 2, t + 5, 6, 1, 'G'); g.p(hx + 4, t + 2, 'G'); g.p(hx + 5, t + 2, 'G'); g.p(hx + 8, t + 1, 'w'); break; }
      default: break;
    }
  }
  /* ---------- 人形單位產生器 ---------- */
  function humanoid(sp, pose, isHero) {
    const Z = SIZE[isHero ? 'hero' : 'troop'], tall = sp.tall ? 1 : 0;
    const W = sp.mount ? 40 : 32, H = sp.mount ? 40 : 34, g = grid(W, H);
    const cx = sp.mount ? 18 : 14, by0 = H - 2;
    const lift = pose.jump || 0, bob = pose.bob || 0, lean = pose.lean || 0;
    let by = by0 - lift, seat = null;
    if (sp.mount) { const legPh = pose.lf != null ? (pose.lf > 0 ? 1 : pose.lf < 0 ? -1 : 0) : 0; const m = drawMount(g, sp.mount, cx, by0 - lift, pose, legPh); seat = m.seat; }
    const lh = Z.lh + tall, bh = Z.bh + tall, bw = Z.bw, hw = Z.hw, hh = Z.hh;
    const footY = seat != null ? seat + 3 : by;
    const torsoBot = footY - lh + bob, torsoTop = torsoBot - bh + 1;
    const tx0 = cx - Math.floor(bw / 2) + lean;
    const hx = cx - Math.floor(hw / 2) + lean + (lean > 0 ? 0 : 0), hy = torsoTop - hh + (pose.bob ? 0 : 0);
    /* 披風（身後） */
    if (sp.cape) { const fl = pose.cape ? 1 : 0; for (let j = 0; j <= torsoBot - torsoTop + (seat ? 0 : lh - 1); j++) { const xx = tx0 - 1 - (j > 3 ? 1 : 0) - (j > 6 && fl ? 1 : 0); g.p(xx, torsoTop + j, 'cp1'); g.p(xx - 1, torsoTop + j + 1, j > 2 ? 'cp0' : null); } }
    if (sp.scarf) { const fl = pose.cape ? 1 : 0; g.r(tx0 - 1, torsoTop, 2, 1, 'u'); for (let i = 0; i < 5; i++) g.p(tx0 - 2 - i, torsoTop + 1 + Math.floor(i / 2) - (fl && i > 2 ? 1 : 0), i % 2 ? 'u' : 'U'); }
    /* 長髮在身後 */
    if (sp.hs === 'long' || sp.hs === 'braid') { const len = sp.hs === 'braid' ? 3 : 2; for (let j = hy + 3; j <= torsoTop + bh - 2; j++) g.r(hx - (j > torsoTop ? 0 : 0), j, len, 1, j % 3 ? 'h' : 'H'); }
    if (sp.hs === 'pony' || sp.hs === 'sidepony') { const fl = pose.cape ? 1 : 0; g.r(hx - 2, hy + 2, 2, 2, 'h'); g.r(hx - 3, hy + 3 + fl, 2, 4, 'h'); g.p(hx - 3, hy + 3 + fl, 'H'); g.p(hx - 2, hy + 7 + fl, 'h'); }
    /* 後手臂 */
    const armC = sp.robe ? 'A' : 'a';
    g.r(tx0 - 1, torsoTop + 1, 1, 3, armC); g.p(tx0 - 1, torsoTop + 4, 's');
    /* 腿 */
    if (!seat) {
      const lf = pose.lf || 0, lb = pose.lb || 0, legTop = torsoBot + 1;
      const legC = sp.robe ? 'a' : sp.skel ? 'w' : 'c', legC2 = sp.robe ? 'a' : sp.skel ? 'w' : 'C';
      const bxL = tx0 + 1 + lb, fxL = tx0 + bw - 3 + lf;
      g.r(bxL, legTop, 2, lh - (pose.liftB ? 1 : 0), legC); g.r(bxL, footY - (pose.liftB ? 1 : 0), 2, 1, 'o');
      g.r(fxL, legTop, 2, lh - (pose.liftF ? 1 : 0), legC2); g.r(fxL, footY - (pose.liftF ? 1 : 0), 2, 1, 'o'); g.p(fxL + 2, footY - (pose.liftF ? 1 : 0), 'o');
    } else { g.r(tx0 + bw - 3, torsoBot + 1, 2, 2, sp.robe ? 'A' : 'C'); g.p(tx0 + bw - 2, torsoBot + 3, 'o'); }
    /* 身體 */
    const armor = sp.armor;
    for (let j = torsoTop; j <= torsoBot; j++) for (let i = 0; i < bw; i++) {
      let c = i === 0 ? 'a' : 'A'; if (j === torsoTop && i > 0 && i < 4) c = 'B'; if (armor && j < torsoBot - 1) c = i === 0 ? 'm' : (j === torsoTop && i < 4) ? 'N' : 'M';
      g.p(tx0 + i, j, c);
    }
    g.r(tx0, torsoBot - 1, bw, 1, sp.skel ? 'w' : 'c'); g.p(tx0 + bw - 3, torsoBot - 1, 'G');
    g.p(tx0 + bw - 3, torsoTop, sp.skel ? 'k' : 'D'); g.p(tx0 + bw - 4, torsoTop + 1, sp.skel ? 'k' : 'D');
    if (sp.skel) for (let j = torsoTop + 1; j < torsoBot - 1; j += 2) g.r(tx0 + 1, j, bw - 2, 1, 'w');
    if (sp.robe) { for (let j = torsoBot; j <= footY - 1; j++) { const ext = Math.floor((j - torsoBot) / 2) + 1; g.r(tx0 - ext + 1, j, bw + ext * 2 - 2, 1, 'A'); g.p(tx0 - ext + 1, j, 'a'); } g.r(tx0 + 1, torsoTop + 2, 2, bh - 2, 'C'); if (sp.sec === 'wht') g.r(tx0 + 2, torsoTop + 1, bw - 3, bh, 'D'); }
    if (sp.key === 'chizuru') { g.r(tx0 - 2, torsoBot, bw + 4, footY - torsoBot, 'C'); g.r(tx0 - 2, torsoBot, 1, footY - torsoBot, 'c'); }
    if (sp.main === 'team') { /* 已在調色盤轉為 T */ }
    /* 頭 */
    const hairTop = sp.hs === 'bald' ? 'S' : 'h';
    for (let j = 0; j < hh; j++) {
      const cut = j === 0 ? 2 : j === 1 ? 1 : j === hh - 1 ? 1 : 0;
      for (let i = cut; i < hw - cut; i++) g.p(hx + i, hy + j, 'h');
    }
    if (sp.hs === 'bald') for (let j = 0; j < 4; j++) for (let i = 2; i < hw - 1; i++) if (g.g(hx + i, hy + j) === 'h') g.p(hx + i, hy + j, j === 0 ? 'z' : 's');
    g.r(hx + 2, hy + 1, 3, 1, 'H'); g.p(hx + 1, hy + 2, 'H');
    const fx0 = hx + 3, fy0 = hy + 4, fy1 = hy + hh - 1;
    for (let j = fy0; j <= fy1; j++) for (let i = fx0; i < hx + hw - (j === fy1 ? 1 : 0); i++) g.p(i, j, j === fy1 ? 'z' : 's');
    g.r(fx0, fy0, 1, hh - 5, 'z');
    if (sp.hs === 'bob' || sp.hs === 'wavy' || sp.hs === 'long') { g.r(hx + hw - 1, fy0, 1, hh - 6, 'h'); }
    if (sp.hs === 'wild') { for (let i = 0; i < hw; i += 2) g.p(hx + i, hy - 1, 'h'); g.p(hx - 1, hy + 2, 'h'); g.p(hx + hw, hy + 3, 'h'); }
    if (sp.hs === 'bun') { g.e(hx + 3, hy - 1, 2, 2, 'h'); g.p(hx + 2, hy - 2, 'H'); }
    if (sp.hs === 'parted') { g.p(hx + 6, hy, 'S'); }
    if (sp.hs === 'sidepony') { g.e(hx + 1, hy + 1, 2, 2, 'h'); g.p(hx + hw - 3, hy + 1, 'Y'); g.p(hx + hw - 4, hy, 'Y'); }
    if (sp.hs !== 'bald') { for (let i = fx0; i < hx + hw - 1; i++) if ((i - fx0) % 3 !== 2) g.p(i, fy0, 'h'); }
    if (sp.ears) { g.p(hx - 1, hy + 5, 's'); g.p(hx - 2, hy + 4, 's'); g.p(hx + hw, hy + 5, 's'); g.p(hx + hw + 1, hy + 4, 's'); }
    /* 眼睛 */
    const ey = hy + hh - 5, e1 = hx + hw - 6, e2 = hx + hw - 3, eyes = pose.eyes || 'n';
    const eye = ex => {
      if (eyes === 'hurt') { g.p(ex - 1, ey, 'k'); g.p(ex, ey + 1, 'k'); g.p(ex - 1, ey + 2, 'k'); }
      else if (eyes === 'happy') { g.p(ex - 1, ey + 1, 'k'); g.p(ex, ey, 'k'); g.p(ex + 1, ey + 1, 'k'); }
      else if (eyes === 'x') { g.p(ex - 1, ey, 'k'); g.p(ex + 1, ey, 'k'); g.p(ex, ey + 1, 'k'); g.p(ex - 1, ey + 2, 'k'); g.p(ex + 1, ey + 2, 'k'); }
      else { g.p(ex, ey, 'k'); g.p(ex, ey + 1, 'k'); if (isHero) g.p(ex + 1, ey, sp.key === 'jin' || sp.hat === 'lens' ? 'e' : 'k'); if (eyes === 'angry') g.p(ex - 1, ey - 1, 'k'); }
    };
    if (sp.hat === 'lens') { g.e(e2 - 1, ey + 1, 2, 2, 'e'); g.p(e2 - 1, ey + 1, 'E'); }
    else if (sp.hat === 'mask') { eye(e1); eye(e2); g.r(fx0, ey + 2, hx + hw - fx0, 3, 'C'); g.r(hx, hy, hw, 4, 'C'); }
    else { eye(e1); eye(e2); if (!sp.skel && sp.sk !== 'M') { g.p(e1 - 1, ey + 2, 'r'); g.p(e2 + 1, ey + 2, 'r'); } }
    if (sp.skel) { g.p(e1, ey + 3, 'k'); g.p(e1 + 2, ey + 3, 'k'); }
    /* 鬍子 */
    if (sp.beard) {
      const bc = sp.bc === 'wht' ? 'ink5' : 'h';
      if (sp.beard === 'stache') g.r(e1, ey + 3, e2 - e1 + 1, 1, bc);
      else { g.r(e1 - 1, fy1 - 1, hw - (e1 - 1 - hx), 2, bc); if (sp.beard === 'long' || sp.beard === 'thin') { const n = sp.beard === 'long' ? 5 : 3; for (let j = 0; j < n; j++) g.r(e1 + Math.floor(j / 2), fy1 + 1 + j, Math.max(1, 4 - j), 1, bc); } if (sp.beard === 'curly') for (let j = 0; j < 3; j++) g.r(e1 + (j % 2), fy1 + 1 + j, 3, 1, bc); }
    }
    drawHat(g, sp, hx, hy, hw, hh);
    /* 前手臂 + 武器 */
    const arm = pose.arm || 'down';
    let hX = tx0 + bw, hY = torsoTop + 4;
    if (arm === 'down') { g.r(tx0 + bw, torsoTop + 1, 1, 3, sp.robe ? 'B' : 'A'); hY = torsoTop + 4; }
    else if (arm === 'fwd') { g.r(tx0 + bw, torsoTop + 2, 3, 1, 'A'); hX = tx0 + bw + 3; hY = torsoTop + 2; }
    else if (arm === 'up') { g.r(tx0 + bw, torsoTop - 2, 1, 4, 'A'); hY = torsoTop - 3; }
    else if (arm === 'high') { g.l(tx0 + bw, torsoTop + 1, tx0 + bw + 2, torsoTop - 3, 'A'); hX = tx0 + bw + 2; hY = torsoTop - 4; }
    else if (arm === 'back') { g.r(tx0 + bw - 1, torsoTop + 2, 1, 2, 'A'); hX = tx0 + bw - 2; hY = torsoTop + 3; }
    if (sp.wpn2) drawWeapon(g, sp.wpn2, sp.wpn2 === 'kite' || sp.wpn2 === 'buckler' ? tx0 + bw - 2 : tx0 - 3, torsoTop + 3, { arm: 'down' }, null, sp);
    drawWeapon(g, sp.wpn, hX, hY, pose, null, sp);
    g.p(hX, hY, 's');
    if (pose.big) { g.p(cx - 9, hy + 2, 'e'); g.p(cx + 10, hy, 'e'); g.p(cx - 8, torsoBot, 'E'); }
    /* 英雄頭頂稀有度光點交給引擎畫；回傳 */
    return trim(g.rows(), cx, by0);
  }
  function humanoidPal(sp, team) {
    const p = basePal(Object.assign({}, sp, { main: sp.main === 'team' ? 'bl' : sp.main, sec: sp.sec === 'team' ? 'bl' : sp.sec }));
    if (sp.main === 'team') { p.a = '#1c2252'; p.A = 't'; p.B = 'T'; }
    if (sp.sec === 'team') { p.c = '#1c2252'; p.C = 't'; p.D = 'T'; }
    if (sp.scarf === 'team') { p.u = 't'; p.U = 'T'; }
    const hc = sp.hatc === 'team' ? ['#1c2252', 't', 'T'] : R3(sp.hatc || 'jd');
    p.X0 = hc[0]; p.X1 = hc[1]; p.X2 = hc[2];
    const cp = R3(sp.cape || 'ver'); p.cp0 = cp[0]; p.cp1 = cp[1];
    p.x = '#000000'; p.hc = hc[1];
    ['ink', 'ink1', 'ink4', 'ink5', 'lf1', 'lf2', 'ver', 'tq', 'cu0', 'cu1', 'cu2', 'ea0', 'ea1', 'ea2'].forEach(k => { p[k] = QY.col(k === 'ink' ? 'ink2' : k === 'ver' ? 'ver1' : k === 'tq' ? 'tq1' : k); });
    return p;   /* T/t 參照於 genSet 套上隊伍色後再解析 */
  }

  /* ---------- 怪物／Boss 產生器 ---------- */
  const MON = {
    slime: { fam: 'blob', ramp: 'slime' }, mushroom: { fam: 'mush', ramp: 'ver' }, lantern_ghost: { fam: 'lantern', ramp: 'ver' },
    dire_wolf: { fam: 'quad', ramp: 'inkL', eye: 'gd2' }, sand_scorpion: { fam: 'scorp', ramp: 'sand', glow: 'tq2' }, stone_golem: { fam: 'golem', ramp: 'stone', glow: 'tq2' },
    frost_wisp: { fam: 'wisp', ramp: 'ice', glow: 'wa3' }, reef_crab: { fam: 'crab', ramp: 'orange' }, rift_spawn: { fam: 'quad', ramp: 'rift', eye: 'sh2', stars: 1 },
    ink_dragon: { fam: 'serpent', ramp: 'ink', glow: 'jd2', s: 1 }, lantern_king: { fam: 'lantern', ramp: 'ver', crown: 1, s: 1 }, thunder_wolf: { fam: 'quad', ramp: 'inkL', eye: 'gd2', glow: 'lt2', s: 1 },
    scarab_colossus: { fam: 'golem', ramp: 'sand', glow: 'gd3', s: 1, lapis: 1 }, bronze_titan: { fam: 'golem', ramp: 'cu', glow: 'fi2', s: 1 }, obsidian_dragon: { fam: 'serpent', ramp: 'ink', glow: 'fi1', wings: 1, s: 1 },
    frost_queen: { fam: 'golem', ramp: 'ice', glow: 'wa3', s: 1, queen: 1 }, jade_serpent: { fam: 'serpent', ramp: 'jd', glow: 'gd2', wings: 1, s: 1 }, tide_whale: { fam: 'whale', ramp: 'bl', glow: 'wa3', s: 1 },
    void_clock: { fam: 'golem', ramp: 'brass', glow: 'sh2', s: 1, clock: 1 }, ornithopter: { fam: 'ornith', ramp: 'ln' }, tesla_coil: { fam: 'coil', ramp: 'brass', glow: 'lt2' },
    catapult: { fam: 'catapult', ramp: 'fr' }
  };
  function creature(key, spec, an, fi) {
    const fam = spec.fam, g = grid(40, 36), cx = 18, by = 34;
    const ph = fi % 2, squash = an === 'idle' ? (fi === 2 || fi === 3 ? 1 : 0) : 0;
    const atk = an === 'attack' || an === 'skill' || an === 'ultimate', hurt = an === 'hurt' || an === 'die', fly = fam === 'lantern' || fam === 'wisp' || fam === 'ornith';
    const fy = fly ? (fi % 2 ? -1 : 0) - 3 : (an === 'walk' && ph ? -1 : 0) - (an === 'victory' && fi % 2 === 0 ? 2 : 0);
    const lean = atk && fi >= 1 && fi <= 2 ? 2 : hurt ? -1 : 0;
    const eyes = (x, y, big) => { if (hurt) { g.p(x - 1, y, 'k'); g.p(x, y + 1, 'k'); g.p(x - 1, y + 2, 'k'); } else { g.r(x, y, big ? 2 : 1, 2, 'k'); g.p(x + (big ? 1 : 0), y, 'w'); } };
    const shade3 = (dx, dy) => dy < -0.45 && dx < 0.2 ? 'B' : (dy > 0.5 || dx > 0.65) ? 'a' : 'A';
    switch (fam) {
      case 'blob': { const rx = 7 + (atk ? 1 : 0) + squash, ry = 5 - squash; g.e(cx + lean, by - ry + fy, rx, ry, 'A', (x, y, dx, dy) => shade3(dx, dy)); g.r(cx - 4 + lean, by - ry * 2 + 2 + fy, 2, 2, 'w'); g.p(cx - 1 + lean, by - ry * 2 + fy, 'lf2'); g.p(cx + lean, by - ry * 2 - 1 + fy, 'lf2'); eyes(cx + 1 + lean, by - ry - 1 + fy); eyes(cx + 4 + lean, by - ry - 1 + fy); g.p(cx + 2 + lean, by - ry + 2 + fy, 'k'); g.p(cx + 3 + lean, by - ry + 2 + fy, 'k'); break; }
      case 'mush': { g.r(cx - 3 + lean, by - 7 + fy, 7, 6, 'S'); g.r(cx - 3 + lean, by - 7 + fy, 1, 6, 's'); g.e(cx + lean, by - 10 + fy, 7, 4, 'A', (x, y, dx, dy) => dy > 0.5 ? 'a' : shade3(dx, dy)); g.p(cx - 3 + lean, by - 12 + fy, 'w'); g.r(cx + 2 + lean, by - 11 + fy, 2, 2, 'w'); g.p(cx - 5 + lean, by - 10 + fy, 'w'); eyes(cx + lean, by - 5 + fy); eyes(cx + 2 + lean, by - 5 + fy); g.p(cx - 1 + lean, by - 6 + fy, 'k'); g.p(cx + 3 + lean, by - 6 + fy, 'k'); g.r(cx - 2 + (ph ? 1 : 0), by - 1, 2, 2, 'o'); g.r(cx + 2 - (ph ? 1 : 0), by - 1, 2, 2, 'o'); break; }
      case 'lantern': { const s = spec.s ? 1.6 : 1, W = Math.round(5 * s), Hh = Math.round(7 * s), y0 = by - 6 - Hh + fy; g.e(cx, y0 + Hh / 2, W, Hh / 2, 'A', (x, y, dx, dy) => shade3(dx, dy)); for (let j = y0 + 2; j < y0 + Hh; j += 3) g.r(cx - W + 1, j, W * 2 - 1, 1, 'a'); g.r(cx - 2, y0 - 1, 5, 1, 'k'); g.r(cx - 2, y0 + Hh + 1, 5, 1, 'k'); g.e(cx + 1, y0 + Hh / 2 - 1, 2.5, 2.5, 'w'); g.r(cx + 1, y0 + Hh / 2 - 1, 2, 2, hurt ? 'k' : 'k'); g.r(cx - 1, y0 + Hh / 2 + 3, 4, 1, 'k'); g.p(cx, y0 + Hh + 3, 'e'); g.p(cx, y0 + Hh + 4, 'E'); g.p(cx - 1, y0 + Hh + 2, 'e'); if (spec.crown) { g.r(cx - W, y0 - 3, W * 2 + 1, 2, 'G'); for (let i = -W; i <= W; i += 2) g.p(cx + i, y0 - 4, 'Y'); g.r(cx - W - 4, y0 + 3, 3, 6, 'C'); g.r(cx + W + 2, y0 + 3, 3, 6, 'C'); } break; }
      case 'quad': { const s = spec.s ? 1.5 : 1, rx = Math.round(7 * s), ry = Math.round(3 * s), y0 = by - Math.round(5 * s) + fy; g.e(cx - 1 + lean, y0, rx, ry, 'A', (x, y, dx, dy) => shade3(dx, dy)); const hx = cx + rx - 1 + lean, hy = y0 - ry - 1; g.e(hx, hy, 3 * s, 3 * s, 'A', (x, y, dx, dy) => shade3(dx, dy)); g.r(hx + 2, hy + 1, Math.round(3 * s), 2, 'A'); g.p(hx + 2 + Math.round(3 * s), hy + 1, 'k'); g.p(hx - 1, hy - Math.round(3 * s) - 1, 'A'); g.p(hx - 2, hy - Math.round(3 * s), 'A'); g.r(hx + 1, hy - 1, 1, 1, hurt ? 'k' : 'eye'); for (let i = 0; i < rx * 2 - 2; i += 2) g.p(cx - rx + 1 + i + lean, y0 - ry - (i % 4 ? 0 : 1), 'B'); g.l(cx - rx - 1 + lean, y0 - 1, cx - rx - 4 + lean, y0 - 4 + ph, 'A'); const L = an === 'walk' ? (ph ? 1 : -1) : 0; [[cx - rx + 2, -L], [cx - rx + 4, L], [cx + rx - 4, L], [cx + rx - 2, -L]].forEach(([x, d]) => g.r(x + d + lean, y0 + ry - 1, 2, by - (y0 + ry) + 1 - fy, 'a')); if (spec.stars) { g.p(cx - 3, y0, 'E'); g.p(cx + 2, y0 + 1, 'E'); g.p(cx - 1, y0 - 2, 'E'); } if (spec.glow) { g.l(cx - 4, y0 - 1, cx, y0 + 1, 'e'); g.l(cx + 1, y0 - 2, cx + 4, y0, 'e'); } break; }
      case 'scorp': { const y0 = by - 4 + fy; g.e(cx + lean, y0, 8, 3, 'A', (x, y, dx, dy) => shade3(dx, dy)); for (let i = -6; i <= 4; i += 3) { g.l(cx + i, y0 + 2, cx + i - 1, by, 'a'); } g.r(cx + 8 + lean, y0 - 2, 3, 2, 'A'); g.r(cx + 9 + lean, y0 - 4, 3, 2, 'B'); const st = atk ? 2 : 0; g.l(cx - 7, y0 - 1, cx - 9, y0 - 6, 'A'); g.l(cx - 9, y0 - 6, cx - 6 + st, y0 - 10, 'A'); g.l(cx - 6 + st, y0 - 10, cx - 3 + st * 2, y0 - 9, 'A'); g.p(cx - 2 + st * 2, y0 - 8, 'e'); g.p(cx - 1 + st * 2, y0 - 8, 'E'); eyes(cx + 5 + lean, y0 - 2); break; }
      case 'golem': { const s = spec.s ? 1.6 : 1, bw = Math.round(9 * s), bh = Math.round(8 * s), y1 = by - Math.round(4 * s) + fy, y0 = y1 - bh; const L = an === 'walk' ? ph : 0; g.r(cx - bw / 2 + 1, y1, Math.round(3 * s), by - y1 + 1 - L, 'a'); g.r(cx + bw / 2 - Math.round(3 * s), y1, Math.round(3 * s), by - y1 + 1 - (1 - L), 'a'); g.e(cx + lean, y0 + bh / 2, bw / 2 + 1, bh / 2, 'A', (x, y, dx, dy) => shade3(dx, dy)); const hw = Math.round(6 * s), hh = Math.round(5 * s); g.e(cx + 1 + lean, y0 - hh / 2 + 1, hw / 2 + 1, hh / 2, 'A', (x, y, dx, dy) => shade3(dx, dy)); g.r(cx + 1 + lean, y0 - hh / 2, 2, 1, 'e'); g.r(cx + 4 + lean, y0 - hh / 2, 2, 1, 'e'); const ax = atk ? 3 : 0; g.e(cx + bw / 2 + 2 + ax + lean, y0 + bh / 2 + 1, 2.5 * s, 3 * s, 'A', (x, y, dx, dy) => shade3(dx, dy)); g.e(cx - bw / 2 - 2 + lean, y0 + bh / 2 + 1, 2 * s, 3 * s, 'a'); if (spec.glow) g.e(cx + lean, y0 + bh / 2, 1.5 * s, 1.5 * s, 'e'); if (spec.queen) { for (let i = -3; i <= 3; i += 2) g.l(cx + 1 + i, y0 - hh - 1, cx + 1 + i, y0 - hh - 3 - (i === -1 || i === 1 ? 2 : 0), 'E'); g.r(cx - bw / 2, y1 - 2, bw + 1, by - y1 + 2, 'B'); } if (spec.lapis) { g.r(cx - 2, y0 + 1, 5, 2, 'bl1'); } if (spec.clock) { g.e(cx + 1, y0 - hh / 2 + 1, hw / 2, hh / 2 - 0.5, 'w'); g.l(cx + 1, y0 - hh / 2 + 1, cx + 1, y0 - hh + 2, 'k'); g.l(cx + 1, y0 - hh / 2 + 1, cx + 3, y0 - hh / 2 + 1, 'k'); g.p(cx - 2, y0 + 3, 'e'); g.p(cx + 3, y0 + 5, 'e'); } break; }
      case 'wisp': { const y0 = by - 9 + fy; g.l(cx, y0 - 6, cx + 4, y0, 'B'); g.l(cx + 4, y0, cx, y0 + 6, 'A'); g.l(cx, y0 + 6, cx - 4, y0, 'a'); g.l(cx - 4, y0, cx, y0 - 6, 'B'); for (let j = -5; j <= 5; j++) { const w = 4 - Math.abs(j) * 0.7 | 0; g.r(cx - w, y0 + j, w * 2 + 1, 1, j < 0 ? 'B' : 'A'); } g.p(cx, y0, 'E'); eyes(cx, y0 - 1); g.e(cx - 6, y0 - 2 + ph, 2, 3, 'w'); g.e(cx + 6, y0 - 2 + ph, 2, 3, 'w'); break; }
      case 'crab': { const y0 = by - 5 + fy; g.e(cx + lean, y0, 8, 4, 'A', (x, y, dx, dy) => shade3(dx, dy)); g.p(cx - 3, y0 - 4, 'coral'); g.p(cx - 2, y0 - 5, 'coral'); g.p(cx + 1, y0 - 4, 'coral'); for (let i = -6; i <= 5; i += 3) g.l(cx + i, y0 + 3, cx + i + (i < 0 ? -2 : 2), by, 'a'); g.r(cx + 2, y0 - 6, 1, 2, 'a'); g.r(cx + 5, y0 - 6, 1, 2, 'a'); eyes(cx + 2, y0 - 8); eyes(cx + 5, y0 - 8); const cl = atk ? 2 : 0; g.e(cx + 11 + cl, y0 - 3, 4, 3, 'A', (x, y, dx, dy) => shade3(dx, dy)); g.l(cx + 12 + cl, y0 - 3, cx + 15 + cl, y0 - 3, 'k'); g.e(cx - 9, y0 - 1, 2, 2, 'A'); break; }
      case 'serpent': {
        const s = 1, seg = 9, wv = an === 'walk' || an === 'idle' ? fi * 0.8 : 0;
        for (let i = seg; i >= 0; i--) { const t = i / seg, x = cx - 14 + t * 22 + lean, y = by - 6 - Math.sin(t * 5 + wv) * 4 - t * 10 + fy, r = 3 + t * 2; g.e(x, y, r, r, 'A', (xx, yy, dx, dy) => dy < -0.4 ? 'B' : dy > 0.5 ? 'a' : 'A'); if (i % 2 === 0 && spec.glow) g.p(x, y, 'e'); }
        const hx = cx + 10 + lean, hy = by - 22 + fy; g.e(hx, hy, 5, 4, 'A', (x, y, dx, dy) => shade3(dx, dy)); g.r(hx + 3, hy + 1, 5, 3, 'A'); g.r(hx + 3, hy + 3, 5, 1, atk ? 'k' : 'a'); if (atk) g.r(hx + 4, hy + 4, 4, 1, 'A'); g.p(hx + 1, hy - 1, hurt ? 'k' : 'e'); g.l(hx - 2, hy - 3, hx - 5, hy - 7, 'B'); g.l(hx, hy - 3, hx - 2, hy - 8, 'B'); g.l(hx + 7, hy + 2, hx + 11, hy + 5, 'B'); g.p(hx + 8, hy + 3, 'E');
        if (spec.wings) { const wu = fi % 2 ? -2 : 0; g.l(cx - 2, by - 20 + fy, cx - 8, by - 30 + wu + fy, 'a'); for (let k = 0; k < 6; k++) g.l(cx - 2 + k, by - 19 + fy, cx - 8 + k * 2, by - 29 + wu + fy + k, 'B'); }
        break;
      }
      case 'whale': { const y0 = by - 10 + fy; g.e(cx + lean, y0, 15, 8, 'A', (x, y, dx, dy) => dy > 0.35 ? 'B' : shade3(dx, dy)); g.l(cx - 15, y0, cx - 19, y0 - 5 + ph, 'A'); g.l(cx - 15, y0, cx - 19, y0 + 4 - ph, 'A'); g.r(cx - 20, y0 - 6 + ph, 3, 3, 'A'); g.r(cx - 20, y0 + 3 - ph, 3, 3, 'A'); eyes(cx + 9, y0 - 2, 1); g.r(cx + 5, y0 + 3, 9, 1, 'a'); for (let i = -8; i < 8; i += 4) { g.p(cx + i, y0 - 8, 'coral'); g.p(cx + i + 1, y0 - 9, 'coral'); } g.r(cx - 1, y0 - 13, 2, 4, 'w'); g.p(cx - 1, y0 - 14, 'e'); for (let i = -10; i < 10; i += 5) g.p(cx + i, y0 - 2, 'e'); if (atk) { g.p(cx + 2, y0 - 12, 'wa3'); g.p(cx + 1, y0 - 14, 'wa3'); g.p(cx + 3, y0 - 15, 'wa3'); } break; }
      case 'ornith': { const y0 = by - 12 + fy; g.r(cx - 5, y0, 11, 3, 'A'); g.r(cx - 5, y0, 11, 1, 'B'); g.p(cx + 6, y0 + 1, 'k'); const wu = fi % 2 ? -3 : 2; g.l(cx - 1, y0, cx - 9, y0 + wu, 'p'); g.l(cx + 1, y0, cx + 9, y0 + wu, 'p'); for (let k = 1; k < 8; k++) { g.p(cx - 1 - k, y0 + Math.round(wu * k / 8) + 1, 'D'); g.p(cx + 1 + k, y0 + Math.round(wu * k / 8) + 1, 'D'); } g.r(cx - 1, y0 + 3, 2, 2, 'p'); g.p(cx - 7, y0 + 1, 'g'); break; }
      case 'coil': { g.r(cx - 3, by - 3, 7, 3, 'a'); g.r(cx - 1, by - 14, 3, 11, 'A'); for (let j = by - 13; j < by - 3; j += 2) g.r(cx - 2, j, 5, 1, 'G'); g.e(cx, by - 16, 3, 2, 'M'); g.p(cx, by - 18, 'e'); if (atk || fi % 2) { g.p(cx - 3, by - 19, 'E'); g.p(cx + 3, by - 18, 'E'); } break; }
      case 'catapult': { const y0 = by - 6; g.r(cx - 8, y0, 16, 2, 'P'); g.r(cx - 8, y0, 16, 1, 'Q'); g.e(cx - 5, by - 2, 2, 2, 'p'); g.e(cx + 5, by - 2, 2, 2, 'p'); g.r(cx - 1, y0 - 6, 2, 6, 'p'); const arm = atk && fi >= 1 ? 1 : 0; if (arm) { g.l(cx, y0 - 5, cx + 6, y0 - 12, 'P'); g.e(cx + 7, y0 - 13, 1.5, 1.5, 'ea1'); } else { g.l(cx, y0 - 5, cx - 7, y0 - 8, 'P'); g.e(cx - 8, y0 - 9, 1.5, 1.5, 'ea1'); } g.r(cx - 3, y0 - 3, 6, 1, 'T'); break; }
      default: g.e(cx, by - 6, 6, 6, 'A'); eyes(cx + 2, by - 7);
    }
    return trim(g.rows(), cx, by);
  }
  function creaturePal(spec) {
    const r = R3(spec.ramp || 'ver');
    const p = basePal({ main: 'ver' });
    p.a = r[0]; p.A = r[1]; p.B = r[2]; p.S = QY.col('ln2'); p.s = QY.col('ln1');
    p.e = QY.col(spec.glow || 'gd3'); p.E = QY.col('white'); p.eye = QY.col(spec.eye || 'gd2');
    p.coral = QY.col('ver2'); p.bl1 = QY.col('bl1'); p.wa3 = QY.col('wa3'); p.lf2 = QY.col('lf2'); p.ea1 = QY.col('ea1');
    p.P = QY.col('wd1'); p.p = QY.col('wd0'); p.Q = QY.col('fr2'); p.M = QY.col('st1');
    return p;
  }

  /* ---------- 單位精靈組（ART 優先，否則程式繪製） ---------- */
  function normFrames(a) {
    if (!a) return null;
    if (Array.isArray(a)) {
      if (!a.length) return null;
      if (typeof a[0] === 'string') return [a];
      const out = a.map(f => Array.isArray(f) ? f : (f && Array.isArray(f.rows)) ? f.rows : null).filter(Boolean);
      return out.length ? out : null;
    }
    if (typeof a === 'object') { if (a.frames) return normFrames(a.frames); if (a.rows) return [a.rows]; }
    return null;
  }
  function feetOf(rows) { for (let j = rows.length - 1; j >= 0; j--) if (/[^. ]/.test(rows[j])) return j; return rows.length - 1; }
  function opaqueW(rows) { let l = 1e9, r = -1; rows.forEach(row => { for (let i = 0; i < row.length; i++) if (row[i] !== '.' && row[i] !== ' ') { if (i < l) l = i; if (i > r) r = i; } }); return r >= l ? r - l + 1 : rows[0].length; }
  function makeFrame(rows, pal, outline, ax, ay) {
    const b = build(rows, pal, outline);
    b.ax = (ax != null ? ax : Math.floor(rows[0].length / 2)) + b.pad; b.ay = (ay != null ? ay : feetOf(rows)) + b.pad;
    b.em = emissive(rows, pal, b.pad); b.ow = opaqueW(rows);
    return b;
  }
  function teamPal(pal, team) {
    const p = {}; Object.keys(pal || {}).forEach(k => p[k] = QY.col(pal[k]));
    const tc = QY.TEAM[team || 0];
    if (team != null) { if ('T' in p || true) p.T = tc.T; if ('t' in p || true) p.t = tc.t; }
    return p;
  }
  function fromArt(def, team) {
    const pal = teamPal(def.pal || {}, team), outline = def.outline === undefined ? true : def.outline;
    const anims = {}, fr = def.frames || def.anims || {};
    let anc = Array.isArray(def.anchor) ? def.anchor : null;
    if (!anc) { const i0 = normFrames(fr.idle || fr[Object.keys(fr)[0]]); if (i0) anc = [Math.floor(i0[0][0].length / 2), feetOf(i0[0])]; }
    Object.keys(fr).forEach(name => {
      const src = fr[name], list = normFrames(src); if (!list) return;
      const ap = (src && src.pal) ? teamPal(Object.assign({}, def.pal, src.pal), team) : pal;
      const frames = list.map(rows => makeFrame(rows, ap, outline, anc ? anc[0] : null, anc ? anc[1] : null));
      const ms = (src && src.ms) || def.ms && def.ms[name] || MS[name] || frames.map(() => 120);
      anims[name] = { frames, ms: frames.map((_, i) => Array.isArray(ms) ? (ms[i] || ms[ms.length - 1]) : ms) };
    });
    if (!anims.idle) { const first = Object.keys(anims)[0]; if (!first) return null; anims.idle = anims[first]; }
    let portrait = null;
    if (def.portrait) { const pr = normFrames(def.portrait.rows || def.portrait); if (pr) portrait = build(pr[0], teamPal(def.portrait.pal || def.pal || {}, team), def.portrait.outline === undefined ? outline : def.portrait.outline); }
    return { anims, portrait, scale: def.scale || 1, src: 'art' };
  }
  function genSet(key, kind, team) {
    const anims = {};
    let spec, gen, pal;
    if (kind === 'hero') { spec = Object.assign({ key }, HS[key] || { sk: 'B', hair: 'hk', main: 'bl', sec: 'ln', wpn: 'sword' }); pal = humanoidPal(spec, team); gen = (an, f) => humanoid(spec, POSES[an][f], true); }
    else if (TS[key]) { spec = Object.assign({ key }, TS[key]); pal = humanoidPal(spec, team); gen = (an, f) => humanoid(spec, POSES[an][f], false); }
    else { spec = MON[key] || { fam: 'blob', ramp: 'ver' }; pal = creaturePal(spec); gen = (an, f) => creature(key, spec, an, f); }
    const tp = Object.assign({}, pal), tc = QY.TEAM[team || 0]; tp.T = tc.T; tp.t = tc.t; normPal(tp);
    Object.keys(POSES).forEach(an => {
      const frames = POSES[an].map((_, f) => { const r = gen(an, f); return makeFrame(r.rows, tp, true, r.ax, r.ay); });
      anims[an] = { frames, ms: MS[an] };
    });
    if (key === 'clone') Object.values(anims).forEach(a => a.frames.forEach(f => { f.alpha = 0.7; }));
    const boss = kind === 'boss';
    return { anims, portrait: null, scale: boss ? 2 : 1, src: 'gen' };
  }
  function unitSet(key, team) {
    return memo('u|' + key + '|' + (team || 0), () => {
      const ud = QY.unitDef(key), kind = ud ? ud.kind : 'troop';
      const def = (ART.heroes && ART.heroes[key]) || (ART.units && ART.units[key]);
      let set = null;
      if (def) { try { set = fromArt(def, team); } catch (e) { console.warn('[art] 單位美術讀取失敗', key, e); set = null; } }
      if (!set) set = genSet(key, kind, team);
      ['walk', 'attack', 'skill', 'ultimate', 'hurt', 'die', 'victory'].forEach(n => { if (!set.anims[n]) set.anims[n] = n === 'skill' || n === 'ultimate' ? (set.anims.attack || set.anims.idle) : n === 'die' ? (set.anims.hurt || set.anims.idle) : set.anims.idle; });
      let mh = 0, mw = 0; set.anims.idle.frames.forEach(f => { mh = Math.max(mh, f.ay); mw = Math.max(mw, f.ow || f.w); });
      set.h = mh; set.w = mw;
      return set;
    });
  }
  function frameAt(set, anim, t, loop) {
    const a = set.anims[anim] || set.anims.idle; let tt = t * 1000, i = 0;
    const tot = a.ms.reduce((s, v) => s + v, 0);
    if (loop) tt = tt % tot; else if (tt >= tot) return { f: a.frames[a.frames.length - 1], done: true, i: a.frames.length - 1 };
    while (i < a.frames.length - 1 && tt >= a.ms[i]) { tt -= a.ms[i]; i++; }
    return { f: a.frames[i], done: false, i };
  }
  function animDur(set, anim) { const a = set.anims[anim] || set.anims.idle; return a.ms.reduce((s, v) => s + v, 0) / 1000; }
  /* 頭像：ART portrait，否則取 idle 第 1 格上半身 */
  function portrait(key, team) {
    return memo('pt|' + key + '|' + (team || 0), () => {
      const set = unitSet(key, team);
      if (set.portrait) return set.portrait.c;
      const f = (set.anims.ultimate && set.anims.ultimate.frames[2]) || set.anims.idle.frames[0];
      const src = set.anims.idle.frames[0];
      const sz = Math.max(18, Math.min(28, src.w)), [c, x] = U.cv(sz, sz);
      x.drawImage(src.c, Math.round(sz / 2 - src.ax), set.src === 'gen' ? 2 - Math.max(0, src.ay - 34) : 0);
      void f;
      return c;
    });
  }

  /* ---------- 圖示（ART.icons 優先；否則程式繪製 16×16） ---------- */
  const ICON_SHAPE = {
    gold: ['coin', 'gd'], crystal: ['crystal', 'tq'], hero_exp: ['potion', 'qz'], exp_potion_s: ['potion', 'qz'], arena_medal: ['medal', 'ver'], tower_token: ['token', 'pu'], expedition_badge: ['medal', 'bl'],
    recruit_scroll: ['scroll', 'ln'], hero_ticket: ['ticket', 'gd'], hero_ticket_shard: ['ticket', 'ln'], skill_book: ['book', 'pu'], enhance_stone: ['stone', 'bl'], star_essence: ['star', 'gd'],
    universal_shard: ['shard', 'pu'], hero_shard_random: ['shard', 'bl'], pickaxe: ['pick', 'st'], bomb: ['bomb', 'ink'], drill: ['drill', 'st'], barracks_plan: ['scroll', 'bl'], refine_crystal: ['crystal', 'pu'],
    copper_ore: ['ore', 'cu'], iron_ore: ['ore', 'st'], silver_ore: ['ore', 'wht'], gold_ore: ['ore', 'gd'], mithril_ore: ['ore', 'tq'], star_ore: ['ore', 'pu'],
    gem_random: ['gem', 'ver'], gem_ruby: ['gem', 'ver'], gem_sapphire: ['gem', 'bl'], gem_emerald: ['gem', 'jd'], gem_topaz: ['gem', 'gd'], gem_amethyst: ['gem', 'pu'], gem_diamond: ['gem', 'wht'], codex_fossil: ['stone', 'ln'], acct_exp: ['star', 'bl'],
    role_tank: ['shield', 'st'], role_warrior: ['sword', 'ver'], role_assassin: ['dagger', 'pu'], role_archer: ['bow', 'jd'], role_mage: ['staff', 'bl'], role_support: ['heart', 'qz'], role_cavalry: ['horse', 'fr'],
    gear_weapon: ['sword', 'st'], gear_armor: ['shield', 'bl'], gear_helm: ['helm', 'st'], gear_accessory: ['ring', 'gd'], gear_drops: ['sword', 'gd'],
    btn_campaign: ['flag', 'ver'], btn_heroes: ['helm', 'gd'], btn_formation: ['grid', 'bl'], btn_recruit: ['star', 'pu'], btn_bag: ['chest', 'fr'], btn_tower: ['tower', 'pu'], btn_arena: ['sword', 'ver'], btn_dungeon: ['chest', 'gd'], btn_mine: ['pick', 'st'], btn_expedition: ['ship', 'bl'], btn_settings: ['gear', 'inkL'], btn_quest: ['scroll', 'gd'], btn_barracks: ['shield', 'ver'], btn_forge: ['hammer', 'st'], btn_idle_collect: ['chest', 'gd'], btn_codex: ['book', 'jd']
  };
  function iconGen(shape, ramp) {
    const g = grid(16, 16), r = R3(ramp);
    const P = { a: r[0], A: r[1], B: r[2], w: PAL.white, k: PAL.out, d: PAL.ink2, x: PAL.ink4 };
    switch (shape) {
      case 'coin': g.e(7.5, 8, 6, 6, 'A', (x, y, dx, dy) => dx * dx + dy * dy > 0.7 ? 'a' : dx < -0.1 && dy < -0.1 ? 'B' : 'A'); g.r(6, 5, 1, 6, 'a'); g.r(8, 5, 1, 6, 'a'); g.r(5, 6, 5, 1, 'a'); g.p(5, 4, 'w'); break;
      case 'crystal': for (let j = 0; j < 13; j++) { const w = j < 4 ? j + 1 : 4 - Math.floor((j - 4) / 3); g.r(8 - w, 1 + j, w * 2, 1, j < 4 ? 'B' : 'A'); g.r(8, 1 + j, Math.max(1, w), 1, 'a'); } g.p(6, 4, 'w'); break;
      case 'potion': g.r(6, 2, 4, 3, 'x'); g.r(6, 1, 4, 1, 'd'); g.e(7.5, 10, 5, 4, 'A', (x, y, dx, dy) => dy < -0.3 ? 'B' : 'A'); g.p(5, 8, 'w'); break;
      case 'medal': g.l(5, 1, 7, 6, 'a'); g.l(10, 1, 8, 6, 'a'); g.e(7.5, 10, 4, 4, 'A', (x, y, dx, dy) => dx < 0 && dy < 0 ? 'B' : 'A'); g.p(7, 10, 'w'); break;
      case 'token': g.l(8, 1, 14, 8, 'A'); g.l(14, 8, 8, 14, 'a'); g.l(8, 14, 1, 8, 'a'); g.l(1, 8, 8, 1, 'B'); for (let j = 2; j < 14; j++) { const w = 6 - Math.abs(j - 8); g.r(8 - w, j, w * 2, 1, j < 8 ? 'B' : 'A'); } g.p(7, 7, 'w'); break;
      case 'scroll': g.r(3, 3, 10, 10, 'B'); g.r(3, 3, 10, 1, 'A'); g.r(2, 2, 2, 12, 'a'); g.r(12, 2, 2, 12, 'a'); for (let j = 5; j < 12; j += 2) g.r(5, j, 6, 1, 'd'); break;
      case 'ticket': g.r(1, 4, 14, 8, 'A'); g.r(1, 4, 14, 1, 'B'); g.r(5, 4, 1, 8, 'a'); g.p(9, 7, 'w'); g.p(10, 8, 'w'); g.p(8, 8, 'w'); g.p(9, 9, 'w'); break;
      case 'book': g.r(3, 2, 10, 12, 'A'); g.r(3, 2, 2, 12, 'a'); g.r(12, 3, 1, 10, 'w'); g.r(7, 5, 3, 3, 'B'); break;
      case 'stone': g.e(8, 9, 6, 5, 'A', (x, y, dx, dy) => dx < -0.2 && dy < -0.2 ? 'B' : dy > 0.4 ? 'a' : 'A'); g.p(6, 7, 'w'); break;
      case 'star': { const pts = [[8, 1], [10, 6], [15, 6], [11, 9], [13, 14], [8, 11], [3, 14], [5, 9], [1, 6], [6, 6]]; for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { let ins = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y + .5) !== (yj > y + .5) && x + .5 < (xj - xi) * (y + .5 - yi) / (yj - yi) + xi) ins = !ins; } if (ins) g.p(x, y, y < 7 ? 'B' : 'A'); } g.p(7, 5, 'w'); break; }
      case 'shard': for (let j = 1; j < 15; j++) { const w = Math.max(1, 5 - Math.abs(j - 6) * 0.6 | 0); g.r(8 - w + (j > 8 ? 1 : 0), j, w + 2, 1, j < 6 ? 'B' : 'A'); } g.p(7, 4, 'w'); break;
      case 'pick': g.l(3, 13, 11, 5, 'wd'); g.l(4, 13, 12, 5, 'wd'); g.l(5, 2, 14, 8, 'A'); g.l(6, 2, 14, 7, 'B'); g.p(5, 2, 'B'); break;
      case 'bomb': g.e(7, 10, 5, 5, 'A', (x, y, dx, dy) => dx < -0.2 && dy < -0.2 ? 'B' : 'A'); g.r(9, 3, 2, 3, 'x'); g.p(11, 2, 'fi'); g.p(12, 1, 'fi2'); g.p(5, 8, 'w'); break;
      case 'drill': for (let j = 0; j < 10; j++) g.r(8 - Math.floor((10 - j) / 3), 5 + j, Math.floor((10 - j) / 3) * 2 + 1, 1, j % 2 ? 'A' : 'B'); g.r(5, 1, 7, 4, 'gd'); break;
      case 'ore': g.e(8, 9, 6, 5, 'stn', (x, y, dx, dy) => dy > 0.4 ? 'stn0' : 'stn'); g.r(5, 7, 2, 2, 'A'); g.r(9, 9, 3, 2, 'A'); g.p(6, 7, 'B'); g.p(10, 9, 'B'); g.r(7, 11, 2, 1, 'A'); break;
      case 'gem': for (let j = 3; j < 14; j++) { const w = j < 6 ? 6 : Math.max(0, 6 - (j - 5)); g.r(8 - w, j, w * 2, 1, j < 6 ? 'B' : 'A'); } g.r(8, 6, 6, 8, 'a'); g.p(5, 4, 'w'); break;
      case 'shield': for (let j = 2; j < 15; j++) { const w = j < 10 ? 6 : 6 - (j - 9); g.r(8 - w, j, w * 2, 1, 'A'); } g.r(2, 2, 12, 1, 'B'); g.r(7, 3, 2, 10, 'B'); break;
      case 'sword': g.l(3, 13, 12, 2, 'B'); g.l(4, 13, 13, 3, 'A'); g.l(2, 10, 6, 14, 'gd'); g.p(2, 14, 'wd'); break;
      case 'dagger': g.l(4, 12, 11, 3, 'B'); g.l(5, 12, 12, 4, 'A'); g.r(3, 11, 3, 3, 'wd'); break;
      case 'bow': for (let j = 1; j < 15; j++) g.p(4 + Math.round(Math.sin(j / 15 * Math.PI) * 7), j, 'wd'); g.l(4, 1, 4, 14, 'w'); g.l(2, 8, 13, 8, 'A'); g.p(13, 8, 'B'); break;
      case 'staff': g.l(4, 15, 10, 4, 'wd'); g.e(11, 3, 2.5, 2.5, 'A', (x, y, dx, dy) => dx < 0 && dy < 0 ? 'B' : 'A'); g.p(10, 2, 'w'); break;
      case 'heart': g.e(5, 6, 3, 3, 'A'); g.e(10, 6, 3, 3, 'A'); for (let j = 7; j < 14; j++) g.r(2 + (j - 7), j, 12 - (j - 7) * 2, 1, 'A'); g.p(4, 5, 'w'); g.r(7, 6, 2, 6, 'w'); g.r(5, 8, 6, 2, 'w'); break;
      case 'horse': g.e(7, 9, 5, 3, 'A'); g.r(10, 3, 3, 6, 'A'); g.r(11, 2, 4, 3, 'B'); g.r(3, 12, 1, 3, 'a'); g.r(10, 12, 1, 3, 'a'); g.r(9, 3, 1, 5, 'hk'); break;
      case 'helm': g.e(8, 8, 6, 6, 'A', (x, y, dx, dy) => y > 9 ? null : dx < 0 && dy < -0.3 ? 'B' : 'A'); g.r(2, 9, 12, 2, 'a'); g.r(9, 9, 2, 5, 'a'); g.r(7, 1, 2, 2, 'ver'); break;
      case 'ring': g.e(8, 9, 5, 5, 'A'); g.e(8, 9, 3, 3, null); for (let y = 6; y < 13; y++) for (let x = 5; x < 12; x++) if ((x - 8) * (x - 8) + (y - 9) * (y - 9) < 7) g.p(x, y, '.'); g.r(6, 2, 4, 3, 'gem'); break;
      case 'flag': g.r(3, 1, 1, 14, 'wd'); g.r(4, 2, 9, 6, 'A'); g.r(4, 2, 9, 1, 'B'); g.p(13, 5, 'A'); break;
      case 'grid': for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) g.r(2 + i * 4, 2 + j * 4, 3, 3, (i + j) % 2 ? 'A' : 'B'); break;
      case 'chest': g.r(2, 6, 12, 8, 'wd'); g.r(2, 4, 12, 3, 'A'); g.r(2, 4, 12, 1, 'B'); g.r(7, 7, 2, 3, 'gd'); g.r(2, 9, 12, 1, 'a'); break;
      case 'tower': g.r(5, 3, 6, 12, 'A'); g.r(5, 3, 2, 12, 'B'); for (let i = 4; i < 12; i += 2) g.p(i, 2, 'A'); g.r(7, 6, 2, 3, 'k'); g.r(7, 11, 2, 4, 'k'); break;
      case 'ship': g.r(2, 10, 12, 3, 'wd'); g.r(3, 13, 10, 1, 'wd'); g.r(7, 2, 1, 8, 'wd'); g.r(8, 3, 5, 5, 'w'); g.r(3, 4, 4, 4, 'A'); break;
      case 'gear': g.e(8, 8, 5, 5, 'A', (x, y, dx, dy) => dx < 0 && dy < 0 ? 'B' : 'A'); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; g.r(Math.round(7 + Math.cos(a) * 6), Math.round(7 + Math.sin(a) * 6), 2, 2, 'A'); } g.e(8, 8, 2, 2, 'k'); break;
      case 'hammer': g.l(3, 14, 9, 8, 'wd'); g.r(7, 2, 8, 5, 'A'); g.r(7, 2, 8, 1, 'B'); break;
      default: g.e(8, 8, 6, 6, 'A');
    }
    Object.assign(P, { wd: PAL.wd1, gd: PAL.gd2, fi: PAL.fi1, fi2: PAL.fi3, hk: PAL.hk0, ver: PAL.ver1, gem: PAL.ver2, stn: PAL.ea1, stn0: PAL.ea0 });
    return build(g.rows(), normPal(P), true);
  }
  function icon(key) {
    return memo('ic|' + key, () => {
      const a = ART.icons && ART.icons[key];
      if (a) { const fr = normFrames(a.rows || a.frames || a); if (fr) { try { return build(fr[0], teamPal(a.pal || {}, null), a.outline === undefined ? true : a.outline); } catch (e) { /* fallthrough */ } } }
      let sh = ICON_SHAPE[key];
      if (!sh) { if (/^role_/.test(key)) sh = ['shield', 'st']; else if (/^gear_weapon/.test(key)) sh = ['sword', 'st']; else if (/^gear_armor/.test(key)) sh = ['shield', 'bl']; else if (/^skill_/.test(key)) sh = ['star', 'pu']; else if (/^fac_/.test(key)) sh = ['flag', 'ver']; else sh = ['gem', 'inkL']; }
      return iconGen(sh[0], sh[1]);
    });
  }
  function iconURL(key, scale) {
    return memo('icu|' + key + '|' + (scale || 2), () => { const s = icon(key), k = scale || 2, [c, x] = U.cv(s.w * k, s.h * k); x.drawImage(s.c, 0, 0, s.w * k, s.h * k); return c.toDataURL(); });
  }
  function spriteURL(key, team, scale, anim, fi) {
    return memo('spu|' + key + '|' + team + '|' + scale + '|' + (anim || 'idle') + (fi || 0), () => {
      const set = unitSet(key, team), a = set.anims[anim || 'idle'] || set.anims.idle, f = a.frames[Math.min(a.frames.length - 1, fi || 0)];
      /* 統一畫布（腳底對齊），讓不同尺寸的精靈在 UI 中維持相同像素比例 */
      if (!f.bb) { const d = f.c.getContext('2d').getImageData(0, 0, f.w, f.h).data; let l = f.w, r = 0, t = f.h; for (let y = 0; y < f.h; y++) for (let xx = 0; xx < f.w; xx++) if (d[(y * f.w + xx) * 4 + 3] > 20) { if (xx < l) l = xx; if (xx > r) r = xx; if (y < t) t = y; } f.bb = { l, r, t }; }
      const k = scale || 3, sc = set.scale || 1, half = Math.max(f.ax - f.bb.l, f.bb.r - f.ax) + 1;
      const W = Math.max(24, Math.ceil(half * 2 * sc)), H = Math.max(24, Math.ceil((f.ay - f.bb.t) * sc) + 3);
      const [c, x] = U.cv(W * k, H * k); x.drawImage(f.c, Math.round((W / 2 - f.ax * sc) * k), Math.round((H - 2 - f.ay * sc) * k), f.w * sc * k, f.h * sc * k); return c.toDataURL();
    });
  }
  function portraitURL(key, scale) {
    return memo('ptu|' + key + '|' + scale, () => { const p = portrait(key, 0), k = scale || 3, [c, x] = U.cv(p.width * k, p.height * k); x.drawImage(p, 0, 0, p.width * k, p.height * k); return c.toDataURL(); });
  }

  QY.SPR = { build, text, grid, unitSet, frameAt, animDur, portrait, icon, iconURL, spriteURL, portraitURL, normFrames, teamPal, MS, HS, clear() { Object.keys(cache).forEach(k => delete cache[k]); } };
})();
