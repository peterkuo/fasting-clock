# fasting-clock 專案交接

> **狀態：本機已驗收提交，待 GH 發布員單線建倉與 Pages 發布**

## 目標與使用情境

- Top 100 公投榜 #031｜健康健身與醫療照護。
- 對標 Zero / Fastic / Simple，主打「零年費推銷、零付費鎖定代謝階段、零廣告、3 秒即開」的 80/20 純淨斷食計時器。
- 目標裝置：全裝置 RWD（行動裝置優先 `390×844` 首屏完整可用，桌面 `1280×800` 雙欄平衡排版，支援橫向 `844×390`）。

## 施工前查核與適用條件

- 查核日期：2026-12-26（台灣時間），已讀取 `../AGENTS.md`、`../webapp-kit/AGENTS.md`、`START.md`、`publishing.md`、`docs/TASTE.md`、`design.md`、`languages.md`、`legal.md`。
- 本機專案資料夾：`C:\projects\webApp\fasting-clock`（獨立 Git 儲存庫，分支 `main`）。
- 裝置與硬體：純軟體計時與紀錄工具，無需相機／麥克風／感測器／後端／COOP/COEP／大型模型。
- 啟動與捷徑評估：適用標準 PWA 加入主畫面（`start_url: ./`, `scope: ./`），iOS Safari 多份安裝可各自保存獨立紀錄；無 Siri 捷徑需求。
- 語言策略：已實作完整 18 語系（含 `en`、`zh-TW`、`de`、`ar` RTL），並填妥 `tools/directory-names.json` 18 語系公開名稱；依 R100 將 `#language` 收於「？」頂端。
- 分享策略（R053）：純個人即時工具 → 分享進度摘要按鈕收於「？」頂端（支援 `navigator.share` 與剪貼簿降級，輸出可讀進度摘要）。
- 意見箱與公開清單連結：「？」底部保留 `#moreApps`（`https://peterkuo.github.io/webApps/`）與 `#feedback`（`https://peterkuo.github.io/webApps/feedback/?app=fasting-clock&v=v001&lang=...`），皆列入 `offline.html`、`tools/history.mjs` 與 `tools/verify.mjs` 精確白名單。

## 預覽編號與 Beta 標記

- 當前版號：`v001`（`version.js` 為 `const RELEASE = 'v001';`）。
- 頁首顯示：`v001 · Beta by TaiOne`（`dir="ltr"`，可選取純文字、不可點擊）。
- 待未來打磨並通過 5 角色黑盒假人驗貨（Persona QA）後，方可移除 `Beta` 標記轉為正式版。

## 檔案分工、資料保存與離線機制

- `index.html`：主畫面（方案列、SVG 錶盤、時間摘要、主按鈕、5 代謝階段、斷食月曆與單日明細）＋ 5 個原生 `<dialog>`（說明、結束確認、編輯／補記、JSON 匯入、全部重設確認）＋ Top Layer `#toast`（支援 Undo）＋ 全域錯誤逃生列 `#errorBanner`。
- `style.css`：無印風暖紙低彩度 Design Tokens、RWD 雙欄／單欄排版、安全區 `--top-gap`、`prefers-reduced-motion`、零 `@import` / `url()`。
- `app.js`：斷食狀態機、範例資料產生器（開箱即顯示約 13.7 小時進行中 `16:8` 斷食與 12 筆近期月曆紀錄）、代謝階段計算、連續天數、JSON 備份驗證／匯出／匯入、Undo 復原、`localStorage` 全安全包裝。
- `locales.js`：完整 18 語系字典與主語系偵測邏輯。
- `site.js` / `sw.js` / `download.js` / `versions.js`：雙快取隔離 Service Worker（瀏覽器自動查版、獨立安裝版手動更新）、離線單檔下載（`Ctrl+S` / `⌘S`）、GoatCounter 統計（限定 `https://peterkuo.github.io/fasting-clock/`）、按需歷史版本。
- `offline.html`：由 `node tools/prepare-preview.mjs` 產生的完全獨立單檔（含完整 MIT 授權與精確白名單連結）。
- `tools/icons.mjs`：純 Node zlib 產生抗鋸齒 180 / 192 / 512 PNG 錶盤圖示（深鼠尾草綠底＋16:8 暖紙圓弧＋赤陶點）。
- 儲存鍵：`fasting-clock.data.v1`（含 `schemaVersion: 1`）與 `fasting-clock.language`。不使用 `localStorage.clear()` 或 `location.reload()`，確保未來歷史版本封存隔離相容。

