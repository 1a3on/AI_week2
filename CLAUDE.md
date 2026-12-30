# CLAUDE.md

## 專案概述
backend-project（花漾生活）— 花卉電商網站：商品、購物車、訂單、後台管理。
Node.js + Express 4.16（CommonJS）、EJS + Vue 3（CDN）、Tailwind CSS 4、better-sqlite3、JWT + bcrypt、Vitest + Supertest。

## 常用指令
| 指令 | 用途 |
|------|------|
| `npm start` | 建置 CSS 後啟動伺服器（預設 port 3001） |
| `npm run dev:server` | 只啟動伺服器（無熱重載） |
| `npm run dev:css` | 監看並編譯 Tailwind |
| `npm run css:build` | 建置壓縮版 CSS |
| `npm run openapi` | 產生 `openapi.json` |
| `npm test` | 執行全部測試 |

需要 `.env` 內的 `JWT_SECRET`（複製 `.env.example`），否則伺服器不啟動、部分測試失敗。

## 關鍵規則
- API 回應一律為 `{ data, error, message }`；`message` 使用繁體中文。
- SQL 一律用 `?` 參數化。只有欄位名這種程式內部固定值可以字串插入（見 `cartRoutes.js`）。
- 金額為整數（新台幣元）。訂單保存商品名稱與價格的快照。
- 修改路由時同步更新 `@openapi` 註解。
- 功能開發使用 docs/plans/ 記錄計畫；完成後移至 docs/plans/archive/

## 詳細文件
- ./docs/README.md — 項目介紹與快速開始
- ./docs/ARCHITECTURE.md — 架構、目錄結構、資料流
- ./docs/DEVELOPMENT.md — 開發規範、命名規則
- ./docs/FEATURES.md — 功能列表、行為與已知限制
- ./docs/TESTING.md — 測試規範與指南
- ./docs/CHANGELOG.md — 更新日誌
- ./docs/design/design-spec.md — 視覺設計稿與截圖（實作規則見 .claude/rules/design-system.md）

## 必要遵守項目
- 不提交 `.env`、`*.sqlite`、`public/css/output.css`。
- 測試與開發共用同一個 `database.sqlite`，不要假設資料庫是乾淨的。
- 資料表用 `CREATE TABLE IF NOT EXISTS`，沒有 migration；改 schema 不會套用到既有資料庫。
- 運費只在前端顯示，**不含在 `total_amount`**；處理金流或金額前先看 FEATURES.md。
- ECPay 只有環境變數，尚未實作；付款是模擬端點。
