/* 群英戰記 — 玩法系統：主線、掛機、招募、裝備、兵營、通天塔、競技場、秘境、礦坑、遠征、每日任務 */
(function () {
  'use strict';
  const QY = window.QY, U = QY.U, D = QY.D, F = QY.F, IDX = QY.IDX;
  const SV = () => QY.Save, S = () => QY.S;

  /* ---------- 共用：由 5×5 鍵值表產生敵方規格 ---------- */
  function gridSpec(grid, o) {
    const out = [];
    grid.forEach((row, r) => row.forEach((key, c) => {
      if (!key) return; const ud = QY.unitDef(key); if (!ud) return;
      const lv = (o.lv || 1) + (ud.kind === 'boss' ? 2 : 0);
      const spec = { key, kind: ud.kind, row: r, col: c, lv, star: ud.kind === 'hero' ? (o.star || 1) : 1, statMult: ud.kind === 'boss' ? 1 : (o.mult || 1) };
      if (ud.kind === 'hero') { const sl = Math.min(10, Math.max(1, Math.floor(lv / 18) + 1)); spec.skillLv = [sl, sl, sl, sl]; }
      if (o.bossMult && ud.kind === 'boss') spec.stats = Object.assign(QY.Battle.enemyStats(key, lv, 1, 1), {}), ['hp', 'atk'].forEach(k => spec.stats[k] = Math.round(spec.stats[k] * o.bossMult));
      out.push(spec);
    }));
    return out;
  }
  function buildGrid(rng, heroes, troops, monsters, nHeroes, boss) {
    const g = QY.Save.emptyGrid();
    const rowOf = { tank: 0, warrior: 1, cavalry: 1, assassin: 2, archer: 3, mage: 3, support: 4 };
    const hs = U.shuffle(heroes, rng).slice(0, nHeroes);
    if (boss) g[2][2] = boss;
    hs.forEach(k => { const role = (IDX.hero[k] || {}).role; let r = rowOf[role] != null ? rowOf[role] : 2; for (let t = 0; t < 5; t++) { const rr = (r + t) % 5, c = [2, 1, 3, 0, 4].find(cc => !g[rr][cc]); if (c != null) { g[rr][c] = k; break; } } });
    const pool = troops.concat(monsters);
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) if (!g[r][c]) {
      const opts = pool.filter(k => { const d = (QY.unitDef(k) || {}).def || {}; return d.rowPref === r || Math.abs((d.rowPref || 0) - r) <= 1; });
      g[r][c] = U.pick(opts.length ? opts : pool, rng);
    }
    return g;
  }

  /* ---------- 主線 ---------- */
  function stage(id) { return IDX.stage[id]; }
  function stageByIndex(i) { return QY.stages[i - 1]; }
  function nextStage() { return stageByIndex(Math.min(QY.stages.length, S().campaign.cleared + 1)); }
  function stageBattle(st) {
    return { enemy: gridSpec(st.grid, { lv: st.enemyLevel, star: st.heroStar, mult: st.statMult }), theme: st.theme, mode: 'campaign', meta: { stage: st.id, title: st.id + ' ' + st.name } };
  }
  function stageReward(st, res) {
    const s = S(), first = st.index > s.campaign.cleared, out = {};
    if (!res.win) return { first: false, got: SV().give({ gold: Math.round(st.firstClear.gold * 0.1) }) };
    const fc = st.firstClear;
    const rew = first ? { gold: fc.gold, hero_exp: fc.heroExp, crystal: fc.crystal } : { gold: Math.round(fc.gold * 0.3), hero_exp: Math.round(fc.heroExp * 0.3) };
    if (first) ['hero_ticket', 'star_essence', 'recruit_scroll'].forEach(k => { if (fc[k]) rew[k] = fc[k]; });
    Object.assign(out, SV().give(rew));
    const acct = first ? 60 + 20 * st.index : 10 + st.index;
    SV().addAcctExp(acct); out.acct_exp = acct;
    if (first) {
      s.campaign.cleared = st.index;
      if (fc.hero && !s.heroes[fc.hero]) { SV().addHero(s, fc.hero); out.hero = fc.hero; }
      if (fc.hero_shards) Object.keys(fc.hero_shards).forEach(k => { s.shards[k] = (s.shards[k] || 0) + fc.hero_shards[k]; out.shards = { key: k, n: fc.hero_shards[k] }; });
      if (st.stage === 12) s.campaign.chapter = Math.min(10, st.chapter + 1);
    }
    s.campaign.stars[st.id] = Math.max(s.campaign.stars[st.id] || 0, res.stars);
    if (Math.random() < 0.35) { const g = rollGear({ lv: Math.max(1, st.enemyLevel - 2) }); out.gear = g; }
    SV().quest('battle'); SV().save();
    return { first, got: out };
  }

  /* ---------- 掛機 ---------- */
  function idleStage() { const s = S(); return stageByIndex(Math.max(1, s.campaign.cleared)) || QY.stages[0]; }
  function idlePending() {
    const s = S(), st = idleStage(), cap = F.idleCapHours(s.acct.lv) * 60;
    const mins = Math.min(cap, Math.max(0, (Date.now() - s.idle.last) / 60000)), half = s.campaign.cleared ? 1 : 0.5;
    const I = st.idle, h = mins / 60;
    const r = { minutes: mins, cap, gold: Math.floor(I.goldPerMin * mins * half), hero_exp: Math.floor(I.expPerMin * mins * half), crystal: Math.floor(I.crystalPerHour * h * half), acct_exp: Math.floor((I.accountExpPerHour || 2) * h) };
    Object.keys(I.dropsPerHour || {}).forEach(k => { r[k] = Math.floor(I.dropsPerHour[k] * h * half); });
    return r;
  }
  function collectIdle() {
    const s = S(), p = idlePending(); if (p.minutes < 1) return null;
    const rew = Object.assign({}, p); delete rew.minutes; delete rew.cap;
    const got = SV().give(rew); s.idle.last = Date.now(); SV().quest('idle'); SV().save(); return got;
  }
  function quickIdle() {
    const s = S(); SV().ensureDay(); const used = s.idle.quickUsed, cost = ((D.economy.idle.quickIdle || {}).costCrystal || [0, 50])[used];
    if (used >= 2) return { err: '今日快速掛機次數已用完' };
    if (cost && !SV().spend({ crystal: cost })) return { err: '晶石不足' };
    const st = idleStage(), I = st.idle, mins = 120;
    const got = SV().give({ gold: I.goldPerMin * mins, hero_exp: I.expPerMin * mins, crystal: I.crystalPerHour * 2 });
    s.idle.quickUsed++; SV().save(); return { got };
  }

  /* ---------- 招募 ---------- */
  const BAN = () => (D.progression.recruitment || {}).banners || [];
  function pullOne(b) {
    const s = S(), R = s.recruit; let rar;
    if (b.key === 'heroic' || b.key === 'faction') {
      R.pity++; R.pity10++;
      const p = b.pity || {}; let leg = b.rates['傳說'];
      if (p.softPityFrom && R.pity >= p.softPityFrom) leg += (R.pity - p.softPityFrom + 1) * (p.softPityStep || 0.04);
      const roll = Math.random();
      if (R.pity >= (p.legend || 60) || roll < leg) rar = '傳說';
      else if (roll < leg + b.rates['史詩'] || (p.epicEvery10 && R.pity10 >= 10)) rar = '史詩';
      else rar = '稀有';
      if (rar === '傳說') R.pity = 0; if (rar !== '稀有') R.pity10 = 0;
    } else { const roll = Math.random(); rar = roll < b.rates['傳說'] ? '傳說' : roll < b.rates['傳說'] + b.rates['史詩'] ? '史詩' : '稀有'; }
    let pool = D.heroes.filter(h => h.rarity === rar);
    if (b.key === 'faction') { const fac = (b.rotation || [])[Math.floor(U.dayNum() / (b.rotateDays || 7)) % (b.rotation || [1]).length]; const fp = pool.filter(h => h.faction === fac); if (fp.length) pool = fp; }
    let h = U.pick(pool);
    if (rar === '傳說' && R.wish && R.wish.length && Math.random() < 0.5) { const w = R.wish.filter(k => IDX.hero[k] && IDX.hero[k].rarity === '傳說'); if (w.length) h = IDX.hero[U.pick(w)]; }
    const isNew = !s.heroes[h.key];
    let shards = 0;
    if (isNew) SV().addHero(s, h.key); else { shards = (D.progression.recruitment.duplicate || {})[rar] || 10; s.shards[h.key] = (s.shards[h.key] || 0) + shards; }
    R.total++;
    return { key: h.key, rarity: rar, isNew, shards };
  }
  function recruit(bkey, n, payWith) {
    const s = S(), b = BAN().find(x => x.key === bkey); if (!b) return { err: '卡池不存在' };
    if (b.unlockAccountLv && s.acct.lv < b.unlockAccountLv) return { err: `帳號 Lv${b.unlockAccountLv} 解鎖` };
    SV().ensureDay();
    let cost = null;
    if (payWith === 'free') { if (bkey === 'normal' && s.recruit.freeNormalDay !== U.today()) { s.recruit.freeNormalDay = U.today(); cost = {}; } else if (bkey === 'heroic' && Date.now() - (s.recruit.free48 || 0) > 48 * 3600e3) { s.recruit.free48 = Date.now(); cost = {}; } else return { err: '免費次數尚未恢復' }; }
    else if (n === 10) cost = b.ten || Object.keys(b.cost).reduce((o, k) => (o[k] = b.cost[k] * 10, o), {});
    else cost = payWith === 'alt' ? b.alt : b.cost;
    if (!cost || !SV().spend(cost)) return { err: '資源不足' };
    const res = []; for (let i = 0; i < n; i++) res.push(pullOne(b));
    if (n === 10 && b.key !== 'normal' && !res.some(r => r.rarity !== '稀有')) { const r = res[9]; const ep = U.pick(D.heroes.filter(h => h.rarity === '史詩')); if (!r.isNew) s.shards[r.key] -= r.shards; res[9] = (() => { const isNew = !s.heroes[ep.key]; let sh = 0; if (isNew) SV().addHero(s, ep.key); else { sh = 20; s.shards[ep.key] = (s.shards[ep.key] || 0) + sh; } return { key: ep.key, rarity: '史詩', isNew, shards: sh }; })(); }
    SV().quest('recruit', n); SV().save(); QY.emit('res');
    return { res };
  }

  /* ---------- 裝備 ---------- */
  const GP = () => D.progression.gear;
  function rollGear(o) {
    o = o || {}; const s = S(), P = GP();
    const slot = o.slot || U.pick(P.slots);
    let ri = o.rarity != null ? o.rarity : (() => { const r = Math.random(); return r < 0.5 ? 0 : r < 0.78 ? 1 : r < 0.93 ? 2 : r < 0.99 ? 3 : 4; })();
    if (o.minR != null) ri = Math.max(ri, o.minR);
    ri = Math.min(ri, P.rarities.length - 1);
    const R = P.rarities[ri], set = Math.random() < 0.55 ? U.pick(P.sets).key : null;
    const g = { id: s.gearSeq++, slot, rarity: R.key, lv: Math.max(1, Math.round(o.lv || Math.max(1, s.campaign.cleared))), enh: 0, set };
    s.gear.push(g); if (s.gear.length > 120) { const i = s.gear.findIndex(x => !equippedBy(x.id)); if (i >= 0) s.gear.splice(i, 1); }
    return g;
  }
  function gearName(g) { const P = GP(), R = P.rarities.find(r => r.key === g.rarity) || P.rarities[0], st = (P.sets.find(x => x.key === g.set) || {}).name; return (st ? st + '之' : '') + R.name + P.slotNames[g.slot]; }
  function gearRar(g) { return GP().rarities.find(r => r.key === g.rarity) || GP().rarities[0]; }
  function equippedBy(id) { const s = S(); return Object.keys(s.heroes).find(k => Object.values(s.heroes[k].gear || {}).includes(id)) || null; }
  function equip(hk, id) { const s = S(), h = s.heroes[hk], g = s.gear.find(x => x.id === id); if (!h || !g) return false; const prev = equippedBy(id); if (prev) s.heroes[prev].gear[g.slot] = null; h.gear[g.slot] = id; SV().save(); return true; }
  function unequip(hk, slot) { const h = S().heroes[hk]; if (h) { h.gear[slot] = null; SV().save(); } }
  function enhanceCost(g) { return { enhance_stone: 1 + Math.floor(g.enh / 2), gold: Math.round(300 * Math.pow(g.enh + 1, 1.6) * (1 + g.lv / 20)) }; }
  function enhance(id) { const g = S().gear.find(x => x.id === id); if (!g) return false; if (g.enh >= gearRar(g).maxEnhance) return false; if (!SV().spend(enhanceCost(g))) return false; g.enh++; SV().save(); return true; }
  const ORES = [['copper_ore', 0], ['iron_ore', 1], ['silver_ore', 2], ['gold_ore', 3], ['mithril_ore', 4], ['star_ore', 5]];
  function forge(ore) {
    const s = S(); if (s.acct.lv < 7) return { err: '帳號 Lv7 解鎖鍛造' };
    const o = ORES.find(x => x[0] === ore); if (!o) return { err: '?' };
    const cost = { [ore]: 3, gold: 2000 * (o[1] + 1) * (o[1] + 1) };
    if (!SV().spend(cost)) return { err: '材料不足' };
    let minR = Math.min(o[1], 4); if (o[1] === 5) minR = Math.random() < 0.25 && s.acct.lv >= 60 ? 5 : 4;
    const g = rollGear({ minR, lv: Math.max(1, s.campaign.cleared + 2) }); SV().save(); return { g };
  }
  function salvage(id) { const s = S(); if (equippedBy(id)) return false; const i = s.gear.findIndex(g => g.id === id); if (i < 0) return false; const g = s.gear[i]; s.gear.splice(i, 1); SV().give({ enhance_stone: 2 + GP().rarities.findIndex(r => r.key === g.rarity) * 3 + Math.floor(g.enh / 2) }); return true; }

  /* ---------- 兵營 ---------- */
  function barracksUp() { const s = S(), lv = s.barracks.lv; if (lv >= Math.max(40, Math.floor(s.acct.lv * 2.5))) return { err: '兵營等級已達上限（帳號等級×2.5）' }; const c = F.barracksCost(lv); if (!SV().spend(c)) return { err: '資源不足' }; s.barracks.lv++; SV().save(); return { ok: 1 }; }
  function refine(k) { const s = S(), t = s.barracks.refine[k] || 0; if (t >= 5) return { err: '已達最高精練' }; if (!SV().spend({ refine_crystal: (t + 1) * 5, gold: 20000 * (t + 1) })) return { err: '需要精練晶體與金幣' }; s.barracks.refine[k] = t + 1; SV().save(); return { ok: 1 }; }

  /* ---------- 通天塔 ---------- */
  function towerBattle(floor) {
    const rng = U.rng(floor * 7919 + 13), ch = QY.chapters[(floor - 1) % QY.chapters.length];
    const lv = Math.round(8 + floor * 1.15), star = Math.min(6, Math.floor(1 + floor / 40)), mult = 1 + 0.004 * floor;
    const boss = floor % 10 === 0 ? QY.chapters[(floor / 10 - 1) % 10].boss : null;
    const nh = Math.min(8, 1 + Math.floor(floor / 12) + (floor % 5 === 0 ? 2 : 0));
    const g = buildGrid(rng, ch.heroes.concat(D.heroes.map(h => h.key)).slice(0, 12 + floor % 7), ch.troops, ch.monsters, nh, boss);
    const affixes = floor >= ((D.tower || {}).affixFromFloor || 100) ? [U.pick((D.tower.affixes || []).map(a => a.key).filter(k => k !== 'mirror'), rng)] : [];
    return { enemy: gridSpec(g, { lv, star, mult: mult * 0.95 }), theme: 'sky_tower', mode: 'tower', affixes, meta: { floor, title: `通天塔 第 ${floor} 層` + (boss ? '・頭目' : '') } };
  }
  function towerReward(floor) {
    const rew = { tower_token: Math.round(5 + floor / 10), gold: Math.round(1000 * Math.pow(1.03, Math.min(floor, 250))) };
    if (floor % 10 === 0) Object.assign(rew, { crystal: 50, star_essence: 3 });
    if (floor % 50 === 0) Object.assign(rew, { hero_ticket: 1, universal_shard: 10 });
    const got = SV().give(rew); S().tower.floor = floor + 1; SV().quest('battle'); SV().save(); return got;
  }

  /* ---------- 競技場 ---------- */
  function arenaOpps() {
    const s = S(); SV().ensureDay(); if (s.arena.opps) return s.arena.opps;
    const mine = SV().teamPower(), names = D.arena.ghostNames || ['幽靈指揮官'], rng = U.rng(U.dayNum() * 31 + s.arena.wins * 7);
    const heroesMine = SV().heroesIn(SV().grid()), avgLv = heroesMine.length ? heroesMine.reduce((a, k) => a + s.heroes[k].lv, 0) / heroesMine.length : 1, avgStar = heroesMine.length ? Math.round(heroesMine.reduce((a, k) => a + s.heroes[k].star, 0) / heroesMine.length) : 1;
    s.arena.opps = [0, 1, 2].map(i => {
      const band = (D.arena.ghostGenerator || {}).powerBand || [0.8, 1.15], pm = band[0] + (band[1] - band[0]) * (i / 2) * (0.7 + rng() * 0.3);
      const nh = Math.max(1, heroesMine.length), hs = U.shuffle(D.heroes.map(h => h.key), rng).slice(0, nh);
      const troops = D.troops.filter(t => SV().troopUnlocked(t.key)).map(t => t.key);
      const g = buildGrid(rng, hs, troops, [], nh, null);
      const lv = Math.max(1, Math.round(avgLv * pm));
      return { name: U.pick(names, rng), power: Math.round(mine * pm), grid: g, lv, star: avgStar, tlv: Math.max(1, Math.round(s.barracks.lv * pm)), rating: Math.round(s.arena.rating + (pm - 1) * 300) };
    });
    SV().save(); return s.arena.opps;
  }
  function arenaBattle(o) {
    const enemy = []; o.grid.forEach((row, r) => row.forEach((k, c) => { const ud = QY.unitDef(k); if (!ud) return; enemy.push(ud.kind === 'hero' ? { key: k, kind: 'hero', row: r, col: c, lv: o.lv, star: o.star, skillLv: [3, 3, 3, 3].map(x => Math.min(o.star * 2, x)) } : { key: k, kind: 'troop', row: r, col: c, lv: o.tlv, stats: SV().troopStats(k, o.tlv, 0) }); }));
    return { enemy, theme: 'colosseum_arena', mode: 'arena', timeout: 'hp', meta: { title: '競技場・' + o.name } };
  }
  function arenaResult(win, o) {
    const s = S(); s.arena.attempts = Math.max(0, s.arena.attempts - 1);
    let d; if (win) { d = U.clamp(Math.round(24 + (o.power - SV().teamPower()) / Math.max(1, SV().teamPower()) * 40), 18, 32); s.arena.wins++; s.arena.opps = null; } else d = -U.clamp(Math.round(12 - (o.power - SV().teamPower()) / Math.max(1, SV().teamPower()) * 20), 8, 15);
    s.arena.rating = Math.max(0, s.arena.rating + d);
    const got = win ? SV().give(D.arena.rewards.perWin) : {};
    SV().quest('arena'); SV().save(); return { d, got };
  }
  function league() { const r = S().arena.rating; let L = D.arena.leagues[0]; D.arena.leagues.forEach(l => { if (r >= l.min) L = l; }); return L; }

  /* ---------- 每日秘境 ---------- */
  const DAYMAP = { '日': 0, '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6 };
  function dungeonOpen(d) { if (d.openDays === '每天') return true; const wd = U.weekday(); return d.openDays.split('').some(ch => DAYMAP[ch] === wd); }
  function dungeonBattle(key, tier) {
    const d = D.dungeons.list.find(x => x.key === key), T = D.dungeons.tiers[tier - 1];
    const rng = U.rng(tier * 101 + key.length * 7), g = QY.Save.emptyGrid();
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) { const opts = d.enemies.filter(k => { const m = QY.unitDef(k).def; return Math.abs((m.rowPref || 0) - r) <= 1; }); g[r][c] = U.pick(opts.length ? opts : d.enemies, rng); }
    return { enemy: gridSpec(g, { lv: T.enemyLevel, star: 1, mult: 1.0 + tier * 0.03 }), theme: 'treasure_vault', mode: 'dungeon', meta: { dungeon: key, tier, title: `${d.name}・第 ${tier} 階` } };
  }
  function dungeonReward(key, tier, sweep) {
    const s = S(), T = D.dungeons.tiers[tier - 1], base = D.dungeons.baseRewards[key];
    s.dungeons.used[key] = (s.dungeons.used[key] || 0) + 1; if (!sweep) s.dungeons.cleared[key] = Math.max(s.dungeons.cleared[key] || 0, tier);
    const got = SV().give(base, T.rewardMult); SV().quest('dungeon'); SV().save(); return got;
  }

  /* ---------- 礦坑 ---------- */
  const MN = () => D.mining;
  function mineRegen() {
    const s = S(), m = s.mine, tool = MN().tools[0], per = (tool.regenMinutes || 15) * 60000, cap = tool.cap || 40;
    const n = Math.floor((Date.now() - m.regenT) / per);
    if (n > 0) { if ((s.res.pickaxe || 0) < cap) s.res.pickaxe = Math.min(cap, (s.res.pickaxe || 0) + n); m.regenT += n * per; }
    return { next: per - (Date.now() - m.regenT), cap };
  }
  function mineTile(r, c) {
    const m = S().mine, rng = U.rng(m.seed + r * 131 + c * 7 + 1), zone = Math.min(4, Math.floor(r / 100));
    if (r === 0 && c === 3) return MN().tiles.find(t => t.key === 'dirt');
    return U.weighted(MN().tiles, t => t.weightByZone[zone] || 0, rng);
  }
  function dug(r, c) { return !!S().mine.dug[r + ',' + c]; }
  function canDig(r, c) { if (c < 0 || c > 6 || r < 0) return false; if (dug(r, c)) return false; return r === 0 || dug(r - 1, c) || dug(r + 1, c) || dug(r, c - 1) || dug(r, c + 1); }
  function breakCell(r, c, out) {
    const m = S().mine, k = r + ',' + c, t = mineTile(r, c); m.dug[k] = 1; delete m.hits[k];
    if (t.drop) Object.keys(t.drop).forEach(it => { const [a, b] = t.drop[it]; const n = a + Math.floor(Math.random() * (b - a + 1)); if (n > 0) out[it] = (out[it] || 0) + n; });
    if (t.key === 'water') out.pickaxe = (out.pickaxe || 0) + 2;
    if (r > m.depth) { for (let d = m.depth + 1; d <= r; d++) { if (d % 10 === 0) out.crystal = (out.crystal || 0) + 30; if (d % 100 === 0) out.hero_ticket = (out.hero_ticket || 0) + 1; } m.depth = r; }
    m.dugToday++; SV().quest('mine');
  }
  function mineDig(r, c, tool) {
    const s = S(), m = s.mine; SV().ensureDay(); mineRegen();
    const out = {};
    if (tool === 'bomb') { if (!(s.res.bomb > 0)) return { err: '沒有炸彈' }; if (!dug(r, c) && !canDig(r, c)) return { err: '只能從已挖開的區域往外挖' }; s.res.bomb--; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const rr = r + dr, cc = c + dc; if (rr >= 0 && cc >= 0 && cc < 7 && !dug(rr, cc)) breakCell(rr, cc, out); } }
    else if (tool === 'drill') { if (!(s.res.drill > 0)) return { err: '沒有鑽頭' }; if (!canDig(r, c) && !dug(r, c)) return { err: '只能從已挖開的區域往外挖' }; s.res.drill--; for (let rr = r; rr < r + 10; rr++) { if (dug(rr, c)) continue; const t = mineTile(rr, c); breakCell(rr, c, out); if (t.key === 'chest') break; } }
    else {
      if (!canDig(r, c)) return { err: '只能挖與已挖開區域相鄰的格子' };
      if (!(s.res.pickaxe > 0)) return { err: '十字鎬不足（每 15 分鐘回復 1 把）' };
      const t = mineTile(r, c), k = r + ',' + c;
      if (t.hits > 0) s.res.pickaxe--;
      m.hits[k] = (m.hits[k] || 0) + 1;
      if (m.hits[k] >= (t.hits || 1)) breakCell(r, c, out); else { SV().save(); return { hit: true }; }
    }
    if (Object.keys(out).length) SV().give(out);
    m.best = Math.max(m.best || 0, m.depth); SV().save(); return { got: out };
  }

  /* ---------- 遠征 ---------- */
  function expSlots() { let n = 0; (D.expedition.slots || []).forEach(s => { if (S().acct.lv >= s.accountLv) n = s.slots; }); return n; }
  function expOffers() {
    const s = S(); SV().ensureDay(); const E = s.exped;
    if (E.offers && E.offers.length) return E.offers;
    const rng = U.rng(U.dayNum() * 97 + (E.refreshUsed || 0) * 13 + 5), X = D.expedition;
    E.offers = Array.from({ length: X.offersPerDay || 6 }, (_, i) => {
      const dur = U.pick(X.durations, rng), grade = U.weighted(X.grades, g => g.weight, rng);
      const rt = Math.floor(rng() * 5), fac = U.pick(D.factions, rng).key, role = U.pick(Object.keys(D.roles), rng);
      const req = [{ t: 'faction', fac, n: 1 + (rng() < 0.4 ? 1 : 0) }, { t: 'role', role, n: 1 }, { t: 'stars', n: 3 + Math.floor(rng() * 6) }, { t: 'legend', n: 1 }, { t: 'lvsum', n: 10 + Math.floor(rng() * 4) * Math.max(5, s.campaign.cleared) }][rt];
      return { id: i, name: U.pick(X.missionNames, rng), hours: dur.hours, mult: dur.mult, grade: grade.name, req, taken: false };
    });
    SV().save(); return E.offers;
  }
  function reqText(q) { return q.t === 'faction' ? `需要 ${q.n} 名「${q.fac}」英雄` : q.t === 'role' ? `需要 1 名${QY.roleName(q.role)}` : q.t === 'stars' ? `隊伍總星級 ≥ ${q.n}` : q.t === 'legend' ? '需要 1 名傳說英雄' : `隊伍等級總和 ≥ ${q.n}`; }
  function reqOk(q, keys) {
    const s = S(), hs = keys.map(k => IDX.hero[k]);
    if (q.t === 'faction') return hs.filter(h => h.faction === q.fac).length >= q.n;
    if (q.t === 'role') return hs.some(h => h.role === q.role);
    if (q.t === 'stars') return keys.reduce((a, k) => a + s.heroes[k].star, 0) >= q.n;
    if (q.t === 'legend') return hs.some(h => h.rarity === '傳說');
    return keys.reduce((a, k) => a + s.heroes[k].lv, 0) >= q.n;
  }
  function busyHeroes() { return new Set((S().exped.active || []).flatMap(e => e.heroes)); }
  function expStart(id, keys) {
    const s = S(), o = (s.exped.offers || []).find(x => x.id === id); if (!o || o.taken) return { err: '任務不存在' };
    if ((s.exped.active || []).length >= expSlots()) return { err: '遠征隊伍已滿' };
    if (!keys.length || keys.length > 3) return { err: '請選擇 1～3 名英雄' };
    const busy = busyHeroes(); if (keys.some(k => busy.has(k))) return { err: '有英雄正在遠征中' };
    if (!reqOk(o.req, keys)) return { err: '未符合任務條件：' + reqText(o.req) };
    o.taken = true; s.exped.active.push({ id, name: o.name, grade: o.grade, mult: o.mult, heroes: keys.slice(), end: Date.now() + o.hours * 3600e3, hours: o.hours });
    SV().quest('exped'); SV().save(); return { ok: 1 };
  }
  function expCollect(i) {
    const s = S(), e = s.exped.active[i]; if (!e) return null; const done = Date.now() >= e.end;
    if (!done) { const left = (e.end - Date.now()) / 3600e3, cost = Math.ceil(left * 20); if (!SV().spend({ crystal: cost })) return { err: `立即完成需要 ${cost} 晶石` }; }
    const g = D.expedition.grades.find(x => x.name === e.grade), scale = (1 + s.campaign.cleared / 40) * e.mult;
    const rew = {}; Object.keys(g.reward).forEach(k => rew[k] = Math.max(1, Math.round(g.reward[k] * (k === 'hero_ticket' || k === 'universal_shard' ? Math.max(1, e.mult / 3) : scale))));
    rew.expedition_badge = Math.round(5 * e.mult);
    s.exped.active.splice(i, 1); const got = SV().give(rew); SV().save(); return { got };
  }
  function expRefresh() { const s = S(); if ((s.exped.refreshUsed || 0) >= 1 && !SV().spend({ crystal: 30 })) return { err: '晶石不足' }; s.exped.refreshUsed = (s.exped.refreshUsed || 0) + 1; s.exped.offers = []; expOffers(); return { ok: 1 }; }

  /* ---------- 每日任務 ---------- */
  const QKEY = [['掛機', 'idle', 2], ['主線', 'battle', 3], ['升級', 'levelup', 1], ['招募', 'recruit', 1], ['競技場', 'arena', 2], ['秘境', 'dungeon', 3], ['礦坑', 'mine', 20], ['遠征', 'exped', 2]];
  function quests() {
    SV().ensureDay(); const s = S();
    return (D.quests.daily || []).map((q, i) => { const m = QKEY.find(x => q.task.indexOf(x[0]) >= 0) || ['', 'x', 1]; const need = +((q.task.match(/(\d+)/) || [])[1] || m[2]); const p = s.quests.prog[m[1]] || 0; return { i, task: q.task, reward: q.reward, need, prog: Math.min(need, p), done: p >= need, claimed: !!s.quests.claimed[i] }; });
  }
  function claimQuest(i) { const q = quests()[i], s = S(); if (!q || !q.done || q.claimed) return null; s.quests.claimed[i] = 1; s.quests.activity += 20; const got = SV().give(q.reward); SV().save(); return got; }
  function claimChest() { const s = S(); if (s.quests.chest || s.quests.activity < 100) return null; s.quests.chest = true; const got = SV().give({ crystal: D.quests.dailyChest.reward.crystal || 80, hero_ticket_shard: 1 }); if ((s.res.hero_ticket_shard || 0) >= 5) { s.res.hero_ticket_shard -= 5; s.res.hero_ticket = (s.res.hero_ticket || 0) + 1; } SV().save(); return got; }

  /* ---------- 一鍵升級 ---------- */
  function upHero(k) {
    const r = { star: 0, lv: 0, sk: 0 }, s = S(); if (!s.heroes[k]) return r;
    for (let pass = 0; pass < 8; pass++) {
      let moved = 0;
      while (SV().starUp(k)) { r.star++; moved++; }
      const n = SV().levelUp(k, 999); r.lv += n; moved += n;
      for (let i = 0; i < 4; i++) while (SV().skillUp(k, i)) { r.sk++; moved++; }
      if (!moved) break;
    }
    return r;
  }
  function upAllHeroes() {
    const s = S(), t = { star: 0, lv: 0, sk: 0, n: 0 };
    Object.keys(s.heroes).sort((a, b) => SV().heroPower(b) - SV().heroPower(a)).forEach(k => { const r = upHero(k); if (r.star || r.lv || r.sk) t.n++; t.star += r.star; t.lv += r.lv; t.sk += r.sk; });
    return t;
  }
  function enhanceMax(id) { let n = 0; while (n < 50 && enhance(id)) n++; return n; }
  function enhanceAllEquipped() { const s = S(); let n = 0; s.gear.filter(g => equippedBy(g.id)).forEach(g => { n += enhanceMax(g.id); }); return n; }
  function barracksMax() { let n = 0; while (n < 400 && barracksUp().ok) n++; return n; }
  function refineAll() { let n = 0; D.troops.forEach(t => { if (!SV().troopUnlocked(t.key)) return; while (refine(t.key).ok) n++; }); return n; }

  /* ---------- 群英大混戰：25 位英雄對 25 位英雄，不召喚小兵 ---------- */
  function brawlBattle() {
    const all = U.shuffle ? U.shuffle(D.heroes.map(h => h.key)) : D.heroes.map(h => h.key).sort(() => Math.random() - 0.5);
    const rank = { tank: 0, warrior: 1, cavalry: 1, assassin: 2, archer: 3, mage: 3, support: 4 };
    const role = k => (D.heroes.find(h => h.key === k) || {}).role;
    const A = all.slice(0, 25), E = all.slice(25).concat(all.slice(0, 50 - all.length)).slice(0, 25);
    const spec = list => list.slice().sort((a, b) => (rank[role(a)] || 0) - (rank[role(b)] || 0)).map((k, i) => {
      const h = { lv: 60, star: 4, skills: [5, 5, 5, 5], gear: {} }, st = QY.Save.heroStats(k, h); st.hp *= 3; if (st.range > 40) st.range = Math.max(40, Math.round(st.range * 0.6));
      return { key: k, kind: 'hero', row: Math.floor(i / 5), col: i % 5, lv: 60, star: 4, skillLv: [5, 5, 5, 5], stats: st };
    });
    const themes = ['bamboo_valley', 'sakura_castle', 'steppe_sky', 'desert_dunes', 'aegean_ruins', 'gothic_highland', 'frozen_tundra', 'jungle_temple', 'coral_seas', 'clockwork_rift'];
    return { ally: spec(A), enemy: spec(E), noSummon: true, theme: themes[Math.floor(Math.random() * themes.length)], mode: 'demo', timeLimit: 120, timeout: 'hp', meta: { title: '群英大混戰 25 vs 25' } };
  }

  /* ---------- 英雄預覽戰（技能／大招演出） ---------- */
  function previewBattle(key) {
    const h = S().heroes[key] || { lv: 20, star: 3, skills: [3, 3, 3, 3], gear: {} };
    const ally = [{ key, kind: 'hero', row: 1, col: 2, lv: Math.max(20, h.lv), star: h.star, skillLv: h.skills, stats: QY.Save.heroStats(key, Object.assign({}, h, { lv: Math.max(20, h.lv) })) }];
    [[0, 1], [0, 3], [2, 1], [2, 3], [3, 2]].forEach(([r, c], i) => ally.push({ key: ['shield', 'shield', 'archer', 'archer', 'monk'][i], kind: 'troop', row: r, col: c, lv: 20, stats: QY.Save.troopStats(['shield', 'shield', 'archer', 'archer', 'monk'][i], 20, 0) }));
    const enemy = []; for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) enemy.push({ key: r < 2 ? 'slime' : r === 2 ? 'mushroom' : 'goblin_archer', kind: 'monster', row: r, col: c, lv: 14, statMult: 1.4 });
    return { ally, enemy, theme: (QY.IDX.theme[U.pick(QY.chapters).key] || {}).key || 'bamboo_valley', mode: 'demo', timeLimit: 30 };
  }

  /* 平衡測試（開發用）：以「敵人等級 + lvOff」的英雄與兵營跑 n 場無畫面模擬 */
  function balanceTest(id, lvOff, n, heroes) {
    const st = stage(id), L = Math.max(1, st.enemyLevel + (lvOff || 0)), s = S(), keep = JSON.stringify(s);
    (heroes || ['mulan', 'nightingale', 'kohaku', 'chizuru', 'zhuge']).forEach(k => { SV().addHero(s, k); s.heroes[k].lv = L; s.heroes[k].star = Math.max(s.heroes[k].star, 1 + Math.floor(st.chapter / 2)); });
    s.barracks.lv = L; s.acct.lv = Math.max(10, Math.ceil(L / 2)); const g = SV().emptyGrid(); SV().autoFill(s, g);
    let w = 0, t = 0, ults = 0;
    for (let i = 0; i < (n || 3); i++) { const B = QY.Battle.create(Object.assign({ ally: SV().teamSpec(g), seed: i + 1 }, stageBattle(st))); let c = 0; while (!B.over && c < 4000) { QY.Battle.step(B); ults += B.ev.filter(e => e.e === 'ult' && e.u.team === 0).length; B.ev.length = 0; c++; } if (B.result.win) w++; t += B.t; }
    Object.keys(s).forEach(k => delete s[k]); Object.assign(s, JSON.parse(keep));
    return { id, L, win: w + '/' + (n || 3), avgT: +(t / (n || 3)).toFixed(1), allyUlts: +(ults / (n || 3)).toFixed(1) };
  }

  QY.Sys = { upHero, upAllHeroes, enhanceMax, enhanceAllEquipped, barracksMax, refineAll, brawlBattle, balanceTest, gridSpec, buildGrid, stage, stageByIndex, nextStage, stageBattle, stageReward, idlePending, collectIdle, quickIdle, idleStage, recruit, BAN, rollGear, gearName, gearRar, equippedBy, equip, unequip, enhance, enhanceCost, forge, ORES, salvage, barracksUp, refine, towerBattle, towerReward, arenaOpps, arenaBattle, arenaResult, league, dungeonOpen, dungeonBattle, dungeonReward, mineRegen, mineTile, mineDig, canDig, dug, expSlots, expOffers, expStart, expCollect, expRefresh, reqText, reqOk, busyHeroes, quests, claimQuest, claimChest, previewBattle };
})();
