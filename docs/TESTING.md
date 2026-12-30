# 測試指南

```bash
npm test                              # 全部
npx vitest run tests/cart.test.js     # 單一檔案
```
前置條件：`.env` 有 `JWT_SECRET`（沒有的話註冊、登入會失敗，連帶多個檔案失敗）。

2026-12-27 在專案副本上以全新資料庫執行：9 個檔案、59 個測試全部通過（Node 25.9.0）。

## 測試檔案
| 檔案 | 數量 | 範圍 |
|------|------|------|
| `auth.test.js` | 6 | 註冊、重複 Email、登入、profile |
| `products.test.js` | 4 | 列表、分頁、詳情、404 |
| `cart.test.js` | 6 | 訪客與會員購物車 |
| `cartMerge.test.js` | 4 | 登入／註冊合併、庫存上限、登入失敗（自建商品，結束後清除） |
| `orders.test.js` | 6 | 下單、空購物車、未登入、查詢 |
| `adminProducts.test.js` | 8 | CRUD、刪除購物車中的商品、pending 訂單 409、403、401 |
| `adminOrders.test.js` | 4 | 列表、篩選、詳情、403 |
| `payment.test.js` | 8 | CheckMacValue、建立付款、偽造／模擬／金額不符通知、查詢更新、重複通知 |
| `safeRedirect.test.js` | 13 | `Auth.safeRedirect`（用 `vm` 載入前端腳本，不需資料庫） |

尚未涵蓋：庫存不足、頁面路由。`payment.test.js` 以假的 `fetch` 取代綠界查詢，不需網路。

## 執行順序與依賴
- `fileParallelism: false`：檔案一次跑一個，因為共用同一個 SQLite 檔。
- `vitest.config.js` 的 `sequence.files` **不是 Vitest 2 支援的選項，沒有作用**，實際檔案順序會不同。不要讓某個檔案依賴另一個檔案的結果。
- 同一檔案內的 `it` 依宣告順序執行，且彼此有依賴（例如先建立再更新、刪除）。用 `-t` 只跑單一案例可能失敗。

## 輔助函式（`tests/setup.js`）
| 匯出 | 說明 |
|------|------|
| `app`、`request` | Express app 與 supertest |
| `getAdminToken()` | 用 `admin@hexschool.com` / `12345678` 登入（寫死） |
| `registerUser(overrides)` | 註冊隨機使用者，回 `{ token, user }` |

`describe`、`it`、`expect`、`beforeAll` 為全域（`globals: true`）。`setup.js` 需手動 `require`，不是 `setupFiles`。

## 撰寫新測試
```js
const { app, request, registerUser } = require('./setup');

describe('Orders detail', () => {
  let token;
  let orderId;

  beforeAll(async () => {
    ({ token } = await registerUser());
    const products = await request(app).get('/api/products');
    await request(app)
      .post('/api/cart')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: products.body.data.products[0].id, quantity: 1 });
    const order = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({ recipientName: '測試', recipientEmail: 'a@example.com', recipientAddress: '台北市' });
    orderId = order.body.data.id;
  });

  it('should return the order', async () => {
    const res = await request(app)
      .get(`/api/orders/${orderId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('pending');
  });
});
```
步驟：在 `tests/` 建 `xxx.test.js` → 自行準備資料 → 驗證狀態碼與 `{ data, error, message }` → `npm test`。

## 常見陷阱
- **測試寫入開發用的 `database.sqlite`**：每次執行都留下使用者、訂單，並扣商品庫存。多次執行後第一個商品可能庫存不足，可刪除 `database.sqlite*` 重建（開發資料會一併消失）。
- 在 `.env` 改了 `ADMIN_EMAIL` 或 `ADMIN_PASSWORD`，`getAdminToken()` 會失敗。
- 使用者與 session id 要用隨機值，避免撞到上次留下的資料。
- 不要假設列表筆數或 `products[0]` 是哪一個商品。
- 刪除商品的測試要用自己新建的商品。
