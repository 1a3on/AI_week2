---
name: ecpay-test
description: 測試本專案（花漾生活）的綠界 ECPay AIO 金流。當使用者要求測試、驗證或除錯付款、結帳、CheckMacValue、ReturnURL、OrderResultURL、付款結果查詢時使用。
---

# ECPay 金流測試

API 規格問題請查 [`../ecpay/SKILL.md`](../ecpay/SKILL.md)，本文件只處理「怎麼測本專案」。

## 安全規則

- 只用測試環境。開始前確認 `.env` 的 `ECPAY_ENV=staging`，且 `ECPAY_MERCHANT_ID=3002607`（綠界公開測試特店）。任一不符就停下來詢問使用者。
- 只用下方的測試卡，不輸入任何真實卡號。
- 測試與開發共用 `database.sqlite`，測試會留下使用者、訂單並扣庫存。不要假設資料庫是乾淨的，也不要自行清除資料。

## 受測範圍

| 項目 | 位置 |
|------|------|
| 簽章、建立表單、查詢交易 | `src/services/ecpay.js` |
| 寫入已付款（比對金額） | `src/services/payment.js` |
| `POST /api/orders/:id/checkout`、`/payment/sync` | `src/routes/orderRoutes.js` |
| `POST /api/payments/notify`、`/result` | `src/routes/paymentRoutes.js` |

本專案只串 AIO（`ChoosePayment=ALL`、CMV-SHA256）。退款、發票、物流未實作，不在測試範圍。

依序執行下面三層。前一層失敗就先修，不要往下。

## 第 1 層：自動測試（不需網路）

```bash
npx vitest run tests/payment.test.js
```

涵蓋官方 CheckMacValue 測試向量、結帳參數、越權結帳、偽造通知、模擬／失敗／金額不符的通知、查詢結果、重複通知。向綠界的查詢以 stub 取代，因此通過不代表能連上綠界。

## 第 2 層：本機回呼模擬

綠界伺服器連不到 localhost，`ReturnURL` 在本機不會被呼叫，用腳本代替。

1. 先啟動伺服器（`npm run dev:server`），註冊、下單。
2. 在訂單頁按「前往綠界付款」一次，產生交易編號（不必付款）。
3. 取得最新的交易編號與金額：

```bash
node -e "console.log(require('better-sqlite3')('database.sqlite',{readonly:true}).prepare('SELECT * FROM payments ORDER BY rowid DESC LIMIT 1').get())"
```

4. 依下表順序送出通知，每次之後重新整理訂單頁確認狀態：

```bash
node skills/ecpay-test/scripts/send-notify.js <MerchantTradeNo> <金額> <情境>
```

| 情境 | 預期回應 | 訂單狀態 |
|------|----------|----------|
| `forged` | `400 0|CheckMacValue Error` | 待付款 |
| `simulated` | `200 1|OK` | 待付款 |
| `failed` | `200 1|OK` | 待付款 |
| `wrong-amount` | `200 1|OK` | 待付款 |
| `success` | `200 1|OK` | 已付款 |
| `success`（重送） | `200 1|OK` | 已付款 |

`success` 會不經付款就把訂單改成已付款。要接著做第 3 層，請另開新訂單。

## 第 3 層：瀏覽器實際付款（Playwright，需連外網）

1. 開啟 `http://localhost:3001/`，註冊或登入測試帳號（email 用 `@example.com`）。
2. 加入商品到購物車 → 「前往結帳」→ 填收件資料（假資料）並送出訂單。
3. 訂單詳情頁按「前往綠界付款」，確認網址是 `payment-stage.ecpay.com.tw`。不是就立刻停止。
4. 核對綠界頁面的金額等於訂單金額（不含運費，見下方已知限制）。
5. 選信用卡，填入：

| 欄位 | 值 |
|------|----|
| 卡號 | `4311-9522-2222-2222` |
| 有效期限 | 任意未來年月 |
| 安全碼 | `222` |
| 3D 驗證碼 | `1234` |

   持卡人姓名與手機也必填，用假資料（`TEST USER`、`0900000000`）。
6. 按「立即付款」→ 確認框按「確定」→ 到 `cc-stage.ecpay.com.tw` 按「取得OTP服務密碼」→ 輸入驗證碼 →「送出」。
7. 付款後應回到 `/orders/<id>?payment=return`，狀態為「已付款」。
8. 若仍是「待付款」，按「查詢付款結果」（呼叫 `QueryTradeInfo`）。

另外驗證取消流程（另開新訂單）：在 3D 驗證頁按「取消」，接受瀏覽器確認框（`browser_handle_dialog`）。應回到訂單頁、維持「待付款」，且按「前往綠界付款」能再次進入綠界。

綠界頁面的注意事項（2026-12-29 實測）：

- 卡號四格要逐字輸入（`browser_type` 加 `slowly: true`）。直接填入畫面上有值，仍會顯示「請輸入信用卡卡號」。
- 會跳出「測試付款環境」提示，可能在按「立即付款」後才出現。按「關閉」再按一次「立即付款」。
- 版面可能改變，每一步用 `browser_snapshot` 取得元素。

## 除錯

| 現象 | 檢查 |
|------|------|
| 結帳回 503「金流尚未設定」 | `.env` 缺 `ECPAY_*`，改完要重啟伺服器 |
| 綠界顯示 CheckMacValue 錯誤 (10200073) | HashKey／IV 與特店編號是否配對；參考 `../ecpay/guides/13-checkmacvalue.md` |
| `/payment/sync` 回 502 | 伺服器 log 的 `ECPay query failed`；確認能連外網 |
| 付款後沒回到本站 | `BASE_URL` 是否與實際開啟的網址和 port 一致 |

其他錯誤碼查 `../ecpay/guides/20-error-codes-reference.md`。

## 已知限制（不要回報為新 bug）

見 `docs/FEATURES.md`：運費未計入訂單金額；ATM／超商繳費代碼本站不保存；同一訂單可重複建立付款。

## 回報格式

逐層列出通過／失敗／未執行。失敗附上實際回應或畫面訊息；沒跑的層要明說原因。
