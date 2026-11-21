/* 群英戰記 — 技能特效：ART.vfx 五層播放（charge/cast/projectile/impact/residue），缺檔時程式繪製 */
(function () {
  'use strict';
  const QY = window.QY, U = QY.U, IDX = QY.IDX, ART = QY.ART;
  const STYLE = {
    hit_spark: 'spark', crit_spark: 'spark', slash_arc: 'slash', heavy_cleave: 'cleave', spin_slash: 'spin', iaido_flash: 'iaido', blade_flurry: 'flurry', punch_flurry: 'flurry', giant_fist: 'fist',
    dash_trail: 'trail', charge_dust: 'trail', shadow_step: 'trail', shockwave: 'nova', earth_upheaval: 'rocks', earth_wall: 'rocks', fire_burst: 'burst', flame_wave: 'wave', fire_tornado: 'tornado', meteor: 'meteor', boulder_crash: 'meteor',
    ice_lance: 'bolt', frost_nova: 'nova', lightning_chain: 'chain', lightning_storm: 'storm', tesla_coil: 'chain', wind_gust: 'wave', tornado: 'tornado', water_wave: 'wave', whirlpool: 'vortex',
    arrow_volley: 'volley', arrow_rain: 'rain', musket_volley: 'volley', cannon_barrage: 'rain', crossbow_bolt: 'bolt', ship_broadside: 'volley', ship_ram: 'trail', elephant_stampede: 'stampede', horse_archer_whirl: 'spin', spirit_wolf: 'stampede',
    holy_banner: 'aura', holy_light: 'pillar', sun_beam: 'pillar', shield_dome: 'dome', taunt_roar: 'nova', heal_aura: 'heal', heal_pulse: 'heal', lantern_glow: 'heal', regen_leaf: 'heal', buff_aura: 'aura', aura_powerup: 'aura',
    poison_cloud: 'cloud', serpent_strike: 'bolt', smoke_bomb: 'cloud', shadow_clone: 'portal', summon_portal: 'portal', troop_summon: 'portal', gold_rain: 'rain', radiance: 'screen', mirror_beam: 'beam', gear_construct: 'circle', robot_drop: 'meteor', energy_beam: 'beam', star_burst: 'burst', starfall: 'rain', sound_wave: 'wave', music_notes: 'notes', time_warp: 'circle', gravity_well: 'vortex', ink_bagua: 'circle', rune_circle: 'circle', talisman: 'bolt', paper_cranes: 'notes', petal_storm: 'notes', rainbow_arc: 'beam', anchor_hook: 'bolt', breath_attack: 'beam', void_rift: 'screen', death_poof: 'poof'
  };
  const KIND_STYLE = { hit: 'spark', melee: 'slash', dash: 'trail', area: 'burst', line: 'wave', projectile: 'bolt', chain: 'chain', buff: 'aura', heal: 'heal', summon: 'portal', screen: 'screen', ui: 'spark' };
  const DUR = { spark: 0.25, slash: 0.32, cleave: 0.42, spin: 0.55, iaido: 0.55, flurry: 0.5, fist: 0.5, trail: 0.5, nova: 0.6, rocks: 0.9, burst: 0.6, wave: 0.75, tornado: 1.1, meteor: 0.55, bolt: 0.35, chain: 0.4, storm: 1.0, vortex: 1.3, volley: 0.55, rain: 0.9, stampede: 0.9, aura: 0.9, pillar: 0.9, dome: 1.5, heal: 0.9, cloud: 1.5, portal: 1.0, screen: 1.3, beam: 0.6, circle: 1.3, notes: 1.0, poof: 0.5 };
  const SHAPE = { music_notes: 'note', paper_cranes: 'crane', petal_storm: 'petal', gold_rain: 'coin', starfall: 'star', cannon_barrage: 'ball', arrow_rain: 'arrow', regen_leaf: 'leaf', lantern_glow: 'lamp', talisman: 'paper', anchor_hook: 'anchor', serpent_strike: 'fang', ice_lance: 'shard', crossbow_bolt: 'arrow', robot_drop: 'robot', boulder_crash: 'rock', meteor: 'fireball' };

  function palFor(key, tint, el) {
    const v = IDX.vfx[key]; let p = v && v.palette ? v.palette.slice() : (QY.ELEM[el] || QY.ELEM.physical).slice();
    if (tint && QY.TINT[tint]) { const t = QY.TINT[tint]; p = [U.mix(p[0], '#fffaf0', 0.3), U.mix(t, '#fffaf0', 0.25), t]; }
    return p;
  }
  function create(V, R) {
    const S = { list: [], parts: [], decals: [] };
    const w2b = (x, z, h) => R.w2b(V, x, z, h);
    /* ---------- 粒子 ---------- */
    function part(x, z, h, o) {
      if (S.parts.length > 340) S.parts.splice(0, 20);
      S.parts.push(Object.assign({ x, z, h, vx: 0, vz: 0, vh: 0, g: 0, life: 0.6, t: 0, col: '#fffaf0', sz: 1, drag: 0.9 }, o));
    }
    function burstParts(x, z, h, n, cols, sp, o) { for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = (sp || 60) * (0.35 + Math.random() * 0.65); part(x, z, h, Object.assign({ vx: Math.cos(a) * v, vz: Math.sin(a) * v * 0.4, vh: 20 + Math.random() * (sp || 60) * 0.8, g: 160, life: 0.35 + Math.random() * 0.4, col: cols[i % cols.length], sz: Math.random() < 0.3 ? 2 : 1 }, o || {})); } }
    S.part = part; S.burst = burstParts;
    V.spark = (x, z, h, col) => part(x + (Math.random() - 0.5) * 6, z, h, { vh: 25, life: 0.4, col, g: -10 });
    /* ---------- ART 特效 ---------- */
    const artCache = {};
    function artLayer(key, layer, tint) {
      const ck = key + '|' + layer + '|' + (tint || ''); if (artCache[ck] !== undefined) return artCache[ck];
      const d = ART.vfx && ART.vfx[key]; let out = null;
      try {
        const L = d && d.layers && d.layers[layer];
        if (L) {
          const fr = QY.SPR.normFrames(L.frames || L.rows || L);
          if (fr) {
            const pal = QY.SPR.teamPal(L.pal || d.pal || {}, null), ol = L.outline !== undefined ? L.outline : (d.outline !== undefined ? d.outline : false);
            const frames = fr.map(rows => { const b = QY.SPR.build(rows, pal, ol); return tint && QY.TINT[tint] ? Object.assign({}, b, { c: R.tinted(b, QY.TINT[tint]) }) : b; });
            out = { frames, ms: L.ms || d.ms || 70, loop: !!L.loop };
          }
        }
      } catch (e) { console.warn('[art] vfx', key, e); }
      return (artCache[ck] = out);
    }
    function artFrame(L, t, loop) { const ms = Array.isArray(L.ms) ? L.ms : L.frames.map(() => L.ms); const tot = ms.reduce((a, b) => a + b, 0) / 1000; let tt = loop ? t % tot : t; if (tt >= tot) return null; let i = 0; while (i < ms.length - 1 && tt >= ms[i] / 1000) { tt -= ms[i] / 1000; i++; } return L.frames[i]; }
    function artDur(L) { const ms = Array.isArray(L.ms) ? L.ms : L.frames.map(() => L.ms); return ms.reduce((a, b) => a + b, 0) / 1000; }

    /* ---------- 生成 ---------- */
    S.cast = function (ev) {
      const u = ev.u, big = ev.ult, pal = palFor(ev.sk && ev.sk.vfx, ev.sk && ev.sk.tint, (u.def && u.def.element) || 'physical');
      const L = ev.sk && artLayer(ev.sk.vfx, 'charge', ev.sk.tint);
      S.list.push({ type: 'charge', style: 'charge', delay: 0, targets: [], u, t: 0, dur: Math.max(0.3, ev.dur || 0.4), pal, big, art: L, x: u.x, z: u.z });
      for (let i = 0; i < (big ? 18 : 8); i++) { const a = Math.random() * Math.PI * 2, r = (big ? 34 : 20) * (0.6 + Math.random() * 0.4); part(u.x + Math.cos(a) * r, u.z + Math.sin(a) * r * 0.6, 4 + Math.random() * 14, { vx: -Math.cos(a) * r * 2.2, vz: -Math.sin(a) * r * 1.3, vh: 6, life: 0.42, col: pal[i % 2], drag: 1, sz: big && i % 3 === 0 ? 2 : 1 }); }
    };
    S.skill = function (ev) {
      const key = ev.key, v = IDX.vfx[key] || {}, style = STYLE[key] || KIND_STYLE[v.kind] || 'burst';
      const pal = palFor(key, ev.tint, ev.el), big = ev.ult ? (ev.scale === 'huge' ? 2 : 1.5) : (ev.scale === 'huge' ? 1.5 : 1);
      const tg = ev.tg || ev.u;
      const f = { style, key, t: 0, delay: ev.delay || 0, dur: (DUR[style] || 0.6) * (ev.ult ? 1.3 : 1), pal, big, x: ev.x, z: ev.z, tx: ev.tx, tz: ev.tz, path: ev.path, r: Math.max(16, (ev.radius || 40)) * (ev.ult ? 1.15 : 1),
        targets: (ev.hits || []).map(h => ({ x: h.x, z: h.z })), allies: (ev.allies || []).map(a => ({ x: a.x, z: a.z, u: a })), u: ev.u, ult: ev.ult, seed: Math.random() * 1000, small: ev.small, shape: SHAPE[key] };
      if (!f.targets.length && tg && tg.team !== ev.u.team) f.targets = [{ x: tg.x, z: tg.z }];
      const A = { cast: artLayer(key, 'cast', ev.tint), proj: artLayer(key, 'projectile', ev.tint), impact: artLayer(key, 'impact', ev.tint), residue: artLayer(key, 'residue', ev.tint) };
      if (A.cast || A.proj || A.impact || A.residue) { f.art = A; const d = ART.vfx[key] || {}; f.artScale = (d.size && typeof d.size === 'number' && d.size > 0 && d.size < 4 ? d.size : 1) * (ev.ult && A.impact && A.impact.frames[0].w < 60 ? 2 : 1); f.anchor = d.anchor; }
      S.list.push(f);
      if (f.style === 'trail' && ev.u) { ev.u.trailT = 0.35; ev.u.trailCol = pal[2]; }
      return f;
    };
    /* 大招通用落點演出：地面衝擊波、光柱、爆散粒子（疊加在各技能特效之上） */
    S.ultImpact = function (ev) {
      const pal = palFor(ev.key, ev.tint, ev.el);
      S.list.push({ style: 'ultring', t: 0, delay: ev.delay || 0, dur: 0.8, pal, big: ev.scale === 'huge' ? 1.35 : 1, x: ev.x, z: ev.z, tx: ev.tx, tz: ev.tz, r: U.clamp((ev.radius || 40) * 1.3, 46, 130), targets: [], allies: [], u: ev.u, seed: Math.random() * 1000, ult: false });
    };
    S.hit = function (u, crit, el, src) {
      const pal = (QY.ELEM[el] || QY.ELEM.physical);
      const h = 8 + Math.random() * 6;
      S.list.push({ style: 'spark', t: 0, delay: 0, dur: crit ? 0.3 : 0.2, pal: crit ? ['#fffaf0', '#ffd23a', '#f86a4a'] : pal, big: crit ? 1.4 : 0.8, x: u.x, z: u.z, tx: u.x + (Math.random() - 0.5) * 4, tz: u.z, targets: [{ x: u.x + (Math.random() - 0.5) * 4, z: u.z, h }], small: !crit });
      if (crit) burstParts(u.x, u.z, h, 6, ['#fffaf0', '#ffd23a'], 70);
    };
    S.slashAt = function (src, tg) {
      const pal = QY.ELEM[(src.def && src.def.element) || 'physical'] || QY.ELEM.physical;
      S.list.push({ style: 'slash', t: 0, delay: 0, dur: 0.22, pal, big: src.hero ? 0.9 : 0.6, x: src.x, z: src.z, tx: tg.x, tz: tg.z, targets: [{ x: tg.x, z: tg.z }], small: 1, face: src.face });
    };
    S.poof = function (u) { burstParts(u.x, u.z, 6, 10, ['#e8e4f0', '#b3aec6', '#827c9c'], 40, { g: -20, life: 0.6 }); };
    S.heal = function (u) { for (let i = 0; i < 5; i++) part(u.x + (Math.random() - 0.5) * 12, u.z, 4 + Math.random() * 12, { vh: 18 + Math.random() * 10, life: 0.8, col: i % 2 ? '#6ad09a' : '#b4f02a', shape: 'plus', drag: 1 }); };
    S.shieldFx = function (u) { S.list.push({ style: 'dome', t: 0, delay: 0, dur: 0.6, pal: ['#fffaf0', '#b8f4ff', '#46b8f0'], big: 0.5, x: u.x, z: u.z, tx: u.x, tz: u.z, targets: [], allies: [{ x: u.x, z: u.z, u }], r: 14, small: 1 }); };
    S.dust = function (u) { burstParts(u.x, u.z, 1, 5, ['#a08868', '#c8a070'], 30, { g: 40, life: 0.5 }); };
    S.pimpact = function (ev) { const pal = ev.kind === 'arrow' ? ['#fffaf0', '#e8e4f0', '#b3aec6'] : QY.ELEM[ev.el] || QY.ELEM.physical; S.list.push({ style: 'spark', t: 0, delay: 0, dur: 0.18, pal, big: ev.kind === 'rock' ? 1.4 : 0.6, x: ev.x, z: ev.z, tx: ev.x, tz: ev.z, targets: [{ x: ev.x, z: ev.z, h: ev.kind === 'rock' ? 2 : 9 }], small: 1 }); if (ev.kind === 'rock') burstParts(ev.x, ev.z, 2, 8, ['#a08868', '#6a5240'], 50); };
    S.death = function (u) { burstParts(u.x, u.z, 10, u.hero ? 14 : 6, u.team === 0 ? ['#b8f4ff', '#46b8f0', '#fffaf0'] : ['#ffb08a', '#f86a4a', '#fffaf0'], 45, { g: -30, life: 0.7 }); };

    /* ---------- 更新 ---------- */
    S.update = function (dt) {
      if (S.list.length > 180) S.list.splice(0, S.list.length - 180);
      for (let i = S.list.length - 1; i >= 0; i--) {
        const f = S.list[i], prevT = f.t; f.t += dt;
        const lt = f.t - f.delay;
        if (!f.impacted && lt >= 0 && f.style !== 'charge') { f.impacted = true; impact(f); }
        if (lt > f.dur + (f.art && f.art.residue ? 0.9 : 0)) S.list.splice(i, 1);
        void prevT;
      }
      for (let i = S.parts.length - 1; i >= 0; i--) {
        const p = S.parts[i]; p.t += dt; if (p.t >= p.life) { S.parts.splice(i, 1); continue; }
        p.x += p.vx * dt; p.z += p.vz * dt; p.h += p.vh * dt; p.vh -= p.g * dt; const dr = Math.pow(p.drag, dt * 30); p.vx *= dr; p.vz *= dr;
        if (p.h < 0) { p.h = 0; p.vh *= -0.3; p.vx *= 0.6; }
      }
      for (let i = S.decals.length - 1; i >= 0; i--) { const d = S.decals[i]; d.t += dt; if (d.t > d.life) S.decals.splice(i, 1); }
    };
    function impact(f) {
      const P = f.pal, n = f.small ? 0 : Math.round(10 * f.big);
      const at = f.targets.length ? f.targets : [{ x: f.tx, z: f.tz }];
      switch (f.style) {
        case 'ultring':
          burstParts(f.tx, f.tz, 6, Math.round(34 * f.big), P, 150 * f.big);
          for (let i = 0; i < 14; i++) part(f.tx + (Math.random() - 0.5) * f.r, f.tz + (Math.random() - 0.5) * f.r * 0.5, 2, { vh: 50 + Math.random() * 70, g: -20, life: 0.9 + Math.random() * 0.5, col: P[i % 2], sz: 2, drag: 0.96 });
          S.decals.push({ type: 'scorch', x: f.tx, z: f.tz, r: f.r * 0.6, t: 0, life: 2.2, col: '#2b2640' });
          break;
        case 'burst': case 'meteor': case 'nova': case 'fist': case 'rocks':
          burstParts(f.tx, f.tz, 4, n * 2, P, 90 * f.big); S.decals.push({ type: f.style === 'rocks' ? 'crack' : 'scorch', x: f.tx, z: f.tz, r: f.r * 0.8, t: 0, life: 1.4, col: f.style === 'nova' ? P[2] : '#2b2640' }); break;
        case 'storm': case 'rain': at.forEach((p, i) => { if (i < 10) burstParts(p.x, p.z, 2, 3, P, 50); }); break;
        case 'wave': case 'beam': case 'volley': case 'stampede': case 'trail': at.forEach((p, i) => { if (i < 10) burstParts(p.x, p.z, 8, 3, P, 60); }); break;
        case 'heal': case 'aura': (f.allies || []).slice(0, 25).forEach(a => { for (let i = 0; i < 3; i++) part(a.x + (Math.random() - 0.5) * 12, a.z, 2 + Math.random() * 10, { vh: 22 + Math.random() * 14, life: 0.8, col: P[i % 3], shape: f.style === 'heal' ? 'plus' : 'dot', drag: 1 }); }); break;
        case 'portal': burstParts(f.x, f.z, 4, n * 2, P, 50, { g: -40 }); break;
        case 'screen': for (let i = 0; i < 50 * f.big; i++) part(f.tx + (Math.random() - 0.5) * 520, (Math.random() - 0.5) * 120, 60 + Math.random() * 60, { vh: -60 - Math.random() * 40, vx: -20, g: 0, life: 0.9, col: P[i % 3], sz: i % 4 ? 1 : 2, drag: 1 }); break;
        default: if (!f.small) at.forEach((p, i) => { if (i < 8) burstParts(p.x, p.z, 8, 4, P, 60); });
      }
      if (f.ult) at.slice(0, 12).forEach(p => burstParts(p.x, p.z, 6, 4, P, 110));
      const ad = ART.vfx && ART.vfx[f.key]; if (ad && S.onArtImpact && !f.small) S.onArtImpact(ad, f);
    }

    /* ---------- 繪圖基本 ---------- */
    const px = (g, x, y, c, s) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), s || 1, s || 1); };
    function ringE(g, cx, cy, rx, ry, c, th) { g.fillStyle = c; const n = Math.max(16, Math.round(rx * 1.6)); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; g.fillRect(Math.round(cx + Math.cos(a) * rx), Math.round(cy + Math.sin(a) * ry), th || 1, th || 1); } }
    function discE(g, cx, cy, rx, ry, c) { g.fillStyle = c; for (let j = -Math.ceil(ry); j <= ry; j++) { const w = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (j * j) / (ry * ry)))); g.fillRect(Math.round(cx - w), Math.round(cy + j), w * 2 + 1, 1); } }
    function line(g, x0, y0, x1, y1, c, w) { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0))); g.fillStyle = c; for (let i = 0; i <= n; i++) { const k = i / n; g.fillRect(Math.round(x0 + (x1 - x0) * k - (w || 1) / 2), Math.round(y0 + (y1 - y0) * k - (w || 1) / 2), w || 1, w || 1); } }
    function star(g, cx, cy, r, P, rays) { const n = rays || 4; for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * Math.PI * 2 + (n === 4 ? 0 : 0.3), L = i % 2 ? r * 0.55 : r; for (let k = 0; k <= L; k++) px(g, cx + Math.cos(a) * k, cy + Math.sin(a) * k * 0.8, k < L * 0.4 ? P[0] : k < L * 0.75 ? P[1] : P[2]); } discE(g, cx, cy, Math.max(1, r * 0.3), Math.max(1, r * 0.25), P[0]); }
    function bolt(g, x0, y0, x1, y1, P, seed) { let x = x0, y = y0; const n = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / 7)); for (let i = 1; i <= n; i++) { const k = i / n, nx = x0 + (x1 - x0) * k + (i < n ? (U.hash(seed + i * 13.1 + Math.floor(V.rt * 20)) - 0.5) * 10 : 0), ny = y0 + (y1 - y0) * k + (i < n ? (U.hash(seed + i * 7.7 + Math.floor(V.rt * 20)) - 0.5) * 8 : 0); line(g, x, y, nx, ny, P[2], 3); line(g, x, y, nx, ny, P[1], 2); line(g, x, y, nx, ny, P[0], 1); x = nx; y = ny; } }
    function crescent(g, cx, cy, r, a0, a1, P, th) { const n = Math.round(r * 2.5); for (let i = 0; i <= n; i++) { const k = i / n, a = a0 + (a1 - a0) * k, w = Math.sin(k * Math.PI) * (th || 3); for (let j = 0; j < w; j++) px(g, cx + Math.cos(a) * (r - j), cy + Math.sin(a) * (r - j) * 0.55, j < 1 ? P[0] : j < w * 0.6 ? P[1] : P[2]); } }
    function shapeAt(g, sh, x, y, P, s) {
      switch (sh) {
        case 'note': px(g, x, y, P[0]); px(g, x, y - 1, P[1]); px(g, x, y - 2, P[1]); px(g, x + 1, y - 3, P[1]); px(g, x - 1, y + 1, P[1], 2); break;
        case 'crane': px(g, x - 2, y, P[0]); px(g, x - 1, y - 1, P[0]); px(g, x, y, P[0]); px(g, x + 1, y - 1, P[0]); px(g, x + 2, y, P[0]); px(g, x, y + 1, P[2]); break;
        case 'petal': px(g, x, y, P[0], 2); px(g, x + 1, y + 1, P[1]); break;
        case 'coin': px(g, x - 1, y - 1, '#fff09a', 2); px(g, x, y, '#f0b42e', 2); break;
        case 'star': px(g, x, y - 1, P[0]); px(g, x - 1, y, P[0]); px(g, x + 1, y, P[0]); px(g, x, y + 1, P[0]); px(g, x, y, '#fffaf0'); break;
        case 'leaf': px(g, x, y, '#5aa040', 2); px(g, x + 1, y - 1, '#8ae860'); break;
        case 'paper': px(g, x - 1, y - 2, '#fffaf0', 3); px(g, x - 1, y + 1, '#fffaf0', 3); px(g, x, y - 1, '#c8323a'); break;
        default: px(g, x, y, P[0], s || 2);
      }
    }
    /* ---------- 地面紋（畫在背景緩衝，在單位之下） ---------- */
    S.drawGround = function (g, V2) {
      for (const d of S.decals) {
        const [bx, by] = w2b(d.x, d.z); const a = 1 - d.t / d.life; g.globalAlpha = Math.floor(a * 4) / 4 * 0.5; if (g.globalAlpha <= 0) continue;
        if (d.type === 'crack') { for (let i = 0; i < 6; i++) { const an = i / 6 * Math.PI * 2 + d.x; line(g, bx, by, bx + Math.cos(an) * d.r, by + Math.sin(an) * d.r * 0.35, '#2b2640', 1); } }
        else discE(g, bx, by, d.r, d.r * 0.33, d.col);
      }
      g.globalAlpha = 1;
      for (const f of S.list) {
        const lt = f.t - (f.delay || 0);
        if (f.style === 'charge') {
          const u = f.u, [bx, by] = w2b(u.x, u.z), k = Math.min(1, f.t / f.dur), r = (f.big ? 22 : 13) * (0.4 + 0.6 * U.ease(k)), P = f.pal;
          if (f.art) { const fr = artFrame(f.art, f.t, true); if (fr) g.drawImage(fr.c, Math.round(bx - fr.w / 2), Math.round(by - fr.h / 2)); continue; }
          ringE(g, bx, by, r, r * 0.33, P[1], 1); ringE(g, bx, by, r * 0.7, r * 0.23, P[2], 1);
          for (let i = 0; i < (f.big ? 8 : 4); i++) { const a = V.rt * 2 + i / (f.big ? 8 : 4) * Math.PI * 2; px(g, bx + Math.cos(a) * r, by + Math.sin(a) * r * 0.33, P[0], 2); }
        } else if (f.style === 'ultring' && lt >= 0) {
          const [bx, by] = w2b(f.tx, f.tz), k = U.clamp(lt / f.dur, 0, 1), P = f.pal;
          for (let w = 0; w < 3; w++) {
            const kk = U.clamp(k * 1.6 - w * 0.22, 0, 1); if (kk <= 0 || kk >= 1) continue;
            const r = f.r * f.big * U.ease(kk); g.globalAlpha = Math.floor((1 - kk) * 4) / 4;
            ringE(g, bx, by, r, r * 0.33, w === 0 ? '#fffaf0' : P[w], w === 0 ? 2 : 1); ringE(g, bx, by, r * 0.94, r * 0.31, P[1], 1);
          }
          g.globalAlpha = 1;
        } else if ((f.style === 'circle' || f.style === 'vortex') && lt > -0.3) {
          const [bx, by] = w2b(f.tx, f.tz), k = U.clamp((lt + 0.3) / 0.4, 0, 1), fade = lt > f.dur - 0.3 ? Math.max(0, (f.dur - lt) / 0.3) : 1, r = f.r * f.big * 0.9 * U.ease(k), P = f.pal;
          g.globalAlpha = fade; const rot = V.simT * (f.style === 'vortex' ? 4 : 1.2);
          ringE(g, bx, by, r, r * 0.34, P[1], 1); ringE(g, bx, by, r * 0.8, r * 0.27, P[2], 1); ringE(g, bx, by, r * 0.45, r * 0.15, P[0], 1);
          const nn = f.style === 'vortex' ? 3 : 8;
          for (let i = 0; i < nn; i++) { const a = rot + i / nn * Math.PI * 2; if (f.style === 'vortex') { for (let s = 0; s < 18; s++) { const aa = a + s * 0.25, rr = r * (1 - s / 18); px(g, bx + Math.cos(aa) * rr, by + Math.sin(aa) * rr * 0.34, s < 6 ? P[2] : s < 12 ? P[1] : P[0]); } } else { const x1 = bx + Math.cos(a) * r * 0.8, y1 = by + Math.sin(a) * r * 0.27; px(g, x1 - 1, y1, P[0], 3); line(g, bx + Math.cos(a) * r * 0.45, by + Math.sin(a) * r * 0.15, x1, y1, P[2]); } }
          g.globalAlpha = 1;
        } else if ((f.style === 'burst' || f.style === 'nova' || f.style === 'meteor' || f.style === 'heal' || f.style === 'aura' || f.style === 'portal' || f.style === 'cloud') && lt >= 0) {
          const [bx, by] = w2b(f.style === 'aura' || f.style === 'heal' ? f.x : f.tx, f.style === 'aura' || f.style === 'heal' ? f.z : f.tz), k = U.clamp(lt / f.dur, 0, 1), r = f.r * f.big * (f.style === 'nova' ? U.ease(k) * 1.2 : 0.5 + 0.5 * U.ease(k));
          if (f.small) continue;
          g.globalAlpha = Math.floor((1 - k) * 4) / 4; ringE(g, bx, by, r, r * 0.33, f.pal[1], f.style === 'nova' ? 2 : 1); if (f.style === 'portal') { discE(g, bx, by, r * 0.6, r * 0.2, '#2a1848'); ringE(g, bx, by, r * 0.6, r * 0.2, f.pal[0], 1); } g.globalAlpha = 1;
        }
      }
    };
    /* ---------- 特效層 ---------- */
    S.draw = function (g, V2) {
      /* 投射物 */
      const B = V.B;
      if (B && B.projs) for (const p of B.projs) {
        if (p.t < 0) continue;
        const prog = 1 - Math.min(1, Math.hypot(p.tx - p.x, p.tz - p.z) / p.d0), arc = p.kind === 'rock' ? 40 : p.kind === 'arrow' ? 14 : 3;
        const h = p.y + Math.sin(prog * Math.PI) * arc - prog * (p.y - 8);
        const [bx, by] = w2b(p.x, p.z, h), dir = Math.sign(p.tx - p.x) || 1, slope = Math.cos(prog * Math.PI) * arc / Math.max(30, p.d0) * 3;
        if (p.kind === 'arrow') { line(g, bx - dir * 5, by + slope * 5, bx, by, '#c8b8a0'); px(g, bx, by, '#fffaf0'); px(g, bx - dir * 5, by + slope * 5 - 1, '#f86a4a'); }
        else if (p.kind === 'bullet') { line(g, bx - dir * 6, by, bx, by, '#fff09a'); px(g, bx, by, '#fffaf0', 2); }
        else if (p.kind === 'rock') { discE(g, bx, by, 2.5, 2.5, '#6a5240'); px(g, bx - 1, by - 1, '#a08868', 2); }
        else { const P = QY.ELEM[p.el] || QY.ELEM.arcane; line(g, bx - dir * 6, by, bx, by, P[2], 2); px(g, bx - 1, by - 1, P[1], 3); px(g, bx, by, P[0]); }
      }
      /* 技能 */
      for (const f of S.list) { if (f.style === 'charge') { if (!f.art) { const u = f.u, [bx, by] = w2b(u.x, u.z, 12), k = Math.min(1, f.t / f.dur); if (f.big) { for (let i = 0; i < 2; i++) line(g, bx, by - 30 * k, bx, by + 6, f.pal[i], 1); } } continue; } drawFx(g, f); }
      /* 粒子 */
      for (const p of S.parts) {
        const [bx, by] = w2b(p.x, p.z, p.h), k = p.t / p.life; if (k > 0.75 && (Math.floor(bx) + Math.floor(by)) % 2 && k > 0.88) continue;
        if (p.shape === 'plus') { px(g, bx, by - 1, p.col); px(g, bx - 1, by, p.col); px(g, bx + 1, by, p.col); px(g, bx, by + 1, p.col); px(g, bx, by, '#fffaf0'); }
        else if (p.shape) shapeAt(g, p.shape, bx, by, [p.col, p.col, p.col]);
        else px(g, bx, by, p.col, p.sz || 1);
      }
    };
    function drawArt(g, f, lt) {
      const A = f.art, sc = f.artScale || 1;
      const put = (fr, x, y, flip) => { if (!fr) return; const w = fr.w * sc, h = fr.h * sc; if (flip) { g.save(); g.translate(Math.round(x), 0); g.scale(-1, 1); g.drawImage(fr.c, Math.round(-w / 2), Math.round(y - h / 2), w, h); g.restore(); } else g.drawImage(fr.c, Math.round(x - w / 2), Math.round(y - h / 2), w, h); };
      const flip = f.tx < f.x;
      if (A.cast) { const fr = artFrame(A.cast, f.t, false); if (fr) { const [bx, by] = w2b(f.x, f.z, 12); put(fr, bx, by, flip); } }
      if (A.proj && lt < 0) { const k = U.clamp(f.t / Math.max(0.05, f.delay), 0, 1), x = U.lerp(f.x, f.tx, k), z = U.lerp(f.z, f.tz, k), h = 12 + Math.sin(k * Math.PI) * 10; const fr = artFrame(A.proj, f.t, true); const [bx, by] = w2b(x, z, h); put(fr, bx, by, flip); }
      if (lt >= 0) {
        const pts = f.targets.length && !(f.anchor === 'center' || f.style === 'burst' || f.style === 'meteor' || f.style === 'circle' || f.style === 'screen') ? f.targets.slice(0, 8) : [{ x: f.tx, z: f.tz }];
        if (A.impact) { const fr = artFrame(A.impact, lt, false); if (fr) pts.forEach(p => { const [bx, by] = w2b(p.x, p.z, f.anchor === 'ground' ? fr.h * sc / 2 - 2 : 12); put(fr, bx, by, flip); }); }
        if (A.residue) { const d0 = A.impact ? artDur(A.impact) : 0; if (lt >= d0) { const rt = lt - d0, fr = artFrame(A.residue, rt, true); g.globalAlpha = rt > 0.6 ? Math.max(0, Math.floor((1 - (rt - 0.6) / 0.5) * 4) / 4) : 1; if (fr) pts.forEach(p => { const [bx, by] = w2b(p.x, p.z, 2); put(fr, bx, by, flip); }); g.globalAlpha = 1; } }
      }
    }
    function drawFx(g, f) {
      const lt = f.t - f.delay;
      if (f.art) { drawArt(g, f, lt); if (!(f.ult)) return; }
      const P = f.pal, big = f.big, k = U.clamp(lt / f.dur, 0, 1);
      const [sx, sy] = w2b(f.x, f.z, 12), [tx, ty] = w2b(f.tx, f.tz, 10);
      const pre = lt < 0;
      switch (f.style) {
        case 'spark': if (pre) return; f.targets.forEach(p => { const [bx, by] = w2b(p.x, p.z, p.h || 10); const r = (f.small ? 4 : 7) * big * (k < 0.4 ? k / 0.4 : 1 - (k - 0.4) / 0.6 * 0.5); star(g, bx, by, r, k < 0.3 ? ['#fffaf0', P[0], P[1]] : P, 4); }); break;
        case 'slash': if (pre) return; f.targets.slice(0, 6).forEach((p, i) => { const [bx, by] = w2b(p.x, p.z, 10); const d = (f.face || (p.x >= f.x ? 1 : -1)); const a0 = d > 0 ? -2.2 : -0.9, a1 = d > 0 ? 0.9 : 2.2; crescent(g, bx - d * 2, by, 9 * big, a0 + (1 - k) * 0, a0 + (a1 - a0) * Math.min(1, k * 2.5), P, 3 * big); }); break;
        case 'cleave': case 'spin': { if (pre) return; const d = f.tx >= f.x ? 1 : -1, R0 = (f.style === 'spin' ? f.r * 0.8 : f.r * 0.9) * big; const a0 = f.style === 'spin' ? k * 9 : (d > 0 ? -1.6 : Math.PI + 1.6), sweep = f.style === 'spin' ? 5 : (d > 0 ? 2.6 : -2.6); crescent(g, sx, sy, R0, a0, a0 + sweep * Math.min(1, k * 2.2), P, 5 * big); if (k < 0.5) f.targets.slice(0, 8).forEach(p => { const [bx, by] = w2b(p.x, p.z, 10); star(g, bx, by, 4, P, 4); }); break; }
        case 'iaido': { if (lt < 0) return; const d = f.tx >= f.x ? 1 : -1; if (k < 0.25) { line(g, sx - d * 10, sy, tx + d * 30 * big, sy - 2, '#fffaf0', 2); line(g, sx - d * 10, sy + 1, tx + d * 30 * big, sy - 1, P[1], 1); } else f.targets.forEach((p, i) => { const [bx, by] = w2b(p.x, p.z, 10); const kk = (k - 0.25) / 0.75; line(g, bx - 7, by + 5, bx + 7, by - 5, kk < 0.5 ? '#fffaf0' : P[1], 2); line(g, bx - 7, by - 4, bx + 7, by + 4, kk < 0.6 ? P[0] : P[2], 1); }); break; }
        case 'flurry': if (pre) return; f.targets.slice(0, 6).forEach((p, i) => { const [bx, by] = w2b(p.x, p.z, 10); for (let s = 0; s < 4; s++) { const kk = k * 4 - s; if (kk < 0 || kk > 1) continue; const a = U.hash(f.seed + s + i) * Math.PI * 2; line(g, bx - Math.cos(a) * 8, by - Math.sin(a) * 5, bx + Math.cos(a) * 8, by + Math.sin(a) * 5, s % 2 ? P[0] : P[1], 2); star(g, bx + Math.cos(a) * 3, by, 3, P, 4); } }); break;
        case 'fist': { if (pre) { const kk = U.clamp(f.t / Math.max(0.01, f.delay), 0, 1); discE(g, U.lerp(sx, tx, kk), U.lerp(sy, ty, kk), 5 * big, 4 * big, P[1]); return; } const r = (8 + 18 * k) * big; ringE(g, tx, ty + 6, r, r * 0.35, P[1], 2); star(g, tx, ty, 10 * big * (1 - k * 0.5), P, 6); break; }
        case 'trail': { if (!f.path) { if (!pre) { const [bx, by] = w2b(f.tx, f.tz, 3); for (let i = 0; i < 4; i++) discE(g, bx - (f.tx > f.x ? 1 : -1) * i * 6, by, 4 - i * 0.7, 2, i % 2 ? '#c8a070' : '#a08868'); } return; } const [ax, ay] = w2b(f.path.x0, f.path.z0, 8), [bx2, by2] = w2b(f.path.x1, f.path.z1, 8); const kk = U.clamp(f.t / 0.3, 0, 1); for (let i = 0; i < 3; i++) line(g, ax, ay - 3 + i * 3, U.lerp(ax, bx2, kk), U.lerp(ay, by2, kk) - 3 + i * 3, P[i], i === 1 ? 2 : 1); break; }
        case 'nova': { if (pre) return; const r = f.r * big * U.ease(k); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; const x = tx + Math.cos(a) * r, y = ty + 6 + Math.sin(a) * r * 0.34; line(g, x, y, x + Math.cos(a) * 4, y - 4 - Math.sin(a) * 2, k < 0.5 ? P[0] : P[1], 2); } break; }
        case 'rocks': { if (pre) return; const n = Math.round(6 * big); for (let i = 0; i < n; i++) { const a = U.hash(f.seed + i) * Math.PI * 2, rr = U.hash(f.seed + i * 3) * f.r * big * 0.8, x = tx + Math.cos(a) * rr, y = ty + 8 + Math.sin(a) * rr * 0.33, up = Math.sin(Math.min(1, k * 2) * Math.PI / 2) * (10 + U.hash(i) * 8) * (k > 0.7 ? (1 - k) / 0.3 : 1); for (let j = 0; j < up; j++) { const w = Math.max(1, 4 - j / 4); g.fillStyle = j > up - 2 ? '#c8a070' : j % 3 ? '#86603e' : '#6a5240'; g.fillRect(Math.round(x - w / 2), Math.round(y - j), Math.ceil(w), 1); } } break; }
        case 'burst': { if (pre) { if (f.delay > 0.1) { const kk = f.t / f.delay; discE(g, U.lerp(sx, tx, kk), U.lerp(sy, ty, kk) - Math.sin(kk * Math.PI) * 14, 3 * big, 3 * big, P[1]); } return; } const r = f.r * big * (0.3 + 0.7 * U.ease(k)); if (k < 0.5) discE(g, tx, ty, r * (0.6 - k), r * (0.5 - k * 0.8), k < 0.15 ? '#fffaf0' : P[0]); star(g, tx, ty, r * (1 - k * 0.4), P, 6); ringE(g, tx, ty + 6, r, r * 0.33, P[2], 1); break; }
        case 'meteor': { const n = f.ult ? 3 : 1, fall = Math.max(0.15, f.delay); for (let i = 0; i < n; i++) { const ox = (i - (n - 1) / 2) * f.r * 0.6, oz = (U.hash(f.seed + i) - 0.5) * f.r * 0.6; const [mx, my] = w2b(f.tx + ox, f.tz + oz, 0); const kk = U.clamp((f.t - i * 0.06) / fall, 0, 1); if (kk < 1) { const hx = mx + 60 * (1 - kk), hy = my - 150 * (1 - kk); for (let s = 0; s < 8; s++) discE(g, hx + s * 4, hy - s * 9, Math.max(1, (5 - s * 0.5) * big), Math.max(1, (5 - s * 0.5) * big), s < 2 ? P[0] : s < 5 ? P[1] : P[2]); } else { const k2 = U.clamp((f.t - i * 0.06 - fall) / f.dur, 0, 1); star(g, mx, my - 6, f.r * 0.7 * big * (1 - k2 * 0.4), P, 6); if (k2 < 0.3) discE(g, mx, my - 4, f.r * 0.5 * big, f.r * 0.35 * big, '#fffaf0'); } } break; }
        case 'bolt': { if (pre) { const kk = U.clamp(f.t / Math.max(0.01, f.delay), 0, 1); const x = U.lerp(sx, tx, kk), y = U.lerp(sy, ty, kk) - Math.sin(kk * Math.PI) * 6; const d = tx >= sx ? 1 : -1; if (f.shape && f.shape !== 'shard') shapeAt(g, f.shape, x, y, P); else { line(g, x - d * 10 * big, y, x, y, P[2], 2); line(g, x - d * 6, y, x + d * 2, y, P[0], 1); px(g, x + d * 2, y - 1, P[0], 2); } return; } f.targets.slice(0, 6).forEach(p => { const [bx, by] = w2b(p.x, p.z, 10); star(g, bx, by, 7 * big * (1 - k * 0.5), P, 4); }); break; }
        case 'chain': { if (pre || k > 0.8) return; let prev = [sx, sy - 4]; f.targets.slice(0, 8).forEach((p, i) => { const [bx, by] = w2b(p.x, p.z, 12); bolt(g, prev[0], prev[1], bx, by, P, f.seed + i * 31); star(g, bx, by, 4, P, 4); prev = [bx, by]; }); break; }
        case 'storm': { const pts = f.targets.length ? f.targets : [{ x: f.tx, z: f.tz }]; pts.slice(0, 12).forEach((p, i) => { const tt = lt - i * 0.05; if (tt < 0 || tt > 0.3) return; const [bx, by] = w2b(p.x, p.z, 6); bolt(g, bx + (U.hash(i) - 0.5) * 20, 0, bx, by, P, f.seed + i * 17); star(g, bx, by, 6, P, 4); }); if (!pre && k < 0.3) { g.globalAlpha = 0.25; g.fillStyle = P[1]; g.fillRect(0, 0, 480, 270); g.globalAlpha = 1; } break; }
        case 'wave': case 'beam': case 'volley': case 'stampede': {
          const pth = f.path || { x0: f.x, z0: f.z, x1: f.tx + (f.tx - f.x) * 0.3, z1: f.tz, w: 16 };
          const [ax, ay] = w2b(pth.x0, pth.z0, 10), [bx2, by2] = w2b(pth.x1, pth.z1, 10), W = Math.max(6, (pth.w || 16) * ZKp()) * big;
          if (f.style === 'beam') { if (lt < -0.05) return; const kk = U.clamp((lt + 0.05) / 0.12, 0, 1), fade = k > 0.6 ? (1 - k) / 0.4 : 1, ex = U.lerp(ax, bx2, kk), ey = U.lerp(ay, by2, kk); for (let j = 0; j < 3; j++) line(g, ax, ay, ex, ey, P[2 - j], Math.max(1, Math.round((W * 0.9 - j * W * 0.3) * fade))); star(g, ax, ay, 6 * big, P, 4); return; }
          const kk = U.clamp((f.t) / Math.max(0.2, f.delay + f.dur * 0.5), 0, 1), fx2 = U.lerp(ax, bx2, kk), fy2 = U.lerp(ay, by2, kk);
          if (k > 0.85) return;
          if (f.style === 'wave') { const dir = bx2 >= ax ? 1 : -1; for (let j = -W; j <= W; j++) { const curl = Math.sin(j / W * Math.PI) * 6 * big; for (let s = 0; s < 10; s++) px(g, fx2 - dir * (s * 2 + curl * 0.3), fy2 + j * 0.5 - (s < 3 ? curl * 0.4 : 0), s < 2 ? P[0] : s < 5 ? P[1] : P[2], s < 3 ? 2 : 1); } line(g, ax, ay, fx2 - dir * 16, fy2, P[2], Math.max(1, W * 0.35)); }
          else if (f.style === 'volley') { for (let s = 0; s < 8 * big; s++) { const o = U.hash(f.seed + s) * 1.0, kk2 = U.clamp(kk * 1.3 - o * 0.3, 0, 1), x = U.lerp(ax, bx2, kk2), y = U.lerp(ay, by2, kk2) + (U.hash(f.seed + s * 7) - 0.5) * W, d = bx2 >= ax ? 1 : -1; line(g, x - d * 6, y, x, y, P[1]); px(g, x, y, P[0]); } }
          else { for (let s = 0; s < 5 * big; s++) { const x = fx2 - (bx2 >= ax ? 1 : -1) * s * 7, y = fy2 + (U.hash(f.seed + s) - 0.5) * W; discE(g, x, y + 4, 5, 3, P[2]); discE(g, x + 2, y + 1, 3, 3, P[1]); px(g, x + 4, y, P[0], 2); } }
          break;
        }
        case 'tornado': { if (pre) return; const pth = f.path; const kk = U.clamp(lt / f.dur, 0, 1), x = pth ? U.lerp(pth.x0, pth.x1, kk) : f.tx, z = pth ? U.lerp(pth.z0, pth.z1, kk) : f.tz; const [bx, by] = w2b(x, z, 0), H = 46 * big; for (let j = 0; j < H; j++) { const w = 3 + j * 0.35 * big, a = V.simT * 14 + j * 0.45; px(g, bx + Math.cos(a) * w, by - j, j % 4 < 2 ? P[1] : P[2], 2); px(g, bx - Math.cos(a) * w * 0.6, by - j, P[0]); } break; }
        case 'vortex': break;
        case 'rain': { const pts = f.targets.length ? f.targets : [{ x: f.tx, z: f.tz }]; const n = Math.round(16 * big); for (let i = 0; i < n; i++) { const p = pts[i % pts.length], tt = f.t - U.hash(f.seed + i) * 0.35; if (tt < 0) continue; const fall = 0.3, kk = Math.min(1, tt / fall); const ox = (U.hash(f.seed + i * 3) - 0.5) * f.r * big, oz = (U.hash(f.seed + i * 5) - 0.5) * f.r * 0.6; const [gx, gy] = w2b(p.x + ox, p.z + oz, 0); if (kk < 1) { const x = gx + 30 * (1 - kk), y = gy - 120 * (1 - kk); if (f.shape === 'arrow' || !f.shape) { line(g, x + 4, y - 9, x, y, P[1]); px(g, x, y, P[0]); } else shapeAt(g, f.shape, x, y, P); } else if (tt - fall < 0.2) star(g, gx, gy - 2, 4, P, 4); } break; }
        case 'aura': case 'heal': { const al = f.allies && f.allies.length ? f.allies : [{ x: f.x, z: f.z }]; if (pre) return; al.slice(0, 25).forEach((a, i) => { const [bx, by] = w2b(a.u && a.u.alive ? a.u.x : a.x, a.u && a.u.alive ? a.u.z : a.z, 0); const kk = U.clamp(k * 1.2 - i * 0.01, 0, 1); for (let r = 0; r < 2; r++) { const rk = (kk + r * 0.35) % 1; ringE(g, bx, by - rk * 24, 7 * (1 - rk * 0.3), 2.4, rk < 0.5 ? P[0] : P[1], 1); } if (f.style === 'aura') for (let j = 0; j < 22 * (1 - kk); j++) if ((j + Math.floor(V.rt * 30)) % 3 === 0) px(g, bx + (j % 2 ? -5 : 5), by - j, P[1]); }); break; }
        case 'pillar': { if (pre) return; const pts = f.targets.length ? f.targets.slice(0, 8) : (f.allies && f.allies.length ? f.allies.slice(0, 8) : [{ x: f.tx, z: f.tz }]); pts.forEach((p, i) => { const [bx, by] = w2b(p.x, p.z, 0); const kk = U.clamp(k * 1.4 - i * 0.04, 0, 1), w = (6 + 6 * big) * (kk < 0.2 ? kk / 0.2 : 1 - (kk - 0.2) / 0.8); for (let j = 0; j < 3; j++) { g.fillStyle = P[2 - j]; g.fillRect(Math.round(bx - w / 2 + j * w / 6), 0, Math.max(1, Math.round(w - j * w / 3)), Math.round(by)); } ringE(g, bx, by, w * 1.2, w * 0.4, P[0], 1); }); break; }
        case 'dome': { if (pre) return; const al = f.allies && f.allies.length ? f.allies : [{ x: f.x, z: f.z }]; const fade = k > 0.7 ? (1 - k) / 0.3 : 1; g.globalAlpha = Math.floor(fade * 4) / 4; al.slice(0, 25).forEach(a => { const [bx, by] = w2b(a.u && a.u.alive ? a.u.x : a.x, a.u && a.u.alive ? a.u.z : a.z, 0); const r = (f.small ? 11 : 12 + (big - 1) * 6) * Math.min(1, k * 4); for (let i = 0; i <= 24; i++) { const an = Math.PI + i / 24 * Math.PI; px(g, bx + Math.cos(an) * r, by - 4 + Math.sin(an) * r * 1.1, i % 6 === 0 ? P[0] : P[1]); } ringE(g, bx, by, r, r * 0.3, P[2], 1); }); g.globalAlpha = 1; break; }
        case 'cloud': { if (pre) return; const fade = k > 0.6 ? (1 - k) / 0.4 : 1; g.globalAlpha = Math.floor(fade * 4) / 4; for (let i = 0; i < 9 * big; i++) { const a = U.hash(f.seed + i) * Math.PI * 2, rr = U.hash(f.seed + i * 3) * f.r * big * 0.7, x = tx + Math.cos(a) * rr, y = ty + 6 + Math.sin(a) * rr * 0.33 - k * 8 - U.hash(i) * 6; discE(g, x, y, 5 + k * 4, 3 + k * 3, i % 3 === 0 ? P[0] : P[1]); } g.globalAlpha = 1; break; }
        case 'portal': { if (pre) return; const r = f.r * 0.5 * big, kk = Math.min(1, k * 3); for (let j = 0; j < 30 * (1 - k); j++) if ((j + Math.floor(V.rt * 40)) % 4 === 0) { px(g, tx - r * 0.5, ty - j, P[0]); px(g, tx + r * 0.5, ty - j, P[1]); } star(g, tx, ty - 6, 6 * kk * (1 - k), P, 4); break; }
        case 'screen': { if (pre) return; const fade = k < 0.2 ? k / 0.2 : (1 - k) / 0.8; g.globalAlpha = 0.28 * fade; g.fillStyle = P[1]; g.fillRect(0, 0, 480, 270); g.globalAlpha = 1; for (let i = 0; i < 6; i++) { const y = U.mod(i * 47 + lt * 200, 270); line(g, 0, y, 480, y + 30, P[0], 1); } break; }
        case 'circle': { if (pre) return; if (k < 0.5) f.targets.slice(0, 10).forEach((p, i) => { const [bx, by] = w2b(p.x, p.z, 0); for (let j = 0; j < 20 * (1 - k * 2); j++) px(g, bx, by - j, j % 2 ? P[0] : P[1]); }); break; }
        case 'notes': { const al = f.targets.length ? f.targets : (f.allies || []); const n = Math.min(14, al.length || 1) * (f.ult ? 2 : 1); for (let i = 0; i < n; i++) { const p = al[i % Math.max(1, al.length)] || { x: f.tx, z: f.tz }; const kk = U.clamp((f.t - i * 0.03) / Math.max(0.2, f.delay + 0.2), 0, 1); const x = U.lerp(f.x, p.x, kk), z = U.lerp(f.z, p.z, kk), h = 12 + Math.sin(kk * Math.PI) * 20 + Math.sin(f.t * 10 + i) * 3; const [bx, by] = w2b(x, z, h); if (k < 0.9) shapeAt(g, f.shape || 'note', bx, by, P); } break; }
        case 'poof': break;
        case 'ultring': {
          if (pre) { /* 蓄力：落點地面閃爍的收束光點 */ const kk = U.clamp(f.t / Math.max(0.05, f.delay), 0, 1); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + f.t * 6, rr = f.r * (1 - kk) * 0.8; px(g, tx + Math.cos(a) * rr, ty + 4 + Math.sin(a) * rr * 0.33, P[i % 2], 2); } return; }
          if (k < 0.45) { /* 光柱 */ const w = Math.round((22 * big) * (k < 0.08 ? k / 0.08 : 1 - (k - 0.08) / 0.37)); for (let j = 0; j < 3; j++) { g.fillStyle = j === 2 ? '#fffaf0' : P[2 - j]; const ww = Math.max(1, Math.round(w * (1 - j * 0.33))); g.fillRect(Math.round(tx - ww / 2), 0, ww, Math.round(ty + 6)); } }
          if (k < 0.3) star(g, tx, ty, 18 * big * (1 - k), ['#fffaf0', P[0], P[1]], 8);
          if (k < 0.12) discE(g, tx, ty + 4, f.r * 0.34 * big, f.r * 0.12 * big, '#fffaf0');
          break;
        }
      }
    }
    const ZKp = () => R.ZK;
    return S;
  }
  QY.FX = { create, STYLE, palFor };
})();
