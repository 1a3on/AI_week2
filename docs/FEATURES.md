# 功能清單

| 功能 | 狀態 |
|------|------|
| 註冊、登入、個人資料 API | ✅ 完成 |
| 商品列表與詳情 | ✅ 完成 |
| 購物車（訪客／會員） | ✅ 完成（登入、註冊時合併） |
| 下單與訂單查詢 | ✅ 完成 |
| 付款 | ✅ 綠界 AIO |
| 後台商品管理 | ✅ 完成 |
| 後台訂單查詢 | ✅ 完成（唯讀） |
| 運費 | ⚠️ 僅前端顯示 |
| ECPay 金流 | ✅ 完成（不含退款、發票） |

## 帳號

**註冊** `POST /api/auth/register`：`email`、`password`、`name` 皆必填。Email 需符合格式，密碼至少 6 字元，新帳號角色固定為 `user`。成功回 201 與 `{ user, token }`，註冊即登入。錯誤：400 `VALIDATION_ERROR`、409 `CONFLICT`（Email 已註冊）。

**登入** `POST /api/auth/login`：`email`、`password` 必填。帳號不存在與密碼錯誤回相同的 401 `UNAUTHORIZED`。沒有登入次數限制。

**個人資料** `GET /api/auth/profile`：回 `id, email, name, role, created_at`。前端目前沒有使用。

**登入頁**：登入與註冊為同頁分頁籤。成功後導向 `?redirect=` 指定位置，預設 `/`。只接受本站網址（`Auth.safeRedirect`），其他一律導向 `/`。

## 商品

**列表** `GET /api/products`：查詢參數 `page`（預設 1，最小 1）、`limit`（預設 10，範圍 1–100），無法解析時用預設值。依 `created_at` 由新到舊。回 `{ products, pagination: { total, page, limit, totalPages } }`。沒有搜尋、分類或排序參數。

**詳情** `GET /api/products/:id`：不存在回 404 `NOT_FOUND`。

**首頁**：每頁 9 筆。主視覺的送禮場合以商品名稱關鍵字比對第 1 頁商品，比對不到的場合不顯示。庫存 1–15 顯示剩餘件數；庫存 0 顯示「已售完」並停用按鈕。

## 購物車

認證採 JWT 或 `X-Session-Id` 擇一（見 ARCHITECTURE.md 的 dualAuth）。只能操作自己的項目，別人的項目回 404。

**查看** `GET /api/cart`：回 `{ items: [{ id, product_id, quantity, product: { name, price, stock, image_url } }], total }`。價格為商品目前售價。

**加入** `POST /api/cart`：`productId` 必填，`quantity` 選填（預設 1，正整數；小數會被 `parseInt` 截斷）。同一商品已在購物車時**累加**數量，累加後超過庫存回 400 `STOCK_INSUFFICIENT`。商品不存在回 404。加入購物車不會保留或扣除庫存。

**修改** `PATCH /api/cart/:itemId`：`quantity` 必填，為**覆寫**而非累加；超過庫存回 400。

**移除** `DELETE /api/cart/:itemId`：不存在回 404。前端會先跳確認視窗。

**登入合併**：登入或註冊成功時，`X-Session-Id` 對應的訪客項目併入會員購物車。兩邊都有的商品數量相加，上限為庫存，但不低於會員原本的數量；只在訪客端的商品原樣轉移。登入失敗不合併。

**徽章**：頁面載入時顯示商品「種類數」；每次按加入會 +1（即使是累加同一商品），重新整理後校正。

## 訂單

全部需要 JWT，只能看自己的訂單。

**下單** `POST /api/orders`：`recipientName`、`recipientEmail`、`recipientAddress` 必填。品項取自目前使用者的購物車，不由 body 指定。流程：
1. 驗證欄位與 Email 格式（400 `VALIDATION_ERROR`）。
2. 購物車為空回 400 `CART_EMPTY`。
3. 任一品項超過庫存回 400 `STOCK_INSUFFICIENT`，訊息列出商品名稱。
4. 單一 transaction：寫 orders 與 order_items（保存名稱、價格快照）、扣庫存、清空購物車。

