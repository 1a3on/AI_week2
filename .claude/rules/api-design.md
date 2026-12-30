---
paths:
  - "src/routes/**"
  - "src/middleware/**"
---

# API 設計規則
- 回應一律 `{ data, error, message }`。成功時 `error: null`；失敗時 `data: null`。
- `error` 用 UPPER_SNAKE_CASE，優先沿用：`VALIDATION_ERROR`、`UNAUTHORIZED`、`FORBIDDEN`、`NOT_FOUND`、`CONFLICT`、`STOCK_INSUFFICIENT`、`CART_EMPTY`、`INVALID_STATUS`。
- `message` 用繁體中文，不得包含內部錯誤細節。
- 狀態碼：建立 201，驗證失敗 400，未登入 401，權限不足 403，找不到 404，衝突 409。
- 請求 body 用 camelCase（商品寫入的 `image_url` 是既有例外）；回應欄位沿用 DB 的 snake_case。
- 分頁參數 `page`（預設 1）、`limit`（預設 10，上限 100），回 `pagination: { total, page, limit, totalPages }`。
- 使用者只能存取自己的資源，查詢要帶 `user_id` / 擁有者條件，他人的資源回 404。
- 後台路由檔開頭用 `router.use(authMiddleware, adminMiddleware)`。
- 新增或修改端點時同步更新 `@openapi` 註解。
- Express 4 不捕捉 async 錯誤，async handler 要 try/catch 後 `next(err)`。
