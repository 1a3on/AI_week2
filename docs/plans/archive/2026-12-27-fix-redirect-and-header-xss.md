# 修正登入頁 redirect 驗證與導覽列 innerHTML

## User Story
身為使用者，我希望登入後只會被帶到本站頁面，且導覽列不會把我的名稱當成 HTML 執行，避免帳號的 token 被竊取。

## Spec
**登入後導向**（`?redirect=`）
- 以目前網站為基準解析網址，只接受同源的 `http:` / `https:`。
- 其他情況（未提供、外部網址、`//host`、反斜線變形、`javascript:`、`data:`、`blob:`）一律導向 `/`。
- 站內路徑保留 query 與 hash。
- 實作為 `Auth.safeRedirect(target)`，登入與註冊共用。

**導覽列使用者名稱**
- 名稱以 `textContent` 寫入，不經 `innerHTML`。
- 外觀與元素順序不變。

**不在範圍內**：訪客購物車合併、`apiFetch` 的 401 行為、CSP。

## Tasks
- [x] `public/js/auth.js` 新增 `safeRedirect`
- [x] `public/js/pages/login.js` 兩處改用它
- [x] `public/js/header-init.js` 改用 `textContent`
- [x] `tests/safeRedirect.test.js` 新增測試
- [x] `npm test`
- [x] 更新 FEATURES、CHANGELOG、TESTING、rules 與 agent 中的已知問題描述
- [x] 歸檔本計畫

## 驗證結果
- 專案副本上 `npm test`：7 個檔案、45 個測試通過。
- 以假 DOM 執行 `header-init.js`：惡意名稱只出現在 `textContent`。
- 尚未在真實瀏覽器中操作驗證。
