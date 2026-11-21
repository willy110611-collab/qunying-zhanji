/* 群英戰記 — 存檔、資源、英雄養成數值、陣型 */
(function () {
  'use strict';
  const QY = window.QY, U = QY.U, D = QY.D, F = QY.F, IDX = QY.IDX;
  const KEY = 'qunying_save_v1';
  let S = null;

  function emptyGrid() { return [0, 1, 2, 3, 4].map(() => [null, null, null, null, null]); }
  function fresh() {
    const s = {
      v: 1, created: Date.now(), lastSeen: Date.now(),
      res: { gold: 5000, crystal: 600, hero_exp: 2000, recruit_scroll: 3, hero_ticket: 1, skill_book: 5, enhance_stone: 10, pickaxe: 30, bomb: 2, drill: 1, star_essence: 0, universal_shard: 0, barracks_plan: 0, refine_crystal: 0, arena_medal: 0, tower_token: 0, expedition_badge: 0 },
      acct: { lv: 1, exp: 0 },
      heroes: {}, shards: {},
      gear: [], gearSeq: 1,
      barracks: { lv: 1, refine: {} },
      formation: { cur: 0, presets: [emptyGrid(), emptyGrid(), emptyGrid()] },
      campaign: { cleared: 0, stars: {}, chapter: 1 },
      idle: { last: Date.now(), quickDay: '', quickUsed: 0 },
      recruit: { pity: 0, pity10: 0, freeNormalDay: '', free48: 0, total: 0, wish: [] },
      tower: { floor: 1 },
      arena: { rating: 1000, day: '', attempts: 5, opps: null, wins: 0 },
      dungeons: { day: '', used: {}, cleared: {} },
      mine: { seed: (Math.random() * 1e9) | 0, dug: {}, hits: {}, depth: 0, regenT: Date.now(), dugToday: 0, best: 0 },
      exped: { day: '', offers: [], active: [], refreshUsed: 0 },
      quests: { day: '', prog: {}, claimed: {}, activity: 0, chest: false },
      codex: { fossils: 0 },
      settings: { cine: 'full', quality: 'high', speed: 1, manualUlt: false, shake: true, nums: true },
      stats: { battles: 0, wins: 0 }
    };
    (D.starterHeroes || ['mulan', 'nightingale', 'kohaku']).forEach(k => addHero(s, k));
    autoFill(s, s.formation.presets[0]);
    return s;
  }
  function addHero(s, key) {
    const h = IDX.hero[key]; if (!h) return null;
    if (s.heroes[key]) return s.heroes[key];
    s.heroes[key] = { lv: 1, star: F.startStar(h.rarity), skills: [1, 1, 1, 1], gear: { weapon: null, armor: null, helm: null, accessory: null }, got: Date.now() };
    return s.heroes[key];
  }
  function load() {
    try { const raw = localStorage.getItem(KEY); S = raw ? hydrate(JSON.parse(raw)) : fresh(); } catch (e) { console.warn('存檔讀取失敗，建立新存檔', e); S = fresh(); }
    QY.S = S; return S;
  }
  function hydrate(o) {
    const f = fresh();
    if (!o || typeof o !== 'object') return f;
    const deep = (d, s) => { Object.keys(s).forEach(k => { if (d[k] === undefined) d[k] = s[k]; else if (s[k] && typeof s[k] === 'object' && !Array.isArray(s[k]) && d[k] && typeof d[k] === 'object' && !Array.isArray(d[k])) deep(d[k], s[k]); }); };
    if (o.heroes && Object.keys(o.heroes).length) delete f.heroes;
    deep(o, f);
    Object.keys(o.heroes || {}).forEach(k => { if (!IDX.hero[k]) delete o.heroes[k]; else { const h = o.heroes[k]; h.skills = h.skills || [1, 1, 1, 1]; h.gear = h.gear || { weapon: null, armor: null, helm: null, accessory: null }; } });
    return o;
  }
  let saveT = 0;
  function save(now) {
    if (!S) return;
    const doit = () => { try { S.lastSeen = Date.now(); localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 無法存檔仍可遊玩 */ } };
    clearTimeout(saveT); if (now) doit(); else saveT = setTimeout(doit, 300);
  }
  function exportSave() { return btoa(unescape(encodeURIComponent(JSON.stringify(S)))); }
  function importSave(str) {
    str = String(str || '').trim();
    let o; try { o = JSON.parse(decodeURIComponent(escape(atob(str)))); } catch (e) { try { o = JSON.parse(str); } catch (e2) { return false; } }
    if (!o || !o.res || !o.heroes) return false;
    S = hydrate(o); QY.S = S; save(true); return true;
  }
  function reset() { S = fresh(); QY.S = S; save(true); }

  /* ---------- 資源 ---------- */
  const DEV = () => !!(S && S.settings && S.settings.dev);
  const MONEY = { gold: 1, crystal: 1, hero_exp: 1 };
  const INF = k => !!(S && S.settings && S.settings.infMoney && MONEY[k]);
  const has = (k, n) => DEV() || INF(k) || (S.res[k] || 0) >= n;
  function can(cost) { return Object.keys(cost || {}).every(k => !cost[k] || has(k, cost[k])); }
  function spend(cost) { if (DEV()) { save(); QY.emit('res'); return true; } if (!can(cost)) return false; Object.keys(cost).forEach(k => { if (cost[k] && !INF(k)) S.res[k] = (S.res[k] || 0) - cost[k]; }); save(); QY.emit('res'); return true; }
  function give(rew, mult) {
    const got = {};
    Object.keys(rew || {}).forEach(k => {
      let v = rew[k]; if (typeof v !== 'number') return; v = Math.round(v * (mult || 1)); if (!v) return;
      if (k === 'acct_exp') { addAcctExp(v); got[k] = v; return; }
      if (k === 'heroExp') { S.res.hero_exp = (S.res.hero_exp || 0) + v; got.hero_exp = (got.hero_exp || 0) + v; return; }
      if (k === 'hero_shard_random') { for (let i = 0; i < v; i++) { const h = U.pick(D.heroes); S.shards[h.key] = (S.shards[h.key] || 0) + 1; } got[k] = v; return; }
      if (k === 'gem_random') { for (let i = 0; i < v; i++) { const g = U.pick(['gem_ruby', 'gem_sapphire', 'gem_emerald', 'gem_topaz', 'gem_amethyst', 'gem_diamond']); S.res[g] = (S.res[g] || 0) + 1; } got[k] = v; return; }
      if (k === 'gear_drops') { for (let i = 0; i < v; i++) QY.Sys && QY.Sys.rollGear && QY.Sys.rollGear(); got[k] = v; return; }
      if (k === 'codex_fossil') { S.codex.fossils += v; got[k] = v; return; }
      S.res[k] = (S.res[k] || 0) + v; got[k] = (got[k] || 0) + v;
    });
    save(); QY.emit('res'); return got;
  }
  function addAcctExp(n) {
    const a = S.acct; a.exp += n; let up = 0;
    while (a.lv < 80 && a.exp >= F.acctExpNext(a.lv)) { a.exp -= F.acctExpNext(a.lv); a.lv++; up++; }
    if (up) QY.emit('acctUp', a.lv);
    return up;
  }

  /* ---------- 英雄數值 ---------- */
  function gearOf(h) { return Object.values(h.gear || {}).map(id => S.gear.find(g => g.id === id)).filter(Boolean); }
  function gearStats(g) {
    const P = D.progression.gear, R = P.rarities.find(r => r.key === g.rarity) || P.rarities[0], base = P.base[g.slot] || {};
    const k = (1 + 0.07 * (g.lv - 1)) * R.mult * (1 + 0.06 * (g.enh || 0)), o = {};
    Object.keys(base).forEach(s => { o[s] = base[s] * k; });
    if (o.crit) o.crit = Math.min(0.25, o.crit);
    return o;
  }
  function setBonus(h) {
    const cnt = {}, o = {};
    gearOf(h).forEach(g => { if (g.set) cnt[g.set] = (cnt[g.set] || 0) + 1; });
    (D.progression.gear.sets || []).forEach(st => { const n = cnt[st.key] || 0; Object.keys(st.pieces).forEach(p => { if (n >= +p) Object.assign(o, Object.keys(st.pieces[p]).reduce((a, k) => (a[k] = (o[k] || 0) + st.pieces[p][k], a), {})); }); });
    return o;
  }
  function heroStats(key, h) {
    const d = IDX.hero[key]; h = h || S.heroes[key] || { lv: 1, star: F.startStar(d.rarity), skills: [1, 1, 1, 1], gear: {} };
    const g = F.growth(h.lv, h.star), st = d.stats;
    const o = { hp: st.hp * g, atk: st.atk * g, def: st.def * g, spd: st.spd, range: st.range, moveSpd: st.moveSpd, crit: 0 };
    gearOf(h).forEach(gr => { const s = gearStats(gr); o.atk += s.atk || 0; o.def += s.def || 0; o.hp += s.hp || 0; o.crit += s.crit || 0; o.spd += s.spd || 0; });
    const sb = setBonus(h); if (sb.atk) o.atk *= 1 + sb.atk; if (sb.def) o.def *= 1 + sb.def; if (sb.hp) o.hp *= 1 + sb.hp;
    o.set = sb;
    ['hp', 'atk', 'def'].forEach(k => o[k] = Math.round(o[k]));
    return o;
  }
  function heroPower(key, h) {
    h = h || S.heroes[key]; if (!h) return 0;
    const st = heroStats(key, h), sk = (h.skills || [1, 1, 1, 1]).reduce((a, b) => a + b, 0);
    return Math.round((st.hp * 0.1 + st.atk + st.def * 1.5) * (1 + 0.04 * sk / 4));
  }
  function troopStats(key, lv, refine) {
    const d = IDX.troop[key] || IDX.summon[key] || IDX.monster[key]; const g = F.growth(lv || 1, 1) * (1 + 0.06 * (refine || 0)), st = d.stats;
    return { hp: Math.round(st.hp * g), atk: Math.round(st.atk * g), def: Math.round(st.def * g), spd: st.spd, range: st.range, moveSpd: st.moveSpd, crit: 0 };
  }
  function troopPower(key) { const st = troopStats(key, S.barracks.lv, S.barracks.refine[key]); return Math.round(st.hp * 0.1 + st.atk + st.def * 1.5); }
  function levelCap(h) { if (DEV()) return 200; return Math.min(F.levelCapStar(h.star), Math.max(40, Math.floor(S.acct.lv * 2.5)), 200); }
  function lvCost(lv) { const e = F.heroExpNext(lv); return { hero_exp: e, gold: Math.round(e * 0.6) }; }
  function levelUp(key, times) {
    const h = S.heroes[key]; if (!h) return 0; let n = 0;
    while (n < (times || 1) && h.lv < levelCap(h) && spend(lvCost(h.lv))) { h.lv++; n++; }
    if (n) { quest('levelup', n); save(); }
    return n;
  }
  function starUp(key) {
    const h = S.heroes[key]; if (!h || h.star >= 6) return false;
    const need = F.shardsToNext(h.star), gold = F.goldToNext(h.star), have = S.shards[key] || 0;
    const d = IDX.hero[key], maxUni = d.rarity === '傳說' ? Math.floor(need * 0.5) : need;
    const useUni = Math.max(0, Math.min(need - have, maxUni, S.res.universal_shard || 0));
    if (DEV()) { h.star++; save(); QY.emit('res'); return true; }
    if (have + useUni < need || !has('gold', gold)) return false;
    if (h.star >= 5 && S.acct.lv < 50) return false;
    S.shards[key] = have - (need - useUni); S.res.universal_shard -= useUni; if (!INF("gold")) S.res.gold -= gold; h.star++;
    save(); QY.emit('res'); return true;
  }
  function unlockHero(key) {
    const d = IDX.hero[key]; if (!d || S.heroes[key]) return false;
    const need = F.shardsToUnlock(d.rarity); if (DEV()) { addHero(S, key); save(); return true; } if ((S.shards[key] || 0) < need) return false;
    S.shards[key] -= need; addHero(S, key); save(); return true;
  }
  function skillCap(h) { return DEV() ? 10 : Math.min(10, h.star * 2); }
  function skillUp(key, i) {
    const h = S.heroes[key]; if (!h) return false; const lv = h.skills[i] || 1;
    if (lv >= skillCap(h) || (lv >= 5 && S.acct.lv < 20 && !DEV())) return false;
    if (!spend(F.skillCost(lv))) return false; h.skills[i] = lv + 1; save(); return true;
  }

  /* ---------- 陣型 ---------- */
  function grid() { return S.formation.presets[S.formation.cur]; }
  function troopUnlocked(key) { const lv = ((D.progression.troops || {}).unlock || {})[key]; return S.acct.lv >= (lv == null ? (IDX.troop[key] || {}).unlockAccountLv || 0 : lv); }
  function heroesIn(g) { const out = []; g.forEach(r => r.forEach(c => { if (c && c.startsWith('h:')) out.push(c.slice(2)); })); return out; }
  function autoFill(s, g, onlyEmpty) {
    s = s || S; g = g || s.formation.presets[s.formation.cur];
    const slots = F.heroSlots(s.acct.lv);
    const prevS = S; S = s;
    const away = new Set((s.exped.active || []).flatMap(e => e.heroes || []));
    if (!onlyEmpty) {
      for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) g[r][c] = null;
      const heroes = Object.keys(s.heroes).filter(k => !away.has(k)).sort((a, b) => heroPower(b) - heroPower(a)).slice(0, slots);
      const rowOf = { tank: 0, warrior: 1, cavalry: 1, assassin: 2, archer: 3, mage: 3, support: 4 };
      heroes.forEach(k => {
        const role = IDX.hero[k].role; let r = rowOf[role] != null ? rowOf[role] : 2;
        for (let tries = 0; tries < 5; tries++) { const rr = (r + tries) % 5, order = [2, 1, 3, 0, 4]; const c = order.find(cc => !g[rr][cc]); if (c != null) { g[rr][c] = 'h:' + k; break; } }
      });
    }
    const troops = (D.troops || []).filter(t => troopUnlocked(t.key));
    const pref = { 0: ['shield', 'elephant', 'spear'], 1: ['spear', 'cavalry', 'shield', 'ninja'], 2: ['archer', 'musketeer', 'spear', 'ninja'], 3: ['archer', 'apprentice', 'musketeer', 'catapult'], 4: ['monk', 'apprentice', 'archer', 'catapult'] };
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) if (!g[r][c]) {
      const opts = pref[r].filter(k => troops.find(t => t.key === k));
      const k = opts.length ? opts[(c + r) % Math.min(opts.length, r === 0 ? 1 : 2)] : (troops[0] || {}).key || 'shield';
      g[r][c] = 't:' + k;
    }
    S = prevS || s;
    return g;
  }
  function teamPower(g) {
    g = g || grid(); let p = 0;
    g.forEach(r => r.forEach(c => { if (!c) return; if (c.startsWith('h:')) p += heroPower(c.slice(2)); else p += troopPower(c.slice(2)); }));
    return p;
  }
  /* 我方 25 人出戰規格 */
  function teamSpec(g) {
    g = g || grid(); const out = [];
    const away = new Set((S.exped.active || []).flatMap(e => e.heroes || []));
    g.forEach((row, r) => row.forEach((cell, c) => {
      if (!cell) cell = 't:shield';
      if (cell.startsWith('h:')) {
        const k = cell.slice(2), h = S.heroes[k];
        if (!h || away.has(k)) { out.push({ key: 'shield', kind: 'troop', row: r, col: c, lv: S.barracks.lv, stats: troopStats('shield', S.barracks.lv, S.barracks.refine.shield) }); return; }
        out.push({ key: k, kind: 'hero', row: r, col: c, lv: h.lv, star: h.star, skillLv: h.skills.slice(), stats: heroStats(k, h) });
      } else {
        const k = cell.slice(2);
        out.push({ key: k, kind: 'troop', row: r, col: c, lv: S.barracks.lv, stats: troopStats(k, S.barracks.lv, S.barracks.refine[k]) });
      }
    }));
    return out;
  }

  /* ---------- 每日任務計數 ---------- */
  function ensureDay() {
    const d = U.today();
    if (S.quests.day !== d) S.quests = { day: d, prog: {}, claimed: {}, activity: 0, chest: false };
    if (S.dungeons.day !== d) S.dungeons = { day: d, used: {}, cleared: S.dungeons.cleared || {} };
    if (S.arena.day !== d) { S.arena.day = d; S.arena.attempts = (D.arena || {}).attemptsPerDay || 5; S.arena.opps = null; }
    if (S.exped.day !== d) { S.exped.day = d; S.exped.offers = []; S.exped.refreshUsed = 0; }
    if (S.idle.quickDay !== d) { S.idle.quickDay = d; S.idle.quickUsed = 0; }
    if (S.mine.day !== d) { S.mine.day = d; S.mine.dugToday = 0; }
  }
  function quest(k, n) { ensureDay(); S.quests.prog[k] = (S.quests.prog[k] || 0) + (n || 1); }

  function devAll(what) {
    const D2 = QY.D;
    if (what === 'heroes') D2.heroes.forEach(h => { if (!S.heroes[h.key]) addHero(S, h.key); });
    if (what === 'max') { D2.heroes.forEach(h => { if (!S.heroes[h.key]) addHero(S, h.key); const x = S.heroes[h.key]; x.lv = 200; x.star = 6; x.skills = [10, 10, 10, 10]; }); }
    if (what === 'res') { ['gold', 'crystal', 'hero_exp', 'hero_ticket', 'recruit_scroll', 'universal_shard', 'enhance_stone', 'skill_book', 'star_essence', 'refine_crystal', 'pickaxe', 'bomb', 'drill'].forEach(k => { S.res[k] = (S.res[k] || 0) + (k === 'gold' || k === 'hero_exp' ? 1e8 : 99999); }); }
    if (what === 'acct') { S.acct.lv = Math.max(S.acct.lv, 100); }
    if (what === 'stages') { S.campaign.cleared = Math.max(S.campaign.cleared, 999); }
    save(true); QY.emit('res');
  }
  QY.Save = { devAll, DEV, INF, load, save, fresh, exportSave, importSave, reset, can, spend, give, has, addAcctExp, addHero, heroStats, heroPower, troopStats, troopPower, levelCap, lvCost, levelUp, starUp, unlockHero, skillCap, skillUp, grid, autoFill, teamPower, teamSpec, troopUnlocked, heroesIn, gearStats, gearOf, setBonus, ensureDay, quest, emptyGrid, get S() { return S; } };
})();
