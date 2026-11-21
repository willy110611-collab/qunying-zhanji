/* 群英戰記 — 音樂與音效（Web Audio 即時合成，不需任何音檔） */
(function () {
  'use strict';
  const QY = window.QY = window.QY || {};
  let ctx = null, master, musicBus, sfxBus, noiseBuf, comp;
  let musicMode = null, seqTimer = null, nextT = 0, step = 0, voices = 0;
  const last = {};
  const S = () => (QY.S && QY.S.settings) || {};
  const vol = k => { const v = S()[k]; return v == null ? (k === 'musicVol' ? 0.5 : 0.7) : +v; };

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    ctx = new AC();
    comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6; comp.connect(ctx.destination);
    master = ctx.createGain(); master.gain.value = 0.9; master.connect(comp);
    musicBus = ctx.createGain(); musicBus.connect(master);
    sfxBus = ctx.createGain(); sfxBus.connect(master);
    applyVol();
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }
  function applyVol() { if (bgmEl) bgmEl.volume = Math.min(1, vol('musicVol') * 0.8); if (!ctx) return; musicBus.gain.value = vol('musicVol') * 0.55; sfxBus.gain.value = vol('sfxVol') * 0.8; }

  /* ---------- 基本樂器 ---------- */
  function tone(bus, type, f, t, dur, v, o) {
    o = o || {};
    const os = ctx.createOscillator(), g = ctx.createGain();
    os.type = type; os.frequency.setValueAtTime(f, t);
    if (o.to) os.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + (o.slide || dur));
    if (o.detune) os.detune.value = o.detune;
    const a = o.a || 0.005;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = os;
    if (o.lp) { const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = o.lp; os.connect(fl); node = fl; }
    node.connect(g); g.connect(bus);
    os.start(t); os.stop(t + dur + 0.02);
    if (bus === sfxBus) { voices++; os.onended = () => voices--; }
  }
  function noise(bus, t, dur, v, type, freq, o) {
    o = o || {};
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; f.type = type || 'bandpass'; f.frequency.setValueAtTime(freq || 1500, t);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    if (o.q) f.Q.value = o.q;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + (o.a || 0.004)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
    if (bus === sfxBus) { voices++; s.onended = () => voices--; }
  }
  const N = m => 440 * Math.pow(2, (m - 69) / 12);

  /* ---------- 背景音樂（程式作曲，循環） ---------- */
  const SONGS = {
    hub: { bpm: 92, prog: [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]], scale: [0, 2, 4, 7, 9], lead: 'triangle', drums: 'soft' },
    battle: { bpm: 140, prog: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], scale: [0, 2, 3, 5, 7, 8, 10], lead: 'square', drums: 'drive' },
    boss: { bpm: 152, prog: [[52, 55, 59], [48, 52, 55], [50, 53, 57], [47, 51, 54]], scale: [0, 1, 4, 5, 7, 8, 10], lead: 'sawtooth', drums: 'heavy' }
  };
  const MEL = [[0, 2, 1, 2, 3, 2, 1, 0], [2, 3, 4, 3, 2, 1, 2, -1], [0, 1, 2, 4, 3, 2, 1, 2], [4, 3, 2, 1, 2, 3, 4, -1]];
  function schedule() {
    if (!ctx || !musicMode) return;
    const sg = SONGS[musicMode], spb = 60 / sg.bpm / 2;
    while (nextT < ctx.currentTime + 0.25) {
      const t = nextT, bar = Math.floor(step / 8) % 16, beat = step % 8, ch = sg.prog[bar % 4];
      const root = ch[0];
      /* 低音 */
      if (sg.drums === 'soft') { if (beat % 4 === 0) tone(musicBus, 'triangle', N(root - 12), t, spb * 3.6, 0.22); }
      else tone(musicBus, 'square', N(root - 24 + (beat % 2 ? 12 : 0)), t, spb * 0.9, 0.09, { lp: 900 });
      /* 和弦墊音 */
      if (beat === 0) ch.forEach((n, i) => tone(musicBus, 'triangle', N(n), t, spb * 7.5, sg.drums === 'soft' ? 0.05 : 0.035, { a: 0.08, detune: i * 4 }));
      /* 主旋律（依小節輪替樂句，副歌高八度） */
      const ph = MEL[(bar >> 1) % 4], deg = ph[beat];
      if (deg >= 0 && (sg.drums !== 'soft' || beat % 2 === 0)) {
        const oct = bar >= 8 ? 12 : 0, sc = sg.scale, n = root + 12 + sc[(deg + (bar % 4)) % sc.length] + oct;
        tone(musicBus, sg.lead, N(n), t, spb * (sg.drums === 'soft' ? 1.8 : 0.85), sg.lead === 'sawtooth' ? 0.04 : 0.055, { lp: sg.lead === 'square' ? 3200 : 2600 });
      }
      /* 琶音點綴 */
      if (sg.drums !== 'soft' && bar >= 4) tone(musicBus, 'square', N(ch[beat % 3] + 24), t, spb * 0.4, 0.018, { lp: 5000 });
      /* 鼓 */
      if (sg.drums === 'soft') { if (beat % 2 === 1) noise(musicBus, t, 0.03, 0.035, 'highpass', 7000); }
      else {
        if (beat % 4 === 0 || (sg.drums === 'heavy' && beat === 3)) { tone(musicBus, 'sine', 150, t, 0.16, 0.5, { to: 42, slide: 0.12 }); }
        if (beat === 2 || beat === 6) noise(musicBus, t, 0.13, 0.22, 'bandpass', 1800, { q: 0.8 });
        noise(musicBus, t, 0.025, beat % 2 ? 0.05 : 0.08, 'highpass', 8000);
      }
      nextT += spb; step++;
    }
  }
  /* ---------- 音樂檔（audio 資料夾內的 mp3；找不到時改用上面的合成音樂） ---------- */
  const FILES = { hub: ['audio/bgm_hub.mp3'], battle: ['audio/bgm_battle.mp3', 'audio/bgm_battle2.mp3'], boss: ['audio/bgm_boss.mp3'] };
  const bad = {}; let bgmEl = null, curMode = null, rot = 0;
  function stopFile() { const a = bgmEl; bgmEl = null; if (!a) return; let v = a.volume; const iv = setInterval(() => { v -= 0.08; if (v <= 0) { clearInterval(iv); a.pause(); } else a.volume = v; }, 40); }
  function playFile(mode) {
    const list = (FILES[mode] || []).filter(f => !bad[f]); if (!list.length) return false;
    const src = list[(rot++) % list.length], a = new Audio(src);
    a.loop = true; a.volume = Math.min(1, vol('musicVol') * 0.8);
    a.onerror = () => { bad[src] = true; if (bgmEl === a) { bgmEl = null; if (curMode === mode) synth(mode); } };
    const p = a.play(); if (p && p.catch) p.catch(() => {});
    bgmEl = a; return true;
  }
  function music(mode) {
    if (mode === curMode && (bgmEl ? !bgmEl.paused : true)) return;
    curMode = mode || null;
    stopFile(); synth(null);
    if (!curMode) return;
    if (!playFile(curMode)) synth(curMode);
  }
  function synth(mode) {
    if (!init()) return;
    if (mode === musicMode) return;
    musicMode = mode || null; step = 0; nextT = ctx.currentTime + 0.12;
    musicBus.gain.cancelScheduledValues(ctx.currentTime); musicBus.gain.setValueAtTime(0.0001, ctx.currentTime); musicBus.gain.linearRampToValueAtTime(vol('musicVol') * 0.55, ctx.currentTime + 0.8);
    if (!seqTimer) seqTimer = setInterval(schedule, 40);
  }

  /* ---------- 音效 ---------- */
  const GAP = { hit: 0.045, crit: 0.08, melee: 0.06, shoot: 0.07, death: 0.09, heal: 0.15, shield: 0.2, cast: 0.1, click: 0.03 };
  const EL = {
    fire(t, big) { noise(sfxBus, t, big ? 0.7 : 0.35, big ? 0.5 : 0.3, 'lowpass', 2400, { to: 300 }); tone(sfxBus, 'sawtooth', 220, t, 0.3, 0.08, { to: 60 }); },
    ice(t, big) { [0, 0.04, 0.08].forEach((d, i) => tone(sfxBus, 'sine', 2600 - i * 400, t + d, 0.25, 0.12, { to: 4200 })); noise(sfxBus, t, big ? 0.4 : 0.2, 0.18, 'highpass', 5000); },
    lightning(t, big) { noise(sfxBus, t, big ? 0.6 : 0.3, 0.55, 'bandpass', 3500, { q: 0.6, to: 800 }); tone(sfxBus, 'square', 90, t, 0.25, 0.15, { to: 40 }); },
    wind(t, big) { noise(sfxBus, t, big ? 0.9 : 0.45, 0.3, 'bandpass', 600, { to: 2400, q: 2, a: 0.08 }); },
    water(t, big) { noise(sfxBus, t, big ? 0.8 : 0.4, 0.3, 'lowpass', 1200, { to: 400, a: 0.03 }); tone(sfxBus, 'sine', 300, t, 0.2, 0.15, { to: 700 }); },
    earth(t, big) { tone(sfxBus, 'sine', 90, t, big ? 0.7 : 0.4, 0.6, { to: 30 }); noise(sfxBus, t, big ? 0.6 : 0.3, 0.4, 'lowpass', 500); },
    holy(t, big) { [0, 4, 7, 12].forEach((s, i) => tone(sfxBus, 'triangle', N(76 + s), t + i * 0.05, 0.6, 0.08, { a: 0.02 })); },
    shadow(t, big) { tone(sfxBus, 'sawtooth', 160, t, 0.5, 0.12, { to: 50, lp: 900 }); noise(sfxBus, t, 0.4, 0.15, 'lowpass', 700); },
    poison(t) { [0, 0.06, 0.12].forEach(d => tone(sfxBus, 'sine', 500 + Math.random() * 300, t + d, 0.12, 0.1, { to: 200 })); },
    physical(t, big) { noise(sfxBus, t, big ? 0.3 : 0.15, 0.45, 'bandpass', 2200, { to: 700 }); tone(sfxBus, 'triangle', 180, t, 0.12, 0.25, { to: 70 }); },
    arcane(t) { [0, 3, 7, 10].forEach((s, i) => tone(sfxBus, 'sine', N(72 + s), t + i * 0.03, 0.35, 0.07)); }
  };
  const ELMAP = { fire: 'fire', ice: 'ice', lightning: 'lightning', thunder: 'lightning', wind: 'wind', water: 'water', earth: 'earth', holy: 'holy', light: 'holy', shadow: 'shadow', poison: 'poison', physical: 'physical', nature: 'water', tech: 'lightning', star: 'arcane', sound: 'arcane', time: 'arcane', arcane: 'arcane' };
  function sfx(name, o) {
    if (!ctx || ctx.state !== 'running' || vol('sfxVol') <= 0) return;
    const t = ctx.currentTime;
    if (GAP[name] && last[name] && t - last[name] < GAP[name]) return;
    if (voices > 40 && name !== 'ult' && name !== 'win' && name !== 'lose') return;
    last[name] = t; o = o || {};
    switch (name) {
      case 'hit': noise(sfxBus, t, 0.07, 0.16, 'bandpass', 1400 + Math.random() * 800, { q: 1.2 }); break;
      case 'crit': noise(sfxBus, t, 0.12, 0.35, 'bandpass', 2600, { to: 900 }); tone(sfxBus, 'square', 880, t, 0.08, 0.07, { to: 440 }); break;
      case 'melee': noise(sfxBus, t, 0.09, 0.14, 'highpass', 3000, { to: 1200 }); break;
      case 'shoot': tone(sfxBus, 'triangle', 900, t, 0.08, 0.06, { to: 300 }); break;
      case 'cast': tone(sfxBus, 'sine', N(79), t, 0.15, 0.06, { to: N(91) }); break;
      case 'skill': (EL[ELMAP[o.el] || 'physical'])(t, false); break;
      case 'ult': {
        if (!bad['audio/sfx_ult.mp3']) { const a = new Audio('audio/sfx_ult.mp3'); a.volume = Math.min(1, vol('sfxVol')); a.onerror = () => { bad['audio/sfx_ult.mp3'] = true; }; const p = a.play(); if (p && p.catch) p.catch(() => {}); break; }
        noise(sfxBus, t, 0.9, 0.25, 'bandpass', 400, { to: 4000, a: 0.6 });
        [0, 4, 7, 12, 16].forEach((s, i) => tone(sfxBus, 'square', N(60 + s), t + i * 0.07, 0.5, 0.05, { lp: 3000 }));
        break;
      }
      case 'ultHit': (EL[ELMAP[o.el] || 'physical'])(t, true); tone(sfxBus, 'sine', 70, t, 0.8, 0.7, { to: 28 }); noise(sfxBus, t, 0.6, 0.5, 'lowpass', 1800, { to: 200 }); break;
      case 'heal': [0, 4, 7].forEach((s, i) => tone(sfxBus, 'sine', N(84 + s), t + i * 0.05, 0.25, 0.05)); break;
      case 'shield': tone(sfxBus, 'triangle', 520, t, 0.35, 0.08, { to: 780 }); break;
      case 'death': tone(sfxBus, 'square', 440, t, 0.25, o.hero ? 0.09 : 0.04, { to: 110, lp: 1600 }); break;
      case 'bossDeath': tone(sfxBus, 'sawtooth', 200, t, 1.6, 0.25, { to: 30, lp: 1200 }); noise(sfxBus, t, 1.4, 0.5, 'lowpass', 1400, { to: 100 }); break;
      case 'win': [72, 76, 79, 84, 79, 84, 88].forEach((n, i) => tone(sfxBus, 'square', N(n), t + i * 0.11, i === 6 ? 0.9 : 0.16, 0.07, { lp: 4000 })); break;
      case 'lose': [67, 63, 60, 55].forEach((n, i) => tone(sfxBus, 'triangle', N(n), t + i * 0.22, 0.4, 0.12)); break;
      case 'click': tone(sfxBus, 'square', 1200, t, 0.03, 0.04, { lp: 4000 }); break;
      case 'coin': tone(sfxBus, 'square', N(88), t, 0.06, 0.05); tone(sfxBus, 'square', N(93), t + 0.06, 0.18, 0.05); break;
      case 'combo': { const a = new Audio('audio/sfx_combo.mp3'); const v0 = Math.min(1, vol('sfxVol')); a.volume = v0; const p = a.play(); if (p && p.catch) p.catch(() => {}); setTimeout(() => { let v = v0; const iv = setInterval(() => { v -= 0.06; if (v <= 0) { clearInterval(iv); a.pause(); } else a.volume = v; }, 60); }, 3200); break; }
      case 'gacha': { const r = o.rarity || 0; noise(sfxBus, t, 1.0, 0.2, 'bandpass', 300, { to: 6000, a: 0.8 }); const notes = r >= 2 ? [72, 76, 79, 84, 88, 91, 96] : r === 1 ? [72, 76, 79, 84] : [72, 79];
        notes.forEach((n, i) => tone(sfxBus, r >= 2 ? 'square' : 'triangle', N(n), t + 0.9 + i * 0.08, 0.5, 0.07, { lp: 5000 })); if (r >= 2) tone(sfxBus, 'sine', 60, t + 0.9, 1.2, 0.5, { to: 30 }); break; }
    }
  }

  /* ---------- 技能音效檔（audio/sfx_*.mp3，依屬性與技能類型挑選） ---------- */
  const SFXF = ['fire', 'ice', 'lightning', 'wind', 'water', 'slash', 'magic', 'earth', 'gun', 'arrow', 'punch', 'holy', 'shield', 'dark', 'heal', 'explosion'];
  const bufs = {}, loading = {}; let lastAny = 0;
  function loadBuf(k) {
    if (bufs[k] || loading[k] || !ctx) return; loading[k] = 1;
    fetch('audio/sfx_' + k + '.mp3').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => ctx.decodeAudioData(b)).then(d => { bufs[k] = d; }).catch(() => { bufs[k] = 'html'; });
  }
  function preload() { if (ctx) SFXF.forEach(loadBuf); }
  function playKey(k, gain) {
    if (!ctx || vol('sfxVol') <= 0) return;
    const t = ctx.currentTime, big = (gain || 0) >= 0.8; if (!big && t - lastAny < 0.6) return;
    if (!big && last['f_' + k] && t - last['f_' + k] < 1.2) return;
    lastAny = t; last['f_' + k] = t;
    const b = bufs[k];
    if (b && b !== 'html') { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.playbackRate.value = 0.94 + Math.random() * 0.12; g.gain.value = gain || 0.55; s.connect(g); g.connect(sfxBus); s.start(t); }
    else if (b === 'html') { const a = new Audio('audio/sfx_' + k + '.mp3'); a.volume = Math.min(1, vol('sfxVol') * (gain || 0.55)); const p = a.play(); if (p && p.catch) p.catch(() => {}); }
    else loadBuf(k);
  }
  const ELK = { fire: 'fire', ice: 'ice', frost: 'ice', lightning: 'lightning', thunder: 'lightning', tech: 'lightning', wind: 'wind', water: 'water', nature: 'water', earth: 'earth', holy: 'holy', light: 'holy', shadow: 'dark', dark: 'dark', poison: 'dark', arcane: 'magic', star: 'magic', time: 'magic', sound: 'magic', physical: 'slash' };
  function skillKey(o) {
    const v = String(o.vfx || ''), el = String(o.el || '');
    if (/heal|regen|lantern|leaf/.test(v)) return 'heal';
    if (/shield|dome|wall|taunt/.test(v)) return 'shield';
    if (/cannon|musket|broadside|barrage|gun/.test(v)) return 'gun';
    if (/arrow|bolt|volley|crossbow/.test(v)) return 'arrow';
    if (/punch|fist/.test(v)) return 'punch';
    if (/slash|cleave|iaido|blade|spin|dash/.test(v)) return 'slash';
    if (/meteor|burst|explo|boulder|cannon/.test(v)) return 'explosion';
    return ELK[el] || 'magic';
  }
  function skillSfx(o, big) { playKey(skillKey(o), big ? 0.85 : 0.28); if (big && skillKey(o) !== 'explosion') setTimeout(() => playKey('explosion', 0.6), 120); }

  /* 第一次點擊後才能播放聲音（瀏覽器規定） */
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => window.addEventListener(ev, () => { init(); preload(); if (QY.UI && (!curMode || (bgmEl && bgmEl.paused))) music(curMode || (QY.UI.battle ? 'battle' : 'hub')); }, { once: false, passive: true }));
  QY.Audio = { init, music, sfx, skillSfx, applyVol, get mode() { return curMode; } };
})();
