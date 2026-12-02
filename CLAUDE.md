# 專案：群英戰記

原創像素風 25 對 25 自動戰鬥 RPG，純前端網頁遊戲（手機為主，強制橫向舞台），用 GitHub Pages 發布。
設計文件：`docs/DESIGN.md`；美術規範：`art/STYLE.md`；人看的交接說明：`docs/交接.md`。

回報一律用繁體中文（臺灣）、白話，先講結果再講細節。

## 怎麼跑、怎麼建置
- 開發入口是 `dev.html`（直接引用 `css/`、`js/` 的各檔）。要用本機伺服器開，例如在專案根目錄 `py -m http.server 8765`，再開 `http://localhost:8765/dev.html`。
- 發布用的 `index.html` 是 **產生出來的單一檔**：改完 `dev.html` 或 `js/`、`css/` 後執行 `py build.py`，它會把全部內嵌成 `index.html`。**不要手改 index.html。**
- 建置後用本機伺服器開 `index.html`，確認主控台沒有錯誤、進得了主城、打得完一場戰鬥。

## 程式結構
- `js/content/data.js`：全部遊戲數值與內容（英雄、兵種、敵人、關卡、陣型、羈絆、戰鬥參數），`window.DATA = <strict JSON>;`。**引擎只讀 DATA，不在程式裡寫死數值。** 原本產生它的腳本已不存在，現在直接改這個檔；改完要確認仍是合法 JSON。
- `js/content/combos.js`：組合技（3～5 位指定英雄同時在場、大招集滿時合力施放）。
- `js/art/*.js`：像素美術資料（`/*DATA*/{json}/*END*/` 格式，build.py 會轉成 `ART.add(...)`）。缺檔時引擎用程式繪製替代。
- `js/engine/`：
  - `core.js` 命名空間、工具、調色盤、資料索引、美術登錄表
  - `sprites.js` 精靈圖（讀 ART，缺的用程式畫）
  - `save.js` 存檔（localStorage `qunying_save_v1`）、資源、養成數值、陣型
  - `ai.js` 戰鬥走位與選目標；`battle.js` 25v25 即時模擬（固定步長、決定論）
  - `themes.js` 戰場四層景深；`render.js` 480×270 緩衝最近鄰放大＋光束泛光粒子
  - `vfx.js` 技能特效五層播放；`view.js` 演出控制（鏡頭、大招特寫）
  - `systems.js` 玩法系統（主線、掛機、招募、裝備、兵營、通天塔、競技場、秘境、礦坑、遠征、每日）
  - `audio.js` 音樂音效（`audio/` 的 mp3 優先，缺檔時即時合成）
  - `ui.js` 全部介面；`main.js` 啟動
- `audio/`：Pixabay 的 mp3（來源列在 `audio/SFX_SOURCES.txt`），Pixabay Content License。
- `sw.js`：離線快取；`manifest.json`、`icon-*.png`：加到主畫面用。

## 發布到 GitHub Pages
1. `py build.py`
2. 把 `sw.js` 的 `CACHE`（例如 `qunying-v3`）加 1，手機才會抓到新版。
3. commit（訊息用中文寫做了什麼），push 到 `main`。
4. 等一兩分鐘，打開 Pages 網址確認是新版本。

## 一定要遵守
- **尊重原則**：只收錄已故歷史人物，不收在世人物；技能取材自正面事蹟，不美化暴行。原創動漫原型角色只借類型元素，名字、外觀、招式都要原創，不能撞既有作品角色的招牌造型。
- **畫面固定橫向**：手機直拿時整個舞台轉 90 度顯示；不能讓頁面被縮放。
- **開發者選項**藏在密碼後面（程式裡只存 SHA-256 雜湊）。密碼向專案主人問，不要寫進任何檔案或 commit。
- 不要把任何金鑰、密碼、個人資料（姓名、Email）寫進程式、文件或 commit。
- 新增或換掉音樂音效時，同步更新 `audio/SFX_SOURCES.txt` 的來源。