## 正式站瀏覽統計與待發布資訊（供 GH 發布員使用）

- 預計 GitHub 儲存庫：`peterkuo/fasting-clock`（公開，分支 `main`，Pages 來源 `main` 根目錄）
- 預計正式網址：`https://peterkuo.github.io/fasting-clock/`
- GoatCounter 統計路徑：`/fasting-clock/`（共用端點 `https://taione.goatcounter.com/count`，排除本機／離線／單檔）
- 公開目錄分類：健康健身與醫療照護；非硬地區限定（不加 `data-region`）；建議加上 `Beta` 標籤。
- `tools/directory-names.json`：18 語系皆已填妥並通過 `validateDirectoryNames`。
- **尚未執行**：`gh repo create`、`git push`、GitHub Pages 啟用、投遞 `directory-queue`（依 GH 單線發布解耦規範交由常駐窗口「GH 發布員」處理）。

## 共用測試清單（Local）

- 已於本機 `webapp-kit` 執行 `node tools/catalog.mjs --add fasting-clock "168 斷食計時"` 與 `node tools/catalog.mjs --refresh` 登記 Local 清單（實際狀態於收尾後核實）。

## 本機預覽、測試與建置指令

```sh
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

共用庫檢查：

```sh
node ../webapp-kit/tools/stability-lint.mjs fasting-clock --strict
node ../webapp-kit/tools/stability-smoke.mjs fasting-clock
```

## 已測項目與結果、待實測項目

- **已通過（自動化）**：
  - `node --test tools/verify.mjs`：19/19 通過（含 18 語系完整性、單檔離線打包、GoatCounter 隔離、雙快取 SW、歷史版本檢查、18 語系目錄名、孤兒控件、斷食核心邏輯與 JSON 備份驗證）。
  - `stability-lint.mjs fasting-clock --strict`：0 error, 0 warn。
  - `stability-smoke.mjs fasting-clock`：5/5 gates 通過（乾淨載入、損毀 `localStorage` 自癒、三視窗無水平溢位、離線互動、高頻連點）。
  - 無頭 Edge E2E 實測（暫存腳本已清除）：`node --check` 全數 JS 通過、無寫死根路徑、`1280×800` 與 `390×844` 無溢位、主按鈕首屏可見、無小於觸控門檻按鈕、Hit-Test 全數通過、`de` 最長字與 `ar` RTL 無爆版、核心流程走通（方案切換、剩餘時間切換、代謝階段點選、結束儲存、Toast Undo、說明頁與意見箱連結）、`file://` 實開 `offline.html` 互動正常、0 `console.error` / `pageerror` / 404。
  - 截圖目視檢查：桌機英文版與手機繁中版排版均衡、錶盤與圖示質感良好（已微調手機版錶盤寬度至 `260px` 提升內圈呼吸感）。
- **待實機與線上驗證**：
  - 待 GH 發布員建倉與部署 Pages 後，驗證正式站 HTTPS、Service Worker 雙模式更新、GoatCounter 入帳與 `webApps` 目錄同步。
  - iPhone / iPad Safari 與 Android Chrome 實機加入主畫面、安全區頂端與螢幕鎖屏後 `Date.now()` 回前台同步。
  - Beta 轉正式版前須執行 5 角色黑盒假人驗貨（Persona QA）。

## 已知限制與下一步

- 代謝階段時間區間（4h / 12h / 16h / 24h）為一般生理參考，非個人化醫療診斷；介面與說明已明確標註健康提醒。
- 純靜態網頁無法於 App 完全關閉時推播系統通知（未來若有需求可再評估 `.ics` 達標行事曆提醒下載）。
- 下一步：由常駐窗口「**GH 發布員**」依單線佇列執行建倉、推送、啟用 Pages 與投遞 `directory-queue`。

## GitHub 發布紀錄（GH 發布員）
- **發布時間**：2026-12-26T12:24:31.760Z
- **GitHub 儲存庫**：https://github.com/peterkuo/fasting-clock（Public，分支 `main`）
- **Pages 來源**：`main` 根目錄（`/`）
- **正式網址**：https://peterkuo.github.io/fasting-clock/
- **發布版號**：v001
- **公關佇列**：已透過 `publish-app.mjs fasting-clock --sync --queue` 投遞至 `webApps` 待合批收錄。

- 2026-12-27 (v002): 依 R105/R154 補齊 `[hidden] { display: none !important; }` / `#toast:not(:popover-open):not(.show)` 防護，`stability-lint` 0 錯誤與 `stability-smoke` 8/8 通過。
