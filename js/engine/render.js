/* 群英戰記 — HD-2D 渲染：480×270 緩衝區最近鄰放大 + 顯示解析度單位層 + 加法光束／泛光／粒子 */
(function () {
  'use strict';
  const QY = window.QY, U = QY.U, SPR = () => QY.SPR;
  const BW = 480, BH = 270, GY = 200, ZK = 50 / 60;
  const TW = 960;
  const glowCache = {};
  function glowTex(col) {
    return glowCache[col] || (glowCache[col] = (() => { const [c, x] = U.cv(64, 64), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, col); g.addColorStop(0.3, col + 'aa'); g.addColorStop(1, col + '00'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return c; })());
  }
  function tinted(f, col) {
    f._t = f._t || {}; if (f._t[col]) return f._t[col];
    const [c, x] = U.cv(f.w, f.h); x.drawImage(f.c, 0, 0); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = 0.55; x.fillStyle = col; x.fillRect(0, 0, f.w, f.h);
    return (f._t[col] = c);
  }
  const depthScale = z => U.lerp(0.86, 1.0, (U.clamp(z, -60, 60) + 60) / 120);
  const LOOP = { idle: 1, walk: 1, victory: 1 };

  function create(canvas) {
    const ctx = canvas.getContext('2d');
    const [bg, bgx] = U.cv(BW, BH), [fx, fxx] = U.cv(BW, BH), [fg, fgx] = U.cv(BW, BH), [gl, glx] = U.cv(BW / 2, BH / 2);
    const R = { canvas, ctx, bg, bgx, fx, fxx, fg, fgx, W: 0, H: 0, S: 1, dpr: 1 };
    R.resize = function () {
      const r = canvas.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = Math.max(240, Math.round(r.width * dpr)), H = Math.round(W * BH / BW);
      if (W !== R.W || H !== R.H) { canvas.width = W; canvas.height = H; R.W = W; R.H = H; R.S = W / BW; R.dpr = dpr; }
    };
    /* 座標 */
    R.w2b = (V, x, z, h) => [x - V.cam.cx + BW / 2, GY + z * ZK - (h || 0)];
    R.b2d = (V, bx, by) => [(bx - V.cam.vx) * V.k + V.sx, (by - V.cam.vy) * V.k + V.sy];
    R.w2d = (V, x, z, h) => { const b = R.w2b(V, x, z, h); return R.b2d(V, b[0], b[1]); };
    R.GY = GY; R.ZK = ZK; R.BW = BW; R.BH = BH;

    function layer(g, tex, par, V, y0) {
      if (!tex) return; const w = tex.width || TW, off = U.mod(Math.round(240 + V.cam.cx * par - BW / 2 + (w - TW) / 2), w);
      g.drawImage(tex, -off, y0 || 0); if (w - off < BW) g.drawImage(tex, w - off, y0 || 0);
    }
    /* ---------- 背景緩衝 ---------- */
    function drawBg(V) {
      const g = bgx, T = V.theme; g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      g.drawImage(T.sky, 0, 0, BW, BH);
      layer(g, T.far, 0.1, V);
      (T.falls || []).forEach(fl => { const off = U.mod(Math.round(240 + V.cam.cx * 0.1 - 240), TW); for (const kk of [0, TW]) { const x0 = fl.x - off + kk; if (x0 < -20 || x0 > BW) continue; for (let i = 0; i < fl.w; i += 2) for (let j = 0; j < 4; j++) { const y = fl.y0 + U.mod(Math.floor(V.rt * 40 + j * 15 + i * 7), Math.max(1, fl.y1 - fl.y0)); g.fillStyle = '#ffffff'; g.fillRect(x0 + i, y, 1, 3); } } });
      layer(g, T.mid, 0.3, V);
      layer(g, T.ground, 1.0, V);
      if (T.ambient) { g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.18; g.fillStyle = T.ambient; g.fillRect(0, 0, BW, BH); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
      if (V.groundFx) V.groundFx(g, V);
      /* 單位影子與陣營環 */
      const units = V.units;
      for (const u of units) {
        if (u.gone) continue;
        const set = SPR().unitSet(u.key, u.team), sc = depthScale(u.z) * (set.scale || 1) * (u.vscale || 1);
        const [bx, by] = R.w2b(V, u.x, u.z);
        const w = Math.max(6, Math.round((set.w || 16) * sc * (0.5 + 0.2 * (u.z + 60) / 120) * (u.boss ? 0.9 : 1)));
        const fade = u.alive ? 1 : Math.max(0, 1 - (V.simT - u.deathT) / 1.2);
        if (fade <= 0) continue;
        g.globalAlpha = 0.32 * fade; g.fillStyle = '#1d1a2a';
        const rh = Math.max(1, Math.round(w * 0.18));
        for (let j = -rh; j <= rh; j++) { const ww = Math.round(w * Math.sqrt(1 - (j * j) / ((rh + 0.5) * (rh + 0.5)))); g.fillRect(Math.round(bx - ww / 2), Math.round(by + j), ww, 1); }
        if (u.alive && !V.noRings) {
          g.globalAlpha = u.hero || u.boss ? 0.95 : 0.7; g.fillStyle = QY.TEAM[u.team].ring;
          const rx = Math.round(w * 0.55), ry = Math.max(1, Math.round(rx * 0.32));
          for (let a = 0; a <= 32; a++) { const t = a / 32 * Math.PI; g.fillRect(Math.round(bx + Math.cos(t) * rx), Math.round(by + Math.sin(t) * ry), 1, 1); }
        }
      }
      g.globalAlpha = 1;
    }
    /* ---------- 單位 ---------- */
    function drawUnit(V, u, solo) {
      const set = SPR().unitSet(u.key, u.team);
      let anim = u.anim || 'idle', t = u.animT || 0;
      const dead = !u.alive;
      if (dead) { anim = 'die'; t = V.simT - u.deathT; }
      const a = set.anims[anim] || set.anims.idle;
      const dur = a.ms.reduce((s, v) => s + v, 0) / 1000;
      const fr = SPR().frameAt(set, anim, t, !!LOOP[anim] || (!dead && (anim === 'hurt')));
      const f = fr.f;
      let alpha = f.alpha || 1, rot = 0;
      if (dead) {
        if (set.src === 'gen') rot = fr.i <= 0 ? -0.25 : -Math.PI / 2;
        const over = t - dur - (u.hero ? 0 : 0.6);
        if (over > 0) alpha *= Math.max(0, 1 - Math.floor(over / 0.12) * 0.25);
        if (alpha <= 0) return;
      }
      if (u.st && u.st.stealth > 0) alpha *= u.team === 0 ? 0.45 : 0.3;
      let h = 0;
      if (u.air > 0 || (u.st && u.st.airborne > 0 && u.kb)) h = Math.sin(Math.min(1, (u.airT || 0)) * Math.PI) * 10;
      if (u.vlift) h += u.vlift;
      const sc = depthScale(u.z) * (set.scale || 1) * (u.vscale || 1), k = V.k * sc;
      const [dx, dy] = R.w2d(V, u.x, u.z, h);
      const c = ctx;
      c.save(); c.translate(Math.round(dx), Math.round(dy));
      if ((u.face || 1) < 0) c.scale(-1, 1);
      if (rot) { c.translate(0, -2 * k); c.rotate(rot); }
      if (u.spawnT > 0) { c.scale(1, U.clamp(1 - u.spawnT / 0.35, 0.05, 1)); alpha *= 0.8; }
      c.globalAlpha = alpha;
      const X = -f.ax * k, Y = -f.ay * k, W = f.w * k, H = f.h * k;
      if (u.ghosts) u.ghosts.forEach(gh => { c.globalAlpha = gh.a * alpha; c.drawImage(tinted(gh.f, gh.col || '#46b8f0'), X + (gh.dx * (u.face < 0 ? -1 : 1)) * V.k, Y, W, H); });
      c.globalAlpha = alpha;
      const frozen = u.st && u.st.freeze > 0, burning = u.dots && u.dots.some(d => d.type === 'burn'), poisoned = u.dots && u.dots.some(d => d.type === 'poison');
      c.drawImage(frozen ? tinted(f, '#b8f4ff') : poisoned ? tinted(f, '#b4f02a') : f.c, X, Y, W, H);
      if (u.flashT > 0) { c.globalAlpha = Math.min(1, u.flashT * 8) * 0.85 * alpha; c.drawImage(f.white, X, Y, W, H); }
      if (u.rim) { c.globalAlpha = u.rim; c.globalCompositeOperation = 'lighter'; c.drawImage(tinted(f, u.rimCol || '#fff09a'), X - k, Y, W, H); c.drawImage(tinted(f, u.rimCol || '#fff09a'), X + k, Y, W, H); c.globalCompositeOperation = 'source-over'; }
      c.restore();
      u._dx = dx; u._dy = dy; u._top = dy - (f.ay) * k; u._k = k; u._f = f;
      if (burning && Math.random() < 0.3 && V.spark) V.spark(u.x, u.z, 8 + Math.random() * 10, '#ff7a1e');
    }
    function drawBars(V, u) {
      if (!u.alive || u.gone || u._top == null || V.noBars) return;
      const c = ctx, k = V.k, hero = u.hero, boss = u.boss;
      const frac = U.clamp(u.hp / u.maxHp, 0, 1);
      if (!hero && !boss && frac >= 0.999 && !(u.shield > 0)) return;
      const bw = (boss ? 34 : hero ? 16 : 10) * k, bh = Math.max(2, (hero || boss ? 2 : 1) * k), x = Math.round(u._dx - bw / 2), y = Math.round(u._top - (hero ? 5 : 3) * k);
      c.fillStyle = '#1d1a2a'; c.fillRect(x - k * 0.5, y - k * 0.5, bw + k, bh + k);
      c.fillStyle = u.team === 0 ? '#2a4a30' : '#4a1c24'; c.fillRect(x, y, bw, bh);
      c.fillStyle = u.team === 0 ? (frac > 0.35 ? '#6ae070' : '#e8d040') : '#f8604a'; c.fillRect(x, y, Math.round(bw * frac), bh);
      if (u.shield > 0) { c.fillStyle = 'rgba(255,250,240,.85)'; c.fillRect(x, y, Math.round(bw * Math.min(1, u.shield / u.maxHp)), Math.max(1, bh / 2)); }
      if (hero && u.ult) {
        const ef = U.clamp(u.energy / 100, 0, 1), full = ef >= 1;
        c.fillStyle = '#1d1a2a'; c.fillRect(x - k * 0.5, y + bh + k * 0.5, bw + k, k * 1.2);
        c.fillStyle = full ? (Math.floor(V.rt * 8) % 2 ? '#fff09a' : '#f0b42e') : '#f0b42e'; c.fillRect(x, y + bh + k * 0.6, Math.round(bw * ef), Math.max(1, k * 0.9));
        const rc = (QY.RARITY[u.def.rarity] || {}).c || '#fff';
        c.fillStyle = '#1d1a2a'; c.fillRect(Math.round(u._dx - k * 1.5), y - k * 3.5, k * 3, k * 3); c.fillStyle = rc; c.fillRect(Math.round(u._dx - k), y - k * 3, k * 2, k * 2);
      }
      if (u.st) {
        const stun = u.st.stun > 0 || u.st.down > 0;
        if (stun) { for (let i = 0; i < 3; i++) { const a = V.rt * 5 + i * 2.1; c.fillStyle = i % 2 ? '#fff09a' : '#ffd23a'; c.fillRect(Math.round(u._dx + Math.cos(a) * 6 * k - k), Math.round(y - 4 * k + Math.sin(a) * 2 * k), k * 2, k * 2); } }
        if (u.st.silence > 0) { c.fillStyle = '#b3aec6'; for (let i = 0; i < 3; i++) c.fillRect(Math.round(u._dx - 4 * k + i * 3 * k), y - 4 * k, k * 1.5, k * 1.5); }
        if (u.st.taunt) { c.fillStyle = '#f86a4a'; c.fillRect(Math.round(u._dx + 6 * k), y - 6 * k, k * 1.5, k * 4); c.fillRect(Math.round(u._dx + 6 * k), y - 1 * k, k * 1.5, k * 1.5); }
        if (u.st.fear > 0) { c.fillStyle = '#b06ae0'; c.fillRect(Math.round(u._dx - k), y - 6 * k, k * 2, k * 3); }
      }
    }
    /* ---------- 光：光束、螢火、燈籠 ---------- */
    function drawLight(V) {
      const c = ctx, T = V.theme, ry = T.rays || { col: [255, 245, 220], a: 0.1, n: 4, from: -0.2 }, rc = (ry.col || [255, 245, 220]).join(','), W = R.W, H = R.H, t = V.rt;
      c.save(); c.globalCompositeOperation = 'lighter';
      const n = ry.n || 4;
      for (let i = 0; i < n; i++) {
        const x0 = ((i + 0.5) / n) * W + Math.sin(t * 0.25 + i * 1.7) * W * 0.04 - U.mod(V.cam.cx * 0.05 * R.S, W / n), w0 = W * (0.04 + (i % 3) * 0.02), dx = (ry.from || 0) * H;
        const al = (ry.a || 0.1) * (0.55 + 0.45 * Math.sin(t * 0.6 + i * 2.1)) * (V.lightK == null ? 1 : V.lightK);
        const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, `rgba(${rc},${al})`); gr.addColorStop(0.75, `rgba(${rc},${al * 0.25})`); gr.addColorStop(1, `rgba(${rc},0)`);
        c.fillStyle = gr; c.beginPath(); c.moveTo(x0, -10); c.lineTo(x0 + w0, -10); c.lineTo(x0 + w0 * 2.6 + dx, H); c.lineTo(x0 + dx, H); c.closePath(); c.fill();
      }
      const gl = (list, par, alpha) => list.forEach(g0 => { const off = U.mod(Math.round(240 + V.cam.cx * par - 240), TW); for (const kk of [0, TW, -TW]) { const bx = g0.x - off + kk; if (bx < -40 || bx > BW + 40) continue; const [dx, dy] = R.b2d(V, bx, g0.y); const r = (g0.r || 12) * V.k * (1 + Math.sin(t * 2 + g0.x) * 0.1); c.globalAlpha = alpha; c.drawImage(glowTex(g0.col || '#ffd86a'), dx - r, dy - r, r * 2, r * 2); } });
      gl(T.glows || [], 0.3, 0.55); gl(T.fgGlows || [], 1.3, 0.5);
      (V.flies || []).forEach(f => { const a = 0.35 + 0.45 * Math.sin(t * 3 + f.ph); const [dx, dy] = R.b2d(V, U.mod(f.x - V.cam.cx * 0.5, BW + 40) - 20, f.y); const r = 7 * V.k; c.globalAlpha = a * 0.8; c.drawImage(glowTex(f.col), dx - r, dy - r, r * 2, r * 2); c.globalAlpha = a; c.fillStyle = '#ffffff'; c.fillRect(Math.round(dx - V.k / 2), Math.round(dy - V.k / 2), Math.ceil(V.k), Math.ceil(V.k)); });
      (V.emit || []).forEach(e => { const r = e.r * V.k; c.globalAlpha = e.a; c.drawImage(glowTex(e.col), e.dx - r, e.dy - r, r * 2, r * 2); });
      c.restore();
    }
    /* ---------- 數字 ---------- */
    function drawNums(V) {
      const c = ctx; c.imageSmoothingEnabled = false;
      (V.nums || []).forEach(n => {
        if (n.t < 0) return;
        const k = n.t / n.life, pop = n.t < 0.1 ? 1 + (0.1 - n.t) * 6 : 1;
        const [dx, dy] = R.w2d(V, n.x, n.z, n.h + n.t * 26 + (n.stack || 0) * 7);
        c.globalAlpha = (k > 0.7 ? Math.max(0, (1 - k) / 0.3) : 1) * (V.numA == null ? 1 : V.numA);
        if (n.cn) {
          c.font = `900 ${Math.round(5.5 * V.k * n.scale)}px "Noto Sans TC","Microsoft JhengHei",sans-serif`; c.textAlign = 'center'; c.lineWidth = Math.max(2, V.k * 1.4); c.strokeStyle = '#1d1a2a'; c.strokeText(n.txt, dx, dy); c.fillStyle = n.col; c.fillText(n.txt, dx, dy);
        } else {
          const s = SPR().text(n.txt, n.col), sc = V.k * n.scale * pop * 0.5 * (R.S > 2.5 ? 1 : 1.15);
          c.drawImage(s.c, Math.round(dx - s.w * sc / 2), Math.round(dy - s.h * sc), Math.round(s.w * sc), Math.round(s.h * sc));
        }
      });
      c.globalAlpha = 1;
    }
    /* ---------- 主繪製 ---------- */
    R.draw = function (V) {
      R.resize();
      const c = ctx, W = R.W, H = R.H;
      const z = V.cam.zoom || 1; V.k = R.S * z; V.cam.vw = BW / z; V.cam.vh = BH / z;
      V.sx = (V.shakeX || 0) * R.S; V.sy = (V.shakeY || 0) * R.S;
      drawBg(V);
      c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = false; c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#0d0b18'; c.fillRect(0, 0, W, H);
      c.drawImage(bg, V.cam.vx, V.cam.vy, V.cam.vw, V.cam.vh, V.sx, V.sy, W, H);
      /* 大招壓暗：施放者之外 */
      const sorted = V.units.filter(u => !u.gone).sort((a, b) => (a.z - b.z) || (a.x - b.x));
      const solo = V.dim > 0 ? V.focus : null;
      for (const u of sorted) if (u !== solo) drawUnit(V, u);
      if (V.dim > 0) { c.globalAlpha = V.dim; c.fillStyle = '#0d0b18'; c.fillRect(0, 0, W, H); c.globalAlpha = 1; if (V.underFocus) V.underFocus(c, V); }
      if (solo && !solo.gone) drawUnit(V, solo);
      /* 特效緩衝（像素）＋泛光 */
      fxx.setTransform(1, 0, 0, 1, 0, 0); fxx.clearRect(0, 0, BW, BH); fxx.globalAlpha = 1; fxx.globalCompositeOperation = 'source-over';
      if (V.drawFx) V.drawFx(fxx, V);
      c.drawImage(fx, V.cam.vx, V.cam.vy, V.cam.vw, V.cam.vh, V.sx, V.sy, W, H);
      if (V.quality !== 'low') {
        glx.setTransform(1, 0, 0, 1, 0, 0); glx.clearRect(0, 0, BW / 2, BH / 2); glx.filter = 'blur(2px)'; glx.drawImage(fx, 0, 0, BW / 2, BH / 2); glx.filter = 'none';
        c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.75; c.imageSmoothingEnabled = true; c.drawImage(gl, V.cam.vx / 2, V.cam.vy / 2, V.cam.vw / 2, V.cam.vh / 2, V.sx, V.sy, W, H); c.restore(); c.imageSmoothingEnabled = false;
      }
      /* 前景 */
      fgx.clearRect(0, 0, BW, BH); layer(fgx, V.theme.fg, 1.3, V);
      c.globalAlpha = V.dim > 0 ? 1 - V.dim * 0.5 : 1; c.drawImage(fg, V.cam.vx, V.cam.vy, V.cam.vw, V.cam.vh, V.sx * 1.3, V.sy, W, H); c.globalAlpha = 1;
      if (V.quality !== 'low') drawLight(V);
      for (const u of sorted) drawBars(V, u);
      drawNums(V);
      if (V.overlay) V.overlay(c, V);
      /* 暗角 */
      const vg = c.createRadialGradient(W / 2, H * 0.55, H * 0.35, W / 2, H * 0.55, W * 0.72); vg.addColorStop(0, 'rgba(13,11,24,0)'); vg.addColorStop(1, 'rgba(13,11,24,0.55)');
      c.fillStyle = vg; c.fillRect(0, 0, W, H);
      if (V.flash > 0) { c.globalAlpha = Math.min(1, V.flash); c.fillStyle = V.flashCol || '#fffaf0'; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
    };
    R.glowTex = glowTex; R.tinted = tinted; R.depthScale = depthScale;
    return R;
  }
  QY.Render = { create, BW, BH, GY, ZK, glowTex, tinted, depthScale };
})();
