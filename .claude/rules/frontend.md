---
paths:
  - "views/**"
  - "public/js/**"
  - "public/css/**"
---

# 前端／模板規則
- EJS 輸出變數用 `<%= %>`；`<%- %>` 只用於 include 與 layout 的 `body`。
- 不用 `v-html` 或 `innerHTML` 放使用者資料；需要插入時用 `textContent`（參考 `header-init.js`）。
- 沒有打包工具：不用 `import`，Vue 從全域 `Vue` 取用，每頁一個 `public/js/pages/*.js`，掛載 `#app`。
- API 呼叫用 `apiFetch`，提示用 `Notification.show`。
- 顏色用 `public/css/input.css` `@theme` 定義的 token（`rose-primary`、`sage` 等）。
- 不要手改 `public/css/output.css`；新增 class 後執行 `npm run css:build`。
- 介面文字用繁體中文。
- 運費規則同時寫在 `cart.ejs` 與 `checkout.ejs`，修改要一起改。
