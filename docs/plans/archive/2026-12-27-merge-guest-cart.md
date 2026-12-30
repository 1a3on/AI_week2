# 登入後合併訪客購物車

## User Story
身為訪客，我先把花加入購物車，再登入或註冊結帳時，希望剛剛選的商品還在。

## 原因
`dualAuth` 有 JWT 時只查 `user_id` 的購物車，訪客項目掛在 `session_id` 上，沒有任何地方轉移。

## Spec
- `POST /api/auth/login` 與 `/register` 成功時，把 `X-Session-Id` 對應的訪客項目併入該使用者。前端的 `apiFetch` 本來就會帶這個 header，不需改前端。
- 只在會員購物車沒有的商品：改掛到使用者，數量不變（超過庫存由下單時的檢查處理）。
- 兩邊都有的商品：數量相加，上限為庫存，但不低於會員原本的數量；訪客那列刪除。
- 整個合併在單一 transaction。
- 登入失敗、沒有 `X-Session-Id`：不做任何事。
- 回應格式不變。

**信任模型**：知道 session id 的人本來就能讀寫該訪客購物車，合併沒有擴大權限。

**不在範圍內**：清理過期的訪客購物車；已經登入中、先前遺留的訪客項目會在下次登入時併入。

## Tasks
- [x] `src/mergeGuestCart.js`
- [x] `authRoutes.js` 的註冊與登入呼叫它，更新 `@openapi` 說明
- [x] `tests/cartMerge.test.js`（自建商品並清除）
- [x] `npm test`
- [x] 更新 FEATURES、ARCHITECTURE、TESTING、CHANGELOG
- [x] 歸檔本計畫

## 驗證結果
- 專案副本（全新資料庫）上 `npm test` 連跑 3 次：8 個檔案、49 個測試通過。
- 尚未在真實瀏覽器中操作驗證。
