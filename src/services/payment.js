const db = require('../database');

/** 依 MerchantTradeNo 將訂單標記為已付款；金額不符則不處理。重複呼叫結果相同 */
function markPaid(merchantTradeNo, amount) {
  const payment = db.prepare('SELECT * FROM payments WHERE merchant_trade_no = ?').get(merchantTradeNo);
  if (!payment || Number(amount) !== payment.amount) return null;

  db.prepare("UPDATE orders SET status = 'paid' WHERE id = ? AND status != 'paid'").run(payment.order_id);
  return payment.order_id;
}

module.exports = { markPaid };
