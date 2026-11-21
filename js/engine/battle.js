/* 群英戰記 — 25 對 25 即時自動會戰模擬（固定步長，決定論） */
(function () {
  'use strict';
  const QY = window.QY, U = QY.U, D = QY.D, F = QY.F, IDX = QY.IDX;
  const BD = D.battle || {};
  const AI = () => QY.AI;
  const FRONT = 64, ROWGAP = 25, LANES = (D.formation && D.formation.spawn && D.formation.spawn.laneZ) || [-48, -24, 0, 24, 48];
  const HARD = { stun: 1, freeze: 1, fear: 1, airborne: 1 };
  const ENEMY_EFF = { stun: 1, freeze: 1, fear: 1, silence: 1, slow: 1, taunt: 1, blind: 1, airborne: 1, pull: 1, knockback: 1, burn: 1, poison: 1, bleed: 1, debuff_atk: 1, debuff_def: 1, energy_drain: 1 };
  const MASS = (BD.knockback && BD.knockback.massByRole) || { tank: 0.5, cavalry: 0.7, boss: 0, big: 0.4 };
  const EN = BD.energy || { max: 100, perBasicAttack: 12, perHitTakenPctHp: 0.6, perSecond: 3, onKill: 15, onAllyHeroDeath: 10, startByRole: { support: 20, mage: 10 } };
  /* 全域戰鬥生命倍率：讓 25 對 25 每場約 40～70 秒，留時間給走位與技能演出（相對平衡不變） */
  const HPK = 3.2, HPK_BOSS = 0.55, EN_ATK_K = 0.45, EN_SEC_K = 0.8;
  const CC_NAME = { stun: '暈眩', freeze: '冰凍', fear: '恐懼', silence: '沉默', slow: '緩速', taunt: '嘲諷', blind: '致盲', airborne: '擊飛' };

  /* ---------- 單位建立 ---------- */
  function enemyStats(key, lv, star, mult) {
    const ud = QY.unitDef(key); if (!ud) return null; const d = ud.def, g = F.growth(lv || 1, star || 1), m = ud.kind === 'boss' ? 1 : (mult || 1);
    return { hp: Math.round(d.stats.hp * g * m), atk: Math.round(d.stats.atk * g * m), def: Math.round(d.stats.def * g * m), spd: d.stats.spd, range: d.stats.range, moveSpd: d.stats.moveSpd, crit: 0 };
  }
  function skillObj(d, lv, rng) { return { d, lv: lv || 1, cd: (d.cd || 10) * (0.3 + rng() * 0.45) }; }
  let SEQ = 1;
  function mkUnit(B, spec, team) {
    const ud = QY.unitDef(spec.key); if (!ud) return null;
    const d = ud.def, kind = ud.kind === 'boss' ? 'boss' : (spec.kind || ud.kind);
    const st = spec.stats || enemyStats(spec.key, spec.lv, spec.star, spec.statMult);
    const role = kind === 'boss' ? (d.role || 'boss') : (d.role || 'warrior');
    const tags = d.tags || [], big = kind === 'boss' || tags.includes('big');
    const u = {
      id: SEQ++, team, key: spec.key, kind, def: d, role, name: d.name, hero: kind === 'hero', boss: kind === 'boss', summoned: !!spec.summoned,
      row: spec.row || 0, col: spec.col || 0, lv: spec.lv || 1, star: spec.star || 1, awake: (spec.star || 1) >= 6 && kind === 'hero',
      x: 0, z: 0, dvx: 0, dvz: 0, face: team === 0 ? 1 : -1, mv: 0,
      maxHp: st.hp * (kind === "boss" ? HPK_BOSS : HPK), hp: st.hp * (kind === "boss" ? HPK_BOSS : HPK), atk: st.atk, defn: st.def, spd: st.spd || 80, range: st.range || 26, moveSpd: st.moveSpd || 30, crit: 0.05 + (st.crit || 0),
      rad: kind === 'boss' ? 22 : big ? 12 : role === 'cavalry' ? 9 : 7, big, mass: kind === 'boss' ? 1 : big ? MASS.big : (MASS[role] || 0),
      energy: 0, skills: [], ult: null, passive: null, pState: { n: 0, t: 0, fired: {}, cd: 0 },
      st: {}, buffs: [], dots: [], shield: 0, shieldT: 0, ccHist: [], stagger: 0,
      atkT: 0.2 + B.rng() * 0.8, target: null, retT: 0, act: null, anim: 'idle', animT: B.rng() * 2, alive: true, gone: false, deathT: 0,
      beh: {}, mods: { dmgUp: 0, dmgReduce: 0, cdDown: 0, energyGain: 0, heal: 0, healRecv: 0, ultDmg: 0, skillDmg: 0, atkSpd: 0, moveSpd: 0, crit: 0, firstHit: 0, burnOnHit: 0, knockbackDmg: 0, chargeDmg: 0, lifesteal: 0, dodge: 0, reflect: 0 },
      stat: { dmg: 0, taken: 0, heal: 0, kills: 0 }, life: spec.life != null ? spec.life : null, phase: 0, firstHitDone: false, revived: false, flashT: 0
    };
    const lvs = spec.skillLv || [];
    if (kind === 'hero') {
      d.skills.forEach((s, i) => {
        if (s.type === 'active') u.skills.push(skillObj(s, lvs[i] || 1, B.rng));
        else if (s.type === 'passive') u.passive = s;
        else if (s.type === 'ultimate') u.ult = { d: s, lv: lvs[i] || 1 };
      });
      u.energy = (EN.startByRole[role] || 0);
    } else if (kind === 'boss') {
      (d.phases[0].pattern || []).forEach(s => u.skills.push(skillObj(s, 1, B.rng)));
      u.ccImmune = true;
    } else if (d.skill) u.skills.push(skillObj(d.skill, 1 + Math.floor((spec.lv || 1) / 40), B.rng));
    return u;
  }
  function place(u, spec, team, B) {
    const sgn = team === 0 ? -1 : 1, row = spec.row || 0, col = spec.col == null ? 2 : spec.col, br = B && B.noSummon;
    u.x = sgn * ((br ? 36 : FRONT) + row * (br ? 17 : ROWGAP)) + (u.boss ? sgn * 10 : 0);
    u.z = LANES[col] != null ? LANES[col] : 0;
    u.homeX = u.x;
  }

  /* ---------- 羈絆 ---------- */
  function computeSynergy(specs) {
    const SY = D.synergy || { faction: [], role: [], special: [] }, out = [];
    const heroes = []; const seen = {};
    specs.forEach(s => { const ud = QY.unitDef(s.key); if (ud && ud.kind === 'hero' && !seen[s.key]) { seen[s.key] = 1; heroes.push(ud.def); } });
    const fc = {}; heroes.forEach(h => fc[h.faction] = (fc[h.faction] || 0) + 1);
    SY.faction.forEach(f => { const n = fc[f.faction] || 0; let tier = null, ti = 0; f.tiers.forEach(([req, b], i) => { if (n >= req) { tier = b; ti = i + 1; } }); if (tier) out.push({ kind: 'faction', key: f.faction, name: f.name, desc: f.desc, n, tier: ti, bonus: tier, scope: 'all' }); });
    const rc = {}, row0Tank = specs.filter(s => (s.row || 0) === 0 && ((QY.unitDef(s.key) || {}).def || {}).role === 'tank').length;
    specs.forEach(s => { const ud = QY.unitDef(s.key); if (ud) rc[ud.def.role] = (rc[ud.def.role] || 0) + 1; });
    SY.role.forEach(r => { const ok = r.need.row === 0 ? row0Tank >= r.need.count : (rc[r.need.role] || 0) >= r.need.count; if (ok) out.push({ kind: 'role', key: r.key, name: r.name, desc: r.desc, n: r.need.row === 0 ? row0Tank : rc[r.need.role], bonus: r.bonus, scope: r.scope, role: r.need.role }); });
    const nf = Object.keys(fc).length;
    const tc = {}; specs.forEach(s => { if (IDX.troop[s.key]) tc[s.key] = (tc[s.key] || 0) + 1; });
    SY.special.forEach(sp => {
      if (sp.need.distinctFactions && nf >= sp.need.distinctFactions) out.push({ kind: 'special', key: sp.key, name: sp.name, desc: sp.desc, n: nf, bonus: sp.bonus, scope: 'all' });
      if (sp.need.singleTroopType) { const top = Object.keys(tc).find(k => tc[k] >= sp.need.singleTroopType); if (top) out.push({ kind: 'special', key: sp.key, name: sp.name, desc: sp.desc, n: tc[top], bonus: sp.bonus, scope: 'troop', troop: top }); }
    });
    return out;
  }
  function applySynergy(B, team, list) {
    const units = B.units.filter(u => u.team === team);
    list.forEach(s => {
      let us = units;
      if (s.scope === 'row0') us = units.filter(u => u.row === 0);
      else if (s.scope === 'ranged') us = units.filter(u => u.range >= 60);
      else if (s.scope === 'cavalry') us = units.filter(u => u.role === 'cavalry');
      else if (s.scope === 'magic') us = units.filter(u => u.role === 'mage');
      else if (s.scope === 'assassin') us = units.filter(u => u.role === 'assassin');
      else if (s.scope === 'troop') us = units.filter(u => u.key === s.troop);
      Object.keys(s.bonus).forEach(k => {
        const v = s.bonus[k];
        us.forEach(u => {
          switch (k) {
            case 'def': u.defn *= 1 + v; break;
            case 'all': case 'troopAll': u.maxHp *= 1 + v; u.hp = u.maxHp; u.atk *= 1 + v; u.defn *= 1 + v; break;
            case 'cdReduce': u.mods.cdDown += v; break;
            case 'energyStart': if (u.ult) u.energy += v; break;
            case 'shieldStart': u.shield += u.maxHp * v; u.shieldT = 12; break;
            case 'crit': u.mods.crit += v; break;
            case 'heal': u.mods.heal += v; break;
            default: if (u.mods[k] != null) u.mods[k] += v;
          }
        });
      });
    });
  }

  /* ---------- 建立戰鬥 ---------- */
  function create(o) {
    const B = {
      t: 0, dt: (BD.tick && BD.tick.fixedDt) || 1 / 30, units: [], projs: [], ev: [], pending: [], rng: U.rng(o.seed || 12345),
      over: false, result: null, timeLimit: o.timeLimit || BD.timeLimit || 90, timeout: o.timeout || 'lose', mode: o.mode || 'campaign',
      comboCd: {}, noCombo: !!o.noCombo, noSummon: !!o.noSummon, devGod: !!o.devGod, theme: o.theme || 'bamboo_valley', movement: BD.movement || {}, manual: !!o.manual, syn: [[], []], meta: o.meta || {}, steps: 0
    };
    const add = (spec, team) => { const u = mkUnit(B, spec, team); if (!u) return; place(u, spec, team, B); B.units.push(u); };
    (o.ally || []).forEach(s => add(s, 0));
    (o.enemy || []).forEach(s => add(s, 1));
    B.syn[0] = computeSynergy(o.ally || []); B.syn[1] = computeSynergy(o.enemy || []);
    applySynergy(B, 0, B.syn[0]); applySynergy(B, 1, B.syn[1]);
    (o.affixes || []).forEach(a => affix(B, a));
    B.units.forEach(u => { u.hp = u.maxHp; startPassive(B, u); });
    B.startCount = [B.units.filter(u => u.team === 0).length, B.units.filter(u => u.team === 1).length];
    B.startHp = [0, 1].map(t => B.units.filter(u => u.team === t).reduce((s, u) => s + u.maxHp, 0));
    return B;
  }
  function affix(B, a) {
    const E = B.units.filter(u => u.team === 1);
    if (a === 'berserk') E.forEach(u => u.atk *= 1.3);
    if (a === 'fortified') E.filter(u => u.row === 0).forEach(u => u.defn *= 1.4);
    if (a === 'swift') E.forEach(u => { u.mods.moveSpd += 0.25; u.mods.atkSpd += 0.25; });
    if (a === 'arcane') E.forEach(u => u.mods.energyGain += 0.5);
    if (a === 'regen') E.forEach(u => u.buffs.push({ k: 'regen', v: 0.01, t: Infinity }));
  }

  /* ---------- 屬性 ---------- */
  function bsum(u, k) { let s = 0; for (const b of u.buffs) if (b.k === k) s += b.v; return s; }
  const S = {
    atk: u => u.atk * Math.max(0.2, 1 + bsum(u, 'atk')),
    def: u => u.defn * Math.max(0.2, 1 + bsum(u, 'def')) * (u.boss && u.phaseDefDown ? 0.7 : 1),
    move: u => u.moveSpd * (1 - Math.min(0.6, u.st.slow ? u.st.slow.v : 0)) * (1 + bsum(u, 'spd') + u.mods.moveSpd) * (u.charging ? 1.6 : 1),
    interval: u => (120 / Math.max(20, u.spd)) / Math.max(0.3, 1 + u.mods.atkSpd + bsum(u, 'spd') * 0.5),
    crit: u => u.crit + u.mods.crit + bsum(u, 'crit'),
    dmgUp: u => u.mods.dmgUp + bsum(u, 'dmgUp'),
    dmgRed: u => u.mods.dmgReduce + bsum(u, 'dmgReduce'),
    life: u => u.mods.lifesteal + bsum(u, 'lifesteal')
  };
  const roleMod = (a, b) => {
    let m = 1; const R = (BD.damage && BD.damage.roleMod) || {};
    if (a.role === 'cavalry' && (b.role === 'archer' || b.role === 'mage')) m *= R.cavalry_vs_archer || 1.2;
    if ((a.key === 'spear' || a.spearBonus) && b.role === 'cavalry') m *= R.spear_vs_cavalry || 1.5;
    if (a.role === 'assassin' && (b.role === 'mage' || b.role === 'support')) m *= R.assassin_vs_mage || 1.15;
    if (a.role === 'archer' && b.role === 'assassin') m *= R.archer_vs_assassin || 1.1;
    return m;
  };

  /* ---------- 傷害 / 治療 / 護盾 ---------- */
  function damage(B, src, dst, power, o) {
    o = o || {};
    if (!dst.alive || dst.gone) return 0;
    if (B.devGod && dst.team === 0) return 0;
    if (dst.st.invuln > 0) { if (!o.dot) B.ev.push({ e: 'text', u: dst, s: '免疫', c: '#fff09a' }); return 0; }
    if (o.basic && src && src.st.blind > 0 && B.rng() < 0.5) { B.ev.push({ e: 'miss', u: dst }); return 0; }
    const dodge = dst.mods.dodge + bsum(dst, 'dodge');
    if (!o.dot && dodge > 0 && B.rng() < Math.min(0.6, dodge)) { B.ev.push({ e: 'miss', u: dst }); return 0; }
    const atk = o.flat != null ? o.flat : S.atk(src), def = S.def(dst), lv = src ? src.lv : 1;
    let dmg = atk * power * (1 - def / (def + 100 + 12 * lv));
    let crit = false;
    if (!o.dot && src && B.rng() < S.crit(src)) { crit = true; dmg *= (BD.damage && BD.damage.critDmg) || 1.5; }
    if (src && !o.dot) dmg *= roleMod(src, dst);
    dmg *= 0.95 + B.rng() * 0.1;
    dmg *= Math.max(0.1, 1 + (src ? S.dmgUp(src) : 0) - S.dmgRed(dst));
    if (dst.st.down > 0) dmg *= 1.3;
    if (src && !src.firstHitDone && src.mods.firstHit && !o.dot) { dmg *= 1 + src.mods.firstHit; src.firstHitDone = true; }
    dmg = Math.max(1, Math.round(dmg));
    let absorbed = 0;
    if (dst.shield > 0) { absorbed = Math.min(dst.shield, dmg); dst.shield -= absorbed; }
    const real = dmg - absorbed, before = dst.hp;
    dst.hp -= real; dst.lastHitBy = src; dst.flashT = 0.12;
    if (src) src.stat.dmg += dmg;
    dst.stat.taken += dmg;
    if (dst.ult && !dst.boss) gainEnergy(dst, (Math.min(before, real) / dst.maxHp) * 100 * EN.perHitTakenPctHp);
    B.ev.push({ e: 'hit', u: dst, src, amt: dmg, crit, kind: o.kind || (o.basic ? 'basic' : o.dot ? 'dot' : 'skill'), dot: o.dot, absorbed });
    if (src && !o.dot) { const ls = S.life(src); if (ls > 0) heal(B, src, src, dmg * ls, true); }
    if (src && !o.dot && !o.reflected) { const rf = dst.mods.reflect + bsum(dst, 'reflect'); if (rf > 0 && src.alive && src !== dst) fixedDamage(B, dst, src, dmg * rf); }
    if (!o.dot) passiveTrigger(B, dst, 'on_hit', src);
    if (dst.hp <= 0 && dst.alive) kill(B, dst, src);
    return dmg;
  }
  /* 反射用的固定傷害 */
  function fixedDamage(B, src, dst, amt) {
    if (!dst.alive) return; amt = Math.max(1, Math.round(amt)); dst.hp -= amt; dst.stat.taken += amt; if (src) src.stat.dmg += amt; dst.flashT = 0.1;
    B.ev.push({ e: 'hit', u: dst, src, amt, crit: false, kind: 'reflect' }); if (dst.hp <= 0) kill(B, dst, src);
  }
  function heal(B, src, dst, amt, quiet) {
    if (!dst.alive || dst.gone) return 0;
    amt = amt * (1 + (src ? src.mods.heal + bsum(src, 'healUp') : 0)) * (1 + dst.mods.healRecv);
    const real = Math.min(dst.maxHp - dst.hp, Math.round(amt)); if (real <= 0) return 0;
    dst.hp += real; if (src) src.stat.heal += real;
    if (!quiet || real > dst.maxHp * 0.05) B.ev.push({ e: 'heal', u: dst, amt: real });
    return real;
  }
  function shield(B, dst, amt, dur) { if (!dst.alive) return; dst.shield = Math.max(dst.shield, Math.round(amt)); dst.shieldT = Math.max(dst.shieldT, dur || 6); B.ev.push({ e: 'shield', u: dst, amt: Math.round(amt) }); }
  function gainEnergy(u, n) { if (!u.ult || !u.alive) return; u.energy = Math.min(EN.max || 100, u.energy + n * (1 + u.mods.energyGain)); }

  /* ---------- 控制 ---------- */
  function cc(B, v, kind, dur, src) {
    if (!v.alive) return;
    if (v.boss || v.st.ccImmune > 0) {
      if (v.boss && HARD[kind] || v.boss && kind === 'silence') { v.stagger += 22; if (v.stagger >= 100) { v.stagger = 0; v.st.down = 2; v.act = null; B.ev.push({ e: 'text', u: v, s: '破韌！', c: '#ffd23a', big: 1 }); B.ev.push({ e: 'shake', a: 4 }); } }
      return;
    }
    if (kind === 'slow') { const sv = 0.3; v.st.slow = { v: Math.min((BD.crowdControl && BD.crowdControl.slowCap) || 0.6, Math.max(sv, v.st.slow ? v.st.slow.v : 0)), t: Math.max(dur, v.st.slow ? v.st.slow.t : 0) }; return; }
    if (kind === 'taunt') { v.st.taunt = { src, t: dur }; v.target = src; B.ev.push({ e: 'status', u: v, k: kind }); return; }
    if (HARD[kind] && kind !== 'airborne') {
      if (v.st.drImm > 0) { B.ev.push({ e: 'text', u: v, s: '抵抗', c: '#b3aec6' }); return; }
      v.ccHist = v.ccHist.filter(t => t > B.t - 6);
      if (v.ccHist.length >= 2) { v.st.drImm = 2; v.ccHist = []; B.ev.push({ e: 'text', u: v, s: '抵抗', c: '#b3aec6' }); return; }
      if (v.ccHist.length === 1) dur *= 0.5;
      v.ccHist.push(B.t);
    }
    if (kind === 'fear') v.st.fearSrc = src;
    v.st[kind] = Math.max(v.st[kind] || 0, dur);
    if (v.act && v.act.type !== 'ult' && (HARD[kind] || kind === 'silence' && v.act.type !== 'attack')) { v.act = null; }
    B.ev.push({ e: 'status', u: v, k: kind });
  }
  function knock(B, src, v, power, fx, fz) {
    if (!v.alive || v.boss || v.st.ccImmune > 0) return;
    const kb = BD.knockback || { baseDist: 28, perPower: 12 };
    const dist = Math.min(B.noSummon ? 34 : 999, (kb.baseDist + kb.perPower * (power || 1)) * (1 - v.mass) * (B.noSummon ? 0.4 : 1));
    if (dist < 2) return;
    let dx = v.x - fx, dz = v.z - fz; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
    if (Math.abs(dx) < 0.4) dx = (src && src.team === 0 ? 1 : -1) * 0.6;
    const T = 0.3; v.kb = { vx: dx * dist / T, vz: dz * dist / T * 0.5, t: T }; v.st.airborne = Math.max(v.st.airborne || 0, T + 0.15);
    if (v.act && v.act.type !== 'ult') v.act = null;
    if (src && src.mods.knockbackDmg) damage(B, src, v, 0.3 * src.mods.knockbackDmg, { kind: 'skill' });
    B.ev.push({ e: 'kb', u: v });
  }
  function dot(B, src, v, type, dur) {
    if (!v.alive) return;
    const same = v.dots.filter(d => d.type === type);
    if (same.length >= 3) { same[0].t = dur; return; }
    v.dots.push({ type, src, per: S.atk(src) * 0.15, t: dur, tick: 1 });
  }
  function buff(u, k, v, t) { u.buffs.push({ k, v, t }); }

  /* ---------- 效果套用 ---------- */
  function applyEnemyEff(B, u, v, e, ctx) {
    const dur = ctx.sk.dur || ({ stun: 1.5, freeze: 1.6, fear: 1.8, silence: 2.5, slow: 3, taunt: 3, blind: 2.5, airborne: 0.8 }[e] || 3);
    switch (e) {
      case 'stun': case 'freeze': case 'fear': case 'silence': case 'slow': case 'taunt': case 'blind': cc(B, v, e, Math.min(dur, 3.5), u); break;
      case 'airborne': cc(B, v, 'airborne', 0.8, u); if (!v.boss) { v.kb = { vx: 0, vz: 0, t: 0.8 }; v.air = 0.8; } break;
      case 'knockback': knock(B, u, v, ctx.pw, ctx.fx != null ? ctx.fx : u.x, ctx.fz != null ? ctx.fz : u.z); break;
      case 'pull': if (!v.boss) { const cx = ctx.cx != null ? ctx.cx : u.x, cz = ctx.cz != null ? ctx.cz : u.z; v.x += (cx - v.x) * 0.45; v.z += (cz - v.z) * 0.45; } break;
      case 'burn': case 'poison': case 'bleed': dot(B, u, v, e, ctx.sk.dur || 4); break;
      case 'debuff_atk': buff(v, 'atk', -0.2, ctx.sk.dur || 5); break;
      case 'debuff_def': buff(v, 'def', -0.25, ctx.sk.dur || 5); break;
      case 'energy_drain': if (v.ult) v.energy = Math.max(0, v.energy - 25); break;
    }
  }
  function applyAllyEff(B, u, a, e, ctx) {
    const pw = ctx.rawPw, frac = pw < 1 ? pw : 0.2, dur = ctx.sk.dur || 5;
    switch (e) {
      case 'heal': heal(B, u, a, pw < 1 ? Math.min(a.maxHp, u.maxHp * 1.5) * pw : S.atk(u) * pw); break;
      case 'regen': buff(a, 'regen', pw < 1 ? Math.min(0.06, pw / 5) : 0.03, dur); break;
      case 'shield': shield(B, a, (a === u ? u.maxHp : Math.min(a.maxHp, u.maxHp * 1.5)) * Math.min(0.6, frac), dur + 3); break;
      case 'cleanse': ['stun', 'freeze', 'fear', 'silence', 'slow', 'taunt', 'blind'].forEach(k => delete a.st[k]); a.dots = []; a.buffs = a.buffs.filter(b => b.v > 0); break;
      case 'revive': { const dead = B.units.find(v => v.team === u.team && !v.alive && !v.gone && v.hero && !v.revived) || B.units.find(v => v.team === u.team && !v.alive && v.hero && !v.revived); if (dead) { dead.alive = true; dead.gone = false; dead.revived = true; dead.hp = Math.round(dead.maxHp * 0.4); dead.st = {}; dead.dots = []; dead.act = null; dead.anim = 'idle'; B.ev.push({ e: 'revive', u: dead }); } break; }
      case 'buff_atk': buff(a, 'atk', frac >= 0.1 && frac < 1 ? Math.min(0.5, frac) : 0.2, dur); break;
      case 'buff_def': buff(a, 'def', 0.25, dur); break;
      case 'buff_spd': buff(a, 'spd', 0.25, dur); break;
      case 'buff_hp': { const add = a.maxHp * 0.15; a.maxHp += add; a.hp += add; break; }
      case 'dodge': buff(a, 'dodge', 0.3, dur); break;
      case 'crit_up': buff(a, 'crit', 0.25, dur); break;
      case 'invuln': a.st.invuln = Math.max(a.st.invuln || 0, Math.min(dur, 2.5)); break;
      case 'reflect': buff(a, 'reflect', 0.25, dur); break;
      case 'lifesteal': buff(a, 'lifesteal', 0.25, dur); break;
      case 'dmg_up': buff(a, 'dmgUp', 0.2, dur); break;
      case 'dmg_reduce': buff(a, 'dmgReduce', 0.2, dur); break;
      case 'heal_up': buff(a, 'healUp', 0.25, dur); break;
      case 'cc_immune': a.st.ccImmune = Math.max(a.st.ccImmune || 0, dur); ['stun', 'freeze', 'fear', 'silence', 'taunt'].forEach(k => delete a.st[k]); break;
      case 'stealth': a.st.stealth = Math.max(a.st.stealth || 0, Math.min(dur, 3)); break;
      case 'energy_gain': gainEnergy(a, ctx.sk.power >= 5 ? ctx.sk.power : 20); break;
      case 'cd_down': a.skills.forEach(s => s.cd = Math.max(0, s.cd - 2)); break;
      case 'reset_cd': a.skills.forEach(s => s.cd = 0); break;
      case 'buff_troops': if (!a.hero) { buff(a, 'atk', 0.2, dur + 3); buff(a, 'def', 0.2, dur + 3); } break;
      case 'extra_shot': case 'double_hit': a.extraHits = (a.extraHits || 0) + 3; break;
    }
  }
  function alliesFor(B, u, sk, centerU, radius) {
    const wide = /全軍|全隊|所有友軍|友軍|全體|全員/.test(sk.desc || '');
    const A = B.units.filter(v => v.team === u.team && v.alive && !v.gone);
    if (radius) return A.filter(v => AI().dist(v, centerU) <= radius);
    if (wide) return A;
    return [u];
  }

  /* 套用技能（含大招），傷害延遲依特效類型，讓特效與命中同步 */
  function applySkill(B, u, sk, tg) {
    const d = sk.d || sk, isUlt = d.type === 'ultimate', lvl = sk.lv || 1, ai = AI();
    const rawPw = (d.power || 1) * (1 + 0.08 * (lvl - 1)) * (u.awake && isUlt ? 1.25 : 1);
    const dmgMul = isUlt ? 1 + u.mods.ultDmg : 1 + u.mods.skillDmg;
    const eff = d.effects || [], supportive = ai.isSupportive(d), tgting = d.targeting || 'single';
    const ctx = { sk: d, pw: rawPw, rawPw, isUlt };
    const E = B.units.filter(v => v.team !== u.team && v.alive && !v.gone);
    let hits = [], allies = [], cx = tg ? tg.x : u.x, cz = tg ? tg.z : u.z, path = null;
    const dirx = tg ? Math.sign(tg.x - u.x) || u.face : u.face;
    switch (tgting) {
      case 'single': {
        hits = tg && tg.team !== u.team ? [tg] : [];
        if (eff.includes('chain') && tg) { const n = d.chains || 3; let last = tg; const used = new Set([tg]); for (let i = 0; i < n; i++) { const nx = E.filter(v => !used.has(v) && ai.dist(v, last) < 110).sort((a, b) => ai.dist(a, last) - ai.dist(b, last))[0]; if (!nx) break; used.add(nx); hits.push(nx); last = nx; } }
        if (eff.includes('pierce') && tg) { const L = 200; hits = E.filter(v => { const px = (v.x - u.x) * dirx; return px > 0 && px < L && Math.abs(v.z - (u.z + (tg.z - u.z) * px / Math.max(1, Math.abs(tg.x - u.x)))) < 16 + v.rad; }); if (!hits.includes(tg)) hits.push(tg); }
        break;
      }
      case 'line': {
        const L = d.length || Math.max(240, u.range + 40), hw = Math.max(16, (d.radius || 30) * 0.5);
        let vx = (tg.x - u.x), vz = (tg.z - u.z); const n = Math.hypot(vx, vz) || 1; vx /= n; vz /= n;
        hits = E.filter(v => { const px = (v.x - u.x) * vx + (v.z - u.z) * vz, pz = Math.abs(-(v.x - u.x) * vz + (v.z - u.z) * vx); return px > -10 && px < L && pz < hw + v.rad; });
        path = { x0: u.x, z0: u.z, x1: u.x + vx * L, z1: u.z + vz * L, w: hw };
        cx = u.x + vx * L * 0.5; cz = u.z + vz * L * 0.5; ctx.fx = u.x; ctx.fz = u.z;
        break;
      }
      case 'cone': {
        const R = Math.min(160, Math.max(d.radius || 70, u.range + 20)); let ang = Math.atan2(tg.z - u.z, tg.x - u.x);
        hits = E.filter(v => { const dd = ai.dist(u, v); if (dd > R + v.rad) return false; let a = Math.atan2(v.z - u.z, v.x - u.x) - ang; while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return Math.abs(a) < 1.0 || dd < 14; });
        cx = u.x + Math.cos(ang) * R * 0.5; cz = u.z + Math.sin(ang) * R * 0.5; ctx.fx = u.x; ctx.fz = u.z;
        break;
      }
      case 'circle': {
        const R = d.radius || 50;
        if (supportive) { cx = u.x; cz = u.z; allies = alliesFor(B, u, d, u, Math.max(R, 80)); }
        else { hits = E.filter(v => Math.hypot(v.x - cx, (v.z - cz) * 1.15) <= R + v.rad); ctx.fx = cx; ctx.fz = cz; ctx.cx = cx; ctx.cz = cz; }
        break;
      }
      case 'all_enemies': hits = E.slice(); cx = E.reduce((s, v) => s + v.x, 0) / Math.max(1, E.length); cz = 0; ctx.cx = cx; ctx.cz = 0; break;
      case 'dash': {
        const ex = tg.x + dirx * 26, ez = tg.z; path = { x0: u.x, z0: u.z, x1: ex, z1: ez, w: d.radius || 26 };
        const R = d.radius || 26, L = Math.hypot(ex - u.x, ez - u.z) || 1, vx = (ex - u.x) / L, vz = (ez - u.z) / L;
        hits = E.filter(v => { const px = (v.x - u.x) * vx + (v.z - u.z) * vz, pz = Math.abs(-(v.x - u.x) * vz + (v.z - u.z) * vx); return px > -5 && px < L + 5 && pz < R + v.rad; });
        u.dash = { x0: u.x, z0: u.z, x1: U.clamp(ex, -295, 295), z1: U.clamp(ez, -58, 58), t: 0, dur: 0.26 };
        ctx.fx = u.x; ctx.fz = u.z; cx = ex; cz = ez;
        break;
      }
      case 'allies': {
        const A = B.units.filter(v => v.team === u.team && v.alive && !v.gone);
        if (d.pick === 'lowest_hp') allies = A.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp).slice(0, d.count || 1);
        else if (d.pick === 'heroes') allies = A.filter(a => a.hero);
        else allies = d.count ? A.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp).slice(0, d.count) : A;
        if (eff.some(e => ENEMY_EFF[e])) hits = E.filter(v => Math.abs(v.x - u.x) < 160);
        cx = u.x; cz = u.z;
        break;
      }
      case 'self': {
        allies = alliesFor(B, u, d, u, /周圍|附近/.test(d.desc || '') ? Math.max(d.radius || 0, 90) : 0);
        if (!allies.includes(u)) allies.push(u);
        if (d.radius) hits = E.filter(v => ai.dist(v, u) <= d.radius + v.rad);
        cx = u.x; cz = u.z; ctx.fx = u.x; ctx.fz = u.z; ctx.cx = u.x; ctx.cz = u.z;
        break;
      }
      case 'summon': cx = u.x; cz = u.z; allies = eff.some(e => ai.ALLY_EFF[e]) ? [u] : []; break;
    }
    if (tgting !== 'allies' && tgting !== 'self' && tgting !== 'circle' && eff.some(e => ai.ALLY_EFF[e] && e !== 'energy_gain' || e === 'energy_gain')) allies = allies.length ? allies : alliesFor(B, u, d, u, 0);
    if (tgting === 'circle' && supportive && !allies.length) allies = [u];
    /* 特效延遲 */
    const vfx = IDX.vfx[d.vfx] || {}, kind = vfx.kind || 'area';
    const far = tg ? Math.abs(tg.x - u.x) : 0;
    let delay = kind === 'projectile' ? Math.min(0.55, 0.12 + far / 420) : kind === 'line' ? 0.12 : kind === 'chain' ? 0.06 : kind === 'dash' ? 0.2 : kind === 'screen' ? 0.25 : (d.vfx === 'meteor' || d.vfx === 'starfall' || d.vfx === 'arrow_rain' || d.vfx === 'cannon_barrage' || d.vfx === 'lightning_storm') ? 0.32 : 0.08;
    if (isUlt) delay += 0.05;
    B.ev.push({ e: 'fx', key: d.vfx, sk: d, u, x: u.x, z: u.z, tx: cx, tz: cz, tg, hits: hits.slice(), allies: allies.slice(), path, tint: d.tint, scale: d.scale, ult: isUlt, kind, delay, radius: d.radius || 40, el: vfx.element || (u.def.element || 'physical') });
    const hitsN = d.hits || 1;
    B.pending.push({
      t: B.t + delay, fn: () => {
        if (!u.alive && !isUlt) { /* 施放者已倒下：仍完成已出手的技能 */ }
        const dmgPow = supportive ? 0 : rawPw * dmgMul;
        hits.forEach((v, i) => {
          if (!v.alive) return;
          const chainDecay = tgting === 'single' && eff.includes('chain') ? Math.pow(0.82, i) : 1;
          if (dmgPow > 0.05) for (let h = 0; h < hitsN; h++) damage(B, u, v, dmgPow * chainDecay / (hitsN > 1 ? hitsN * 0.8 : 1), { kind: isUlt ? 'ult' : 'skill' });
          eff.forEach(e => { if (ENEMY_EFF[e]) applyEnemyEff(B, u, v, e, ctx); });
          if (eff.includes('blink') && i === 0 && u.alive) { u.x = U.clamp(v.x + (u.team === 0 ? 14 : -14), -295, 295); u.z = v.z; }
        });
        allies.forEach(a => eff.forEach(e => { if (ai.ALLY_EFF[e] && e !== 'energy_gain') applyAllyEff(B, u, a, e, ctx); }));
        if (eff.includes('energy_gain')) (tgting === 'allies' ? allies : [u]).forEach(a => applyAllyEff(B, u, a, 'energy_gain', ctx));
        if (tgting === 'summon' || eff.includes('summon_troops')) summon(B, u, d);
        if (eff.includes('wall')) hits.forEach(v => cc(B, v, 'slow', 3, u));
        if (hits.length && isUlt) B.ev.push({ e: 'shake', a: d.scale === 'huge' ? 7 : 5 });
      }
    });
    passiveTrigger(B, u, 'on_skill', tg);
  }
  function summon(B, u, d) {
    if (B.noSummon) return;
    const sm = d.summon || { unit: u.hero ? 'spear' : 'slime', count: 2, life: 20 };
    const cnt = B.units.filter(v => v.team === u.team && v.summoned && v.alive).length;
    const n = Math.min(sm.count || 2, Math.max(0, 14 - cnt));
    const ud = QY.unitDef(sm.unit); if (!ud) return;
    for (let i = 0; i < n; i++) {
      const st = enemyStats(sm.unit, u.lv, 1, u.hero ? 0.8 : 0.9);
      if (u.hero && st) { st.atk = Math.round(Math.max(st.atk, S.atk(u) * 0.35)); st.hp = Math.round(Math.max(st.hp, u.maxHp * 0.3)); }
      const v = mkUnit(B, { key: sm.unit, kind: ud.kind === 'boss' ? 'monster' : ud.kind, lv: u.lv, stats: st, summoned: true, life: sm.life || 20 }, u.team);
      if (!v) continue;
      const dir = u.team === 0 ? 1 : -1, ang = (i / Math.max(1, n - 1) - 0.5) * 2;
      v.x = U.clamp(u.x + dir * (16 + (i % 2) * 8) + (u.boss ? dir * 20 : 0), -290, 290); v.z = U.clamp(u.z + ang * 30, -58, 58);
      v.summoner = u; v.spawnT = 0.35; v.atkT = 0.6;
      B.units.push(v); B.ev.push({ e: 'summon', u: v });
    }
  }
  /* 騎兵衝鋒撞擊 */
  function chargeImpact(B, u) {
    const ai = AI(), E = ai.foes(B, u).filter(v => ai.dist(u, v) < 30 + v.rad);
    const pw = (u.role === 'cavalry' ? 1.0 : 0.8) * (1 + u.mods.chargeDmg);
    E.slice(0, 4).forEach(v => { damage(B, u, v, pw, { kind: 'skill' }); knock(B, u, v, 1.2, u.x - u.face * 20, u.z); });
    if (E.length) { B.ev.push({ e: 'fx', key: 'charge_dust', sk: { name: '衝鋒' }, u, x: u.x, z: u.z, tx: u.x + u.face * 20, tz: u.z, hits: E, allies: [], kind: 'dash', delay: 0, radius: 30, el: 'earth', small: true }); B.ev.push({ e: 'shake', a: 2 }); }
  }

  /* ---------- 被動 ---------- */
  function passiveMag(B, u, p, scope, target) {
    const ctx = { sk: Object.assign({}, p, { dur: p.dur || (scope === 'perm' ? Infinity : 5), power: p.power || 0.15 }), pw: 0.15, rawPw: 0.15 };
    const wide = /全軍|全隊|友軍|全體|全員|周圍/.test(p.desc || '');
    const A = B.units.filter(v => v.team === u.team && v.alive);
    const tgtAllies = wide ? (/周圍/.test(p.desc) ? A.filter(v => AI().dist(v, u) < 120) : A) : [u];
    (p.effects || []).forEach(e => {
      if (ENEMY_EFF[e]) {
        const vs = target && target.team !== u.team ? [target] : B.units.filter(v => v.team !== u.team && v.alive && AI().dist(v, u) < 90).slice(0, 3);
        vs.forEach(v => applyEnemyEff(B, u, v, e, Object.assign(ctx, { sk: Object.assign({}, ctx.sk, { dur: Math.min(3, p.dur || 2) }) })));
        return;
      }
      if (scope === 'perm') {
        tgtAllies.forEach(a => {
          switch (e) {
            case 'cd_down': a.mods.cdDown += 0.08; break;
            case 'energy_gain': if (a === u) gainEnergy(u, 20); else a.mods.energyGain += 0.1; break;
            case 'buff_atk': a.atk *= 1.12; break; case 'buff_def': a.defn *= 1.12; break; case 'buff_spd': a.mods.atkSpd += 0.1; a.mods.moveSpd += 0.1; break;
            case 'buff_hp': a.maxHp *= 1.12; a.hp = a.maxHp; break; case 'dmg_up': a.mods.dmgUp += 0.1; break; case 'dmg_reduce': a.mods.dmgReduce += 0.1; break;
            case 'crit_up': a.mods.crit += 0.12; break; case 'dodge': a.mods.dodge += 0.1; break; case 'lifesteal': a.mods.lifesteal += 0.1; break;
            case 'heal_up': a.mods.heal += 0.15; break; case 'reflect': a.mods.reflect += 0.12; break;
            case 'shield': a.shield += Math.min(a.maxHp, u.maxHp * 1.5) * 0.12; a.shieldT = 10; break;
            case 'buff_troops': B.units.filter(v => v.team === u.team && !v.hero).forEach(v => { v.atk *= 1.08; v.defn *= 1.08; }); break;
            case 'extra_shot': case 'double_hit': u.pState.extra = true; break;
            case 'regen': a.buffs.push({ k: 'regen', v: 0.01, t: Infinity }); break;
            case 'cc_immune': a.st.ccImmune = 3; break;
            default: applyAllyEff(B, u, a, e, ctx);
          }
        });
        return;
      }
      tgtAllies.forEach(a => {
        if (e === 'shield') shield(B, a, Math.min(a.maxHp, u.maxHp * 1.5) * 0.25, 6);
        else if (e === 'heal') heal(B, u, a, Math.min(a.maxHp, u.maxHp * 1.5) * 0.15);
        else if (e === 'revive') { if (a === u && !u.revived) { u.alive = true; u.revived = true; u.hp = Math.round(u.maxHp * 0.35); u.st = {}; u.dots = []; B.ev.push({ e: 'revive', u }); } }
        else if (e === 'summon_troops') summon(B, u, p);
        else if (e === 'extra_shot' || e === 'double_hit') u.extraHits = (u.extraHits || 0) + 1;
        else applyAllyEff(B, u, a, e, ctx);
      });
    });
    B.ev.push({ e: 'passive', u, name: p.name });
  }
  function startPassive(B, u) {
    const p = u.passive; if (!p) return;
    if (p.trigger === 'always' || p.trigger === 'battle_start') passiveMag(B, u, p, 'perm');
  }
  function passiveTrigger(B, u, trig, other) {
    const p = u.passive; if (!p || !u.alive && trig !== 'on_death') return;
    const ps = u.pState;
    if (trig === 'on_attack' && p.trigger === 'on_attack') { ps.n++; if (ps.extra) u.extraHits = (u.extraHits || 0) + (ps.n % 3 === 0 ? 1 : 0); if (ps.n % 3 === 0) passiveMag(B, u, p, 'once', other); return; }
    if (trig !== p.trigger) return;
    if (trig === 'on_hit') { if (B.t < ps.cd) return; ps.cd = B.t + 3; }
    if (trig === 'on_skill' || trig === 'on_kill' || trig === 'ally_hero_down') { if (B.t < ps.cd) return; ps.cd = B.t + 1; }
    if (trig === 'on_death') { if (ps.fired.death) return; ps.fired.death = 1; }
    passiveMag(B, u, p, 'once', other);
  }
  function passiveTick(B, u, dt) {
    const p = u.passive; if (!p) return; const tr = p.trigger, ps = u.pState;
    const m = /^hp_below_(\d+)/.exec(tr);
    if (m || tr === 'hp_threshold') { const th = m ? +m[1] / 100 : 0.5; if (!ps.fired.hp && u.hp / u.maxHp < th) { ps.fired.hp = 1; passiveMag(B, u, p, 'once'); } return; }
    if (tr === 'every_10s' || tr === 'every_15s') { ps.t += dt; const per = tr === 'every_10s' ? 10 : 15; if (ps.t >= per) { ps.t -= per; passiveMag(B, u, p, 'once'); } return; }
    if (tr === 'time_30s' && !ps.fired.t30 && B.t >= 30) { ps.fired.t30 = 1; passiveMag(B, u, p, 'once'); }
  }

  /* ---------- 死亡 ---------- */
  function kill(B, u, src) {
    if (!u.alive) return;
    passiveTrigger(B, u, 'on_death', src);
    if (u.hp > 0) return; // 被動復活
    u.alive = false; u.hp = 0; u.deathT = B.t; u.act = null; u.dash = null; u.vlift = 0; u.shield = 0;
    B.ev.push({ e: 'death', u, src });
    if (src && src.alive) { src.stat.kills++; if (!(src.killET > B.t - 1)) { src.killET = B.t; gainEnergy(src, EN.onKill); } passiveTrigger(B, src, 'on_kill', u); }
    if (u.hero) B.units.forEach(v => { if (v.team === u.team && v.alive && v.ult) { gainEnergy(v, EN.onAllyHeroDeath); passiveTrigger(B, v, 'ally_hero_down', u); } });
    if (u.boss) B.units.forEach(v => { if (v.team === u.team && v.summoned && v.alive) { v.alive = false; v.gone = true; B.ev.push({ e: 'death', u: v }); } });
  }

  /* ---------- 每步更新 ---------- */
  function tick(B, u, dt) {
    for (const k in u.st) { const s = u.st[k]; if (typeof s === 'number') { u.st[k] = s - dt; if (u.st[k] <= 0) delete u.st[k]; } else if (s && s.t != null) { s.t -= dt; if (s.t <= 0) delete u.st[k]; } }
    for (let i = u.buffs.length - 1; i >= 0; i--) { const b = u.buffs[i]; b.t -= dt; if (b.k === 'regen') { b.acc = (b.acc || 0) + dt; if (b.acc >= 1) { b.acc -= 1; heal(B, u, u, u.maxHp * b.v * (u.boss ? 0.2 : 1), true); } } if (b.t <= 0) u.buffs.splice(i, 1); }
    if (u.shieldT > 0) { u.shieldT -= dt; if (u.shieldT <= 0) u.shield = 0; }
    for (let i = u.dots.length - 1; i >= 0; i--) { const d = u.dots[i]; d.t -= dt; d.tick -= dt; if (d.tick <= 0) { d.tick += 1; damage(B, d.src, u, 1, { flat: d.per, dot: d.type, kind: 'dot' }); if (!u.alive) return; } if (d.t <= 0) u.dots.splice(i, 1); }
    if (u.ult) gainEnergy(u, EN.perSecond * EN_SEC_K * dt);
    u.skills.forEach(s => { if (s.cd > 0) s.cd -= dt; });
    u.atkT -= dt;
    if (u.spawnT > 0) u.spawnT -= dt;
    if (u.life != null) { u.life -= dt; if (u.life <= 0) { u.alive = false; u.gone = true; B.ev.push({ e: 'poof', u }); return; } }
    passiveTick(B, u, dt);
    if (u.boss) bossPhase(B, u);
  }
  function bossPhase(B, u) {
    const ph = u.def.phases || []; const r = u.hp / u.maxHp;
    for (let i = ph.length - 1; i > u.phase; i--) {
      if (r <= ph[i].hpFrom) {
        u.phase = i; u.skills = (ph[i].pattern || []).map(s => skillObj(s, 1, B.rng)); u.skills.forEach(s => s.cd *= 0.4);
        if (ph[i].enrage) { u.atk *= 1 + (ph[i].enrage.atk || 0); u.mods.atkSpd += ph[i].enrage.spd || 0; }
        B.ev.push({ e: 'phase', u, name: ph[i].name, desc: ph[i].desc, idx: i });
        break;
      }
    }
  }
  function hardCC(u) { return u.st.stun > 0 || u.st.freeze > 0 || u.st.airborne > 0 || u.st.down > 0; }
  function startAct(B, u, type, sk, tg) {
    const iv = S.interval(u);
    const a = { type, sk, tg, t: 0, fired: false, tx: tg ? tg.x : u.x, tz: tg ? tg.z : u.z };
    if (type === 'attack') { a.dur = U.clamp(iv * 0.7, 0.3, 0.62); a.hit = a.dur * 0.5; }
    else if (type === 'ult') { a.dur = 1.0; a.hit = 0.42; }
    else { a.dur = u.boss ? 1.05 : 0.72; a.hit = u.boss ? 0.6 : 0.36; }
    u.act = a; u.dvx = 0; u.dvz = 0;
    if (tg && tg !== u) u.face = Math.sign(tg.x - u.x) || u.face;
    u.anim = type === 'attack' ? 'attack' : type === 'ult' ? 'ultimate' : 'skill'; u.animT = 0;
    if (type === 'ult') { u.energy = 0; u.ultReq = false; B.ev.push({ e: 'ult', u, sk: sk.d, tg }); }
    /* 近戰英雄的「躍入／衝入」型技能：先飛身躍到目標身旁再出招 */
    if ((type === 'ult' || type === 'skill') && u.hero && u.range < 60 && tg && tg.team !== u.team && sk.d.targeting !== 'dash' && /躍|衝入|突入|殺入|飛身|跳入|衝向|闖入|衝進/.test(sk.d.desc || '')) {
      const d = Math.abs(tg.x - u.x); if (d > 26) { const s = Math.sign(tg.x - u.x) || u.face; u.dash = { x0: u.x, z0: u.z, x1: U.clamp(tg.x - s * 14, -AI().BOUND_X, AI().BOUND_X), z1: tg.z, t: 0, dur: U.clamp(d / 420, 0.18, 0.4), leap: true }; u.trailT = 0.4; }
    }
    if (type === 'skill' || type === 'ult') B.ev.push({ e: 'cast', u, sk: sk.d, tg, ult: type === 'ult', dur: a.hit });
  }
  function fireAttack(B, u, tg) {
    if (!tg || !tg.alive) return;
    gainEnergy(u, EN.perBasicAttack * EN_ATK_K);
    const extra = u.extraHits > 0 ? (u.extraHits--, 1) : 0;
    if (u.range >= 60) {
      const kind = u.key === 'catapult' ? 'rock' : u.key === 'musketeer' || (u.def.skills && /gun|musket|cannon|槍|砲/.test(JSON.stringify(u.def.skills[0] || {}))) && u.role === 'archer' ? 'bullet' : u.role === 'archer' ? 'arrow' : 'orb';
      for (let i = 0; i <= extra; i++) B.projs.push({ src: u, dst: tg, x: u.x + u.face * 8, z: u.z, y: u.boss ? 30 : 12, tx: tg.x, tz: tg.z, sp: kind === 'rock' ? 200 : kind === 'bullet' ? 520 : 330, kind, el: u.def.element || 'physical', t: -i * 0.12, d0: Math.abs(tg.x - u.x) + 1 });
      B.ev.push({ e: 'shoot', u, kind });
    } else {
      damage(B, u, tg, 1, { basic: true });
      if (extra && tg.alive) damage(B, u, tg, 0.6, { basic: true });
      if (u.mods.burnOnHit && B.rng() < u.mods.burnOnHit) dot(B, u, tg, 'burn', 3);
      B.ev.push({ e: 'melee', u, tg });
    }
    passiveTrigger(B, u, 'on_attack', tg);
  }
  /* ---------- 組合技 ---------- */
  const COMBOS = () => window.COMBOS || [];
  function comboMembers(B, team, c) { const M = c.members.map(k => B.units.find(v => v.team === team && v.key === k && v.hero && v.alive && !v.gone)); return M.every(Boolean) ? M : null; }
  /* 隊友還差一點就集滿時，先忍住個人大招（最多等 5 秒） */
  function comboHold(B, u) {
    if (!u.hero || B.noCombo) return false;
    for (const c of COMBOS()) { if (c.members.indexOf(u.key) < 0 || (B.comboCd[u.team + c.key] || 0) > B.t) continue; const M = comboMembers(B, u.team, c); if (M && M.some(m => m.energy < 100) && B.t - (u.fullAt || B.t) < 5) return true; }
    return false;
  }
  function comboCheck(B) {
    if (B.noCombo) return;
    for (const team of [0, 1]) for (const c of COMBOS()) {
      if ((B.comboCd[team + c.key] || 0) > B.t) continue;
      const M = comboMembers(B, team, c); if (!M) continue;
      if (M.every(m => m.energy >= 100 && !hardCC(m) && !(m.act && m.act.type === 'ult'))) fireCombo(B, team, c, M);
    }
  }
  function fireCombo(B, team, c, M) {
    M.forEach(m => { m.energy = 0; m.act = null; m.anim = 'ultimate'; m.fullAt = null; });
    B.comboCd[team + c.key] = B.t + 30;
    B.ev.push({ e: 'combo', team, c, members: M });
    const src = M[0];
    B.pending.push({ t: B.t + 1.0, fn: () => {
      const E = B.units.filter(v => v.team !== team && v.alive && !v.gone); if (!E.length) return;
      M.forEach((m, i) => { if (!m.alive) return; const tg = E[Math.floor(B.rng() * E.length)], key = c.vfx[i % c.vfx.length];
        B.ev.push({ e: 'fx', key, sk: { name: c.name, vfx: key }, u: m, x: m.x, z: m.z, tx: tg.x, tz: tg.z, tg, hits: [], allies: [], ult: true, combo: true, kind: 'ult', delay: i * 0.14, radius: 90, el: c.el }); });
      const atkAvg = M.reduce((s, m) => s + S.atk(m), 0) / M.length, pw = c.power * (1 + 0.15 * (M.length - 3));
      E.forEach(v => { damage(B, src, v, pw, { kind: 'ult', flat: atkAvg }); if (c.stun && v.alive) cc(B, v, 'stun', c.stun, src); });
      const A = B.units.filter(a => a.team === team && a.alive && !a.gone);
      if (c.buff) A.forEach(a => buff(a, 'atk', c.buff, 8));
      if (c.heal) A.forEach(a => heal(B, src, a, a.maxHp * c.heal, true));
      M.forEach(m => { m.stat.dmg += 0; });
      B.ev.push({ e: 'shake', a: 9 });
    } });
  }
  function think(B, u, dt) {
    if (u.spawnT > 0) return;
    if (u.dash) { const d = u.dash; d.t += dt; const k = Math.min(1, d.t / d.dur); u.x = U.lerp(d.x0, d.x1, k); u.z = U.lerp(d.z0, d.z1, k); u.vlift = d.leap ? Math.sin(k * Math.PI) * 24 : 0; if (k >= 1) { u.dash = null; u.vlift = 0; if (d.leap) B.ev.push({ e: 'kb', u }); } return; }
    if (u.kb) { u.x += u.kb.vx * dt; u.z += u.kb.vz * dt; u.kb.t -= dt; if (u.kb.t <= 0) u.kb = null; }
    if (hardCC(u)) { u.dvx = 0; u.dvz = 0; if (u.act && u.act.type !== 'ult') u.act = null; else if (u.act) advance(B, u, dt); return; }
    if (u.act) { advance(B, u, dt); return; }
    const ai = AI();
    if (u.st.fear > 0) { const s = u.st.fearSrc || { x: u.x + u.face * 10, z: u.z }; const dx = u.x - s.x, dz = u.z - s.z, d = Math.hypot(dx, dz) || 1; u.dvx = dx / d * 0.8; u.dvz = dz / d * 0.8; u.anim = 'walk'; return; }
    u.retT -= dt;
    if (!u.target || !u.target.alive || u.target.gone || u.retT <= 0 || u.target.st.stealth > 0) { u.target = ai.pickTarget(B, u); u.retT = 0.5 + B.rng() * 0.3; }
    const silenced = u.st.silence > 0;
    if (u.energy >= 100) { if (u.fullAt == null) u.fullAt = B.t; } else u.fullAt = null;
    if (u.ult && u.energy >= 100 && !silenced && (!B.manual || u.team === 1 || u.ultReq) && !comboHold(B, u)) {
      const tg = ai.skillTarget(B, u, u.ult.d); if (tg) { startAct(B, u, 'ult', u.ult, tg); return; }
    }
    if (!silenced) for (const s of u.skills) {
      if (s.cd > 0) continue;
      const tg = ai.skillTarget(B, u, s.d);
      if (tg) { s.cd = (s.d.cd || 10) * Math.max(0.5, 1 - u.mods.cdDown); startAct(B, u, 'skill', s, tg); return; }
    }
    if (!u.target) { u.dvx = 0; u.dvz = 0; u.anim = 'idle'; return; }
    ai.move(B, u, dt);
    if (!u.kiting && !u.charging && u.target && ai.inRange(u, u.target)) {
      u.dvx = 0; u.dvz = 0;
      if (u.atkT <= 0) { u.atkT = S.interval(u); startAct(B, u, 'attack', null, u.target); return; }
    }
  }
  function advance(B, u, dt) {
    const a = u.act; a.t += dt;
    if (!a.fired && a.t >= a.hit) {
      a.fired = true;
      if (a.type === 'attack') fireAttack(B, u, a.tg && a.tg.alive ? a.tg : u.target);
      else { let tg = a.tg; if (tg && !tg.alive && tg !== u) tg = (u.target && u.target.alive) ? u.target : AI().nearest(u, AI().foes(B, u)) || tg; if (tg) applySkill(B, u, a.sk, tg); }
    }
    if (a.t >= a.dur) { u.act = null; }
  }
  function physics(B, dt) {
    const L = B.units, n = L.length;
    for (const u of L) {
      if (!u.alive || u.gone) continue;
      const px = u.x, pz = u.z;
      if (!u.act && !u.dash && !hardCC(u) && !(u.spawnT > 0)) {
        let vx = u.dvx, vz = u.dvz;
        if (B.cx != null && B.t > 1.5) {
          const dx = B.cx - u.x, ax = Math.abs(dx), moving = vx || vz;
          if (ax > 38 && (moving || ax > 62)) vx += Math.sign(dx) * Math.min(B.noSummon ? 0.85 : 0.7, (ax - 38) / 90);
          if (moving) vz += U.clamp((B.cz - u.z) / 160, -0.25, 0.25);
          const m = Math.hypot(vx, vz); if (m > 1.6) { vx = vx / m * 1.6; vz = vz / m * 1.6; }
        }
        const sp = S.move(u); u.x += vx * sp * dt; u.z += vz * sp * dt;
      }
      u._px = px; u._pz = pz;
    }
    for (let i = 0; i < n; i++) {
      const a = L[i]; if (!a.alive || a.gone || a.dash) continue;
      for (let j = i + 1; j < n; j++) {
        const b = L[j]; if (!b.alive || b.gone || b.dash) continue;
        const dx = b.x - a.x; if (dx > 50 || dx < -50) continue;
        const dz = (b.z - a.z) * 1.4, d = Math.hypot(dx, dz), min = (a.rad + b.rad) * (a.team === b.team ? 0.95 : 0.85);
        if (d < min && d > 0.001) {
          /* fa：a 承擔的推移比例（頭目幾乎不動、出招中的單位較穩） */
          const fa = a.boss ? 0.04 : b.boss ? 0.96 : (a.act && !b.act) ? 0.3 : (b.act && !a.act) ? 0.7 : (a.big && !b.big) ? 0.3 : (b.big && !a.big) ? 0.7 : 0.5;
          const ov = (min - d) * 0.7, nx = dx / d, nz = dz / d;
          a.x -= nx * ov * fa; a.z -= nz * ov * fa / 1.4;
          b.x += nx * ov * (1 - fa); b.z += nz * ov * (1 - fa) / 1.4;
        } else if (d <= 0.001) { a.z -= 0.5; b.z += 0.5; }
      }
    }
    for (const u of L) {
      if (!u.alive || u.gone) continue;
      u.x = U.clamp(u.x, -AI().BOUND_X, AI().BOUND_X); u.z = U.clamp(u.z, -AI().BOUND_Z, AI().BOUND_Z);
      const mvd = Math.hypot(u.x - u._px, u.z - u._pz) / dt; u.mv = u.mv * 0.6 + mvd * 0.4;
      if (!u.act) { if (Math.abs(u.dvx) > 0.15 && !u.kiting) u.face = Math.sign(u.dvx); else if (u.target && u.mv < 8) u.face = Math.sign(u.target.x - u.x) || u.face; }
      if (!u.act && !hardCC(u)) u.anim = u.mv > 6 ? 'walk' : 'idle';
      else if (hardCC(u) && !u.act) u.anim = u.st.down > 0 ? 'hurt' : 'hurt';
    }
  }
  function updateProjs(B, dt) {
    for (let i = B.projs.length - 1; i >= 0; i--) {
      const p = B.projs[i]; p.t += dt; if (p.t < 0) continue;
      const tx = p.dst.alive ? p.dst.x : p.tx, tz = p.dst.alive ? p.dst.z : p.tz; p.tx = tx; p.tz = tz;
      const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz), step = p.sp * dt;
      if (d <= step + 2) {
        B.projs.splice(i, 1);
        if (p.dst.alive) { damage(B, p.src, p.dst, 1, { basic: true }); if (p.src.mods.burnOnHit && B.rng() < p.src.mods.burnOnHit) dot(B, p.src, p.dst, 'burn', 3); if (p.kind === 'rock') { B.units.filter(v => v.team === p.dst.team && v !== p.dst && v.alive && Math.hypot(v.x - tx, v.z - tz) < 22).forEach(v => damage(B, p.src, v, 0.5, { basic: true })); } }
        B.ev.push({ e: 'pimpact', x: tx, z: tz, kind: p.kind, el: p.el, src: p.src });
        continue;
      }
      p.x += dx / d * step; p.z += dz / d * step;
    }
  }
  function checkEnd(B) {
    const cnt = t => B.units.filter(u => u.team === t && u.alive && !u.gone && !u.summoned).length;
    const a = cnt(0), e = cnt(1);
    if (e === 0) return finish(B, true);
    if (a === 0) return finish(B, false);
    if (B.t >= B.timeLimit) {
      if (B.timeout === 'hp') { const hp = t => B.units.filter(u => u.team === t && u.alive).reduce((s, u) => s + u.hp, 0) / Math.max(1, B.startHp[t]); return finish(B, hp(0) >= hp(1), true); }
      return finish(B, false, true);
    }
  }
  function finish(B, win, timeout) {
    B.over = true;
    const mine = B.units.filter(u => u.team === 0 && !u.summoned);
    const heroes = mine.filter(u => u.hero), dead = heroes.filter(u => !u.alive).length;
    const score = u => u.stat.dmg + u.stat.heal * 1.2 + u.stat.taken * 0.35 + u.stat.kills * 200;
    const pool = heroes.length ? heroes : mine;
    const mvp = pool.slice().sort((a, b) => score(b) - score(a))[0] || null;
    let stars = 0; if (win) { stars = 1; if (dead <= 2) stars = 2; if (dead === 0 && B.t <= 60) stars = 3; }
    B.result = { win, timeout: !!timeout, time: B.t, stars, mvp, heroDead: dead, alive: mine.filter(u => u.alive).length, total: mine.length, enemyAlive: B.units.filter(u => u.team === 1 && u.alive && !u.summoned).length };
    B.units.forEach(u => { if (u.alive && u.team === (win ? 0 : 1)) { u.anim = 'victory'; u.act = null; u.animT = B.rng(); } });
    B.ev.push({ e: 'end', win });
  }
  function step(B) {
    if (B.over) return;
    const dt = B.dt; B.t += dt; B.steps++;
    for (let i = B.pending.length - 1; i >= 0; i--) if (B.pending[i].t <= B.t) { const p = B.pending.splice(i, 1)[0]; p.fn(); }
    const L = B.units;
    /* 戰場重心：讓雙方往中間擠成一團大混戰，而不是散在畫面兩側 */
    { let sx = 0, sz = 0, n = 0; for (const u of L) if (u.alive && !u.gone) { sx += u.x; sz += u.z; n++; } if (n) { B.cx = sx / n; B.cz = sz / n; } }
    for (let i = 0; i < L.length; i++) { const u = L[i]; if (u.alive && !u.gone) tick(B, u, dt); }
    for (let i = 0; i < L.length; i++) { const u = L[i]; if (u.alive && !u.gone) think(B, u, dt); }
    comboCheck(B);
    physics(B, dt);
    updateProjs(B, dt);
    checkEnd(B);
  }
  /* 快速模擬（測試／掃蕩） */
  function simulate(o, maxT) { const B = create(o); let n = 0; while (!B.over && n < (maxT || 200) * 30) { step(B); B.ev.length = 0; n++; } return B; }

  QY.Battle = { create, step, simulate, computeSynergy, enemyStats, chargeImpact, damage, S, FRONT, ROWGAP, LANES, CC_NAME, hardCC };
})();
