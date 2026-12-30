# 架構

## 目錄結構
```
app.js                  Express 組裝：view engine、middleware、路由、404、錯誤處理
server.js               啟動入口；檢查 JWT_SECRET 後 listen
swagger-config.js       swagger-jsdoc 設定（掃描 src/routes/*.js）
generate-openapi.js     輸出 openapi.json
vitest.config.js        測試設定
src/
  database.js           開啟 DB、建表、種子資料（require 時即執行）
  mergeGuestCart.js     登入／註冊時合併訪客購物車（transaction）
  services/
    ecpay.js              CheckMacValue、付款參數、QueryTradeInfo
    payment.js            比對金額後標記訂單已付款
  middleware/
    sessionMiddleware.js  讀取 X-Session-Id 到 req.sessionId
    authMiddleware.js     驗證 JWT，設定 req.user
    adminMiddleware.js    檢查 req.user.role === 'admin'
    errorHandler.js       未捕捉錯誤的統一回應
  routes/
    authRoutes.js         註冊、登入、個人資料
    productRoutes.js      前台商品查詢
    cartRoutes.js         購物車（含 dualAuth）
    orderRoutes.js        下單、訂單查詢、建立付款、查詢付款結果
    paymentRoutes.js      綠界回呼（notify、result）
    adminProductRoutes.js 後台商品 CRUD
    adminOrderRoutes.js   後台訂單查詢
    pageRoutes.js         EJS 頁面（兩段式 render：page → layout）
views/
  layouts/              front.ejs、admin.ejs
  partials/             head、header、footer、notification、admin-header、admin-sidebar
  pages/                前台頁面與 404；admin/ 為後台頁面
public/
  css/input.css         Tailwind 入口與主題色（output.css 為建置產物）
  stylesheets/style.css Express 產生器遺留，未被引用
  js/auth.js            全域 Auth：token、使用者、session id
  js/api.js             全域 apiFetch
  js/notification.js    全域 Notification.show（會遮蔽瀏覽器原生 Notification）
  js/header-init.js     前台導覽列狀態與購物車徽章
  js/pages/*.js         每頁一個 Vue app，檔名對應 pageScript
tests/                  API 整合測試，setup.js 為共用輔助函式
```

## 啟動流程
1. `server.js` → `require('./app')`。
2. `app.js` 載入 `.env`，接著 `require('./src/database')`：建表、缺少時寫入管理員與商品。
3. 掛載靜態檔 → CORS → JSON / urlencoded → session → API 路由 → 頁面路由 → 404 → errorHandler。
4. `server.js` 直接執行時才檢查 `JWT_SECRET` 並 listen；測試只 import `app`，不會做此檢查。

## API 路由總覽
| 前綴 | 檔案 | 認證 | 端點 |
|------|------|------|------|
| `/api/auth` | authRoutes | 僅 `/profile` 需 JWT | `POST /register`、`POST /login`、`GET /profile` |
| `/api/products` | productRoutes | 無 | `GET /`、`GET /:id` |
| `/api/cart` | cartRoutes | JWT 或 `X-Session-Id` | `GET /`、`POST /`、`PATCH /:itemId`、`DELETE /:itemId` |
| `/api/orders` | orderRoutes | JWT | `POST /`、`GET /`、`GET /:id`、`POST /:id/checkout`、`POST /:id/payment/sync` |
| `/api/payments` | paymentRoutes | CheckMacValue | `POST /notify`、`POST /result` |
| `/api/admin/products` | adminProductRoutes | JWT + admin | `GET /`、`POST /`、`PUT /:id`、`DELETE /:id` |
| `/api/admin/orders` | adminOrderRoutes | JWT + admin | `GET /`、`GET /:id` |

頁面路由：`/`、`/products/:id`、`/cart`、`/checkout`、`/login`、`/orders`、`/orders/:id`、`/admin/products`、`/admin/orders`。
頁面路由**沒有伺服器端認證**，只靠前端 `Auth.requireAuth()` / `requireAdmin()` 導向；資料保護全在 API 層。

## 回應格式
```json
{ "data": { "items": [], "total": 0 }, "error": null, "message": "成功" }
{ "data": null, "error": "NOT_FOUND", "message": "商品不存在" }
```
- `/api` 開頭的未知路徑回 JSON 404，其他回 404 頁面。
- errorHandler 的 `error` 固定為 `INTERNAL_ERROR`，即使狀態碼是 400（例如 JSON 格式錯誤）。要判斷錯誤類型時看 HTTP 狀態碼。
- errorHandler 只有在 `err.isOperational` 時才回傳原始訊息（500 一律隱藏）。

## 認證與授權
**JWT**
- 簽發：註冊、登入。payload `{ userId, email, role }`，HS256，有效期 7 天。
- 傳遞：`Authorization: Bearer <token>`。
- `authMiddleware` 驗簽後只確認使用者仍存在；`role` 取自 token，改了資料庫角色要重新登入才生效。
- 沒有 refresh token，也沒有撤銷機制。

