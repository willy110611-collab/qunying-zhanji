/* 群英戰記 — 介面：主城、戰役、編隊、英雄、招募、兵營、鍛造、礦坑、遠征、秘境、競技場、通天塔、任務、背包、設定、戰鬥 HUD、結算 */
(function () {
  'use strict';
  const QY = window.QY, U = QY.U, D = QY.D, IDX = QY.IDX;
  const SV = QY.Save, SY = QY.Sys, esc = U.esc, fmt = U.fmt;
  const $ = s => document.querySelector(s);
  const S = () => QY.S;
  let screen = 'home', P = {}, town = null, hview = null, bview = null, fsel = null, mineTool = 'pickaxe', mineTop = 0, heroFilter = 'all';

  /* ---------- 小工具 ---------- */
  const ic = (k, sz) => `<img src="${QY.SPR.iconURL(k, 2)}" ${sz ? `style="width:${sz}px;height:${sz}px"` : ''} alt="">`;
  const spr = (k, team, sc, anim) => QY.SPR.spriteURL(k, team || 0, sc || 3, anim || 'idle');
  const starStr = n => `<span class="stars">${n >= 6 ? '<span class="aw">★★★★★★</span>' : '★'.repeat(n)}</span>`;
  const UNLOCK = { recruit: 3, barracks: 4, exped: 5, forge: 7, dungeon: 8, mine: 10, arena: 12, tower: 15 };
  const unlocked = f => S().acct.lv >= (UNLOCK[f] || 1);
  const ROLE_IC = r => 'role_' + r;
  function confetti() {
    const st = document.getElementById('stage') || document.body, W = window.QY_W || innerWidth, H = window.QY_H || innerHeight, cols = ['#f0b42e', '#fff09a', '#d6ccb1', '#947e32', '#f86a4a', '#fffaf0'];
    for (let i = 0; i < 70; i++) { const c = document.createElement('i'); c.className = 'confetti'; c.style.cssText = `left:${W / 2}px;top:${H * 0.35}px;background:${cols[i % cols.length]};--dx:${(Math.random() - 0.5) * W * 0.9}px;--dy:${(Math.random() * 0.8 - 0.1) * H}px;--r:${Math.random() * 720 - 360}deg;animation-delay:${Math.random() * 0.15}s`; st.appendChild(c); setTimeout(() => c.remove(), 1900); }
  }
  function toast(msg) { const t = document.createElement('div'); t.textContent = msg; if (/不足|無法|尚未|已達|失敗|錯誤/.test(msg)) t.className = 'shake'; $('#toast').appendChild(t); setTimeout(() => t.remove(), 2200); }
  function modal(html, wide) { const m = $('#modal'); m.innerHTML = `<div class="mbox ${wide ? 'wide' : ''}">${html}</div>`; m.classList.remove('hidden'); }
  function closeModal() { $('#modal').classList.add('hidden'); $('#modal').innerHTML = ''; }
  function rewHtml(o) { return Object.keys(o || {}).filter(k => typeof o[k] === 'number' && o[k] > 0).map(k => `<span class="rew">${ic(k === 'hero_exp' ? 'hero_exp' : k)}${QY.itemName(k)} ×${fmt(o[k])}</span>`).join('') || '<span class="muted">無</span>'; }
  function costHtml(c) { return Object.keys(c).filter(k => c[k]).map(k => `<span class="${SV.has(k, c[k]) ? '' : 'red-t'}">${ic(k, 14)}${fmt(c[k])}</span>`).join(' '); }
  const heroName = k => (IDX.hero[k] || QY.unitDef(k).def).name;

  /* ---------- 頂列 ---------- */
  function renderTop() {
    const s = S(), a = s.acct, need = QY.F.acctExpNext(a.lv);
    $('#top').innerHTML = `
      <div class="acct"><b>Lv${a.lv}</b><div><div class="tiny">指揮官</div><div class="xp"><i style="width:${Math.min(100, a.exp / need * 100)}%"></i></div></div></div>
      <div class="res">${ic('gold')}${SV.INF('gold') ? '∞' : fmt(s.res.gold)}</div><div class="res">${ic('crystal')}${SV.INF('crystal') ? '∞' : fmt(s.res.crystal)}</div><div class="res">${ic('hero_exp')}${SV.INF('hero_exp') ? '∞' : fmt(s.res.hero_exp)}</div>
      <div class="spacer"></div>
      <button class="ibtn" data-a="go" data-s="quests" title="每日任務">${ic('btn_quest')}</button>
      <button class="ibtn" data-a="go" data-s="settings" title="設定">${ic('btn_settings')}</button>`;
  }
  const NAV = [['home', '主城', 'btn_idle_collect'], ['campaign', '戰役', 'btn_campaign'], ['heroes', '英雄', 'btn_heroes'], ['formation', '編隊', 'btn_formation'], ['recruit', '招募', 'btn_recruit']];
  function renderNav() { $('#nav').innerHTML = NAV.map(([k, n, i]) => `<button class="${screen === k ? 'on' : ''}" data-a="go" data-s="${k}">${ic(i)}<span>${n}</span></button>`).join(''); }

  /* ---------- 導覽 ---------- */
  function go(s, p) {
    if (s === 'brawl') { ACT.brawl(); return; }
    if (town && s !== 'home') { town.stop(); town = null; }
    if (hview && s !== 'hero') { hview.stop(); hview = null; }
    screen = s; P = p || {}; fsel = null; render(); const ap = document.getElementById('app'); if (ap) ap.scrollTop = 0;
  }
  function render() {
    SV.ensureDay(); renderTop(); renderNav();
    const m = $('#main'); const f = SCREENS[screen] || SCREENS.home;
    m.innerHTML = f(); (MOUNT[screen] || (() => { }))();
  }

  /* ---------- 主城 ---------- */
  const BLDG = [['brawl', '群英大混戰', 'btn_arena', null], ['campaign', '戰役', 'btn_campaign', null], ['heroes', '英雄殿', 'btn_heroes', null], ['formation', '編隊', 'btn_formation', null], ['recruit', '招募祭壇', 'btn_recruit', 'recruit'], ['barracks', '兵營', 'btn_barracks', 'barracks'], ['forge', '鍛造坊', 'btn_forge', 'forge'], ['exped', '港口遠征', 'btn_expedition', 'exped'], ['dungeon', '每日秘境', 'btn_dungeon', 'dungeon'], ['mine', '晶石礦坑', 'btn_mine', 'mine'], ['arena', '競技場', 'btn_arena', 'arena'], ['tower', '通天塔', 'btn_tower', 'tower'], ['quests', '每日任務', 'btn_quest', null], ['bag', '背包', 'btn_bag', null], ['codex', '圖鑑', 'btn_codex', null]];
  const SCREENS = {}, MOUNT = {};
  SCREENS.home = () => {
    const p = SY.idlePending(), st = SY.idleStage(), q = SY.quests().filter(x => x.done && !x.claimed).length;
    return `<div class="home2"><div class="town"><canvas id="townc"></canvas><div class="ttl">群英戰記</div>
      <div class="idlebox">${ic('btn_idle_collect', 40).replace('<img', '<img class="chest"')}<div><div class="tiny">掛機收益（${esc(st.id)}）${U.time(p.minutes * 60)} / ${p.cap / 60}小時</div><div class="row" style="gap:2px">${rewHtml({ gold: p.gold, hero_exp: p.hero_exp, crystal: p.crystal })}</div></div>
      <div class="col"><button class="btn primary small" data-a="idle">收取</button><button class="btn small" data-a="quickidle">快速掛機</button></div></div></div>
      <div class="bldgs">${BLDG.map(([k, n, i, f], bi) => { const lock = f && !unlocked(f); const badge = k === 'quests' && q ? `<span class="badge">${q}</span>` : k === 'exped' && S().exped.active.some(e => Date.now() >= e.end) ? '<span class="badge">!</span>' : ''; return `<div class="bld ${lock ? 'lock' : ''}" style="animation-delay:${bi * 40}ms" data-a="go" data-s="${k}">${badge}${ic(i)}${n}<small>${lock ? `Lv${UNLOCK[f]} 解鎖` : ''}</small></div>`; }).join('')}</div></div>`;
  };
  MOUNT.home = () => {
    const cv = $('#townc'); if (!cv) return;
    const keys = Object.keys(S().heroes).slice(0, 12);
    const units = keys.map((k, i) => ({ id: i, key: k, team: 0, x: -160 + Math.random() * 320, z: -50 + Math.random() * 100, anim: 'idle', animT: Math.random() * 2, face: Math.random() < 0.5 ? 1 : -1, alive: true, hero: true, st: {}, dots: [], def: IDX.hero[k], tx: 0, tz: 0, wait: Math.random() * 3 }));
    [['shield', -40], ['archer', 30], ['monk', 90]].forEach(([k, x], i) => units.push({ id: 50 + i, key: k, team: 0, x, z: 30 - i * 30, anim: 'idle', animT: 0, face: 1, alive: true, st: {}, dots: [], def: IDX.troop[k], wait: 2 + i }));
    town = QY.View.create(cv, { settings: S().settings }); town.V.noBars = true; town.V.noRings = true; town.V.quality = S().settings.quality;
    const theme = (QY.chapters[Math.max(0, S().campaign.chapter - 1)] || {}).key || 'bamboo_valley';
    town.setScene(units, theme, dt => {
      units.forEach(u => {
        u.wait -= dt;
        if (u.wait > 0) { u.anim = u.vict ? 'victory' : 'idle'; return; }
        if (u.tx == null || Math.hypot(u.tx - u.x, u.tz - u.z) < 3) { u.tx = -180 + Math.random() * 360; u.tz = -55 + Math.random() * 110; u.wait = 1 + Math.random() * 4; u.vict = Math.random() < 0.2; return; }
        const dx = u.tx - u.x, dz = u.tz - u.z, d = Math.hypot(dx, dz), sp = 24; u.x += dx / d * sp * dt; u.z += dz / d * sp * dt; u.face = dx > 0 ? 1 : -1; u.anim = 'walk'; u.vict = false;
      });
    });
  };

  /* ---------- 戰役 ---------- */
  const mapCache = {};
  function themeShot(key) {
    return mapCache[key] || (mapCache[key] = (() => { const T = QY.THEMES.get(key), [c, x] = U.cv(480, 270); x.drawImage(T.sky, 0, 0); [T.far, T.mid, T.ground].forEach(l => x.drawImage(l, -240, 0)); return c.toDataURL(); })());
  }
  SCREENS.campaign = () => {
    const s = S(), ch = P.ch || Math.min(10, Math.floor(s.campaign.cleared / 12) + 1), C = QY.chapters[ch - 1], maxCh = Math.floor(s.campaign.cleared / 12) + 1;
    const stages = QY.stages.filter(x => x.chapter === ch);
    const pos = i => [6 + i * (88 / 11), 52 + Math.sin(i * 0.95 + ch) * 26];
    const pts = stages.map((_, i) => pos(i).join(',')).join(' ');
    return `<div class="title">${ic('btn_campaign')} 第 ${ch} 章・${esc(C.name)} <small>${esc(C.region)}</small></div>
      <div class="chtabs">${QY.chapters.map(c => `<button class="${c.n === ch ? 'on' : ''} ${c.n > maxCh ? 'lock' : ''}" data-a="${c.n > maxCh ? '' : 'chap'}" data-n="${c.n}">${c.n}・${esc(c.name)}</button>`).join('')}</div>
      <div class="cmap" style="background-image:url(${themeShot(C.key)})"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="#1d1a2a" stroke-width="1.6" vector-effect="non-scaling-stroke" style="stroke-width:6px"/><polyline points="${pts}" fill="none" stroke="#fff09a" stroke-dasharray="4 4" vector-effect="non-scaling-stroke" style="stroke-width:2px"/></svg>
      ${stages.map((st, i) => { const [x, y] = pos(i), cl = st.index <= s.campaign.cleared, cur = st.index === s.campaign.cleared + 1, lock = st.index > s.campaign.cleared + 1; const stv = s.campaign.stars[st.id] || 0; return `<div class="node ${st.boss ? 'boss' : ''} ${cl ? 'clear' : ''} ${cur ? 'cur' : ''} ${lock ? 'lock' : ''}" style="left:${x}%;top:${y}%" data-a="${lock ? '' : 'stage'}" data-id="${st.id}">${st.boss ? '頭目' : st.stage}${cl ? `<span class="st">${'★'.repeat(stv)}</span>` : ''}</div>`; }).join('')}</div>
      <div class="panel"><div class="story">${esc(C.story)}</div><div class="row" style="margin-top:8px"><span class="muted">本章頭目：${esc((IDX.boss[C.boss] || {}).name || '')}</span><span class="spacer grow"></span><button class="btn primary" data-a="stage" data-id="${(SY.nextStage() || stages[0]).id}">挑戰下一關 ${esc((SY.nextStage() || stages[0]).id)}</button></div></div>`;
  };
  function enemyGrid(grid, small) {
    const rows = ['前鋒', '中鋒', '中軍', '後衛', '殿軍'];
    return `<div class="g5 ${small ? 'small' : ''}">${grid.map((row, r) => `<div class="rl">${rows[r]}</div>` + row.map(k => { const ud = QY.unitDef(k); return `<div class="cell enemy ${ud && (ud.kind === 'hero' || ud.kind === 'boss') ? 'hero' : ''}" title="${esc(ud ? ud.def.name : '')}">${ud ? `<img src="${spr(k, 1, 2)}" style="transform:scaleX(-1)">` : ''}</div>`; }).join('')).join('')}</div>`;
  }
  function stageModal(id) {
    const st = SY.stage(id), s = S(), my = SV.teamPower(), first = st.index > s.campaign.cleared;
    const heroes = []; st.grid.forEach(r => r.forEach(k => { const ud = QY.unitDef(k); if (ud && (ud.kind === 'hero' || ud.kind === 'boss') && !heroes.includes(k)) heroes.push(k); }));
    modal(`<button class="btn small x" data-a="close">✕</button><div class="title">${esc(st.id)}・${esc(st.name)}${st.boss ? ' <small class="red-t">頭目關</small>' : ''}</div>
      <div class="row muted">敵軍等級 Lv${st.enemyLevel}｜推薦戰力 <b class="${my >= st.recommendedPower ? 'green-t' : 'red-t'}">${fmt(st.recommendedPower)}</b>｜我方戰力 <b class="gold-t">${fmt(my)}</b></div>
      <div class="fgrid" style="margin-top:8px"><div>${enemyGrid(st.grid)}<div class="tiny" style="margin-top:4px">敵方 25 人陣型（第 0 列為前鋒）</div></div>
      <div class="col"><div class="panel"><div class="muted">敵方英雄／頭目</div><div class="row">${heroes.map(k => `<span class="rew">${esc(QY.unitDef(k).def.name)}</span>`).join('') || '<span class="muted">無（全兵種）</span>'}</div></div>
      <div class="panel"><div class="muted">${first ? '首通獎勵' : '重複通關獎勵'}</div>${first ? rewHtml({ gold: st.firstClear.gold, hero_exp: st.firstClear.heroExp, crystal: st.firstClear.crystal, hero_ticket: st.firstClear.hero_ticket, star_essence: st.firstClear.star_essence, recruit_scroll: st.firstClear.recruit_scroll }) + (st.firstClear.hero ? `<span class="rew gold-t">英雄加入：${esc(heroName(st.firstClear.hero))}</span>` : '') + (st.firstClear.hero_shards ? Object.keys(st.firstClear.hero_shards).map(k => `<span class="rew gold-t">${esc(heroName(k))}碎片 ×${st.firstClear.hero_shards[k]}</span>`).join('') : '') : rewHtml({ gold: Math.round(st.firstClear.gold * 0.3), hero_exp: Math.round(st.firstClear.heroExp * 0.3) })}</div>
      <div class="row"><button class="btn" data-a="go" data-s="formation" data-stage="${st.id}">調整編隊</button><button class="btn primary grow" data-a="fight" data-id="${st.id}">出戰！25 對 25</button></div></div></div>`, true);
  }

  /* ---------- 編隊 ---------- */
  SCREENS.formation = () => {
    const s = S(), g = SV.grid(), slots = QY.F.heroSlots(s.acct.lv), used = SV.heroesIn(g), rows = ['前鋒', '中鋒', '中軍', '後衛', '殿軍'];
    const spec = SV.teamSpec(g), syn = QY.Battle.computeSynergy(spec), busy = SY.busyHeroes();
    const synAll = [].concat(D.synergy.faction.map(f => ({ name: f.name, key: f.faction })), D.synergy.role.map(r => ({ name: r.name, key: r.key })), D.synergy.special.map(r => ({ name: r.name, key: r.key })));
    const tab = P.tab || 'heroes';
    const heroes = Object.keys(s.heroes).sort((a, b) => SV.heroPower(b) - SV.heroPower(a));
    const troops = D.troops;
    const st = P.stage ? SY.stage(P.stage) : null;
    return `<div class="title">${ic('btn_formation')} 編隊 <small>25 格必須全滿・英雄 ${used.length}/${slots}・戰力 <b class="gold-t">${fmt(SV.teamPower(g))}</b></small></div>
      <div class="row" style="margin-bottom:6px">${[0, 1, 2].map(i => `<button class="btn small ${s.formation.cur === i ? 'primary' : ''}" data-a="preset" data-i="${i}">陣容 ${i + 1}</button>`).join('')}<span class="spacer grow"></span><button class="btn small blue" data-a="autofill">自動佈陣</button>${fsel && fsel.type === 'cell' ? '<button class="btn small red" data-a="fremove">移除英雄</button>' : ''}${st ? `<button class="btn small primary" data-a="fight" data-id="${st.id}">出戰 ${esc(st.id)}</button>` : ''}</div>
      <div class="panel" style="padding:6px"><div class="syn">${synAll.map(x => { const on = syn.find(y => y.key === x.key); return `<span class="${on ? 'on' : ''}" title="${esc(on ? on.desc : '')}">${esc(x.name)}${on ? (on.tier ? ' ' + on.n : ' ✓') : ''}</span>`; }).join('')}</div></div>
      <div class="fgrid"><div><div class="g5" id="fg">${g.map((row, r) => `<div class="rl">${rows[r]}</div>` + row.map((cell, c) => { const isH = cell && cell.startsWith('h:'), k = cell ? cell.slice(2) : null, sel = fsel && fsel.type === 'cell' && fsel.r === r && fsel.c === c; const lv = isH ? 'Lv' + (s.heroes[k] || {}).lv : ''; return `<div class="cell ${isH ? 'hero' : ''} ${sel ? 'sel' : ''}" data-a="fcell" data-r="${r}" data-c="${c}" data-drag="${esc(cell || '')}">${k ? `<img src="${spr(k, 0, 2)}">` : ''}${isH ? `<span class="lv">${lv}</span>` : ''}${isH && busy.has(k) ? '<span class="lv red-t" style="top:0;bottom:auto">遠征</span>' : ''}</div>`; }).join('')).join('')}</div>
        <div class="tiny" style="margin-top:4px">點選清單再點格子放置；點兩個格子可交換；也可以直接拖曳。前鋒放坦克、後排放射手與法師、殿軍放輔助。</div>
        <div class="panel combos" style="margin-top:6px;padding:6px"><b class="gold-t">組合技</b> <span class="tiny">指定英雄同時上陣、大招都集滿時自動合力施放</span>${(window.COMBOS || []).map(c => { const inF = c.members.filter(k => used.indexOf(k) >= 0).length, own = c.members.filter(k => s.heroes[k]).length, on = inF === c.members.length; return `<div class="cmb ${on ? 'on' : ''}"><b>${esc(c.name)}</b> <span class="tiny">${on ? '✔ 已成立' : `上陣 ${inF}/${c.members.length}・擁有 ${own}/${c.members.length}`}</span><div class="tiny">${c.members.map(k => `<span class="${used.indexOf(k) >= 0 ? 'gold-t' : s.heroes[k] ? '' : 'muted'}">${esc(heroName(k))}</span>`).join('、')}｜${esc(c.desc)}</div></div>`; }).join('')}</div>
        ${st ? `<div class="panel" style="margin-top:8px"><div class="muted">對照敵陣：${esc(st.id)} ${esc(st.name)}（推薦戰力 ${fmt(st.recommendedPower)}）</div>${enemyGrid(st.grid, true)}</div>` : ''}</div>
      <div><div class="tabs"><button class="${tab === 'heroes' ? 'on' : ''}" data-a="ftab" data-t="heroes">英雄（${heroes.length}）</button><button class="${tab === 'troops' ? 'on' : ''}" data-a="ftab" data-t="troops">兵種（兵營 Lv${s.barracks.lv}）</button></div>
      <div class="pick" id="fpick">${tab === 'heroes' ? heroes.map(k => { const h = IDX.hero[k], on = fsel && fsel.type === 'pick' && fsel.val === 'h:' + k; return `<div class="pk ${on ? 'on' : ''} ${used.includes(k) ? 'used' : ''}" data-a="fpick" data-v="h:${k}" data-drag="h:${k}"><img src="${spr(k, 0, 2)}"><span class="nm">${esc(h.name)}</span><span class="tiny">${QY.roleName(h.role)} Lv${s.heroes[k].lv}</span></div>`; }).join('') : troops.map(t => { const ok = SV.troopUnlocked(t.key), on = fsel && fsel.type === 'pick' && fsel.val === 't:' + t.key; return `<div class="pk ${on ? 'on' : ''} ${ok ? '' : 'used'}" data-a="${ok ? 'fpick' : ''}" data-v="t:${t.key}" data-drag="${ok ? 't:' + t.key : ''}"><img src="${spr(t.key, 0, 2)}"><span class="nm">${esc(t.name)}</span><span class="tiny">${ok ? QY.roleName(t.role) : 'Lv' + ((D.progression.troops.unlock || {})[t.key]) + '解鎖'}</span></div>`; }).join('')}</div></div></div>`;
  };
  function placeAt(r, c, val) {
    const g = SV.grid(), s = S(), slots = QY.F.heroSlots(s.acct.lv);
    if (val.startsWith('h:')) {
      const k = val.slice(2);
      for (let rr = 0; rr < 5; rr++) for (let cc = 0; cc < 5; cc++) if (g[rr][cc] === val && !(rr === r && cc === c)) g[rr][cc] = null;
      const n = SV.heroesIn(g).filter(x => x !== k).length - (g[r][c] && g[r][c].startsWith('h:') ? 1 : 0);
      if (n >= slots) { toast(`英雄上陣名額已滿（${slots} 名，帳號等級提升可增加）`); SV.autoFill(null, g, true); return; }
    }
    g[r][c] = val; SV.autoFill(null, g, true); SV.save();
  }
  function cellClick(r, c) {
    const g = SV.grid();
    if (fsel && fsel.type === 'pick') { placeAt(r, c, fsel.val); fsel = null; }
    else if (fsel && fsel.type === 'cell') { if (fsel.r !== r || fsel.c !== c) { const t = g[r][c]; g[r][c] = g[fsel.r][fsel.c]; g[fsel.r][fsel.c] = t; SV.save(); } fsel = null; }
    else fsel = { type: 'cell', r, c };
    render();
  }
  /* 拖曳（滑鼠與觸控） */
  let drag = null;
  /* 畫面旋轉時，把螢幕座標換成舞台內座標 */
  QY.local = e => window.QY_ROT ? [e.clientY, window.innerWidth - e.clientX] : [e.clientX, e.clientY];
  /* 漣漪點擊特效 */
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest && e.target.closest('button,.bld,[data-a]'); if (!b || b.disabled || b.tagName === 'CANVAS') return;
    const r = b.getBoundingClientRect(), cs = getComputedStyle(b); if (cs.position === 'static') b.style.position = 'relative';
    const sz = Math.max(b.offsetWidth, b.offsetHeight) * 2.2, sp = document.createElement('span'); sp.className = 'ripple';
    const lx = window.QY_ROT ? (e.clientY - r.top) : (e.clientX - r.left), ly = window.QY_ROT ? (r.right - e.clientX) : (e.clientY - r.top);
    sp.style.cssText = `width:${sz}px;height:${sz}px;left:${lx - sz / 2}px;top:${ly - sz / 2}px`;
    if (getComputedStyle(b).overflow !== 'hidden') b.style.overflow = 'hidden';
    b.appendChild(sp); setTimeout(() => sp.remove(), 480);
  }, true);
  document.addEventListener('pointerdown', e => {
    const el = e.target.closest('[data-drag]'); if (!el || !el.dataset.drag || screen !== 'formation') return;
    drag = { val: el.dataset.drag, from: el.classList.contains('cell') ? [+el.dataset.r, +el.dataset.c] : null, x: e.clientX, y: e.clientY, on: false, el };
  });
  document.addEventListener('pointermove', e => {
    if (!drag) return;
    if (!drag.on && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) { drag.on = true; const img = drag.el.querySelector('img'); if (img) { drag.ghost = img.cloneNode(); drag.ghost.className = 'drag-ghost'; (document.getElementById('stage') || document.body).appendChild(drag.ghost); } }
    if (drag.on && drag.ghost) { const lp = QY.local(e); drag.ghost.style.left = lp[0] + 'px'; drag.ghost.style.top = lp[1] + 'px'; document.querySelectorAll('.cell.over').forEach(c => c.classList.remove('over')); const t = document.elementFromPoint(e.clientX, e.clientY); const c = t && t.closest('#fg .cell'); if (c) c.classList.add('over'); }
  });
  document.addEventListener('pointerup', e => {
    if (!drag) return; const d = drag; drag = null; if (d.ghost) d.ghost.remove();
    if (!d.on) return;
    const t = document.elementFromPoint(e.clientX, e.clientY), c = t && t.closest('#fg .cell');
    if (c) { const r = +c.dataset.r, cc = +c.dataset.c; if (d.from) { const g = SV.grid(), tmp = g[r][cc]; g[r][cc] = g[d.from[0]][d.from[1]]; g[d.from[0]][d.from[1]] = tmp; SV.save(); } else placeAt(r, cc, d.val); }
    else if (d.from && t && t.closest('#fpick') && d.val.startsWith('h:')) { SV.grid()[d.from[0]][d.from[1]] = null; SV.autoFill(null, SV.grid(), true); SV.save(); }
    fsel = null; d.el._dragged = true; setTimeout(render, 0);
  });

  /* ---------- 英雄 ---------- */
  function heroCard(k) {
    const s = S(), h = IDX.hero[k], o = s.heroes[k], sh = s.shards[k] || 0, need = QY.F.shardsToUnlock(h.rarity);
    return `<div class="hcard r-${h.rarity} ${o ? '' : 'locked'}" data-a="hero" data-k="${k}"><span class="lvl">${o ? 'Lv' + o.lv : ''}</span><img class="ri" src="${QY.SPR.iconURL(ROLE_IC(h.role), 2)}"><img class="pt" src="${spr(k, 0, 3)}"><span class="nm">${esc(h.name)}</span>${o ? starStr(o.star) : `<div class="bar"><i style="width:${Math.min(100, sh / need * 100)}%"></i></div><span class="tiny">${sh}/${need}</span>`}</div>`;
  }
  SCREENS.heroes = () => {
    const s = S(); const f = heroFilter;
    let list = D.heroes.map(h => h.key).filter(k => f === 'all' || IDX.hero[k].role === f || IDX.hero[k].faction === f);
    const own = list.filter(k => s.heroes[k]).sort((a, b) => SV.heroPower(b) - SV.heroPower(a)), not = list.filter(k => !s.heroes[k]).sort((a, b) => (s.shards[b] || 0) - (s.shards[a] || 0));
    return `<div class="title">${ic('btn_heroes')} 英雄殿 <small>已收集 ${Object.keys(s.heroes).length}/${D.heroes.length}</small></div>
      <div class="row" style="margin-bottom:8px"><select data-a="hfilter" id="hfilter"><option value="all">全部</option>${Object.keys(D.roles).map(r => `<option value="${r}" ${f === r ? 'selected' : ''}>${QY.roleName(r)}</option>`).join('')}${D.factions.map(x => `<option value="${x.key}" ${f === x.key ? 'selected' : ''}>${x.key}</option>`).join('')}</select><span class="muted">陣營與職業羈絆會影響 25 人全軍</span><span class="spacer grow"></span><button class="btn primary" data-a="upall">全部英雄一鍵升級</button></div>
      <div class="cards">${own.map(heroCard).join('')}</div><div class="title" style="font-size:15px;margin-top:14px">未取得 <small>集滿碎片即可解鎖</small></div><div class="cards">${not.map(heroCard).join('')}</div>`;
  };
  SCREENS.hero = () => {
    const s = S(), k = P.k, h = IDX.hero[k], o = s.heroes[k], tab = P.tab || 'stats';
    const st = SV.heroStats(k, o), fac = IDX.faction[h.faction] || {};
    let body = '';
    if (tab === 'stats') {
      const cap = o ? SV.levelCap(o) : 0, c1 = o ? SV.lvCost(o.lv) : null;
      body = `<div class="stat"><div>生命<b>${fmt(st.hp)}</b></div><div>攻擊<b>${fmt(st.atk)}</b></div><div>防禦<b>${fmt(st.def)}</b></div><div>攻速<b>${Math.round(st.spd)}</b></div><div>射程<b>${st.range}</b></div><div>移速<b>${st.moveSpd}</b></div></div>
        ${o ? `<div class="panel" style="margin-top:8px"><div class="row"><b>等級 ${o.lv} / ${cap}</b><span class="muted">戰力 ${fmt(SV.heroPower(k))}</span></div><div class="row muted" style="margin:6px 0">升 1 級：${costHtml(c1)}</div><div class="row"><button class="btn primary" data-a="lvup" data-n="1" ${o.lv >= cap ? 'disabled' : ''}>升級</button><button class="btn" data-a="lvup" data-n="10">+10</button><button class="btn" data-a="lvup" data-n="999">升到最高</button><button class="btn primary" data-a="uphero">一鍵全升（星・等級・技能）</button></div>${o.lv >= cap ? `<div class="tiny" style="margin-top:4px">已達上限：升星或提升帳號等級可提高上限</div>` : ''}</div>` : ''}`;
    } else if (tab === 'skills') {
      body = h.skills.map((sk, i) => { const lv = o ? o.skills[i] : 1, cap = o ? SV.skillCap(o) : 0, cost = QY.F.skillCost(lv); const el = h.element; const icon = sk.type === 'ultimate' ? 'skill_ultimate' : sk.type === 'passive' ? 'skill_passive' : 'skill_' + el;
        return `<div class="skill ${sk.type === 'ultimate' ? 'ult' : ''}"><div class="ic">${ic(icon)}</div><div class="grow"><div><b>${esc(sk.name)}</b><span class="tp">${sk.type === 'ultimate' ? '大招' : sk.type === 'passive' ? '被動' : '主動'}</span>${sk.cd ? `<span class="tp">冷卻 ${sk.cd}s</span>` : ''}<span class="tp">Lv${lv}</span></div><div class="muted" style="margin-top:3px">${esc(sk.desc)}</div>
        ${o ? `<div class="row" style="margin-top:4px"><span class="tiny">每級效果 +8%｜升級：${costHtml(cost)}</span><button class="btn small" data-a="skup" data-i="${i}" ${lv >= cap ? 'disabled' : ''}>${lv >= cap ? '需升星' : '升級'}</button>${sk.type === 'ultimate' ? '<button class="btn small primary" data-a="preview">預覽大招</button>' : ''}</div>` : (sk.type === 'ultimate' ? '<button class="btn small primary" data-a="preview" style="margin-top:4px">預覽大招</button>' : '')}</div></div>`; }).join('');
    } else if (tab === 'gear') {
      body = o ? D.progression.gear.slots.map(sl => { const g = s.gear.find(x => x.id === o.gear[sl]); const gs = g ? SV.gearStats(g) : null; return `<div class="gslot" data-a="gearslot" data-sl="${sl}">${ic('gear_' + sl)}<div class="grow"><b style="color:${g ? SY.gearRar(g).color : '#827c9c'}">${g ? esc(SY.gearName(g)) + ' +' + g.enh : D.progression.gear.slotNames[sl] + '（空）'}</b><div class="tiny">${g ? Object.keys(gs).map(k => `${{ atk: '攻擊', def: '防禦', hp: '生命', crit: '爆擊', spd: '速度' }[k]} +${k === 'crit' ? (gs[k] * 100).toFixed(1) + '%' : Math.round(gs[k])}`).join('　') + `　裝等 ${g.lv}` : '點擊裝備'}</div></div>${g ? `<button class="btn small" data-a="enh" data-id="${g.id}">強化</button><button class="btn small" data-a="enhmax" data-id="${g.id}">強化到最高</button>` : ''}</div>`; }).join('') + `<div class="tiny">套裝效果：${Object.keys(st.set || {}).map(k => k + ' +' + st.set[k]).join('、') || '無'}</div>` : '<div class="muted">尚未取得</div>';
    } else if (tab === 'star') {
      const sh = s.shards[k] || 0;
      if (!o) { const need = QY.F.shardsToUnlock(h.rarity); body = `<div class="panel">碎片 ${sh} / ${need}<div class="bar"><i style="width:${Math.min(100, sh / need * 100)}%"></i></div><button class="btn primary" style="margin-top:8px" data-a="unlock" ${sh >= need ? '' : 'disabled'}>解鎖英雄</button></div><div class="muted">碎片來源：招募重複英雄、主線劇情、遠征、商店。</div>`; }
      else { const need = QY.F.shardsToNext(o.star), gold = QY.F.goldToNext(o.star); body = `<div class="panel"><div style="font-size:26px">${starStr(o.star)}</div>${o.star >= 6 ? '<div class="gold-t">已覺醒：大招威力 +25%，特寫追加第二段鏡頭</div>' : `<div>升到 ${o.star + 1}★：碎片 ${sh}/${need}（萬能碎片 ${s.res.universal_shard || 0} 可補）・${ic('gold', 14)}${fmt(gold)}</div><div class="bar"><i style="width:${Math.min(100, sh / need * 100)}%"></i></div><div class="tiny" style="margin:6px 0">升星：全屬性 +15%、等級上限提高、技能等級上限 = 星級×2${o.star === 5 ? '；6★ 覺醒需帳號 Lv50' : ''}</div><button class="btn primary" data-a="starup">升星</button> <button class="btn" data-a="uphero">一鍵全升</button>`}</div>`; }
    } else body = `<div class="panel"><div class="muted">${esc(h.origin)}</div><p class="story">${esc(h.bio)}</p></div>`;
    return `<div class="row"><button class="btn small" data-a="go" data-s="heroes">← 返回</button><div class="title">${esc(h.name)} <small>${esc(h.title)}</small></div></div>
      <div class="hd"><div><div class="hstage"><canvas id="hcan"></canvas></div><div class="row" style="margin-top:6px"><span class="rew" style="color:${(QY.RARITY[h.rarity] || {}).c}">${h.rarity}</span><span class="rew">${ic(ROLE_IC(h.role))}${QY.roleName(h.role)}</span><span class="rew" style="color:${fac.color}">${esc(h.faction)}</span><span class="rew">${esc(QY.ELEM_NAME[h.element] || h.element)}屬性</span>${o ? starStr(o.star) : '<span class="muted">未取得</span>'}</div></div>
      <div><div class="tabs">${[['stats', '屬性'], ['skills', '技能'], ['gear', '裝備'], ['star', '升星'], ['bio', '生平']].map(([t, n]) => `<button class="${tab === t ? 'on' : ''}" data-a="htab" data-t="${t}">${n}</button>`).join('')}</div>${body}</div></div>`;
  };
  MOUNT.hero = () => {
    const cv = $('#hcan'); if (!cv) return;
    hview = QY.View.create(cv, { settings: S().settings }); hview.V.quality = S().settings.quality;
    heroScene();
  };
  function heroScene() {
    const k = P.k, fac = IDX.hero[k];
    const u = { id: 1, key: k, team: 0, x: 0, z: 10, anim: 'idle', animT: 0, face: 1, alive: true, hero: true, st: {}, dots: [], def: fac };
    let t = 0;
    hview.V.noBars = true; hview.V.noRings = false;
    hview.setScene([u], (QY.chapters.find(c => c.heroes.includes(k)) || QY.chapters[0]).key, dt => { t += dt; const cyc = t % 8; u.anim = cyc < 3 ? 'idle' : cyc < 4 ? 'attack' : cyc < 5 ? 'skill' : cyc < 6.2 ? 'ultimate' : 'victory'; });
    hview.V.cam.cx = 0;
    /* 英雄詳情：鏡頭推近成大尺寸像素立繪 */
    hview.V.sceneZoom = 2.6; hview.V.sceneFocus = [240, 181]; hview.V.cam.zoom = 2.6; hview.V.cam.fx = 240; hview.V.cam.fy = 181;
  }
  function previewUlt() {
    if (!hview) return;
    const o = SY.previewBattle(P.k), B = QY.Battle.create(Object.assign(o, { seed: 7, manual: false }));
    B.units.forEach(u => { if (u.hero) u.energy = 100; });
    hview.V.noBars = false; hview.settings.cine = 'full'; hview.V.sceneZoom = null; hview.V.sceneFocus = null;
    hview.onEnd = () => { setTimeout(() => { if (hview) heroScene(); }, 300); };
    hview.load(B, o.theme, { text: '大招預覽', sub: heroName(P.k) });
  }

  /* ---------- 招募 ---------- */
  SCREENS.recruit = () => {
    if (!unlocked('recruit')) return `<div class="lockmsg">帳號 Lv${UNLOCK.recruit} 解鎖招募祭壇</div>`;
    const s = S(), R = s.recruit, B = SY.BAN();
    const freeN = R.freeNormalDay !== U.today(), free48 = Date.now() - (R.free48 || 0) > 48 * 3600e3;
    const legends = D.heroes.filter(h => h.rarity === '傳說');
    return `<div class="title">${ic('btn_recruit')} 招募祭壇 <small>只使用遊戲內貨幣・重複英雄轉為碎片</small></div>
      <div class="banners">${B.map(b => { const lock = b.unlockAccountLv && s.acct.lv < b.unlockAccountLv; const art = b.key === 'heroic' ? legends[U.dayNum() % legends.length].key : b.key === 'faction' ? legends[(U.dayNum() + 3) % legends.length].key : 'archer';
        return `<div class="banner ${b.key}"><img class="art" src="${spr(art, 0, 5)}"><h3>${esc(b.name)}</h3><div class="muted">傳說 ${(b.rates['傳說'] * 100).toFixed(1)}%・史詩 ${(b.rates['史詩'] * 100).toFixed(1)}%</div>
        ${b.pity ? `<div class="tiny">保底：${R.pity}/${b.pity.legend} 抽必出傳說・每 10 抽必出史詩</div>` : ''}
        ${lock ? `<div class="red-t" style="margin-top:20px">帳號 Lv${b.unlockAccountLv} 解鎖</div>` : `<div class="col" style="margin-top:10px;max-width:60%">
          ${b.key === 'normal' ? `<button class="btn ${freeN ? 'primary' : ''}" data-a="pull" data-b="normal" data-n="1" data-p="${freeN ? 'free' : 'cost'}">${freeN ? '每日免費' : '招募 ×1'} ${freeN ? '' : costHtml(b.cost)}</button><button class="btn small" data-a="pull" data-b="normal" data-n="1" data-p="alt">金幣招募 ${costHtml(b.alt)}</button><button class="btn small" data-a="pull" data-b="normal" data-n="10" data-p="cost">招募 ×10 ${costHtml({ recruit_scroll: 10 })}</button>` :
          `${b.key === 'heroic' && free48 ? '<button class="btn primary" data-a="pull" data-b="heroic" data-n="1" data-p="free">免費招募（每 48 小時）</button>' : ''}<button class="btn" data-a="pull" data-b="${b.key}" data-n="1" data-p="cost">招募 ×1 ${costHtml(b.cost)}</button>${b.alt ? `<button class="btn small" data-a="pull" data-b="${b.key}" data-n="1" data-p="alt">使用 ${costHtml(b.alt)}</button>` : ''}<button class="btn primary" data-a="pull" data-b="${b.key}" data-n="10" data-p="cost">十連 ${costHtml(b.ten)}</button>`}</div>`}</div>`; }).join('')}</div>
      <div class="panel" style="margin-top:10px"><div class="muted">心願英雄（英傑招募抽中傳說時 50% 為心願之一）：</div><div class="row">${[0, 1, 2].map(i => `<select data-a="wish" data-i="${i}"><option value="">—</option>${legends.map(h => `<option value="${h.key}" ${R.wish[i] === h.key ? 'selected' : ''}>${esc(h.name)}</option>`).join('')}</select>`).join('')}</div><div class="tiny" style="margin-top:4px">累計招募 ${R.total} 次</div></div>`;
  };
  function showPull(res) {
    const best = res.reduce((a, r) => (QY.RARITY[r.rarity].n > QY.RARITY[a.rarity].n ? r : a), res[0]);
    modal(`<div class="res-title ${best.rarity === '傳說' ? 'win' : ''}">${best.rarity === '傳說' ? '傳說降臨！' : best.rarity === '史詩' ? '史詩英雄！' : '招募結果'}</div>
      <div class="reveal">${res.map((r, i) => `<div class="rv r-${r.rarity}" style="animation-delay:${i * 0.12}s"><div class="pil"></div>${r.isNew ? '<span class="new">NEW</span>' : ''}<img src="${spr(r.key, 0, 4, r.rarity === '傳說' ? 'victory' : 'idle')}"><span class="nm" style="color:${QY.RARITY[r.rarity].c}">${esc(heroName(r.key))}</span><span class="tiny">${r.isNew ? r.rarity : '碎片 +' + r.shards}</span></div>`).join('')}</div>
      <div class="row" style="justify-content:center;margin-top:12px"><button class="btn primary" data-a="close">確定</button></div>`, true);
    if (best.rarity === '傳說') { const m = $('#modal .mbox'); m.animate([{ filter: 'brightness(3)' }, { filter: 'brightness(1)' }], { duration: 700 }); }
  }

  /* ---------- 兵營 ---------- */
  SCREENS.barracks = () => {
    if (!unlocked('barracks')) return `<div class="lockmsg">帳號 Lv${UNLOCK.barracks} 解鎖兵營</div>`;
    const s = S(), lv = s.barracks.lv, c = QY.F.barracksCost(lv);
    return `<div class="title">${ic('btn_barracks')} 兵營 <small>兵種等級 = 兵營等級（全兵種共用）</small></div>
      <div class="panel gold"><div class="row"><b style="font-size:18px">兵營 Lv${lv}</b><span class="muted">上限 ${Math.max(40, Math.floor(s.acct.lv * 2.5))}</span><span class="spacer grow"></span><span>${costHtml(c)}</span><button class="btn primary" data-a="barup">升級兵營</button><button class="btn" data-a="barmax">一鍵升到最高</button><button class="btn" data-a="refall">一鍵全部精練</button></div></div>
      <div class="list">${D.troops.map(t => { const ok = SV.troopUnlocked(t.key), st = SV.troopStats(t.key, lv, s.barracks.refine[t.key]), rf = s.barracks.refine[t.key] || 0; return `<div class="li" style="${ok ? '' : 'opacity:.5'}"><img src="${spr(t.key, 0, 2)}" style="width:44px;height:44px"><div class="grow"><b>${esc(t.name)}</b> <span class="tiny">${QY.roleName(t.role)}・精練 ${rf}/5</span><div class="tiny">生命 ${st.hp}・攻擊 ${st.atk}・防禦 ${st.def}・射程 ${st.range}｜技能「${esc(t.skill.name)}」${esc(t.skill.desc)}</div></div>${ok ? `<button class="btn small" data-a="refine" data-k="${t.key}">精練</button>` : `<span class="tiny">Lv${(D.progression.troops.unlock || {})[t.key]} 解鎖</span>`}</div>`; }).join('')}</div>`;
  };
  /* ---------- 鍛造 ---------- */
  SCREENS.forge = () => {
    if (!unlocked('forge')) return `<div class="lockmsg">帳號 Lv${UNLOCK.forge} 解鎖鍛造坊</div>`;
    const s = S(), gear = s.gear.slice().sort((a, b) => D.progression.gear.rarities.findIndex(r => r.key === b.rarity) - D.progression.gear.rarities.findIndex(r => r.key === a.rarity) || b.lv - a.lv);
    return `<div class="title">${ic('btn_forge')} 鍛造坊 <small>強化必定成功</small></div>
      <div class="panel"><div class="muted">以礦石鍛造裝備（礦石品質決定最低稀有度）</div><div class="items">${SY.ORES.map(([o, i]) => `<div class="it">${ic(o)}<div class="grow"><b>${fmt(s.res[o] || 0)}</b>${QY.itemName(o)}</div><button class="btn small" data-a="forge" data-o="${o}">鍛造</button></div>`).join('')}</div><div class="tiny" style="margin-top:4px">每次消耗 3 個礦石與金幣；礦石可在礦坑挖掘。</div></div>
      <div class="row"><div class="title" style="font-size:15px">裝備背包（${gear.length}）</div><span class="spacer grow"></span><button class="btn small primary" data-a="enhall">已裝備的一鍵強化</button></div>
      <div class="list">${gear.map(g => { const by = SY.equippedBy(g.id), gs = SV.gearStats(g); return `<div class="li">${ic('gear_' + g.slot)}<div class="grow"><b style="color:${SY.gearRar(g).color}">${esc(SY.gearName(g))} +${g.enh}</b> <span class="tiny">裝等 ${g.lv}${by ? '・' + esc(heroName(by)) + ' 裝備中' : ''}</span><div class="tiny">${Object.keys(gs).map(k => `${k} +${k === 'crit' ? (gs[k] * 100).toFixed(1) + '%' : Math.round(gs[k])}`).join('　')}</div></div><button class="btn small" data-a="enh" data-id="${g.id}">強化 ${costHtml(SY.enhanceCost(g))}</button><button class="btn small" data-a="enhmax" data-id="${g.id}">到最高</button>${by ? '' : `<button class="btn small red" data-a="salv" data-id="${g.id}">分解</button>`}</div>`; }).join('') || '<div class="muted">尚無裝備，通關主線有機率掉落。</div>'}</div>`;
  };
  /* ---------- 礦坑 ---------- */
  SCREENS.mine = () => {
    if (!unlocked('mine')) return `<div class="lockmsg">帳號 Lv${UNLOCK.mine} 解鎖晶石礦坑</div>`;
    const s = S(), m = s.mine, rg = SY.mineRegen();
    const top = Math.max(0, mineTop), rows = []; for (let r = top; r < top + 9; r++) rows.push(r);
    const COL = { dirt: '#7a5a3a', stone: '#6a6470', hard_rock: '#4a4456', copper_ore: '#8a5a3a', iron_ore: '#6a7080', silver_ore: '#8a90a8', gold_ore: '#9a7a2a', mithril_ore: '#3a8a9a', star_ore: '#5a3a8a', gem: '#7a3a5a', chest: '#8a6a3a', fossil: '#8a8070', bomb_tile: '#7a3a2a', water: '#2a5a9a' };
    const ICN = { copper_ore: 'copper_ore', iron_ore: 'iron_ore', silver_ore: 'silver_ore', gold_ore: 'gold_ore', mithril_ore: 'mithril_ore', star_ore: 'star_ore', gem: 'gem_random', chest: 'btn_bag', fossil: 'codex_fossil', bomb_tile: 'bomb', water: 'hero_exp' };
    return `<div class="title">${ic('btn_mine')} 晶石礦坑 <small>深度 ${m.depth} 層・今日挖掘 ${m.dugToday} 格</small></div>
      <div class="panel"><div class="tool"><button class="btn small ${mineTool === 'pickaxe' ? 'on' : ''}" data-a="mtool" data-t="pickaxe">${ic('pickaxe')}十字鎬 ${s.res.pickaxe || 0}/${rg.cap}</button><button class="btn small ${mineTool === 'bomb' ? 'on' : ''}" data-a="mtool" data-t="bomb">${ic('bomb')}炸彈 ${s.res.bomb || 0}</button><button class="btn small ${mineTool === 'drill' ? 'on' : ''}" data-a="mtool" data-t="drill">${ic('drill')}鑽頭 ${s.res.drill || 0}</button><span class="tiny">下一把十字鎬：${U.time(rg.next / 1000)}</span></div>
      <div class="tiny" style="margin-top:4px">礦脈區 ${Math.floor(m.depth / 100) + 1}：越深越稀有。只能挖與已挖開區域相鄰的格子（硬岩需要多敲幾下）。</div></div>
      <div class="row" style="justify-content:center;margin-bottom:4px"><button class="btn small" data-a="mscroll" data-d="-5">▲ 上移</button><span class="muted">第 ${top}～${top + 8} 層</span><button class="btn small" data-a="mscroll" data-d="5">▼ 下移</button></div>
      <div class="mine">${rows.map(r => [0, 1, 2, 3, 4, 5, 6].map(c => { const d = SY.dug(r, c), t = SY.mineTile(r, c), can = SY.canDig(r, c), hits = m.hits[r + ',' + c] || 0; const vis = d || can || SY.dug(r - 1, c) || SY.dug(r, c - 1) || SY.dug(r, c + 1); return `<div class="mt ${d ? 'dug' : ''} ${can ? 'can' : ''}" style="background:${vis ? COL[t.key] || '#555' : '#2a2436'}" data-a="${d ? '' : 'dig'}" data-r="${r}" data-c="${c}" title="${vis ? esc(t.name) : '？'}">${!d && vis && ICN[t.key] ? ic(ICN[t.key]) : ''}${hits ? '<span class="cr"></span>' : ''}</div>`; }).join('')).join('')}</div>`;
  };
  /* ---------- 遠征 ---------- */
  SCREENS.exped = () => {
    if (!unlocked('exped')) return `<div class="lockmsg">帳號 Lv${UNLOCK.exped} 解鎖港口遠征</div>`;
    const s = S(), offers = SY.expOffers(), slots = SY.expSlots();
    return `<div class="title">${ic('btn_expedition')} 港口遠征 <small>隊伍 ${s.exped.active.length}/${slots}</small></div>
      <div class="list">${s.exped.active.map((e, i) => { const left = e.end - Date.now(); return `<div class="li"><div class="row" style="gap:2px">${e.heroes.map(k => `<img src="${spr(k, 0, 2)}" style="width:36px;height:36px">`).join('')}</div><div class="grow"><b>${esc(e.name)}</b> <span class="gold-t">${e.grade}</span><div class="tiny">${left > 0 ? '剩餘 ' + U.time(left / 1000) : '已完成！'}</div></div><button class="btn small ${left > 0 ? '' : 'primary'}" data-a="excol" data-i="${i}">${left > 0 ? '立即完成' : '收取'}</button></div>`; }).join('') || '<div class="muted">目前沒有出發的隊伍。</div>'}</div>
      <div class="row" style="margin:10px 0 4px"><b>今日任務</b><span class="spacer grow"></span><button class="btn small" data-a="exref">刷新（${(s.exped.refreshUsed || 0) >= 1 ? '30 晶石' : '免費'}）</button></div>
      <div class="cards" style="grid-template-columns:repeat(auto-fill,minmax(220px,1fr))">${offers.map(o => `<div class="panel" style="margin:0;${o.taken ? 'opacity:.45' : ''}"><div class="row"><b>${esc(o.name)}</b><span class="gold-t" style="font-size:18px;font-weight:900">${o.grade}</span></div><div class="tiny">${o.hours} 小時・${esc(SY.reqText(o.req))}</div><div style="margin:4px 0">${rewHtml(D.expedition.grades.find(g => g.name === o.grade).reward)}</div>${o.taken ? '<span class="muted">已派遣</span>' : `<button class="btn small primary" data-a="exgo" data-id="${o.id}">派遣</button>`}</div>`).join('')}</div>`;
  };
  function expPick(id) {
    const s = S(), o = s.exped.offers.find(x => x.id === id), busy = SY.busyHeroes(), sel = new Set();
    const draw = () => modal(`<button class="btn small x" data-a="close">✕</button><div class="title">${esc(o.name)} <small>${esc(SY.reqText(o.req))}</small></div><div class="cards">${Object.keys(s.heroes).map(k => `<div class="hcard r-${IDX.hero[k].rarity} ${busy.has(k) ? 'locked' : ''}" data-a="expick" data-k="${k}" style="${sel.has(k) ? 'outline:3px solid #46b8f0' : ''}"><span class="lvl">Lv${s.heroes[k].lv}</span><img class="pt" src="${spr(k, 0, 3)}"><span class="nm">${esc(heroName(k))}</span>${starStr(s.heroes[k].star)}<span class="tiny">${esc(IDX.hero[k].faction)}・${QY.roleName(IDX.hero[k].role)}</span></div>`).join('')}</div><div class="row" style="margin-top:10px"><span class="${SY.reqOk(o.req, [...sel]) ? 'green-t' : 'red-t'}">${SY.reqOk(o.req, [...sel]) ? '✓ 符合條件' : '尚未符合條件'}</span><span class="spacer grow"></span><button class="btn primary" data-a="exstart">出發（${sel.size}/3）</button></div>`, true);
    UI._exp = { id, sel, draw, busy }; draw();
  }
  /* ---------- 秘境 ---------- */
  SCREENS.dungeon = () => {
    if (!unlocked('dungeon')) return `<div class="lockmsg">帳號 Lv${UNLOCK.dungeon} 解鎖每日秘境</div>`;
    const s = S(), L = D.dungeons;
    return `<div class="title">${ic('btn_dungeon')} 每日秘境 <small>每個秘境每天 ${L.attemptsPerDay} 次・通關後可掃蕩</small></div>
      <div class="list">${L.list.map(d => { const open = SY.dungeonOpen(d), used = s.dungeons.used[d.key] || 0, cl = s.dungeons.cleared[d.key] || 0; const tiers = L.tiers.filter(t => s.acct.lv >= t.unlockAccountLv); const tier = Math.min(tiers.length, cl + 1);
        return `<div class="li" style="${open ? '' : 'opacity:.5'}"><img src="${spr(d.enemies[0], 1, 2)}" style="width:48px;height:48px;transform:scaleX(-1)"><div class="grow"><b>${esc(d.name)}</b> <span class="tiny">${esc(d.openDays)}・剩餘 ${L.attemptsPerDay - used}/${L.attemptsPerDay}</span><div class="tiny">${esc(d.desc)}</div><div>${rewHtml(L.baseRewards[d.key])}</div></div>
        ${open ? `<div class="col"><select id="dt_${d.key}">${tiers.map(t => `<option value="${t.tier}" ${t.tier === tier ? 'selected' : ''}>第 ${t.tier} 階（Lv${t.enemyLevel}）</option>`).join('')}</select><div class="row"><button class="btn small primary" data-a="dfight" data-k="${d.key}" ${used >= L.attemptsPerDay ? 'disabled' : ''}>挑戰</button>${cl ? `<button class="btn small" data-a="dsweep" data-k="${d.key}" ${used >= L.attemptsPerDay ? 'disabled' : ''}>掃蕩 ${cl} 階</button>` : ''}</div></div>` : '<span class="muted">今日未開放</span>'}</div>`; }).join('')}</div>`;
  };
  /* ---------- 競技場 ---------- */
  SCREENS.arena = () => {
    if (!unlocked('arena')) return `<div class="lockmsg">帳號 Lv${UNLOCK.arena} 解鎖競技場</div>`;
    const s = S(), opps = SY.arenaOpps(), L = SY.league();
    return `<div class="title">${ic('btn_arena')} 英靈競技場 <small>對手為系統生成的「幽靈軍團」，不是真人</small></div>
      <div class="panel gold"><div class="row"><b style="font-size:18px">${esc(L.name)}聯賽</b><span>積分 <b class="gold-t">${s.arena.rating}</b></span><span>今日挑戰 ${s.arena.attempts}/${D.arena.attemptsPerDay}</span><span>${ic('arena_medal')} ${fmt(s.res.arena_medal || 0)}</span><span class="spacer grow"></span><button class="btn small" data-a="arefresh">換一批（20 晶石）</button></div></div>
      <div class="list">${opps.map((o, i) => `<div class="li"><div class="row" style="gap:0">${o.grid.flat().filter(k => IDX.hero[k]).slice(0, 5).map(k => `<img src="${spr(k, 1, 2)}" style="width:36px;height:36px;transform:scaleX(-1)">`).join('')}</div><div class="grow"><b>${esc(o.name)}</b><div class="tiny">戰力 ${fmt(o.power)}・積分 ${o.rating}</div></div><button class="btn primary small" data-a="afight" data-i="${i}" ${s.arena.attempts <= 0 ? 'disabled' : ''}>挑戰</button></div>`).join('')}</div>
      <div class="panel" style="margin-top:10px"><div class="muted">勳章商店</div><div class="list">${D.arena.shop.map((it, i) => `<div class="li">${ic(it.item)}<div class="grow">${QY.itemName(it.item)}</div><button class="btn small" data-a="shop" data-c="arena_medal" data-it="${it.item}" data-p="${it.price}">${ic('arena_medal', 14)}${it.price}</button></div>`).join('')}</div></div>`;
  };
  /* ---------- 通天塔 ---------- */
  SCREENS.tower = () => {
    if (!unlocked('tower')) return `<div class="lockmsg">帳號 Lv${UNLOCK.tower} 解鎖通天塔</div>`;
    const s = S(), f = s.tower.floor, o = SY.towerBattle(f);
    return `<div class="title">${ic('btn_tower')} 通天塔 <small>無盡樓層・每 10 層頭目・失敗無懲罰</small></div>
      <div class="fgrid"><div class="panel gold"><div style="font-size:30px;font-weight:900;text-align:center" class="gold-t">第 ${f} 層</div><div class="muted" style="text-align:center">敵軍等級 Lv${Math.round(8 + f * 1.15)}${f % 10 === 0 ? '・頭目層' : f % 5 === 0 ? '・精英英雄隊' : ''}${o.affixes.length ? '・詞綴：' + o.affixes.join('、') : ''}</div>
      <div style="margin:8px 0">${rewHtml({ tower_token: Math.round(5 + f / 10), gold: Math.round(1000 * Math.pow(1.03, Math.min(f, 250))) })}</div><button class="btn primary" style="width:100%" data-a="tfight">挑戰第 ${f} 層</button></div>
      <div><div class="panel"><div class="muted">徽記商店 ${ic('tower_token', 14)}${fmt(s.res.tower_token || 0)}</div><div class="list">${D.tower.shop.map(it => `<div class="li">${ic(it.item)}<div class="grow">${QY.itemName(it.item)}</div><button class="btn small" data-a="shop" data-c="tower_token" data-it="${it.item}" data-p="${it.price}">${ic('tower_token', 14)}${it.price}</button></div>`).join('')}</div></div></div></div>`;
  };
  /* ---------- 任務、背包、圖鑑、設定 ---------- */
  SCREENS.quests = () => {
    const qs = SY.quests(), s = S();
    return `<div class="title">${ic('btn_quest')} 每日任務 <small>活躍度 ${s.quests.activity}/100</small></div>
      <div class="panel gold"><div class="row"><div class="grow"><div class="bar" style="height:12px"><i style="width:${Math.min(100, s.quests.activity)}%;background:var(--gd2)"></i></div></div><button class="btn small ${s.quests.activity >= 100 && !s.quests.chest ? 'primary' : ''}" data-a="qchest" ${s.quests.chest ? 'disabled' : ''}>${s.quests.chest ? '已領取' : '活躍寶箱'}</button></div></div>
      <div class="list">${qs.map(q => `<div class="li"><div class="grow"><b>${esc(q.task)}</b><div class="tiny">${q.prog}/${q.need}</div></div>${rewHtml(q.reward)}<button class="btn small ${q.done && !q.claimed ? 'primary' : ''}" data-a="qclaim" data-i="${q.i}" ${!q.done || q.claimed ? 'disabled' : ''}>${q.claimed ? '已領' : '領取'}</button></div>`).join('')}</div>`;
  };
  SCREENS.bag = () => {
    const s = S(), keys = Object.keys(s.res).filter(k => s.res[k] > 0);
    return `<div class="title">${ic('btn_bag')} 背包</div><div class="items">${keys.map(k => `<div class="it">${ic(k)}<div><b>${fmt(s.res[k])}</b>${QY.itemName(k)}</div></div>`).join('')}</div>
      <div class="title" style="font-size:15px;margin-top:12px">英雄碎片</div><div class="items">${Object.keys(s.shards).filter(k => s.shards[k] > 0).map(k => `<div class="it" data-a="hero" data-k="${k}" style="cursor:pointer"><img src="${spr(k, 0, 2)}"><div><b>${s.shards[k]}</b>${esc(heroName(k))}</div></div>`).join('') || '<span class="muted">無</span>'}</div>`;
  };
  SCREENS.codex = () => {
    const s = S();
    const all = [].concat(D.heroes.map(h => h.key), D.troops.map(t => t.key), D.enemies.monsters.map(m => m.key), D.enemies.bosses.map(b => b.key));
    return `<div class="title">${ic('btn_codex')} 圖鑑 <small>英雄 ${Object.keys(s.heroes).length}/${D.heroes.length}・化石 ${s.codex.fossils}</small></div>
      <div class="cards">${all.map(k => { const ud = QY.unitDef(k), own = ud.kind !== 'hero' || s.heroes[k]; return `<div class="hcard ${own ? '' : 'locked'}" ${ud.kind === 'hero' ? `data-a="hero" data-k="${k}"` : ''} title="${esc(ud.def.look || '')}"><img class="pt" src="${spr(k, ud.kind === 'hero' || ud.kind === 'troop' ? 0 : 1, ud.kind === 'boss' ? 2 : 3)}" ${ud.kind === 'monster' || ud.kind === 'boss' ? 'style="transform:scaleX(-1)"' : ''}><span class="nm">${esc(ud.def.name)}</span><span class="tiny">${{ hero: '英雄', troop: '兵種', monster: '怪物', boss: '頭目' }[ud.kind]}</span></div>`; }).join('')}</div>`;
  };
  SCREENS.settings = () => {
    const st = S().settings, ac = QY.artCounts();
    const opt = (k, vals) => vals.map(([v, n]) => `<button class="btn small ${st[k] === v ? 'primary' : ''}" data-a="set" data-k="${k}" data-v="${v}">${n}</button>`).join('');
    return `<div class="title">${ic('btn_settings')} 設定</div>
      <div class="panel"><div class="row"><b style="width:110px">大招特寫</b>${opt('cine', [['full', '完整特寫'], ['banner', '僅橫幅'], ['off', '關閉']])}</div></div>
      <div class="panel"><div class="row"><b style="width:110px">畫質</b>${opt('quality', [['high', '高（光束、泛光）'], ['low', '低']])}</div></div>
      <div class="panel"><div class="row"><b style="width:110px">畫面震動</b>${opt('shake', [[true, '開'], [false, '關']])}</div><div class="row" style="margin-top:6px"><b style="width:110px">傷害數字</b>${opt('nums', [[true, '開'], [false, '關']])}</div><div class="row" style="margin-top:6px"><b style="width:110px">大招施放</b>${opt('manualUlt', [[false, '全自動'], [true, '手動（點頭像）']])}</div></div>
      <div class="panel"><b>存檔</b><div class="row" style="margin-top:6px"><button class="btn small" data-a="export">匯出存檔碼</button><button class="btn small" data-a="import">匯入</button><button class="btn small red" data-a="reset">重新開始</button></div><textarea id="savebox" placeholder="匯出的存檔碼會出現在這裡；或貼上存檔碼後按「匯入」"></textarea><div class="tiny">存檔自動保存在瀏覽器（localStorage）。</div></div>
      <div class="panel"><div class="row"><b style="width:110px">音樂音量</b>${opt('musicVol', [[0, '關'], [0.3, '小'], [0.6, '中'], [1, '大']])}</div><div class="row" style="margin-top:6px"><b style="width:110px">音效音量</b>${opt('sfxVol', [[0, '關'], [0.4, '小'], [0.7, '中'], [1, '大']])}</div></div>
      ${st.devUnlocked ? `      <div class="panel dev"><div class="row"><b style="width:110px">無限金錢</b>${opt('infMoney', [[false, '關'], [true, '開']])}</div><div class="tiny">開發者用：金幣、晶石、英雄經驗不會減少（頂列顯示 ∞），其他規則照常。</div><div class="row" style="margin-top:6px"><button class="btn small" data-a="devlock">隱藏開發者選項（並全部關閉）</button></div></div>
      <div class="panel dev"><div class="row"><b style="width:110px">開發者測試</b>${opt('dev', [[false, '關'], [true, '開']])}</div>
        <div class="tiny">開啟後：所有花費不扣資源（無限抽卡、無限金錢）、英雄等級上限 200、升星與技能升級不需材料。只用來測試和找 BUG。</div>
        ${st.dev ? `<div class="row wrap" style="margin-top:6px;gap:6px"><button class="btn small" data-a="dev" data-w="heroes">解鎖全部英雄</button><button class="btn small" data-a="dev" data-w="max">全英雄 Lv200・6 星・技能滿</button><button class="btn small" data-a="dev" data-w="res">資源全部 +99999</button><button class="btn small" data-a="dev" data-w="acct">帳號 Lv100（解鎖全部功能）</button><button class="btn small" data-a="dev" data-w="stages">解鎖全部關卡</button></div>
        <div class="row" style="margin-top:6px"><button class="btn small" data-a="devlock">隱藏開發者選項</button></div>
        <div class="row" style="margin-top:6px"><b style="width:110px">我方無敵</b>${opt('devGod', [[false, '關'], [true, '開']])}</div>` : ''}</div>
` : `<div class="panel"><div class="row"><b style="width:110px">開發者選項</b><input id="devpw" type="password" inputmode="numeric" placeholder="輸入密碼" style="width:120px"><button class="btn small" data-a="devpw">解鎖</button></div></div>`}
      <div class="panel"><b>美術資源</b><div class="tiny">已載入：英雄 ${ac.heroes}・單位 ${ac.units}・特效 ${ac.vfx}・主題 ${ac.themes}・圖示 ${ac.icons}（缺少的部分由引擎以程式繪製替代）</div></div>
      <div class="panel"><div class="tiny">群英戰記 ${esc(D.meta.version)}・純娛樂原創作品・全部角色為原創像素美術・無任何現金付費。歷史人物皆為已故者，以尊重的方式呈現。</div></div>`;
  };

  /* ---------- 戰鬥 ---------- */
  let BCUR = null;
  function startBattle(o, after, retry) {
    const s = S();
    const ally = o.ally || SV.teamSpec();
    const B = QY.Battle.create({ ally, enemy: o.enemy, noSummon: o.noSummon, devGod: s.settings.dev && s.settings.devGod, theme: o.theme, mode: o.mode, timeLimit: o.timeLimit, timeout: o.timeout, affixes: o.affixes, seed: (Math.random() * 1e9) | 0, manual: s.settings.manualUlt, meta: o.meta });
    s.stats.battles++;
    const el = $('#battle'); el.classList.remove('hidden');
    const heroes = B.units.filter(u => u.team === 0 && u.hero), boss = B.units.find(u => u.boss);
    const speeds = [1, 2, 4].filter(v => v < 4 || s.acct.lv >= 10);
    if (!speeds.includes(s.settings.speed)) s.settings.speed = 1;
    el.innerHTML = `<div class="bwrap"><canvas id="bcan"></canvas>
      <div class="hudtop"><div class="tbar a"><i id="hpA" style="width:100%"></i><span style="left:4px">我方 <b id="cntA">25</b></span></div><div class="timer" id="btime">90<small>${esc((o.meta && o.meta.title) || '')}</small></div><div class="tbar e"><i id="hpE" style="width:100%"></i><span style="right:4px">敵方 <b id="cntE">25</b></span></div></div>
      ${boss ? `<div class="bossbar"><span id="bossN">${esc(boss.name)}</span><div class="tbar"><i id="bossH" style="width:100%"></i></div><div class="stg"><i id="bossS" style="width:0"></i></div></div>` : ''}
      <div class="bctl">${speeds.map(v => `<button data-a="bspd" data-v="${v}" class="${s.settings.speed === v ? 'on' : ''}">x${v}</button>`).join('')}<button data-a="bcine">${{ full: '特寫', banner: '橫幅', off: '無特寫' }[s.settings.cine]}</button><button data-a="bvol">音量</button><button data-a="bfull">全螢幕</button><button data-a="bpause">暫停</button><button data-a="bskip">跳過</button><button data-a="bquit">撤退</button></div>
      <div class="synbar">${B.syn[0].map(x => `<span>${esc(x.name)}</span>`).join('')}</div></div>
      <div class="hbar">${heroes.map(u => `<div class="hp" data-a="bult" data-id="${u.id}" id="hp_${u.id}"><img src="${QY.SPR.spriteURL(u.key, 0, 2)}"><span class="nm">${esc(u.name)}</span><div class="b1"><i></i></div><div class="b2"><i></i></div><span class="e"></span></div>`).join('') || '<span class="muted">（無英雄上陣）</span>'}</div>
      <div class="blive"><div class="bl-head"><span class="blue-t">我方</span><b id="blA">25</b><span class="muted">存活</span><b id="blE" class="red-t">25</b><span class="red-t">敵方</span></div>
        <div class="bl-cols"><div><div class="bl-t">我方輸出榜</div><div id="blRankA"></div></div><div><div class="bl-t">敵方輸出榜</div><div id="blRankE"></div></div></div>
        <div class="bl-t">戰況</div><div id="blFeed" class="bl-feed"></div></div>`;
    const cv = $('#bcan');
    bview = QY.View.create(cv, { settings: s.settings }); bview.V.quality = s.settings.quality; bview.setSpeed(s.settings.speed);
    BCUR = { B, o, after, retry, heroes, boss, frame: 0 };
    bview.onFrame = () => hud();
    bview.onEnd = (res) => endBattle(res);
    bview.onEv = (e) => liveFeed(e);
    if (QY.Audio) QY.Audio.music(boss ? 'boss' : 'battle');
    if (false) { const h = document.createElement('div'); h.className = 'rotatehint'; h.innerHTML = '📱↻ 把手機轉成<b>橫向</b>，戰鬥畫面會大很多<br><button class="btn small primary" data-a="bfull">全螢幕橫向</button> <button class="btn small" data-a="rhclose">知道了</button>'; el.appendChild(h); }
    bview.load(B, o.theme, { text: '25 對 25・開戰！', sub: (o.meta && o.meta.title) || '' });
  }
  function hud() {
    const c = BCUR; if (!c || (c.frame++ % 3)) return; const B = c.B;
    if (c.frame % 30 === 1) liveRank();
    const hp = t => B.units.filter(u => u.team === t && !u.summoned).reduce((a, u) => a + Math.max(0, u.alive ? u.hp : 0), 0) / Math.max(1, B.startHp[t]);
    const cnt = t => B.units.filter(u => u.team === t && u.alive && !u.summoned).length;
    const set = (id, v) => { const e = document.getElementById(id); if (e) e.style.width = (U.clamp(v, 0, 1) * 100) + '%'; };
    set('hpA', hp(0)); set('hpE', hp(1));
    const a = document.getElementById('cntA'); if (a) a.textContent = cnt(0); const e2 = document.getElementById('cntE'); if (e2) e2.textContent = cnt(1);
    const t = document.getElementById('btime'); if (t) t.firstChild.nodeValue = Math.max(0, Math.ceil(B.timeLimit - B.t));
    if (c.boss) { set('bossH', c.boss.hp / c.boss.maxHp); set('bossS', c.boss.stagger / 100); const n = document.getElementById('bossN'); if (n) n.textContent = c.boss.name + '・' + ((c.boss.def.phases[c.boss.phase] || {}).name || ''); }
    c.heroes.forEach(u => { const el = document.getElementById('hp_' + u.id); if (!el) return; const b = el.querySelectorAll('i'); b[0].style.width = (u.hp / u.maxHp * 100) + '%'; b[1].style.width = (Math.min(100, u.energy)) + '%'; el.classList.toggle('dead', !u.alive); el.classList.toggle('full', u.alive && u.energy >= 100); });
  }
  /* 戰況面板（直式手機畫面下方空間）：擊倒、大招、Boss 換階段 */
  function liveFeed(e) {
    const c = BCUR; if (!c) return;
    const nm = u => `<b class="${u.team === 0 ? 'blue-t' : 'red-t'}">${esc(u.name)}</b>`;
    let line = null;
    if (e.e === 'death' && e.u && !e.u.summoned && (e.u.hero || e.u.boss || (e.src && e.src.hero))) line = e.src ? `${nm(e.src)} 擊倒了 ${nm(e.u)}` : `${nm(e.u)} 倒下了`;
    else if (e.e === 'ult') line = `${nm(e.u)} 施放大招「<span class="gold-t">${esc(e.sk.name)}</span>」`;
    else if (e.e === 'phase') line = `${nm(e.u)} 進入「<span class="gold-t">${esc(e.name)}</span>」`;
    else if (e.e === 'revive') line = `${nm(e.u)} 復活了！`;
    if (!line) return;
    const f = document.getElementById('blFeed'); if (!f) return;
    const d = document.createElement('div'); d.innerHTML = `<span class="muted">${Math.floor(c.B.t)}s</span> ${line}`; f.prepend(d);
    while (f.children.length > 8) f.lastChild.remove();
  }
  function liveRank() {
    const c = BCUR; if (!c) return; const B = c.B;
    [0, 1].forEach(t => {
      const el = document.getElementById(t ? 'blRankE' : 'blRankA'); if (!el) return;
      const L = B.units.filter(u => u.team === t && !u.summoned && u.stat.dmg > 0).sort((a, b) => b.stat.dmg - a.stat.dmg).slice(0, 5);
      const mx = Math.max(1, ...L.map(u => u.stat.dmg));
      el.innerHTML = L.map(u => `<div class="bl-r ${u.alive ? '' : 'dead'}"><span>${esc(u.name)}</span><i style="width:${(u.stat.dmg / mx * 100).toFixed(0)}%;background:${t ? '#f86a4a' : '#62a0e8'}"></i><em>${fmt(u.stat.dmg)}</em></div>`).join('') || '<div class="muted tiny">—</div>';
    });
    const a = document.getElementById('blA'), e = document.getElementById('blE');
    if (a) a.textContent = B.units.filter(u => u.team === 0 && u.alive && !u.summoned).length;
    if (e) e.textContent = B.units.filter(u => u.team === 1 && u.alive && !u.summoned).length;
  }
  function closeBattle() { if (QY.Audio) QY.Audio.music('hub'); if (bview) { bview.stop(); bview = null; } $('#battle').classList.add('hidden'); $('#battle').innerHTML = ''; BCUR = null; }
  function endBattle(res) {
    const c = BCUR; if (!c) return; const B = c.B;
    if (res.win) S().stats.wins++;
    const info = c.after ? c.after(res, B) : {};
    const mine = B.units.filter(u => u.team === 0 && u.hero);
    const mx = Math.max(1, ...mine.map(u => Math.max(u.stat.dmg, u.stat.taken, u.stat.heal)));
    const mvp = res.mvp;
    modal(`<div class="res-title ${res.win ? 'win' : 'lose'}">${res.win ? '勝利' : res.timeout ? '時間到' : '敗北'}</div>
      ${res.win ? `<div class="bigstars">${[1, 2, 3].map(i => `<span class="${i <= res.stars ? '' : 'off'}">★</span>`).join('')}</div>` : '<div class="muted" style="text-align:center">提升英雄等級、升星、強化裝備，或調整陣型與羈絆再試一次！</div>'}
      <div class="row muted" style="justify-content:center">用時 ${B.t.toFixed(1)} 秒・存活 ${res.alive}/${res.total}・英雄陣亡 ${res.heroDead}</div>
      ${mvp ? `<div class="mvp"><img src="${QY.SPR.spriteURL(mvp.key, 0, 4, res.win ? 'victory' : 'idle')}"><div><div class="gold-t" style="font-weight:900">MVP</div><div style="font-size:20px;font-weight:900">${esc(mvp.name)}</div><div class="tiny">傷害 ${fmt(mvp.stat.dmg)}・承傷 ${fmt(mvp.stat.taken)}・治療 ${fmt(mvp.stat.heal)}・擊殺 ${mvp.stat.kills}</div></div></div>` : ''}
      <div class="panel" style="margin-top:8px">${mine.map(u => `<div class="sbar"><span>${esc(u.name)}</span><div class="bars"><i style="width:${u.stat.dmg / mx * 100}%;background:#f86a4a"></i><i style="width:${u.stat.taken / mx * 100}%;background:#62a0e8"></i><i style="width:${u.stat.heal / mx * 100}%;background:#6ad09a"></i></div></div>`).join('')}<div class="tiny"><span class="red-t">■傷害</span> <span class="blue-t">■承傷</span> <span class="green-t">■治療</span></div></div>
      ${info.got ? `<div class="panel"><div class="muted">${info.first ? '首通獎勵' : '獎勵'}</div>${rewHtml(info.got)}${info.got.hero ? `<span class="rew gold-t">新英雄加入：${esc(heroName(info.got.hero))}！</span>` : ''}${info.got.shards ? `<span class="rew gold-t">${esc(heroName(info.got.shards.key))}碎片 ×${info.got.shards.n}</span>` : ''}${info.got.gear ? `<span class="rew" style="color:${SY.gearRar(info.got.gear).color}">${esc(SY.gearName(info.got.gear))}</span>` : ''}${info.extra || ''}</div>` : ''}
      <div class="row" style="justify-content:center;margin-top:8px">${info.next ? `<button class="btn primary" data-a="bnext">下一關 ${esc(info.next)}</button>` : ''}${c.retry ? '<button class="btn" data-a="bretry">再戰一次</button>' : ''}<button class="btn" data-a="bexit">返回</button></div>`);
    UI._res = { next: info.next, retry: c.retry, back: c.o.back || 'campaign' };
  }
  function fightStage(id) {
    closeModal();
    const st = SY.stage(id); if (!st) return;
    startBattle(SY.stageBattle(st), (res) => { const r = SY.stageReward(st, res); renderTop(); const nx = res.win ? SY.stageByIndex(st.index + 1) : null; return { got: r.got, first: r.first, next: nx && nx.index <= S().campaign.cleared + 1 ? nx.id : null }; }, () => fightStage(id));
  }

  /* ---------- 動作 ---------- */
  const ACT = {
    go: d => { if (d.stage) go(d.s, { stage: d.stage }); else go(d.s); closeModal(); },
    close: closeModal,
    idle: () => { const g = SY.collectIdle(); if (g) { toast('收取掛機獎勵！'); modal(`<div class="title">掛機收益</div>${rewHtml(g)}<div class="row" style="justify-content:center;margin-top:10px"><button class="btn primary" data-a="close">確定</button></div>`); } else toast('剛收取過，稍後再來'); render(); },
    quickidle: () => { const r = SY.quickIdle(); if (r.err) toast(r.err); else { modal(`<div class="title">快速掛機（2 小時）</div>${rewHtml(r.got)}<div class="row" style="justify-content:center;margin-top:10px"><button class="btn primary" data-a="close">確定</button></div>`); render(); } },
    chap: d => go('campaign', { ch: +d.n }),
    stage: d => stageModal(d.id),
    fight: d => fightStage(d.id),
    preset: d => { S().formation.cur = +d.i; SV.save(); render(); },
    autofill: () => { SV.autoFill(null, SV.grid()); SV.save(); toast('已依職業自動佈陣'); render(); },
    fremove: () => { if (fsel && fsel.type === 'cell') { SV.grid()[fsel.r][fsel.c] = null; SV.autoFill(null, SV.grid(), true); SV.save(); fsel = null; render(); } },
    fcell: (d, el) => { if (el._dragged) { el._dragged = false; return; } cellClick(+d.r, +d.c); },
    fpick: (d, el) => { if (el._dragged) { el._dragged = false; return; } fsel = fsel && fsel.type === 'pick' && fsel.val === d.v ? null : { type: 'pick', val: d.v }; render(); },
    ftab: d => { P.tab = d.t; fsel = null; render(); },
    hero: d => { closeModal(); go('hero', { k: d.k }); },
    htab: d => { P.tab = d.t; const keep = hview; hview = null; render(); if (keep) { keep.stop(); } },
    upall: () => { const t = SY.upAllHeroes(); toast(t.lv || t.star || t.sk ? `${t.n} 位英雄：等級 +${t.lv}、升星 ${t.star}、技能 +${t.sk}` : '資源不足或全部已達上限'); render(); },
    uphero: () => { const r = SY.upHero(P.k); toast(r.lv || r.star || r.sk ? `等級 +${r.lv}、升星 ${r.star}、技能 +${r.sk}` : '資源不足或已達上限'); render(); },
    barmax: () => { const n = SY.barracksMax(); toast(n ? `兵營升了 ${n} 級` : '資源不足或已達上限'); render(); },
    refall: () => { const n = SY.refineAll(); toast(n ? `精練 ${n} 次` : '材料不足或已全部精練完'); render(); },
    enhmax: d => { const n = SY.enhanceMax(+d.id); toast(n ? `強化 +${n}` : '材料不足或已達上限'); render(); },
    enhall: () => { const n = SY.enhanceAllEquipped(); toast(n ? `已裝備的裝備共強化 ${n} 次` : '材料不足或已達上限'); render(); },
    lvup: d => { const n = SV.levelUp(P.k, +d.n); if (!n) toast('資源不足或已達等級上限'); else toast(`升級 +${n}`); render(); },
    skup: d => { if (!SV.skillUp(P.k, +d.i)) toast('資源不足或已達上限（技能上限 = 星級×2，6 級以上需帳號 Lv20）'); render(); },
    starup: () => { if (SV.starUp(P.k)) toast('升星成功！'); else toast('碎片或金幣不足'); render(); },
    unlock: () => { if (SV.unlockHero(P.k)) toast('英雄解鎖！'); render(); },
    preview: () => { if (P.tab !== 'skills') return; previewUlt(); },
    gearslot: d => {
      const s = S(), h = s.heroes[P.k], list = s.gear.filter(g => g.slot === d.sl).sort((a, b) => D.progression.gear.rarities.findIndex(r => r.key === b.rarity) - D.progression.gear.rarities.findIndex(r => r.key === a.rarity));
      modal(`<button class="btn small x" data-a="close">✕</button><div class="title">選擇${D.progression.gear.slotNames[d.sl]}</div><div class="list">${h.gear[d.sl] ? `<div class="li"><div class="grow">卸下目前裝備</div><button class="btn small red" data-a="unequip" data-sl="${d.sl}">卸下</button></div>` : ''}${list.map(g => { const by = SY.equippedBy(g.id), gs = SV.gearStats(g); return `<div class="li">${ic('gear_' + g.slot)}<div class="grow"><b style="color:${SY.gearRar(g).color}">${esc(SY.gearName(g))} +${g.enh}</b><div class="tiny">${Object.keys(gs).map(k => `${k} +${k === 'crit' ? (gs[k] * 100).toFixed(1) + '%' : Math.round(gs[k])}`).join('　')}${by ? '・' + esc(heroName(by)) : ''}</div></div><button class="btn small primary" data-a="equip" data-id="${g.id}">裝備</button></div>`; }).join('') || '<div class="muted">沒有此部位的裝備（主線掉落、秘境兵器庫、鍛造）</div>'}</div>`);
    },
    equip: d => { SY.equip(P.k, +d.id); closeModal(); render(); },
    unequip: d => { SY.unequip(P.k, d.sl); closeModal(); render(); },
    enh: d => { if (!SY.enhance(+d.id)) toast('材料不足或已達強化上限'); else toast('強化成功！'); render(); },
    salv: d => { if (SY.salvage(+d.id)) toast('已分解為強化石'); render(); },
    forge: d => { const r = SY.forge(d.o); if (r.err) toast(r.err); else toast('鍛造出：' + SY.gearName(r.g)); render(); },
    pull: d => { const r = SY.recruit(d.b, +d.n, d.p); if (r.err) toast(r.err); else { renderTop(); const rk = { '稀有': 0, '史詩': 1, '傳說': 2 }; const top = Math.max(...r.res.map(x => rk[x.rarity] || 0)); if (QY.Audio) QY.Audio.sfx('gacha', { rarity: top }); showPull(r.res); render(); if (top >= 2) confetti(); } },
    barup: () => { const r = SY.barracksUp(); if (r.err) toast(r.err); else toast('兵營升級！'); render(); },
    refine: d => { const r = SY.refine(d.k); if (r.err) toast(r.err); render(); },
    mtool: d => { mineTool = d.t; render(); },
    mscroll: d => { mineTop = Math.max(0, mineTop + +d.d); render(); },
    dig: d => { const r = SY.mineDig(+d.r, +d.c, mineTool); if (r.err) toast(r.err); else if (r.got && Object.keys(r.got).length) toast('獲得：' + Object.keys(r.got).map(k => QY.itemName(k) + '×' + r.got[k]).join('、')); if (+d.r > mineTop + 6) mineTop = +d.r - 4; render(); },
    exgo: d => expPick(+d.id),
    expick: d => { const X = UI._exp; if (!X || X.busy.has(d.k)) return; if (X.sel.has(d.k)) X.sel.delete(d.k); else if (X.sel.size < 3) X.sel.add(d.k); X.draw(); },
    exstart: () => { const X = UI._exp; const r = SY.expStart(X.id, [...X.sel]); if (r.err) toast(r.err); else { closeModal(); toast('遠征隊出發！'); render(); } },
    excol: d => { const r = SY.expCollect(+d.i); if (r && r.err) toast(r.err); else if (r) modal(`<div class="title">遠征歸來</div>${rewHtml(r.got)}<div class="row" style="justify-content:center;margin-top:10px"><button class="btn primary" data-a="close">確定</button></div>`); render(); },
    exref: () => { const r = SY.expRefresh(); if (r.err) toast(r.err); render(); },
    bfull: () => { const d = document.documentElement; const go = d.requestFullscreen ? d.requestFullscreen() : (d.webkitRequestFullscreen ? d.webkitRequestFullscreen() : null); Promise.resolve(go).then(() => { try { screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {}); } catch (e) { } }).catch(() => toast('這支手機不支援自動全螢幕，請手動轉成橫向')); const h = document.querySelector('.rotatehint'); if (h) h.remove(); },
    bvol: () => {
      const old = document.querySelector('.volpop'); if (old) { old.remove(); return; }
      const s = S().settings, el = document.createElement('div'); el.className = 'volpop';
      const row = (k, n, d) => `<label>${n}<input type="range" min="0" max="1" step="0.05" value="${s[k] == null ? d : s[k]}" data-vol="${k}"></label>`;
      el.innerHTML = `<b>音量</b>${row('musicVol', '音樂', 0.5)}${row('sfxVol', '音效', 0.7)}<button class="btn small" data-a="bvol">關閉</button>`;
      ($('#battle .bwrap') || $('#battle')).appendChild(el);
      el.querySelectorAll('input').forEach(i => i.addEventListener('input', () => { S().settings[i.dataset.vol] = +i.value; if (QY.Audio) QY.Audio.applyVol(); SV.save(); }));
    },
    rhclose: () => { const h = document.querySelector('.rotatehint'); if (h) h.remove(); },
    brawl: () => { const o = SY.brawlBattle(); startBattle(o, () => ({}), () => ACT.brawl()); },
    dfight: d => { const tier = +($('#dt_' + d.k) || {}).value || 1; const o = SY.dungeonBattle(d.k, tier); o.back = 'dungeon'; startBattle(o, res => res.win ? { got: SY.dungeonReward(d.k, tier) } : {}, null); },
    dsweep: d => { const tier = S().dungeons.cleared[d.k]; const g = SY.dungeonReward(d.k, tier, true); modal(`<div class="title">掃蕩完成</div>${rewHtml(g)}<div class="row" style="justify-content:center;margin-top:10px"><button class="btn primary" data-a="close">確定</button></div>`); render(); },
    afight: d => { const o = S().arena.opps[+d.i], b = SY.arenaBattle(o); b.back = 'arena'; startBattle(b, res => { const r = SY.arenaResult(res.win, o); return { got: r.got, extra: `<span class="rew">積分 ${r.d > 0 ? '+' : ''}${r.d}</span>` }; }, null); },
    arefresh: () => { if (!SV.spend({ crystal: 20 })) return toast('晶石不足'); S().arena.opps = null; render(); },
    tfight: () => { const f = S().tower.floor, o = SY.towerBattle(f); o.back = 'tower'; startBattle(o, res => res.win ? { got: SY.towerReward(f), next: null } : {}, () => ACT.tfight()); },
    shop: d => { if (!SV.spend({ [d.c]: +d.p })) return toast('貨幣不足'); if (d.it === 'hero_shard_legend_choice') { const L = D.heroes.filter(h => h.rarity === '傳說'); const h = U.pick(L); S().shards[h.key] = (S().shards[h.key] || 0) + 10; toast(h.name + ' 碎片 ×10'); } else { SV.give({ [d.it]: 1 }); toast('購買：' + QY.itemName(d.it)); } render(); },
    qclaim: d => { const g = SY.claimQuest(+d.i); if (g) toast('領取：' + Object.keys(g).map(k => QY.itemName(k) + '×' + g[k]).join('、')); render(); },
    qchest: () => { const g = SY.claimChest(); if (g) toast('活躍寶箱！'); render(); },
    devpw: async () => {
      const v = (($('#devpw') || {}).value || '').trim(); if (!v) return;
      let hex = '';
      try { const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v + 'qy')); hex = [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join(''); } catch (e) { hex = ''; }
      if (hex === '2b70372689d777ef6e7b188024b7ca5f40106ff304da48d2c0cfee02f705594a' || (!hex && v === '2580')) { S().settings.devUnlocked = true; SV.save(); toast('開發者選項已解鎖'); render(); } else toast('密碼錯誤');
    },
    devlock: () => { const st = S().settings; st.devUnlocked = false; st.dev = false; st.infMoney = false; st.devGod = false; SV.save(); toast('開發者選項已隱藏並關閉'); render(); },
    dev: d => { SV.devAll(d.w); toast('開發者：已執行'); render(); },
    set: d => { let v = d.v; if (v === 'true') v = true; else if (v === 'false') v = false; if (d.k === 'musicVol' || d.k === 'sfxVol') v = +v; S().settings[d.k] = v; SV.save(); if (QY.Audio) QY.Audio.applyVol(); render(); },
    export: () => { $('#savebox').value = SV.exportSave(); $('#savebox').select(); toast('存檔碼已產生，請複製保存'); },
    import: () => { if (SV.importSave($('#savebox').value)) { toast('匯入成功'); go('home'); } else toast('存檔碼無效'); },
    reset: () => { modal(`<div class="title">重新開始？</div><div class="muted">目前進度會被清除（無法復原）。建議先匯出存檔碼。</div><div class="row" style="justify-content:center;margin-top:10px"><button class="btn red" data-a="reset2">確定重新開始</button><button class="btn" data-a="close">取消</button></div>`); },
    reset2: () => { SV.reset(); closeModal(); go('home'); },
    bspd: d => { const v = +d.v; S().settings.speed = v; SV.save(); bview && bview.setSpeed(v); document.querySelectorAll('.bctl [data-a=bspd]').forEach(b => b.classList.toggle('on', +b.dataset.v === v)); },
    bcine: (d, el) => { const order = ['full', 'banner', 'off'], s = S().settings; s.cine = order[(order.indexOf(s.cine) + 1) % 3]; SV.save(); if (bview) bview.settings.cine = s.cine; el.textContent = { full: '特寫', banner: '橫幅', off: '無特寫' }[s.cine]; },
    bpause: (d, el) => { if (!bview) return; bview.paused = !bview.paused; el.classList.toggle('on', bview.paused); el.textContent = bview.paused ? '繼續' : '暫停'; },
    bskip: () => { bview && bview.skip(); },
    bquit: () => { if (!BCUR) return; const B = BCUR.B; B.units.filter(u => u.team === 0).forEach(u => { u.alive = false; u.deathT = B.t; }); },
    bult: d => { if (!bview || !BCUR) return; const u = BCUR.B.units.find(x => x.id === +d.id); if (!u) return; if (!S().settings.manualUlt) { toast('目前為全自動大招（可在設定改為手動）'); return; } bview.manualUlt(u); },
    bnext: () => { const n = UI._res && UI._res.next; closeModal(); closeBattle(); if (n) stageModal(n); render(); },
    bretry: () => { const r = UI._res && UI._res.retry; closeModal(); closeBattle(); if (r) r(); },
    bexit: () => { const b = (UI._res && UI._res.back) || 'campaign'; closeModal(); closeBattle(); go(b); },
    wish: (d, el) => { S().recruit.wish[+d.i] = el.value; SV.save(); }
  };
  document.addEventListener('click', e => {
    if (QY.Audio && e.target.closest && e.target.closest('button,[data-a]')) QY.Audio.sfx('click');
    const el = e.target.closest('[data-a]'); if (!el || el.tagName === 'SELECT') return;
    const a = el.dataset.a; if (!a || !ACT[a]) return;
    if (el.disabled) return;
    try { ACT[a](el.dataset, el); } catch (err) { console.error(err); toast('發生錯誤：' + err.message); }
  });
  document.addEventListener('change', e => {
    const el = e.target; if (el.id === 'hfilter') { heroFilter = el.value; render(); }
    else if (el.dataset && el.dataset.a === 'wish') ACT.wish(el.dataset, el);
  });
  $('#modal') && $('#modal').addEventListener('click', e => { if (e.target.id === 'modal' && !$('#modal .res-title')) closeModal(); });
  QY.on('res', () => renderTop());
  QY.on('acctUp', lv => { toast(`帳號升級！Lv${lv}`); const unl = (D.progression.account.unlocks || []).find(u => u.lv === lv); if (unl) setTimeout(() => toast('解鎖：' + unl.feature), 600); if (screen === 'formation') { } });
  const UI = { go, render, toast, modal, closeModal, startBattle, fightStage, get screen() { return screen; }, get battle() { return BCUR; }, get bview() { return bview; } };
  QY.UI = UI;
})();