成功回 201：`{ id, order_no, total_amount, status: 'pending', items, created_at }`。

**列表** `GET /api/orders`：全部訂單，新到舊，不分頁。

**詳情** `GET /api/orders/:id`：含收件資訊與 `items`；他人的訂單回 404。

**綠界付款**（AIO，`ChoosePayment=ALL`）
- `POST /api/orders/:id/checkout`：僅限自己的 `pending` 訂單，回傳 `{ action, params }`，前端以表單 POST 跳轉到綠界。每次嘗試都產生新的 `MerchantTradeNo` 並寫入 `payments`。
- `POST /api/orders/:id/payment/sync`：向綠界 `QueryTradeInfo` 查詢最近 5 次嘗試，任一筆已付款即改為 `paid`。查詢失敗回 502。
- `POST /api/payments/notify`（ReturnURL）：驗證 CheckMacValue，回 `1|OK`。`SimulatePaid=1` 不更新訂單。
- `POST /api/payments/result`（OrderResultURL）：驗章、更新後導回訂單詳情頁。
- 訂單只會由 `pending` 變 `paid`；付款失敗或取消時維持 `pending`，可重新付款。金額與建立付款時不符不會入帳。

訂單詳情頁的 `?payment=return` 只代表從綠界返回（會自動查詢一次），付款結果以訂單狀態為準。

## 運費
購物車與結帳頁顯示：小計滿 NT$ 500 免運，否則 NT$ 150。後端完全沒有運費邏輯，`total_amount` 只含商品，因此低於 500 元的訂單，結帳頁總額與訂單金額不一致。規則寫在 `cart.ejs`、`checkout.ejs` 兩處。

## 後台

需要 JWT 且 `role = admin`：未登入 401，非管理員 403 `FORBIDDEN`。

**商品列表** `GET /api/admin/products`：分頁參數同前台。

**新增** `POST /api/admin/products`：`name`、`price`（正整數）、`stock`（非負整數）必填；`description`、`image_url` 選填。數字必須是 JSON number，字串會回 400。成功回 201。

**編輯** `PUT /api/admin/products/:id`：所有欄位選填，只更新有帶的欄位並刷新 `updated_at`。`name` 不可為空字串。不存在回 404。

**刪除** `DELETE /api/admin/products/:id`：不存在回 404；商品在任何 `pending` 訂單中回 409 `CONFLICT`，購物車不變。否則在單一 transaction 內從所有訪客與會員購物車移除該商品（不另行通知），再刪除商品；既有訂單明細保留快照。

**訂單列表** `GET /api/admin/orders`：`page`、`limit` 同上，`status` 可篩 `pending`/`paid`/`failed`，其他值會被忽略（回全部）。

**訂單詳情** `GET /api/admin/orders/:id`：含 `items` 與買家 `user: { name, email }`。

## 已知限制與缺陷
下列項目為現況，修正時請一併更新本文件。

| 項目 | 影響 |
|------|------|
| 未付款訂單不會過期、不回補庫存 | 庫存持續被占用 |
| 本機（localhost）收不到 ReturnURL | 需靠返回頁面或按「查詢付款結果」更新；ATM／超商繳費後也要手動查詢 |
| 未接 `PaymentInfoURL` | ATM／超商的繳費帳號、代碼只顯示在綠界頁面，本站不保存 |
| 同一訂單可重複建立付款 | 先取 ATM／超商代碼又改用信用卡時，可能重複繳款，需人工退款 |
| 運費未計入訂單 | 顯示金額與訂單金額不一致 |
| `apiFetch` 遇 401 一律導向登入頁 | 登入密碼錯誤時頁面重新導向，看不到錯誤訊息 |
| 商品詳情頁的數量上限未扣除購物車已有數量 | 累加後超過庫存會被後端拒絕，只顯示「加入購物車失敗」 |
