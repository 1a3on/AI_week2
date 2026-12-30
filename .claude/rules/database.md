---
paths:
  - "src/database.js"
  - "src/routes/**"
---

# 資料庫規則
- 值一律用 `?` 參數化。欄位名只能插入程式內固定值（如 `owner.field`），不得來自請求。
- 表名複數、欄位 snake_case；主鍵為 TEXT UUID v4。
- 金額用 INTEGER（新台幣元）；時間用 TEXT `datetime('now')`（UTC）。
- 約束寫在 schema（`NOT NULL`、`CHECK`、`FOREIGN KEY`）。
- 多筆寫入用 `db.transaction()`。
- `foreign_keys = ON`：刪除資料前先處理參照它的列（`cart_items.product_id` 參照 `products`）。
- `order_items` 保存商品名稱與價格快照，不要改成 JOIN `products` 即時取值。
- 沒有 migration：改 `CREATE TABLE` 不會影響既有資料庫，需提供 `ALTER TABLE` 或說明要重建。刪除 `database.sqlite` 前先詢問使用者。
- better-sqlite3 是同步 API，不要用 `await`，transaction 內不得有非同步操作。
