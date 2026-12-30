# 開發規範

## 命名規則
| 對象 | 規則 | 範例 |
|------|------|------|
| 後端檔案 | camelCase，路由以 `Routes`、middleware 以 `Middleware` 結尾 | `cartRoutes.js` |
| 頁面、前端腳本、模板 | kebab-case | `order-detail.ejs` |
| 函式、變數 | camelCase | `getOwnerCondition` |
| DB 資料表與欄位 | snake_case | `order_items.product_price` |
| API 請求 body | camelCase | `productId`、`recipientName` |
| API 回應欄位 | snake_case（直接回傳 DB 欄位） | `order_no`、`total_amount` |
| 商品寫入 body | 例外，用 snake_case | `image_url` |
| 錯誤碼 | UPPER_SNAKE_CASE | `STOCK_INSUFFICIENT` |

## 模組系統
- 後端與測試：CommonJS（`require` / `module.exports`）。`vitest.config.js` 例外，用 ESM。
- 前端：無模組、無打包。以 `<script>` 依序載入全域物件 `Auth` → `apiFetch` → `Notification` → 頁面腳本。
- 頁面腳本從全域 `Vue` 取 `createApp`，掛載在 `#app`。
- EJS 用 `<%= %>` 輸出變數；Vue 模板寫在 EJS 內，用 `{{ }}`。避免 `v-html` 與 `<%- %>` 輸出使用者資料。

## 新增 API
1. 在 `src/routes/` 加端點，或新增 `xxxRoutes.js` 並在 `app.js` 掛載（要在頁面路由之前）。
2. 需要登入用 `authMiddleware`；後台用 `router.use(authMiddleware, adminMiddleware)`。
3. 自行驗證輸入，回 `{ data, error, message }`。
4. 加上 `@openapi` 註解，執行 `npm run openapi`。
5. 在 `tests/` 加測試（見 TESTING.md）。
6. 更新 FEATURES.md。

注意：Express 4 不會捕捉 async handler 的 rejected promise，非同步 handler 要自行 try/catch 後 `next(err)`。

## 新增 Middleware
1. 建立 `src/middleware/xxxMiddleware.js`，匯出 `(req, res, next)`。
2. 全域掛在 `app.js`，或在路由檔用 `router.use`。
3. 失敗回應沿用統一格式。

## 修改資料庫
1. 在 `src/database.js` 改 `CREATE TABLE`。
2. 既有資料庫**不會**更新：開發環境可刪除 `database.sqlite*` 重建（資料會消失），要保留資料則自行寫 `ALTER TABLE`。
3. 多筆寫入用 `db.transaction()`。

## 新增頁面
1. `views/pages/xxx.ejs`（根元素 `<div id="app">`）。
2. `public/js/pages/xxx.js`。
3. 在 `pageRoutes.js` 用 `renderFront` / `renderAdmin`，傳 `title`、`pageScript`。
4. 只有在 CSS 建置後，新的 Tailwind class 才會生效。

## 環境變數
| 變數 | 用途 | 必要性 | 預設值 |
|------|------|--------|--------|
| `JWT_SECRET` | JWT 簽章 | 必要 | 無 |
| `PORT` | 伺服器 port（`.env.example` 未列） | 選用 | `3001` |
| `FRONTEND_URL` | CORS 允許來源 | 選用 | `http://localhost:3001`（`.env.example` 填的是 5173） |
| `ADMIN_EMAIL` | 種子管理員 | 選用 | `admin@hexschool.com` |
| `ADMIN_PASSWORD` | 種子管理員密碼 | 選用 | `12345678` |
| `NODE_ENV` | `test` 時種子密碼的 bcrypt rounds 降為 1 | 選用 | 無 |
| `BASE_URL` | 組成綠界的回呼與返回網址 | 正式環境必要 | `http://localhost:${PORT}` |
| `ECPAY_MERCHANT_ID`、`ECPAY_HASH_KEY`、`ECPAY_HASH_IV` | 綠界金鑰 | 付款必要（缺少回 503） | 無 |
| `ECPAY_ENV` | `production` 走正式環境，其他走測試環境 | 選用 | 測試環境 |

管理員只在該 email 不存在時建立；之後改 `ADMIN_PASSWORD` 不會更新密碼。

## 註解格式
專案的文件化註解是路由上方的 `@openapi` YAML 區塊：
```js
/**
 * @openapi
 * /api/products/{id}:
 *   get:
 *     summary: 取得商品詳情
 *     tags: [Products]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: 成功
 */
```
需要認證的端點加 `security: [{ bearerAuth: [] }]`；購物車另加 `sessionId`。
輔助函式用一般 JSDoc（`/** 說明 */`）。

## 計畫歸檔流程

1. 計畫檔案命名格式：YYYY-MM-DD-<feature-name>.md
2. 計畫文件結構：User Story → Spec → Tasks
3. 功能完成後：移至 docs/plans/archive/
4. 更新 docs/FEATURES.md 和 docs/CHANGELOG.md
