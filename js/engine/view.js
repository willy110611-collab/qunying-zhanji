/* 群英戰記 — 戰鬥演出控制：事件→特效／數字、鏡頭、大招電影式特寫（停頓→推近→橫幅→閃白→慢動作→命中→拉回） */
(function () {
  'use strict';
  const QY = window.QY, U = QY.U;
  const BW = 480, BH = 270;
  const FONT = '"Noto Sans TC","Microsoft JhengHei","PingFang TC",sans-serif';

  function create(canvas, opts) {
    opts = opts || {};
    const R = QY.Render.create(canvas);
    const V = { B: null, units: [], theme: QY.THEMES.get(opts.theme || 'bamboo_valley'), cam: { cx: 0, zoom: 1, fx: 240, fy: 135, vx: 0, vy: 0 }, simT: 0, rt: 0, nums: [], flies: [], dim: 0, flash: 0, quality: (QY.S && QY.S.settings.quality) || 'high', emit: [] };
    const FX = QY.FX.create(V, R);
    V.drawFx = (g) => FX.draw(g, V); V.groundFx = (g) => FX.drawGround(g, V);
    FX.onArtImpact = (d, f) => { if (d.shake > 0) addShake(Math.min(8, d.shake * (f.ult ? 1.3 : 1))); if (d.flash && typeof d.flash === "string") { V.flash = Math.max(V.flash, f.ult ? 0.35 : 0.15); V.flashCol = QY.col(d.flash); } };
    const W = { R, V, FX, speed: 1, paused: false, acc: 0, running: false, cine: null, banners: [], shake: 0, shakeA: 0, hitstop: 0, onEnd: null, onFrame: null, started: false, intro: 0, lastCineEnd: -9, mode: opts.mode || 'battle', settings: Object.assign({ cine: 'full', shake: true, nums: true }, opts.settings || {}) };
    function seedFlies() { V.flies = []; const cols = V.theme.fly || ['#fff09a']; for (let i = 0; i < 18; i++) V.flies.push({ x: Math.random() * BW, y: 40 + Math.random() * 200, ph: Math.random() * 6, col: cols[i % cols.length], vx: (Math.random() - 0.5) * 6, vy: (Math.random() - 0.5) * 3 }); }
    seedFlies();

    /* ---------- 數字 ---------- */
    function num(u, txt, col, scale, o) {
      if (!W.settings.nums && !(o && o.force)) return;
      /* 25 對 25 的混戰中，同一目標 0.22 秒內的同色數字合併累加（避免數字糊成一片） */
      if (!(o && o.cn) && typeof txt === 'number') {
        const m = V.nums.find(n => n.u === u && n.col === col && !n.cn && n.t < 0.22 && typeof n.val === 'number');
        if (m) { m.val += txt; m.txt = String(m.val); m.t = Math.min(m.t, 0.05); m.scale = Math.min(2.6, Math.max(m.scale, scale || 1) + 0.08); return; }
      }
      const same = V.nums.filter(n => n.u === u && n.t < 0.35).length;
      if (V.nums.length > 26) V.nums.splice(0, V.nums.length - 26);
      if (typeof txt === 'number') o = Object.assign({ val: txt }, o || {});
      V.nums.push(Object.assign({ u, x: u.x + (Math.random() - 0.5) * 6, z: u.z, h: (u.boss ? 50 : u.hero ? 30 : 24), txt: String(txt), col, scale: scale || 1, t: 0, life: 0.9, stack: same }, o || {}));
    }
    /* ---------- 事件 ---------- */
    function onEvent(e) {
      const st = W.settings;
      if (W.onEv) { try { W.onEv(e); } catch (err) { /* 戰況面板錯誤不影響戰鬥 */ } }
      const A = QY.Audio;
      if (A) try {
        /* 25 對 25 只保留背景音樂與大招音效，避免五十人同時出聲太吵；組合技之後另配專屬音效 */
        switch (e.e) {
          case 'ult': A.sfx('ult'); break;
          case 'combo': A.sfx('combo'); break;
          case 'fx': if (e.u && (e.u.hero || e.u.boss) && (e.ult || Math.random() < 0.18)) A.skillSfx({ vfx: e.key || (e.sk && e.sk.vfx), el: e.el || (e.sk && e.sk.element) }, !!e.ult); break;
          case 'death': if (e.u.boss) A.sfx('bossDeath'); break;
          case 'end': A.sfx(e.win ? 'win' : 'lose'); break;
        }
      } catch (err) { /* 音效錯誤不影響戰鬥 */ }
      switch (e.e) {
        case 'hit': {
          const u = e.u, src = e.src;
          if (e.kind === 'basic' || e.kind === 'reflect') { if (src && (src.hero || src.boss) || e.crit || u.hero) FX.hit(u, e.crit, src && src.def && src.def.element); }
          const show = e.crit && src && (src.hero || src.boss || u.hero) || e.kind === 'skill' || e.kind === 'ult' || (src && (src.hero || src.boss)) || (u.hero && u.team === 0 && e.amt > u.maxHp * 0.08) || e.dot && src && src.hero;
          if (show) {
            const col = e.kind === 'ult' ? '#fff09a' : e.crit ? '#f0b42e' : e.kind === 'skill' ? '#d8a0ff' : e.dot ? (e.dot === 'poison' ? '#b4f02a' : e.dot === 'burn' ? '#ff9a3a' : '#f86a8a') : u.team === 0 ? '#f86a4a' : '#fffaf0';
            num(u, e.amt, col, e.kind === 'ult' ? 2.2 : e.crit ? 1.7 : e.kind === 'skill' ? 1.4 : 1);
          }
          if (e.crit && (src && src.hero)) { W.hitstop = Math.max(W.hitstop, 0.05); addShake(2); }
          break;
        }
        case 'heal': if (e.amt > 0 && (e.u.hero || e.amt > e.u.maxHp * 0.1)) num(e.u, '+' + e.amt, '#6ad09a', 1.1); if (Math.random() < 0.6) FX.heal(e.u); break;
        case 'shield': FX.shieldFx(e.u); break;
        case 'miss': num(e.u, 'MISS', '#b3aec6', 0.9); break;
        case 'text': num(e.u, e.s, e.c || '#fffaf0', e.big ? 1.5 : 1, { cn: 1, life: 1.1 }); break;
        case 'status': if (e.u.hero || e.u.boss || Math.random() < 0.15) num(e.u, QY.Battle.CC_NAME[e.k] || e.k, e.k === 'stun' || e.k === 'freeze' ? '#fff09a' : '#d8ccf0', 0.85, { cn: 1, life: 0.9, h: (e.u.hero ? 38 : 30) }); break;
        case 'melee': FX.slashAt(e.u, e.tg); break;
        case 'pimpact': FX.pimpact(e); break;
        case 'cast': FX.cast(e); if (!e.ult && e.u.hero) num(e.u, e.sk.name, e.u.team === 0 ? '#b8f4ff' : '#ffc8b8', 0.95, { cn: 1, life: 1.0, h: 44 }); break;
        case 'fx': { const f = FX.skill(e); if (e.ult && W.cine && W.cine.u === e.u) { W.cine.landAt = V.B.t + (e.delay || 0) + 0.05; W.cine.ix = e.tx; W.cine.iz = e.tz; }
          if (e.ult) FX.ultImpact(e); if (!e.ult && e.u.boss) num(e.u, e.sk.name, '#ffb08a', 1.1, { cn: 1, life: 1.2, h: 70 }); void f; break; }
        case 'ult': startCine(e.u, e.sk); break;
        case 'combo': W.combo = { t: 0, c: e.c, members: e.members, team: e.team }; W.cine = null; addShake(6); V.flash = 0.5; break;
        case 'phase': startCine(e.u, { name: e.name, vfx: null }, true); break;
        case 'kb': FX.dust(e.u); e.u.airT = 0; break;
        case 'death': FX.death(e.u); if (e.u.hero || e.u.boss) addShake(e.u.boss ? 8 : 2); if (e.u.boss) { W.hitstop = 0.25; V.flash = 0.6; } break;
        case 'summon': FX.skill({ key: 'summon_portal', u: e.u, x: e.u.x, z: e.u.z, tx: e.u.x, tz: e.u.z, radius: 20, hits: [], allies: [], el: 'arcane', delay: 0, small: 0 }); break;
        case 'revive': FX.skill({ key: 'holy_light', u: e.u, x: e.u.x, z: e.u.z, tx: e.u.x, tz: e.u.z, radius: 20, hits: [], allies: [e.u], el: 'holy', delay: 0 }); num(e.u, '復活！', '#fff09a', 1.4, { cn: 1, life: 1.3 }); break;
        case 'shake': addShake(e.a); break;
        case 'passive': if (e.u.hero && e.u.team === 0 && V.B && V.B.t > 1) num(e.u, e.name, '#c8f0d8', 0.8, { cn: 1, life: 1.0, h: 46 }); break;
        case 'poof': FX.poof(e.u); break;
        case 'end': W.ending = { t: 0, win: e.win }; break;
      }
    }
    function addShake(a) { if (!W.settings.shake) return; W.shakeA = Math.max(W.shakeA, a); W.shake = 0.25; }

    /* ---------- 大招特寫 ---------- */
    function startCine(u, sk, boss) {
      if (W.combo) return;
      const mode = W.settings.cine;
      const enemy = u.team === 1 && !u.boss;
      const label = { u, name: u.name, sk: sk.name, enemy, boss: !!boss, t: 0, el: (u.def && u.def.element) || (sk.vfx && (QY.IDX.vfx[sk.vfx] || {}).element) || 'physical' };
      if (mode === 'off') { num(u, sk.name, '#fff09a', 1.2, { cn: 1, life: 1.2, h: 50, force: 1 }); return; }
      if (mode === 'banner' || enemy || (W.cine && !W.cine.done) || (V.rt - W.lastCineEnd < 0.8 && !boss)) { W.banners.push(Object.assign(label, { life: enemy ? 0.75 : 0.95 })); return; }
      /* 同一英雄第 2 次以後：快速版（時間軸縮短） */
      W.seen = W.seen || new Set(); const again = W.seen.has(u) && !boss && !u.awake; W.seen.add(u);
      W.cine = Object.assign(label, { t: 0, landAt: null, landed: false, after: 0, done: false, f: (W.speed >= 4 ? 0.5 : W.speed >= 2 ? 0.8 : 1) * (again ? 0.65 : 1) });
      V.focus = u;
    }
    function cineTS() {
      const c = W.cine; if (!c) return 1;
      const f = c.f, t = c.t;
      if (t < 0.08 * f) return 0;
      if (t < 1.05 * f) return 0.035;
      if (c.boss) return t < 1.6 * f ? 0.25 : 1;
      if (!c.landed) return 0.45;
      if (c.after < 0.35 * f) return 0.3;
      return 1;
    }
    function updateCine(dtR) {
      const c = W.cine; if (!c) return;
      c.t += dtR; const f = c.f, t = c.t;
      if (!c.flashed && t >= 0.25 * f) { c.flashed = true; V.flash = 0.75; V.flashCol = '#fffaf0'; }
      if (c.landAt != null && !c.landed && V.B && V.B.t >= c.landAt) { c.landed = true; V.flash = Math.max(V.flash, 0.35); V.flashCol = V.flashCol || '#fffaf0'; addShake(c.u.awake ? 8 : 6); W.hitstop = 0.1; }
      if (c.landed || (c.boss && t > 1.6 * f)) c.after += dtR;
      const endT = c.boss ? 1.9 * f : null;
      if ((c.landed && c.after > 0.65 * f) || (endT && t > endT) || t > 4.5 || (!c.u.alive && t > 1.2)) { c.done = true; W.lastCineEnd = V.rt; W.cine = null; V.focus = null; }
    }
    /* ---------- 鏡頭 ---------- */
    function updateCam(dtR) {
      const cam = V.cam, c = W.cine;
      let tz = 1, tcx = cam.cx, fx = 240, fy = 150;
      const alive = V.units.filter(u => u.alive && !u.gone);
      if (alive.length) {
        /* 鏡頭：兼顧全體重心與兩端（讓 50 人的戰線盡量都在畫面內）；人少且集中時稍微推近 */
        let sx = 0, n = 0; alive.forEach(u => { const w = u.hero || u.boss ? 2 : 1; sx += u.x * w; n += w; });
        const xs = alive.map(u => u.x).sort((a, b) => a - b), mn = xs[Math.floor(xs.length * 0.1)], mx = xs[Math.min(xs.length - 1, Math.floor(xs.length * 0.9))];
        tcx = U.clamp(sx / n * 0.6 + (mn + mx) / 2 * 0.4, -95, 95);
        if (V.B && !V.B.over && V.B.t > 2.5) tz = U.clamp(380 / Math.max(1, mx - mn + 80), 1, 1.35);
      }
      if (W.intro > 0) { tz = 1 + 0.32 * U.easeIn(Math.min(1, W.intro / 1.2)); }
      if (c) {
        const t = c.t, f = c.f, u = c.u;
        /* 出招後鏡頭由施放者移向落點（兩者之間偏向落點），讓命中畫面完整入鏡 */
        let fxw = u.x, fzw = u.z;
        if (c.ix != null && t > 1.0 * f) { const k = U.clamp((t - 1.0 * f) / (0.25 * f), 0, 1) * 0.6; fxw = U.lerp(u.x, c.ix, k); fzw = U.lerp(u.z, c.iz, k); }
        const bx = fxw - cam.cx + 240, by = QY.Render.GY + fzw * QY.Render.ZK - 14;
        if (t < 0.33 * f) tz = U.lerp(1, 1.6, U.ease(t / (0.33 * f)));
        else if (t < 1.05 * f) tz = 1.6;
        else tz = c.landed && c.after > 0.3 * f ? U.lerp(1.25, 1, U.ease(Math.min(1, (c.after - 0.3 * f) / (0.35 * f)))) : 1.25;
        fx = bx; fy = by; cam.zoom = tz; cam.fx = U.lerp(cam.fx, fx, Math.min(1, dtR * 14)); cam.fy = U.lerp(cam.fy, fy, Math.min(1, dtR * 14));
      } else {
        if (V.sceneZoom) tz = V.sceneZoom;
        const sf = V.sceneFocus || [240, 150];
        cam.zoom = U.lerp(cam.zoom, tz, Math.min(1, dtR * 6)); cam.fx = U.lerp(cam.fx, sf[0], Math.min(1, dtR * 5)); cam.fy = U.lerp(cam.fy, sf[1], Math.min(1, dtR * 5));
        cam.cx = U.lerp(cam.cx, tcx, Math.min(1, dtR * 1.6));
      }
      const vw = BW / cam.zoom, vh = BH / cam.zoom;
      cam.vx = U.clamp(cam.fx - vw / 2, 0, BW - vw); cam.vy = U.clamp(cam.fy - vh * 0.58, 0, BH - vh);
      if (W.shake > 0) { W.shake -= dtR; const a = W.shakeA * (W.shake / 0.25); V.shakeX = Math.round((Math.random() - 0.5) * 2 * a) / 2; V.shakeY = Math.round((Math.random() - 0.5) * a) / 2; if (W.shake <= 0) W.shakeA = 0; } else { V.shakeX = 0; V.shakeY = 0; }
    }
    /* ---------- 覆蓋層：橫幅、速度線、黑邊 ---------- */
    function drawCombo(c, Wd, Hd) {
      const k = W.combo; if (!k) return;
      const t = k.t, a = t < 0.15 ? t / 0.15 : t > 2.1 ? Math.max(0, (2.6 - t) / 0.5) : 1, M = k.members, n = M.length, enemy = k.team === 1;
      c.save(); c.globalAlpha = a * 0.62; c.fillStyle = '#05030f'; c.fillRect(0, 0, Wd, Hd); c.globalAlpha = a;
      const bh = Hd * (enemy ? 0.26 : 0.34), by = Hd * 0.3, g = c.createLinearGradient(0, by, 0, by + bh);
      g.addColorStop(0, enemy ? 'rgba(120,20,30,.92)' : 'rgba(15,19,81,.92)'); g.addColorStop(1, enemy ? 'rgba(50,8,14,.92)' : 'rgba(7,10,42,.92)');
      c.fillStyle = g; c.fillRect(0, by, Wd, bh); c.fillStyle = '#947e32'; c.fillRect(0, by, Wd, Math.max(2, Hd * 0.006)); c.fillRect(0, by + bh - Math.max(2, Hd * 0.006), Wd, Math.max(2, Hd * 0.006));
      const ps = bh * 0.78, gap = ps * 1.06, x0 = Wd / 2 - (n - 1) * gap / 2;
      M.forEach((m, i) => {
        const p = U.clamp((t - i * 0.1) / 0.22, 0, 1), e = 1 - Math.pow(1 - p, 3), cx = x0 + i * gap + (1 - e) * (enemy ? Wd : -Wd), cy = by + bh / 2;
        const pc = QY.SPR.portrait(m.key, m.team);
        c.fillStyle = '#d6ccb1'; c.fillRect(cx - ps / 2 - 3, cy - ps / 2 - 3, ps + 6, ps + 6); c.fillStyle = '#0f1351'; c.fillRect(cx - ps / 2, cy - ps / 2, ps, ps);
        if (pc) { c.imageSmoothingEnabled = false; c.drawImage(pc, cx - ps / 2, cy - ps / 2, ps, ps); }
        c.font = `900 ${Math.round(Hd * 0.03)}px ${FONT}`; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = '#05030f'; c.strokeText(m.name, cx, cy + ps / 2 + Hd * 0.035); c.fillStyle = '#d6ccb1'; c.fillText(m.name, cx, cy + ps / 2 + Hd * 0.035);
      });
      const tp = U.clamp((t - 0.25) / 0.2, 0, 1), s = 1 + (1 - tp) * 0.6;
      c.globalAlpha = a * tp; c.textAlign = 'center';
      c.font = `900 ${Math.round(Hd * 0.045)}px ${FONT}`; c.lineWidth = 4; c.strokeStyle = '#05030f';
      const lab = (enemy ? '敵方' : '') + '組合技'; c.strokeText(lab, Wd / 2, by - Hd * 0.11); c.fillStyle = enemy ? '#ffb0a0' : '#947e32'; c.fillText(lab, Wd / 2, by - Hd * 0.11);
      c.save(); c.translate(Wd / 2, by - Hd * 0.03); c.scale(s, s); c.font = `900 ${Math.round(Hd * 0.085)}px ${FONT}`; c.lineWidth = Math.max(5, Hd * 0.014); c.strokeText(k.c.name, 0, 0);
      const g2 = c.createLinearGradient(0, -Hd * 0.08, 0, 0); g2.addColorStop(0, '#fff6d8'); g2.addColorStop(1, enemy ? '#f86a4a' : '#d6ccb1'); c.fillStyle = g2; c.fillText(k.c.name, 0, 0); c.restore();
      if (k.c.desc) { c.font = `700 ${Math.round(Hd * 0.03)}px ${FONT}`; c.fillStyle = '#b8b0d8'; c.fillText(k.c.desc, Wd / 2, by + bh + Hd * 0.06); }
      c.restore();
    }
    function overlay(c, V2) {
      const Wd = R.W, Hd = R.H, cn = W.cine;
      if (cn) {
        const f = cn.f, t = cn.t;
        const bar = Hd * 0.11 * (t < 0.2 * f ? t / (0.2 * f) : (cn.landed && cn.after > 0.3 * f) ? Math.max(0, 1 - (cn.after - 0.3 * f) / (0.3 * f)) : 1);
        const el = QY.ELEM[cn.el] || QY.ELEM.physical;
        if (t > 0.08 * f && t < 1.15 * f) {
          const k = U.clamp((t - 0.2 * f) / (0.25 * f), 0, 1), out = t > 0.95 * f ? U.clamp((t - 0.95 * f) / (0.2 * f), 0, 1) : 0;
          /* 速度線 */
          c.save(); c.globalAlpha = 0.5 * (1 - out); c.strokeStyle = el[1]; c.lineWidth = Math.max(1, R.S * 0.8);
          for (let i = 0; i < 26; i++) { const y = U.mod(i * 37.7 + t * 900 * (i % 3 + 1) * 0.3, Hd), L = Wd * (0.2 + U.hash(i) * 0.4), x = U.mod(U.hash(i * 3) * Wd - t * 2200 * (cn.enemy ? -1 : 1), Wd + L) - L; c.beginPath(); c.moveTo(x, y); c.lineTo(x + L, y - L * 0.21); c.stroke(); }
          c.restore();
          /* 斜帶橫幅 */
          const by = Hd * 0.6, bh = Hd * 0.2, slide = (1 - U.ease(k)) * Wd * (cn.enemy ? -1 : 1) + out * Wd * (cn.enemy ? 1 : -1);
          c.save(); c.translate(slide, 0); c.translate(Wd / 2, by); c.rotate(-0.21); c.translate(-Wd / 2, -by);
          const gr = c.createLinearGradient(0, 0, Wd, 0); const base = cn.enemy || cn.boss ? '#6e1a2c' : '#1c2252';
          gr.addColorStop(0, cn.enemy || cn.boss ? '#c8323a' : el[2]); gr.addColorStop(0.45, base); gr.addColorStop(1, '#0d0b18');
          c.globalAlpha = 0.92; c.fillStyle = gr; c.fillRect(-Wd * 0.2, by - bh / 2, Wd * 1.4, bh);
          c.globalAlpha = 1; c.fillStyle = '#f0b42e'; c.fillRect(-Wd * 0.2, by - bh / 2, Wd * 1.4, Math.max(2, R.S)); c.fillRect(-Wd * 0.2, by + bh / 2 - Math.max(2, R.S), Wd * 1.4, Math.max(2, R.S));
          /* 立繪（大招第 3 格） */
          const set = QY.SPR.unitSet(cn.u.key, cn.u.team), ua = set.anims.ultimate || set.anims.idle, fr = ua.frames[Math.min(2, ua.frames.length - 1)];
          const sc = Math.max(2, Math.floor((bh * 1.55) / fr.h));
          const px0 = cn.enemy ? Wd * 0.68 : Wd * 0.08, py0 = by + bh / 2 - fr.h * sc + bh * 0.05;
          c.imageSmoothingEnabled = false;
          const rim = R.tinted(fr, el[1]);
          c.save(); if (cn.enemy) { c.translate(px0 + fr.w * sc, 0); c.scale(-1, 1); c.translate(-px0, 0); }
          c.globalAlpha = 0.9; c.drawImage(rim, px0 - 2 * sc / 2, py0, fr.w * sc, fr.h * sc); c.drawImage(rim, px0 + 2 * sc / 2, py0, fr.w * sc, fr.h * sc); c.drawImage(rim, px0, py0 - sc, fr.w * sc, fr.h * sc);
          c.globalAlpha = 1; c.drawImage(fr.c, px0, py0, fr.w * sc, fr.h * sc); c.restore();
          /* 招式名 */
          const tx = cn.enemy ? Wd * 0.08 : Wd * 0.36;
          c.textAlign = 'left'; c.textBaseline = 'alphabetic';
          c.font = `900 ${Math.round(bh * 0.42)}px ${FONT}`; c.lineWidth = Math.max(3, bh * 0.07); c.strokeStyle = '#0d0b18'; c.strokeText(cn.sk, tx, by + bh * 0.12); c.fillStyle = '#fffaf0'; c.fillText(cn.sk, tx, by + bh * 0.12);
          c.font = `700 ${Math.round(bh * 0.17)}px ${FONT}`; c.lineWidth = Math.max(2, bh * 0.04); const sub = (cn.boss ? '頭目 ' : '') + cn.name + (cn.boss ? '・形態轉換' : '・大招'); c.strokeText(sub, tx + bh * 0.05, by - bh * 0.24); c.fillStyle = cn.enemy || cn.boss ? '#ffb08a' : '#fff09a'; c.fillText(sub, tx + bh * 0.05, by - bh * 0.24);
          if (cn.u.awake) { c.fillStyle = '#ff8f9a'; c.fillText('★覺醒', tx + bh * 2.6, by - bh * 0.24); }
          c.restore();
        }
        if (bar > 0) { c.fillStyle = '#0d0b18'; c.fillRect(0, 0, Wd, bar); c.fillRect(0, Hd - bar, Wd, bar); }
      }
      /* 小橫幅（排隊中 / 敵方 / 僅橫幅模式） */
      W.banners.forEach((b, i) => {
        const k = b.t / b.life, a = k < 0.15 ? k / 0.15 : k > 0.8 ? (1 - k) / 0.2 : 1, el = QY.ELEM[b.el] || QY.ELEM.physical;
        const h = Hd * 0.085, y = Hd * 0.14 + i * (h + 4), w = Wd * 0.46, x = b.enemy ? Wd - w - Wd * 0.02 + (1 - a) * w * 0.3 : Wd * 0.02 - (1 - a) * w * 0.3;
        c.save(); c.globalAlpha = a; const gr = c.createLinearGradient(x, 0, x + w, 0);
        if (b.enemy) { gr.addColorStop(0, 'rgba(13,11,24,0)'); gr.addColorStop(0.3, '#6e1a2c'); gr.addColorStop(1, '#c8323a'); } else { gr.addColorStop(0, el[2]); gr.addColorStop(0.7, '#1c2252'); gr.addColorStop(1, 'rgba(13,11,24,0)'); }
        c.fillStyle = gr; c.fillRect(x, y, w, h); c.fillStyle = '#f0b42e'; c.fillRect(x, y, w, Math.max(1, R.S * 0.6)); c.fillRect(x, y + h - Math.max(1, R.S * 0.6), w, Math.max(1, R.S * 0.6));
        const p = QY.SPR.portrait(b.u.key, b.u.team), ps = h / p.height; c.imageSmoothingEnabled = false;
        c.drawImage(p, b.enemy ? x + w - p.width * ps - 6 : x + 6, y, p.width * ps, h);
        c.font = `900 ${Math.round(h * 0.48)}px ${FONT}`; c.textAlign = b.enemy ? 'right' : 'left'; c.lineWidth = 3; c.strokeStyle = '#0d0b18';
        const tx = b.enemy ? x + w - p.width * ps - 14 : x + p.width * ps + 14, txt = b.name + '・' + b.sk;
        c.strokeText(txt, tx, y + h * 0.68); c.fillStyle = b.enemy ? '#ffd0c0' : '#fffaf0'; c.fillText(txt, tx, y + h * 0.68);
        c.restore();
      });
      /* 開場 */
      if (W.intro > 0) {
        const k = W.intro / 1.4, a = k > 0.75 ? 1 : k / 0.75;
        c.save(); c.globalAlpha = Math.min(1, a * 1.2); c.textAlign = 'center';
        c.font = `900 ${Math.round(Hd * 0.13)}px ${FONT}`; c.lineWidth = Math.max(4, Hd * 0.012); c.strokeStyle = '#0d0b18';
        const txt = W.introText || '25 對 25・開戰！'; c.strokeText(txt, Wd / 2, Hd * 0.42); const g2 = c.createLinearGradient(0, Hd * 0.32, 0, Hd * 0.43); g2.addColorStop(0, '#fff09a'); g2.addColorStop(1, '#f0b42e'); c.fillStyle = g2; c.fillText(txt, Wd / 2, Hd * 0.42);
        if (W.introSub) { c.font = `700 ${Math.round(Hd * 0.045)}px ${FONT}`; c.lineWidth = 3; c.strokeText(W.introSub, Wd / 2, Hd * 0.5); c.fillStyle = '#fffaf0'; c.fillText(W.introSub, Wd / 2, Hd * 0.5); }
        c.restore();
      }
      if (W.ending && W.ending.t < 2.2) {
        const k = W.ending.t, a = Math.min(1, k / 0.3);
        c.save(); c.globalAlpha = a; c.textAlign = 'center'; c.font = `900 ${Math.round(Hd * 0.15)}px ${FONT}`; c.lineWidth = Math.max(4, Hd * 0.014); c.strokeStyle = '#0d0b18';
        const txt = W.ending.win ? '勝 利' : (V.B && V.B.result && V.B.result.timeout ? '時間到' : '敗 北'); const s = 1 + Math.max(0, 0.3 - k) * 1.5;
        c.translate(Wd / 2, Hd * 0.42); c.scale(s, s); c.strokeText(txt, 0, 0); c.fillStyle = W.ending.win ? '#fff09a' : '#b3aec6'; c.fillText(txt, 0, 0); c.restore();
      }
      drawCombo(c, Wd, Hd);
    }
    V.overlay = overlay;
    V.underFocus = (c) => { /* 施放者身後的光芒 */ const cn = W.cine; if (!cn || !cn.u._dx) return; const el = QY.ELEM[cn.el] || QY.ELEM.physical; c.save(); c.globalCompositeOperation = 'lighter'; const r = R.H * 0.35, gx = cn.u._dx, gy = cn.u._dy - 14 * V.k; c.globalAlpha = 0.55; c.drawImage(R.glowTex(el[1]), gx - r, gy - r, r * 2, r * 2); c.globalAlpha = 0.25; for (let i = 0; i < 10; i++) { const a = V.rt * 0.8 + i / 10 * Math.PI * 2; c.fillStyle = el[0]; c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx + Math.cos(a) * R.W, gy + Math.sin(a) * R.W); c.lineTo(gx + Math.cos(a + 0.08) * R.W, gy + Math.sin(a + 0.08) * R.W); c.closePath(); c.fill(); } c.restore(); };

    /* ---------- 主迴圈 ---------- */
    let raf = 0, last = 0;
    function frame(now) {
      raf = requestAnimationFrame(frame);
      tickFrame(now);
    }
    /* 測試用：在背景分頁（rAF 被節流）時手動推進 n 幀 */
    W.advance = function (n, ms) { for (let i = 0; i < (n || 1); i++) { const now = performance.now(); last = now - (ms || 16.7); tickFrame(now); } };
    function tickFrame(now) {
      const dtR = U.clamp(last ? (now - last) / 1000 : 0.016, 0, 0.05); last = now;
      if (!canvas.isConnected) { stop(); return; }
      V.rt += dtR;
      updateCine(dtR);
      let ts = cineTS();
      if (W.combo) { W.combo.t += dtR; if (W.combo.t < 1.15) ts = Math.min(ts, 0.05); if (W.combo.t > 2.6) W.combo = null; }
      if (W.hitstop > 0) { W.hitstop -= dtR; ts = 0; }
      if (W.intro > 0) { W.intro -= dtR; ts = 0; }
      const B = V.B;
      let simAdv = 0;
      if (B && !W.paused) {
        W.acc += dtR * W.speed * ts;
        let n = 0;
        while (W.acc >= B.dt && n < 16) {
          if (!B.over) { QY.Battle.step(B); const evs = B.ev.splice(0); evs.forEach(onEvent); }
          else { B.t += B.dt; }
          W.acc -= B.dt; simAdv += B.dt; n++;
        }
        if (n >= 16) W.acc = 0;
        if (B.over) { if (W.ending) { W.ending.t += dtR; if (W.ending.t > 2.0 && !W.endFired) { W.endFired = true; W.onEnd && W.onEnd(B.result, B); } } }
      } else if (W.scene) { simAdv = dtR; W.scene(dtR); }
      V.simT = B ? B.t : V.rt;
      FX.update(simAdv);
      V.units.forEach(u => {
        u.animT = (u.animT || 0) + simAdv; if (u._anim !== u.anim) { u._anim = u.anim; u.animT = 0; }
        if (u.flashT > 0) u.flashT -= dtR;
        if (u.air > 0) { u.air -= simAdv; u.airT = 1 - u.air / 0.8; } else if (u.kb) { u.airT = (u.airT || 0) + simAdv / 0.3; } else u.airT = 0;
        if (u.dash || u.trailT > 0 || u.charging) { u.trailT = (u.trailT || 0) - simAdv; u.ghostAcc = (u.ghostAcc || 0) + simAdv; if (u.ghostAcc > 0.03 && u._f) { u.ghostAcc = 0; (u.ghosts = u.ghosts || []).push({ f: u._f, wx: u.x, a: 0.5, col: u.trailCol || (u.team === 0 ? '#46b8f0' : '#f86a4a') }); if (u.ghosts.length > 5) u.ghosts.shift(); } }
        if (u.ghosts) { u.ghosts.forEach(g => { g.a -= simAdv * 2.2; g.dx = g.wx - u.x; }); u.ghosts = u.ghosts.filter(g => g.a > 0); if (!u.ghosts.length) u.ghosts = null; }
        const full = u.ult && u.energy >= 100 && u.alive; u.rim = full && u.team === 0 ? 0.25 + 0.15 * Math.sin(V.rt * 8) : 0; u.rimCol = '#fff09a';
      });
      V.nums.forEach(n => n.t += dtR * Math.min(1.6, Math.max(0.6, W.speed * 0.6)));
      V.nums = V.nums.filter(n => n.t < n.life);
      W.banners.forEach(b => b.t += dtR); W.banners = W.banners.filter(b => b.t < b.life).slice(-3);
      V.flies.forEach(f => { f.x += f.vx * dtR; f.y += f.vy * dtR + Math.sin(V.rt + f.ph) * 0.1; if (f.y < 30 || f.y > 250) f.vy *= -1; });
      V.numA = W.cine && W.cine.t < 1.05 * W.cine.f ? 0.15 : 1;
      V.dim = U.lerp(V.dim, W.cine && W.cine.t > 0.04 ? 0.55 : 0, Math.min(1, dtR * 12));
      if (V.flash > 0) V.flash = Math.max(0, V.flash - dtR * 5);
      updateCam(dtR);
      /* 發光點（英雄 e 像素、投射物） */
      V.emit = [];
      if (V.quality !== 'low') {
        V.units.forEach(u => { if (!u.alive || !u._f || !u._f.em || V.emit.length > 30) return; const em = u._f.em, k = u._k || V.k; const ex = u._dx + (em.x - u._f.ax) * k * (u.face < 0 ? -1 : 1), ey = u._dy + (em.y - u._f.ay) * k; V.emit.push({ dx: ex, dy: ey, r: 5 + Math.min(6, em.n), col: em.col, a: 0.35 + (u.act && u.act.type !== 'attack' ? 0.4 : 0) }); });
        if (B) B.projs.slice(0, 20).forEach(p => { if (p.kind === 'orb' || p.kind === 'bullet') { const [dx, dy] = R.w2d(V, p.x, p.z, p.y); V.emit.push({ dx, dy, r: 6, col: (QY.ELEM[p.el] || QY.ELEM.arcane)[1], a: 0.6 }); } });
      }
      R.draw(V);
      W.onFrame && W.onFrame(V, W);
    }
    function start() { if (W.running) return; W.running = true; last = 0; raf = requestAnimationFrame(frame); }
    function stop() { W.running = false; cancelAnimationFrame(raf); }
    W.start = start; W.stop = stop;
    W.load = function (B, theme, intro) {
      V.B = B; V.units = B.units; V.theme = QY.THEMES.get(theme || B.theme); seedFlies(); V.nums = []; FX.list.length = 0; FX.parts.length = 0;
      W.cine = null; W.combo = null; W.seen = new Set(); W.banners = []; W.ending = null; W.endFired = false; W.acc = 0; W.intro = intro === false ? 0 : 1.4; W.introText = (intro && intro.text) || '25 對 25・開戰！'; W.introSub = intro && intro.sub;
      V.cam.cx = 0; V.cam.zoom = 1;
      start();
    };
    W.setSpeed = s => { W.speed = s; };
    W.setScene = function (units, theme, fn) { V.B = null; V.units = units; V.theme = QY.THEMES.get(theme); seedFlies(); W.scene = fn; W.intro = 0; start(); };
    W.manualUlt = function (u) { if (u && u.alive && u.energy >= 100) u.ultReq = true; };
    W.skip = function () { const B = V.B; if (!B) return; let n = 0; while (!B.over && n < 30 * 200) { QY.Battle.step(B); B.ev.length = 0; n++; } W.cine = null; V.focus = null; W.ending = { t: 1.5, win: B.result.win }; };
    return W;
  }
  QY.View = { create };
})();
