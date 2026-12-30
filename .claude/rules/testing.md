---
paths:
  - "tests/**"
  - "vitest.config.js"
---

# 測試規則
- Vitest + Supertest，全域 `describe`/`it`/`expect`；用 `require`。
- 共用函式放 `tests/setup.js`（`app`、`request`、`getAdminToken`、`registerUser`）。
- 檔案之間不得互相依賴：`sequence.files` 設定沒有作用，順序不保證。
- 保持 `fileParallelism: false`。
- 測試與開發共用 `database.sqlite`：用隨機 email / session id，不假設筆數，要刪的資料自己建立。
- 每個端點至少驗證狀態碼與 `{ data, error, message }`，並包含失敗情境。
- 修改程式後執行 `npm test`。
