/* 群英戰記 — 核心：命名空間、工具、調色盤、資料索引、美術登錄表 */
(function () {
  'use strict';
  const QY = window.QY = window.QY || {};
  const D = QY.D = window.DATA || {};

  /* ---------- 工具 ---------- */
  const U = QY.U = {
    clamp: (v, a, b) => v < a ? a : v > b ? b : v,
    lerp: (a, b, t) => a + (b - a) * t,
    ease: t => 1 - Math.pow(1 - t, 3),
    easeIn: t => t * t * t,
    hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); },
    strHash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; },
    rng(seed) { let a = (seed >>> 0) || 1; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; },
    pick: (arr, r) => arr[Math.floor((r ? r() : Math.random()) * arr.length)],
    shuffle(arr, r) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor((r ? r() : Math.random()) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; },
    weighted(list, wf, r) { let tot = 0; list.forEach(x => tot += wf(x)); let v = (r ? r() : Math.random()) * tot; for (const x of list) { v -= wf(x); if (v <= 0) return x; } return list[list.length - 1]; },
    mod: (a, b) => ((a % b) + b) % b,
    fmt(n) {
      n = Math.floor(n || 0);
      if (n >= 1e8) return (n / 1e8).toFixed(n >= 1e9 ? 1 : 2).replace(/\.?0+$/, '') + '億';
      if (n >= 1e5) return (n / 1e4).toFixed(n >= 1e6 ? 0 : 1).replace(/\.0$/, '') + '萬';
      return n.toLocaleString('en-US');
    },
    time(sec) { sec = Math.max(0, Math.floor(sec)); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60; return h ? `${h}時${String(m).padStart(2, '0')}分` : `${m}:${String(s).padStart(2, '0')}`; },
    today() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); },
    dayNum() { const d = new Date(); return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5); },
    weekday() { return new Date().getDay(); },
    esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    cv(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; },
    shade(hex, amt) {
      let n = parseInt(hex.slice(1, 7), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
      const f = amt < 0 ? 0 : 255, p = Math.abs(amt);
      r = Math.round((f - r) * p + r); g = Math.round((f - g) * p + g); b = Math.round((f - b) * p + b);
      return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
    },
    mix(h1, h2, t) {
      const a = parseInt(h1.slice(1, 7), 16), b = parseInt(h2.slice(1, 7), 16);
      const r = Math.round(((a >> 16) * (1 - t)) + ((b >> 16) * t)), g = Math.round((((a >> 8) & 255) * (1 - t)) + (((b >> 8) & 255) * t)), bb = Math.round(((a & 255) * (1 - t)) + ((b & 255) * t));
      return '#' + ((1 << 24) | (r << 16) | (g << 8) | bb).toString(16).slice(1);
    },
    rgb(hex) { const n = parseInt(hex.slice(1, 7), 16); return [n >> 16, (n >> 8) & 255, n & 255]; },
    BAYER: [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16),
    bay(x, y) { return U.BAYER[(y & 3) * 4 + (x & 3)]; }
  };

  /* ---------- 主調色盤（STYLE.md §1.2） ---------- */
  QY.PAL = {
    out: '#1d1a2a', ink0: '#2b2640', ink1: '#3d3756', ink2: '#5a5475', ink3: '#827c9c', ink4: '#b3aec6', ink5: '#e8e4f0', white: '#fffaf0',
    skA0: '#c4846a', skA1: '#eab896', skA2: '#fbe0c8', skB0: '#a86a4c', skB1: '#d9a272', skB2: '#f6cf9e',
    skC0: '#7c4a34', skC1: '#b0744a', skC2: '#dca474', skD0: '#4a2830', skD1: '#7a4a32', skD2: '#a8704e', blush: '#ff8f9a',
    hk0: '#26223a', hk1: '#45405e', wd0: '#5a3420', wd1: '#8e5a34',
    ver0: '#6e1a2c', ver1: '#c8323a', ver2: '#f86a4a', jd0: '#1a4a46', jd1: '#2a8a6c', jd2: '#6ad09a',
    bl0: '#1c2252', bl1: '#33479c', bl2: '#62a0e8', wn0: '#3a1430', wn1: '#6c2248', wn2: '#c0505a',
    pu0: '#2a1848', pu1: '#5a2e8c', pu2: '#b06ae0', ln0: '#86705a', ln1: '#d6c098', ln2: '#f8ecd0',
    tq0: '#0e4058', tq1: '#1e8aa0', tq2: '#6ae0c8', fr0: '#46302a', fr1: '#86603e', fr2: '#c8a070',
    qz0: '#0c4a3e', qz1: '#14a070', qz2: '#8ae860', st0: '#343a56', st1: '#66749a', st2: '#a8b8d8',
    gd0: '#6a3418', gd1: '#b8701c', gd2: '#f0b42e', gd3: '#fff09a', cu0: '#5a2a1c', cu1: '#a8582e', cu2: '#e8945a',
    lf0: '#163628', lf1: '#2a6438', lf2: '#5aa040', ea0: '#3a2c2a', ea1: '#6a5240', ea2: '#a08868',
    wa0: '#12285a', wa1: '#1e64b8', wa2: '#46b8f0', wa3: '#b8f4ff', fi1: '#ff7a1e', fi2: '#ffd23a', fi3: '#fff6c0',
    lt1: '#7a6aff', lt2: '#d0e4ff', sh2: '#e060ff', po1: '#3a5a14', po2: '#b4f02a'
  };
  QY.OUT = QY.PAL.out;
  QY.col = function (v) {
    if (v == null || v === false) return null;
    if (typeof v !== 'string') return null;
    if (v[0] === '#' || v.startsWith('rgb')) return v;
    return QY.PAL[v] || v;
  };
  /* 隊伍色（pal 的 T/t 由引擎替換） */
  QY.TEAM = [
    { T: '#62a0e8', t: '#33479c', ring: '#46b8f0', name: '我方', ui: '#46b8f0' },
    { T: '#f86a4a', t: '#a8283a', ring: '#f86a4a', name: '敵方', ui: '#f86a4a' }
  ];

  /* ---------- 元素色 ---------- */
  QY.ELEM = {
    physical: ['#fffaf0', '#e8e4f0', '#b3aec6'], fire: ['#fff6c0', '#ffd23a', '#ff7a1e'], ice: ['#fffaf0', '#b8f4ff', '#46b8f0'],
    lightning: ['#fffaf0', '#d0e4ff', '#7a6aff'], wind: ['#fffaf0', '#b8f4ff', '#6ad09a'], water: ['#fffaf0', '#b8f4ff', '#46b8f0'],
    earth: ['#a08868', '#86603e', '#6a5240'], holy: ['#fffaf0', '#fff09a', '#f0b42e'], shadow: ['#e060ff', '#5a2e8c', '#2a1848'],
    poison: ['#b4f02a', '#8ae860', '#3a5a14'], nature: ['#8ae860', '#5aa040', '#2a6438'], light: ['#fffaf0', '#fff09a', '#b8f4ff'],
    tech: ['#fffaf0', '#d0e4ff', '#6ae0c8'], star: ['#fffaf0', '#fff09a', '#b06ae0'], sound: ['#fffaf0', '#f8ecd0', '#b06ae0'],
    time: ['#fffaf0', '#fff09a', '#6ae0c8'], arcane: ['#fffaf0', '#b06ae0', '#5a2e8c'], void: ['#e060ff', '#5a2e8c', '#2a1848']
  };
  QY.ELEM_NAME = { physical: '物理', fire: '火', ice: '冰', lightning: '雷', wind: '風', water: '水', earth: '土', holy: '聖', shadow: '暗影', poison: '毒', nature: '自然', light: '光', tech: '科技', star: '星', sound: '音', time: '時間', arcane: '奧術', void: '虛空' };
  QY.TINT = { gold: '#f0b42e', ink: '#3d3756', red: '#f86a4a', blue: '#46b8f0', green: '#6ad09a', purple: '#b06ae0', white: '#fffaf0', fire: '#ff7a1e', ice: '#b8f4ff', dark: '#2b2640', jade: '#2a8a6c', pink: '#ff8f9a', teal: '#6ae0c8', silver: '#a8b8d8' };

  /* ---------- 資料索引 ---------- */
  const IDX = QY.IDX = { hero: {}, troop: {}, summon: {}, monster: {}, boss: {}, stage: {}, vfx: {}, theme: {}, faction: {} };
  (D.heroes || []).forEach(h => IDX.hero[h.key] = h);
  (D.troops || []).forEach(h => IDX.troop[h.key] = h);
  (D.summons || []).forEach(h => IDX.summon[h.key] = h);
  ((D.enemies || {}).monsters || []).forEach(h => IDX.monster[h.key] = h);
  ((D.enemies || {}).bosses || []).forEach(h => IDX.boss[h.key] = h);
  (((D.campaign || {}).stages) || []).forEach(s => IDX.stage[s.id] = s);
  (D.vfx || []).forEach(v => IDX.vfx[v.key] = v);
  (D.themes || []).forEach(v => IDX.theme[v.key] = v);
  (D.factions || []).forEach(v => IDX.faction[v.key] = v);
  QY.unitDef = function (key) {
    if (IDX.hero[key]) return { def: IDX.hero[key], kind: 'hero' };
    if (IDX.boss[key]) return { def: IDX.boss[key], kind: 'boss' };
    if (IDX.troop[key]) return { def: IDX.troop[key], kind: 'troop' };
    if (IDX.monster[key]) return { def: IDX.monster[key], kind: 'monster' };
    if (IDX.summon[key]) return { def: IDX.summon[key], kind: 'summon' };
    return null;
  };
  QY.roleName = r => ((D.roles || {})[r] || {}).name || r;
  QY.RARITY = { '稀有': { c: '#62a0e8', n: 1, k: 'rare' }, '史詩': { c: '#b06ae0', n: 2, k: 'epic' }, '傳說': { c: '#f0b42e', n: 3, k: 'legend' } };
  QY.stages = ((D.campaign || {}).stages) || [];
  QY.chapters = ((D.campaign || {}).chapters) || [];

  /* ---------- 美術登錄表（美術檔案平行製作，缺檔時引擎用程式繪製替代） ---------- */
  const SECTIONS = ['heroes', 'units', 'vfx', 'themes', 'icons', 'ui'];
  const ART = QY.ART = (window.ART && typeof window.ART === 'object') ? window.ART : {};
  SECTIONS.forEach(k => { if (!ART[k] || typeof ART[k] !== 'object') ART[k] = {}; });
  function isObj(o) { return o && typeof o === 'object' && !Array.isArray(o) && !(o instanceof HTMLCanvasElement); }
  function merge(dst, src, fillOnly) {
    Object.keys(src).forEach(k => {
      const v = src[k];
      if (isObj(v) && isObj(dst[k])) merge(dst[k], v, fillOnly);
      else if (!(fillOnly && dst[k] !== undefined)) dst[k] = v;
    });
    return dst;
  }
  function sectionFromHint(hint) {
    hint = String(hint || '');
    if (/hero/.test(hint)) return 'heroes';
    if (/enem|unit|troop|monster|boss/.test(hint)) return 'units';
    if (/field|theme|bg/.test(hint)) return 'themes';
    if (/vfx|fx/.test(hint)) return 'vfx';
    if (/icon/.test(hint)) return 'icons';
    if (/ui/.test(hint)) return 'ui';
    return null;
  }
  /* ART.add(obj[, hint])：obj 可以是 {heroes:{...},units:{...}} 或直接是某一區段的內容 */
  ART.add = function (obj, hint, fillOnly) {
    if (!isObj(obj)) return;
    const keys = Object.keys(obj), known = keys.filter(k => SECTIONS.indexOf(k) >= 0);
    if (known.length) { known.forEach(k => { if (isObj(obj[k])) merge(ART[k], obj[k], fillOnly); }); keys.filter(k => SECTIONS.indexOf(k) < 0 && k !== 'add').forEach(k => { if (!(fillOnly && ART[k] !== undefined)) ART[k] = obj[k]; }); }
    else { const s = sectionFromHint(hint); if (s) merge(ART[s], obj, fillOnly); }
    QY.artVersion = (QY.artVersion || 0) + 1;
  };
  ART.merge = ART.add;
  ART.register = ART.add;
  window.ART = ART;
  /* 開發模式下美術檔以 <script src> 載入時，document.currentScript.textContent 為空，
     美術檔內建的自我註冊會失敗；這裡吞掉該例外，改由 loadArtData() 讀取 /*DATA*\/ 合併（內嵌版不受影響）。 */
  QY.artErrors = [];
  window.addEventListener('error', e => {
    const f = String(e.filename || '');
    if (/\/js\/art\//.test(f) || /%E7%BE%A4.*\/js\/art\//i.test(f)) { QY.artErrors.push((f.split('/').pop()) + ': ' + (e.message || '')); e.preventDefault(); }
  }, true);

  /* 讀取 /*DATA*\/ ... /*END*\/ 之間的 JSON（內嵌腳本讀 textContent，外部檔以 fetch 讀取） */
  function extract(text, hint) {
    if (!text) return 0;
    let n = 0, i = 0;
    for (;;) {
      const a = text.indexOf('/*DATA*/', i); if (a < 0) break;
      const b = text.indexOf('/*END*/', a); if (b < 0) break;
      const raw = text.slice(a + 8, b).trim().replace(/;\s*$/, '');
      if (raw[0] !== '{') { i = b + 7; continue; }
      try { ART.add(JSON.parse(raw), hint, true); n++; } catch (e) { console.warn('[art] DATA 解析失敗', hint, e.message); }
      i = b + 7;
    }
    return n;
  }
  QY.loadArtData = async function () {
    if (window.ART !== ART && isObj(window.ART)) { ART.add(window.ART); window.ART = ART; }
    Object.keys(window).filter(k => /^ART_/.test(k) && isObj(window[k])).forEach(k => ART.add(window[k], k.toLowerCase(), true));
    const els = Array.from(document.querySelectorAll('script[data-art]'));
    const loaded = [];
    await Promise.all(els.map(async el => {
      const hint = el.getAttribute('data-art');
      if (el.src) {
        if (el.dataset.missing) return;
        if (location.protocol === 'file:') return;
        try { const r = await fetch(el.src, { cache: 'no-cache' }); if (r.ok) { extract(await r.text(), hint); loaded.push(hint); } } catch (e) { /* 缺檔就略過 */ }
      } else if (el.textContent.length > 20) { extract(el.textContent, hint); loaded.push(hint); }
    }));
    QY.artLoaded = loaded;
    return loaded;
  };
  QY.artCounts = () => SECTIONS.reduce((o, k) => (o[k] = Object.keys(ART[k]).length, o), {});

  /* ---------- 小型事件匯流排 ---------- */
  const EV = {};
  QY.on = (n, f) => (EV[n] = EV[n] || []).push(f);
  QY.emit = (n, a) => (EV[n] || []).forEach(f => { try { f(a); } catch (e) { console.error(e); } });

  /* ---------- 公式 ---------- */
  const P = D.progression || {};
  QY.F = {
    heroExpNext: L => (P.hero && P.hero.expTable && P.hero.expTable[L - 1]) || Math.round(40 + 9 * Math.pow(L, 1.78)),
    acctExpNext: L => Math.round(100 * Math.pow(L, 1.9)),
    growth: (L, star) => (1 + 0.06 * (L - 1)) * (1 + 0.15 * ((star || 1) - 1)),
    levelCapStar: star => ((P.hero || {}).levelCapByStar || {})[star] || 40 * star,
    shardsToNext: star => ((P.stars || {}).shardsToNext || {})[star] || 999,
    goldToNext: star => ((P.stars || {}).goldToNext || {})[star] || 1e6,
    shardsToUnlock: r => ((P.stars || {}).shardsToUnlock || {})[r] || 30,
    startStar: r => ((P.stars || {}).startByRarity || {})[r] || 1,
    skillCost: lv => ({ skill_book: lv * (lv + 1) / 2, gold: Math.round(2000 * Math.pow(lv, 1.7)) }),
    barracksCost: lv => ({ gold: Math.round(150 * Math.pow(lv, 1.85)), barracks_plan: lv % 10 === 0 ? lv / 10 : 0 }),
    heroSlots(acctLv) { let n = 3; ((D.formation || {}).heroSlotsByAccountLv || [[1, 3]]).forEach(([lv, s]) => { if (acctLv >= lv) n = s; }); return n; },
    idleCapHours(acctLv) { let h = 12; ((D.economy || {}).idle || {}).capByAccount && D.economy.idle.capByAccount.forEach(([lv, hh]) => { if (acctLv >= lv) h = hh; }); return h; }
  };
  /* 物品名稱 */
  QY.ITEM = {
    gold: '金幣', crystal: '晶石', hero_exp: '英雄經驗', arena_medal: '競技勳章', tower_token: '登塔徽記', expedition_badge: '遠征徽章',
    recruit_scroll: '招募卷軸', hero_ticket: '英傑招募券', hero_ticket_shard: '招募券碎片', skill_book: '技能書', enhance_stone: '強化石', star_essence: '升星精華',
    universal_shard: '萬能碎片', pickaxe: '十字鎬', bomb: '炸彈', drill: '鑽頭', barracks_plan: '兵營圖紙', refine_crystal: '精練晶體',
    copper_ore: '銅礦', iron_ore: '鐵礦', silver_ore: '銀礦', gold_ore: '金礦', mithril_ore: '秘銀礦', star_ore: '星辰礦',
    gem_random: '隨機寶石', gem_ruby: '紅寶石', gem_sapphire: '藍寶石', gem_emerald: '翡翠', gem_topaz: '黃玉', gem_amethyst: '紫水晶', gem_diamond: '鑽石',
    hero_shard_random: '隨機英雄碎片', codex_fossil: '化石', exp_potion_s: '經驗藥水', acct_exp: '帳號經驗', gear_drops: '裝備', hero_shard_legend_choice: '傳說自選碎片'
  };
  QY.itemName = k => QY.ITEM[k] || k;
})();
