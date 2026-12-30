# 花漾生活（backend-project）

花卉電商網站：Express 提供 REST API 與 EJS 頁面，前端互動用 Vue 3。

## 技術棧
| 層 | 技術 |
|----|------|
| 伺服器 | Node.js、Express ~4.16 |
| 資料庫 | SQLite（better-sqlite3，同步 API） |
| 認證 | jsonwebtoken（HS256）、bcrypt |
| 頁面 | EJS 模板 + Vue 3（unpkg CDN，無打包工具） |
| 樣式 | Tailwind CSS 4（`@tailwindcss/cli`） |
| API 文件 | swagger-jsdoc |
| 測試 | Vitest 2、Supertest |

## 快速開始
```bash
npm install
cp .env.example .env      # 並把 JWT_SECRET 改成自己的隨機字串
npm start                 # http://localhost:3001
```
首次啟動會建立 `database.sqlite`，寫入管理員帳號與 8 筆商品。

- 前台：`/`　後台：`/admin/products`、`/admin/orders`
- 預設管理員：`admin@hexschool.com` / `12345678`（僅供開發，部署前用 `ADMIN_EMAIL`、`ADMIN_PASSWORD` 覆蓋）

開發時開兩個終端機：`npm run dev:server` 與 `npm run dev:css`。
`public/css/output.css` 不進版控，只跑 `dev:server` 而沒建置過 CSS 時，頁面不會有樣式。

## 常用指令
| 指令 | 用途 |
|------|------|
| `npm start` | 建置 CSS 並啟動 |
| `npm run dev:server` | 啟動伺服器 |
| `npm run dev:css` | 監看 CSS |
| `npm run css:build` | 建置 CSS |
| `npm run openapi` | 產生 `openapi.json`（專案沒有掛 Swagger UI） |
| `npm test` | 執行測試 |

## 文件索引
| 文件 | 內容 |
|------|------|
| [ARCHITECTURE.md](ARCHITECTURE.md) | 目錄、啟動流程、路由、認證、資料庫 |
| [DEVELOPMENT.md](DEVELOPMENT.md) | 規範、新增功能步驟、環境變數 |
| [FEATURES.md](FEATURES.md) | 功能行為、錯誤碼、已知限制 |
| [TESTING.md](TESTING.md) | 測試指南與陷阱 |
| [CHANGELOG.md](CHANGELOG.md) | 更新日誌 |
| [plans/](plans/) | 開發計畫 |
