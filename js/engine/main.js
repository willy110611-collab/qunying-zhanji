/* 群英戰記 — 啟動：讀美術資料 → 讀存檔 → 進主城 */
(function () {
  'use strict';
  const QY = window.QY;
  async function boot() {
    try { await QY.loadArtData(); } catch (e) { console.warn('[art] 讀取美術資料失敗，使用程式繪製替代', e); }
    QY.SPR.clear(); QY.THEMES.clear(); QY.emit('artchange');
    QY.Save.load(); QY.Save.ensureDay(); QY.Sys.mineRegen();
    QY.UI.go('home');
    if (window.QYP) window.QYP(100); const sp = document.getElementById('splash'); if (sp) { setTimeout(() => sp.classList.add('gone'), 250); setTimeout(() => sp.remove(), 900); }
    const away = (Date.now() - (QY.S.lastSeen || Date.now())) / 60000;
    if (away > 10) QY.UI.toast(`歡迎回來！離線 ${Math.floor(away)} 分鐘的掛機收益已累積`);
    setInterval(() => { if (QY.UI.screen === 'home' && !QY.UI.battle && !document.querySelector('#modal:not(.hidden)')) { const box = document.querySelector('.idlebox .tiny'); if (box) { const p = QY.Sys.idlePending(), st = QY.Sys.idleStage(); box.textContent = `掛機收益（${st.id}）${QY.U.time(p.minutes * 60)} / ${p.cap / 60}小時`; } } QY.Save.save(); }, 20000);
    window.addEventListener('beforeunload', () => QY.Save.save(true));
    document.addEventListener('visibilitychange', () => { if (document.hidden) QY.Save.save(true); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
