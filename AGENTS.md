# fasting-clock 專案規則

此為獨立的 GitHub Pages 靜態 Web App（Top 100 公投榜 #031｜168 間歇性斷食計時）。先讀相鄰的 `../webapp-kit/AGENTS.md` 及其共用章節；無法存取時讀 [完整規則快照](docs/WEBAPP-RULES.md)。溝通一律使用繁體中文（台灣）。

- 每次施工先依共用開工流程檢查規範更新，再依序閱讀 `README.md`、`docs/HANDOFF.md`、`docs/KNOWLEDGE.md`（必先讀完第一、二層且絕不擅改真人原話與憲法）、`docs/RIGHTS.md` 與 Git 工作區；預設嚴格隔離不讀其他專案。
- 收尾口令（`收尾`）依共用庫 `docs/KNOWLEDGE.md` 執行：更新 `docs/HANDOFF.md`、`docs/KNOWLEDGE.md`、盤點未提交檔案、釋放專案鎖，並主動提議共通規範建議。
- App 交付內容修改後執行 `node tools/prepare-preview.mjs` 編下一版並重建 `offline.html`，接著跑 `node --test tools/verify.mjs` 與共用庫 `stability-lint.mjs` / `stability-smoke.mjs`。
- 嚴守 `main` 分支、獨立 Git 儲存庫（不在 `C:\projects\webApp` 建 Git）。新 App 首發採 **GH 單線發布解耦**：完成本機驗收與乾淨 `git commit` 後由常駐窗口「GH 發布員」單線建倉、推送、啟用 Pages 與投遞 `directory-queue`。

## 本專案特有規格與例外

- **產品分類**：純個人即時紀錄工具（非語文學習型、非地區法規限定 `(C)` 類通用工具）。
- **80/20 核心範圍**：`16:8` / `18:6` / `20:4` / `OMAD`（23h）一鍵切換、即時 SVG 環形計時錶盤與 5 大生理代謝階段（0–4h 消化、4–12h 血糖回落、12–16h 燃脂、16–24h 生酮、24h+ 自噬，全部免費開放不鎖付費）、斷食月曆與連續天數統計、補記／編輯／刪除（5 秒 Undo）、開箱範例資料（可一鍵清除與復原）、一鍵 JSON 備份匯出與匯入（合併／覆蓋）、PWA 加入主畫面教學。
- **R053 分享歸類**：純個人即時工具 → 分享進度摘要按鈕收於「？」說明頁頂端，不增加主頁按鈕。
- **R100 頂列減肥**：語系選單 `#language` 收於「？」說明頁頂端，確保手機 `390×844` 頁首僅留標題、`v001 · Beta by TaiOne` 與 `?` 按鈕，首屏完整容納方案列、錶盤、時間摘要與主按鈕。
- **R042 / 意見箱**：頂列 `v001 · Beta by TaiOne` 為純文字可選取、不可點擊；「？」底部含「查看 TaiOne 的其他應用程式 ↗」與統一意見許願箱連結（兩者均列入 `offline.html` 與 `tools/history.mjs` 精確白名單）。
- **iOS Safari 安全設計**：零外部 CDN、零 40MB+ AI 模型、無需 COOP/COEP；所有 `localStorage` 與 `JSON.parse` 皆包覆 `try/catch`；計時器以 `Date.now()` 同步，並在 `visibilitychange` / `pagehide` 時清理 `setInterval`；`#toast` 採用 `popover="manual"` Top Layer 並附舊瀏覽器降級；不使用 `location.reload()` 或 `localStorage.clear()` 以維持歷史封存隔離相容。
