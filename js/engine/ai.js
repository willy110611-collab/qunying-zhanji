/* 群英戰記 — 戰鬥 AI：依職業走位（battle.movement）與選擇目標（battle.targeting） */
(function () {
  'use strict';
  const QY = window.QY, U = QY.U;
  const BOUND_X = 205, BOUND_Z = 54;
  const BACK_ROLES = { mage: 3, archer: 2, support: 1 };
  const RANGED = { archer: 1, mage: 1, support: 1 };

  const dist = (a, b) => Math.hypot(a.x - b.x, (a.z - b.z) * 1.15);
  const alive = u => u.alive && !u.gone;
  function foes(B, u) { return B.units.filter(v => v.team !== u.team && alive(v) && !(v.st.stealth > 0 && dist(u, v) > 40) && !(v.st.flying > 0 && !RANGED[u.role] && u.range < 60)); }
  function friends(B, u, self) { return B.units.filter(v => v.team === u.team && alive(v) && (self || v !== u)); }
  function nearest(u, list) { let b = null, bd = 1e9; for (const v of list) { const d = dist(u, v); if (d < bd) { bd = d; b = v; } } return b; }
  function reach(u, v) { return u.range + (v.rad || 7) * 0.6 + 4; }
  function inRange(u, v) { return dist(u, v) <= reach(u, v); }
  function densest(list, r) { let b = null, bn = -1; for (const v of list) { let n = 0; for (const w of list) if (Math.abs(v.x - w.x) < r && dist(v, w) < r) n++; if (n > bn) { bn = n; b = v; } } return b; }
  function backline(list) {
    let best = null, bp = -1;
    for (const v of list) { const p = (BACK_ROLES[v.role] || 0) * 1000 - v.hp / v.maxHp * 100 + (v.hero ? 50 : 0); if (p > bp) { bp = p; best = v; } }
    return best;
  }
  function frontX(list, dir) { let x = dir > 0 ? 1e9 : -1e9; list.forEach(v => { if (dir > 0 ? v.x < x : v.x > x) x = v.x; }); return x; }
  function backX(list, dir) { let x = dir > 0 ? -1e9 : 1e9; list.forEach(v => { if (dir > 0 ? v.x > x : v.x < x) x = v.x; }); return x; }

  /* ---------- 選擇普攻目標 ---------- */
  function pickTarget(B, u) {
    if (u.st.taunt && u.st.taunt.src && alive(u.st.taunt.src)) return u.st.taunt.src;
    const E = foes(B, u); if (!E.length) return null;
    const role = u.boss ? 'boss' : u.role;
    switch (role) {
      case 'tank': {
        const backAllies = new Set(friends(B, u).filter(a => a.row >= 3 || RANGED[a.role]));
        const raider = E.filter(e => e.target && backAllies.has(e.target) && dist(u, e) < 140);
        return raider.length ? nearest(u, raider) : nearest(u, E);
      }
      case 'warrior': case 'cavalry': {
        if (u.beh.phase === 'charge' && u.beh.tgt && alive(u.beh.tgt)) return u.beh.tgt;
        const near = E.filter(e => dist(u, e) <= reach(u, e) + 30);
        if (near.length) return near.reduce((a, b) => a.hp / a.maxHp < b.hp / b.maxHp ? a : b);
        return nearest(u, E);
      }
      case 'assassin': return backline(E) || nearest(u, E);
      case 'archer': { const inR = E.filter(e => inRange(u, e)); if (inR.length) return inR.reduce((a, b) => (dist(u, a) + a.hp * 0.001 < dist(u, b) + b.hp * 0.001 ? a : b)); return nearest(u, E); }
      case 'mage': { const inR = E.filter(e => dist(u, e) < u.range * 1.3); return densest(inR.length ? inR : E, 60) || nearest(u, E); }
      default: return nearest(u, E);
    }
  }

  /* ---------- 技能目標（回傳目標單位或 null 表示不放） ---------- */
  const ALLY_EFF = { heal: 1, regen: 1, shield: 1, cleanse: 1, revive: 1, buff_atk: 1, buff_def: 1, buff_spd: 1, buff_hp: 1, dodge: 1, crit_up: 1, invuln: 1, reflect: 1, lifesteal: 1, dmg_up: 1, dmg_reduce: 1, heal_up: 1, cc_immune: 1, stealth: 1, energy_gain: 1, cd_down: 1, reset_cd: 1, buff_troops: 1, extra_shot: 1, double_hit: 1, blink: 0 };
  function isSupportive(sk) { const ef = sk.effects || []; return ef.length > 0 && ef.every(e => ALLY_EFF[e]); }
  function skillTarget(B, u, sk) {
    const tg = sk.targeting || 'single', E = foes(B, u);
    if (!E.length && !['allies', 'self', 'summon'].includes(tg)) return null;
    if (tg === 'allies' || (tg === 'circle' && isSupportive(sk))) {
      const A = friends(B, u, true);
      const ef = sk.effects || [];
      if (ef.includes('revive') && B.units.some(v => v.team === u.team && !v.alive && v.hero && !v.revived)) return u;
      if (ef.includes('heal') && !ef.some(e => e !== 'heal' && e !== 'regen')) { const low = A.filter(a => a.hp / a.maxHp < 0.8); return low.length ? low.reduce((a, b) => a.hp / a.maxHp < b.hp / b.maxHp ? a : b) : null; }
      const nearE = nearest(u, E); if (!nearE || dist(u, nearE) > 220) return null;
      return u;
    }
    if (tg === 'self' || tg === 'summon') { const nearE = nearest(u, E); return nearE && dist(u, nearE) < Math.max(200, (sk.radius || 0) + 60) ? u : null; }
    if (tg === 'all_enemies') return B.t > 2 ? (u.target && alive(u.target) ? u.target : nearest(u, E)) : null;
    const t0 = (u.target && alive(u.target) && u.target.team !== u.team) ? u.target : nearest(u, E);
    if (!t0) return null;
    const d = dist(u, t0);
    let maxR;
    switch (tg) {
      case 'line': maxR = Math.max(u.range, Math.min(sk.length || 240, 220)) + 10; break;
      case 'cone': maxR = Math.max(u.range + 10, (sk.radius || 70) * 0.9); break;
      case 'dash': maxR = 230; break;
      case 'circle': { maxR = Math.max(u.range, 70) + (sk.radius || 40) * 0.5; if (u.role === 'mage' || u.role === 'archer' || u.role === 'support') { const c = densest(E.filter(e => dist(u, e) < maxR), (sk.radius || 50)); return c || null; } break; }
      default: maxR = Math.max(u.range, 60) + 20;
    }
    return d <= maxR ? t0 : null;
  }

  /* ---------- 走位：設定 u.dvx/u.dvz（-1..1 方向 × 倍率），並回傳是否可普攻 ---------- */
  function steer(u, tx, tz, mult) {
    const dx = tx - u.x, dz = tz - u.z, d = Math.hypot(dx, dz);
    if (d < 2) { u.dvx = 0; u.dvz = 0; return d; }
    const m = mult || 1; u.dvx = dx / d * m; u.dvz = dz / d * m; return d;
  }
  function approach(u, t, keep) {
    const d = dist(u, t), want = keep != null ? keep : reach(u, t) - 2;
    if (d <= want) { u.dvx = 0; u.dvz = 0; return true; }
    const laneBias = u.role === 'tank' ? 0.5 : 0.85;
    steer(u, t.x, u.z + (t.z - u.z) * laneBias, 1);
    return false;
  }
  function move(B, u, dt) {
    const dir = u.team === 0 ? 1 : -1, b = u.beh, t = u.target;
    u.dvx = 0; u.dvz = 0;
    if (u.boss) { if (t) return approach(u, t); return false; }
    const E = foes(B, u);
    if (!t || !E.length) return false;
    const beh = (B.movement[u.role] || {}).behavior || 'push_front';
    const nE = nearest(u, E), dN = nE ? dist(u, nE) : 999;
    switch (beh) {
      case 'push_front': return approach(u, t);
      case 'follow_tank': {
        if (dN > 150 && B.t < 20) {
          const tanks = friends(B, u).filter(a => a.role === 'tank');
          const lead = tanks.length ? tanks.reduce((a, c) => (dir > 0 ? c.x > a.x : c.x < a.x) ? c : a) : null;
          if (lead) { steer(u, lead.x - dir * 20, u.z + (lead.z - u.z) * 0.2, 1); if (dir > 0 ? u.x > lead.x - dir * 20 : u.x < lead.x - dir * 20) { u.dvx = 0; } return false; }
        }
        return approach(u, t);
      }
      case 'flank': {
        if (!b.phase) b.phase = 'wait';
        if (b.phase === 'wait') { if (B.t >= (B.movement.assassin.delay || 1.5)) { b.phase = 'flank'; b.side = u.z === 0 ? (u.id % 2 ? 1 : -1) : Math.sign(u.z); } else return false; }
        if (b.phase === 'flank') {
          const bx = backX(E, dir), lane = b.side * (B.movement.assassin.flankLaneZ || 60) * 0.95;
          if (Math.abs(u.z - lane) > 6 && Math.abs(u.x - t.x) > 60) { steer(u, u.x + dir * 30, lane, 1.1); return false; }
          if ((dir > 0 ? u.x < bx - 10 : u.x > bx + 10) && Math.abs(u.x - t.x) > 40) { steer(u, bx + dir * 12, lane, 1.15); if (dist(u, t) < reach(u, t) + 4) { b.phase = 'dive'; } return false; }
          b.phase = 'dive';
        }
        return approach(u, t);
      }
      case 'kite': {
        const d = dist(u, t), R = u.range;
        if (!B.noSummon && nE && dN < R * (B.movement.archer.kiteAt || 0.4) && Math.abs(u.x) < BOUND_X - 20 && Math.abs(u.x - (B.cx || 0)) < 110 && !(b.kiteCD > B.t)) {
          if (!u.kiting) b.kiteStart = B.t;
          if (B.t - b.kiteStart > 1.2) { b.kiteCD = B.t + 3; u.kiting = false; return dist(u, t) <= reach(u, t); }
          steer(u, u.x - dir * 40, u.z + (u.z - nE.z) * 0.5, 0.9); u.kiting = true; return false;
        }
        u.kiting = false;
        if (d > R * (B.movement.archer.holdAt || 0.9)) { steer(u, t.x, u.z + (t.z - u.z) * 0.6, 1); return d <= reach(u, t); }
        return true;
      }
      case 'hold_back': {
        const d = dist(u, t);
        if (!B.noSummon && nE && dN < 26 && Math.abs(u.x) < BOUND_X - 20) { steer(u, u.x - dir * 30, u.z, 0.8); return false; }
        if (d > u.range * 0.88) { steer(u, t.x, u.z + (t.z - u.z) * 0.5, 1); return d <= reach(u, t); }
        return true;
      }
      case 'trail': {
        const A = friends(B, u); if (!A.length) return approach(u, t);
        let cx = 0, cz = 0; A.forEach(a => { cx += a.x; cz += a.z; }); cx /= A.length; cz /= A.length;
        const hurt = A.filter(a => a.hp / a.maxHp < 0.7).sort((a, c) => a.hp / a.maxHp - c.hp / c.maxHp)[0];
        const gx = (hurt ? hurt.x : cx) - dir * (B.movement.support.trailGap || 40), gz = hurt ? hurt.z : u.z + (cz - u.z) * 0.3;
        if (!B.noSummon && nE && dN < 24) { steer(u, u.x - dir * 30, u.z, 0.8); return false; }
        const d = Math.hypot(gx - u.x, gz - u.z);
        if (d > 8) steer(u, gx, gz, d > 30 ? 1 : 0.6);
        return dist(u, t) <= reach(u, t);
      }
      case 'charge': {
        const mv = B.movement.cavalry || {};
        if (!b.phase) { b.phase = 'charge'; b.t0 = B.t; b.hitSet = new Set(); b.side = u.z === 0 ? (u.id % 2 ? 1 : -1) : Math.sign(u.z); }
        if (b.phase === 'charge') {
          if (!b.tgt || !alive(b.tgt)) {
            const ranged = E.filter(e => RANGED[e.role]);
            b.tgt = (ranged.length ? ranged : E).reduce((a, c) => Math.abs(c.z) * 2 + (dir > 0 ? c.x : -c.x) * 0.3 > Math.abs(a.z) * 2 + (dir > 0 ? a.x : -a.x) * 0.3 ? c : a);
            u.target = b.tgt;
          }
          const tg = b.tgt, far = Math.abs(tg.x - u.x) > 120;
          steer(u, far ? (u.x + tg.x) / 2 : tg.x, far ? b.side * 56 : tg.z, mv.chargeMult || 1.6);
          u.charging = true;
          if (dist(u, tg) <= reach(u, tg) + 2 || B.t - b.t0 > 7) { b.phase = 'fight'; b.t1 = B.t; u.charging = false; QY.Battle.chargeImpact(B, u); }
          return false;
        }
        if (b.phase === 'fight') {
          if (B.t - b.t1 > 6) { b.phase = 'return'; b.t2 = B.t; }
          return approach(u, t);
        }
        if (b.phase === 'return') {
          const A = friends(B, u); const home = A.length ? backX(A, -dir) : u.x - dir * 60;
          steer(u, home - dir * 10, b.side * 50, 1.2);
          if (B.t - b.t2 > 2.2 || Math.abs(u.x - home) < 15) { b.phase = 'cool'; }
          return false;
        }
        if (b.phase === 'cool') {
          if (B.t - b.t0 >= (mv.reChargeCd || 12)) { b.phase = 'charge'; b.t0 = B.t; b.tgt = null; b.hitSet = new Set(); }
          return approach(u, t);
        }
        return approach(u, t);
      }
      default: return approach(u, t);
    }
  }

  QY.AI = { pickTarget, skillTarget, move, foes, friends, nearest, dist, densest, inRange, reach, isSupportive, ALLY_EFF, BOUND_X, BOUND_Z, RANGED };
})();