**Session（訪客購物車）**
- 前端用 `crypto.randomUUID()` 產生 id，存在 localStorage，每個請求都帶 `X-Session-Id`。
- 伺服器不驗證、不儲存 session；知道 id 就能存取該購物車。
- `crypto.randomUUID` 只在安全環境可用（localhost 或 HTTPS），用區網 IP 走 HTTP 會失敗。

**dualAuth**（定義在 `cartRoutes.js` 內，不在 middleware 目錄）
1. 有 Bearer token → 驗證；失敗直接 401，**不會退回 session**。
2. 沒有 token 但有 `X-Session-Id` → 以訪客身分通過。
3. 兩者皆無 → 401。

**localStorage 鍵**：`flower_token`、`flower_user`、`flower_session_id`。

**apiFetch 行為**：任何 401 都清除 token 並導向 `/login`，且回傳 `undefined`；其他非 2xx 會 `throw { status, data }`。

## 資料庫
檔案 `database.sqlite`（專案根目錄，路徑寫死），WAL 模式，`foreign_keys = ON`。id 皆為 UUID v4 字串。

**users**
| 欄位 | 型別 | 約束 |
|------|------|------|
| id | TEXT | PK |
| email | TEXT | UNIQUE NOT NULL（區分大小寫） |
| password_hash | TEXT | NOT NULL |
| name | TEXT | NOT NULL |
| role | TEXT | NOT NULL，預設 `user`，`user`/`admin` |
| created_at | TEXT | NOT NULL，預設 `datetime('now')` |

**products**
| 欄位 | 型別 | 約束 |
|------|------|------|
| id | TEXT | PK |
| name | TEXT | NOT NULL |
| description | TEXT | |
| price | INTEGER | NOT NULL，> 0 |
| stock | INTEGER | NOT NULL，預設 0，>= 0 |
| image_url | TEXT | |
| created_at / updated_at | TEXT | NOT NULL，預設 `datetime('now')` |

**cart_items**
| 欄位 | 型別 | 約束 |
|------|------|------|
| id | TEXT | PK |
| session_id | TEXT | 訪客購物車擁有者 |
| user_id | TEXT | FK → users.id |
| product_id | TEXT | NOT NULL，FK → products.id |
| quantity | INTEGER | NOT NULL，預設 1，> 0 |

每列只會填 `session_id` 或 `user_id` 其一（由程式保證，DB 沒有約束）。

**orders**
| 欄位 | 型別 | 約束 |
|------|------|------|
| id | TEXT | PK |
| order_no | TEXT | UNIQUE NOT NULL，`ORD-YYYYMMDD-XXXXX`（UTC 日期） |
| user_id | TEXT | NOT NULL，FK → users.id |
| recipient_name / recipient_email / recipient_address | TEXT | NOT NULL |
| total_amount | INTEGER | NOT NULL，僅商品小計 |
| status | TEXT | NOT NULL，預設 `pending`，`pending`/`paid`/`failed` |
| created_at | TEXT | NOT NULL，預設 `datetime('now')` |

**payments**（每次嘗試付款一列）
| 欄位 | 型別 | 約束 |
|------|------|------|
| merchant_trade_no | TEXT | PK，送給綠界的交易編號 |
| order_id | TEXT | NOT NULL，FK → orders.id |
| amount | INTEGER | NOT NULL |
| created_at | TEXT | NOT NULL，預設 `datetime('now')` |

**order_items**
| 欄位 | 型別 | 約束 |
|------|------|------|
| id | TEXT | PK |
| order_id | TEXT | NOT NULL，FK → orders.id |
| product_id | TEXT | NOT NULL，無 FK（商品可被刪除） |
| product_name | TEXT | NOT NULL，下單時快照 |
| product_price | INTEGER | NOT NULL，下單時快照 |
| quantity | INTEGER | NOT NULL |

時間為 UTC 且字串不含時區標記（`YYYY-MM-DD HH:MM:SS`），前端 `new Date()` 會當成本地時間解讀，日期可能差一天。

## 資料流
訪客加入購物車（session）→ 登入／註冊（`mergeGuestCart` 轉給使用者）→ 結帳 `POST /api/orders`（只讀 `user_id` 的購物車）→ transaction：建訂單、建明細、扣庫存、清購物車 → 訂單詳情頁 → `POST /:id/checkout` → 綠界付款頁 → 回呼或 `payment/sync` → `paid`。

## 第三方整合
| 服務 | 狀態 |
|------|------|
| ECPay AIO | 付款與查詢，見 `src/services/ecpay.js` |
| unpkg（Vue 3） | 執行時載入，離線時頁面無法互動 |
| Google Fonts、Unsplash | 字型與圖片 |
