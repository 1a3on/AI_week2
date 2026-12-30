// 綠界 AIO 全方位金流（CMV-SHA256）
// 規格來源：https://developers.ecpay.com.tw/2862.md、2878.md、2890.md、2902.md（2026-12-27 讀取）
const crypto = require('crypto');

function getConfig() {
  const {
    ECPAY_MERCHANT_ID: merchantId,
    ECPAY_HASH_KEY: hashKey,
    ECPAY_HASH_IV: hashIv,
    ECPAY_ENV: env
  } = process.env;

  if (!merchantId || !hashKey || !hashIv) {
    const err = new Error('金流尚未設定');
    err.status = 503;
    err.isOperational = true;
    throw err;
  }

  const host = env === 'production'
    ? 'https://payment.ecpay.com.tw'
    : 'https://payment-stage.ecpay.com.tw';

  return {
    merchantId,
    hashKey,
    hashIv,
    checkoutUrl: `${host}/Cashier/AioCheckOut/V5`,
    queryUrl: `${host}/Cashier/QueryTradeInfo/V5`
  };
}

function ecpayUrlEncode(source) {
  return encodeURIComponent(source)
    .replace(/%20/g, '+')
    .replace(/~/g, '%7e')
    .replace(/'/g, '%27')
    .toLowerCase()
    .replace(/%2d/g, '-')
    .replace(/%5f/g, '_')
    .replace(/%2e/g, '.')
    .replace(/%21/g, '!')
    .replace(/%2a/g, '*')
    .replace(/%28/g, '(')
    .replace(/%29/g, ')');
}

function generateCheckMacValue(params, hashKey, hashIv) {
  const query = Object.keys(params)
    .filter((key) => key !== 'CheckMacValue')
    .sort((a, b) => {
      const x = a.toLowerCase();
      const y = b.toLowerCase();
      if (x === y) return 0;
      return x < y ? -1 : 1;
    })
    .map((key) => `${key}=${params[key]}`)
    .join('&');
  const encoded = ecpayUrlEncode(`HashKey=${hashKey}&${query}&HashIV=${hashIv}`);
  return crypto.createHash('sha256').update(encoded, 'utf8').digest('hex').toUpperCase();
}

/** 驗證綠界回傳資料的簽章與特店編號 */
function isFromEcpay(params) {
  const { merchantId, hashKey, hashIv } = getConfig();
  const received = Buffer.from(String(params.CheckMacValue || ''));
  const expected = Buffer.from(generateCheckMacValue(params, hashKey, hashIv));
  return received.length === expected.length &&
    crypto.timingSafeEqual(received, expected) &&
    params.MerchantID === merchantId;
}

/** 台灣時間 yyyy/MM/dd HH:mm:ss */
function formatTradeDate(date) {
  return new Date(date.getTime() + 8 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 19)
    .replace('T', ' ')
    .replace(/-/g, '/');
}

/** 永久唯一、英數字、最長 20 字元 */
function generateMerchantTradeNo() {
  return `FL${Date.now().toString(36)}${crypto.randomBytes(5).toString('hex')}`.slice(0, 20).toUpperCase();
}

/** 品項以 # 分隔；移除綠界不接受的符號，並以字元為單位截斷至 400 */
function buildItemName(items) {
  const joined = items
    .map((item) => {
      const name = item.product_name.replace(/[\x00-\x1F#<>&%;|`"'\\]/g, ' ').trim();
      return `${name} x ${item.quantity}`;
    })
    .join('#');
  return Array.from(joined).slice(0, 400).join('');
}

function buildCheckout({ merchantTradeNo, order, items, baseUrl }) {
  const { merchantId, hashKey, hashIv, checkoutUrl } = getConfig();
  const params = {
    MerchantID: merchantId,
    MerchantTradeNo: merchantTradeNo,
    MerchantTradeDate: formatTradeDate(new Date()),
    PaymentType: 'aio',
    TotalAmount: String(order.total_amount),
    TradeDesc: '花漾生活訂單',
    ItemName: buildItemName(items),
    ReturnURL: `${baseUrl}/api/payments/notify`,
    OrderResultURL: `${baseUrl}/api/payments/result`,
    ClientBackURL: `${baseUrl}/orders/${order.id}?payment=return`,
    ChoosePayment: 'ALL',
    EncryptType: '1'
  };
  params.CheckMacValue = generateCheckMacValue(params, hashKey, hashIv);
  return { action: checkoutUrl, params };
}

/** 向綠界查詢單筆交易，回傳已驗章的欄位 */
async function queryTradeInfo(merchantTradeNo) {
  const { merchantId, hashKey, hashIv, queryUrl } = getConfig();
  const params = {
    MerchantID: merchantId,
    MerchantTradeNo: merchantTradeNo,
    TimeStamp: String(Math.floor(Date.now() / 1000))
  };
  params.CheckMacValue = generateCheckMacValue(params, hashKey, hashIv);

  const res = await fetch(queryUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params).toString(),
    signal: AbortSignal.timeout(10000)
  });
  if (!res.ok) throw new Error(`ECPay query HTTP ${res.status}`);

  const data = Object.fromEntries(new URLSearchParams(await res.text()));
  if (!isFromEcpay(data) || data.MerchantTradeNo !== merchantTradeNo) {
    throw new Error('ECPay query response verification failed');
  }
  return data;
}

module.exports = {
  ecpayUrlEncode,
  generateCheckMacValue,
  isFromEcpay,
  formatTradeDate,
  generateMerchantTradeNo,
  buildItemName,
  buildCheckout,
  queryTradeInfo
};
