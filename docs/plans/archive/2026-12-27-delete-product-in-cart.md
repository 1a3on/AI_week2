# 修正刪除購物車中商品回 500

## User Story
身為管理員，我刪除商品時，即使有人把它放在購物車裡，也能刪除成功。

## 原因
`cart_items.product_id` 有外鍵參照 `products`，且 `foreign_keys = ON`，直接刪除商品會違反約束。

## Spec
- `DELETE /api/admin/products/:id` 在單一 transaction 內先刪除所有（訪客與會員）參照該商品的 `cart_items`，再刪除商品。
- 商品在 `pending` 訂單中仍回 409，購物車不變。
- `paid` / `failed` 訂單明細保留快照，不受影響。
- 回應格式與訊息不變。

**取捨**：不採用「有人放在購物車就回 409」，否則閒置的訪客購物車會讓商品永遠無法刪除。

**不在範圍內**：通知購物車持有者、後台顯示 409 的原因。

## Tasks
- [x] `tests/adminProducts.test.js` 新增重現測試
- [x] `adminProductRoutes.js` 修正並更新 `@openapi`
- [x] `npm test`
- [x] 更新 FEATURES、CHANGELOG、TESTING
- [x] 歸檔本計畫

## 驗證結果
- 修正前新測試重現 500（`FOREIGN KEY constraint failed`）。
- 修正後在專案副本（全新資料庫）上 `npm test`：8 個檔案、51 個測試通過。
- 尚未在真實瀏覽器中操作驗證。
