const express = require('express');
const db = require('../database');
const ecpay = require('../services/ecpay');
const { markPaid } = require('../services/payment');

// 這兩個端點由綠界（伺服器或消費者瀏覽器）呼叫，沒有 JWT，以 CheckMacValue 驗證來源
const router = express.Router();

/** 只有真實付款成功才更新訂單；SimulatePaid=1 是後台模擬付款，不可出貨 */
function applyResult(body) {
  if (body.RtnCode !== '1' || body.SimulatePaid === '1') return;
  markPaid(body.MerchantTradeNo, body.TradeAmt);
}

/**
 * @openapi
 * /api/payments/notify:
 *   post:
 *     summary: 綠界付款結果通知（ReturnURL，Server 對 Server）
 *     tags: [Payments]
 *     requestBody:
 *       required: true
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             type: object
 *     responses:
 *       200:
 *         description: 回傳純文字 1|OK
 *       400:
 *         description: CheckMacValue 驗證失敗
 */
router.post('/notify', (req, res) => {
  if (!ecpay.isFromEcpay(req.body)) {
    return res.status(400).type('text/plain').send('0|CheckMacValue Error');
  }
  applyResult(req.body);
  res.type('text/plain').send('1|OK');
});

/**
 * @openapi
 * /api/payments/result:
 *   post:
 *     summary: 綠界付款完成後導回（OrderResultURL，消費者瀏覽器）
 *     tags: [Payments]
 *     requestBody:
 *       required: true
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             type: object
 *     responses:
 *       303:
 *         description: 導向訂單詳情頁
 */
router.post('/result', (req, res) => {
  if (!ecpay.isFromEcpay(req.body)) {
    return res.redirect(303, '/orders');
  }
  applyResult(req.body);

  const payment = db.prepare('SELECT order_id FROM payments WHERE merchant_trade_no = ?')
    .get(req.body.MerchantTradeNo);
  if (!payment) return res.redirect(303, '/orders');

  res.redirect(303, `/orders/${payment.order_id}?payment=return`);
});

module.exports = router;
