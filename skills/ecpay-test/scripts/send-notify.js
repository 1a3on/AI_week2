#!/usr/bin/env node
// 模擬綠界的付款結果通知（ReturnURL），只供本機測試。
// 用法：node skills/ecpay-test/scripts/send-notify.js <MerchantTradeNo> <金額> [情境]
// 情境：success（預設）| forged | simulated | failed | wrong-amount
const path = require('path');
const root = path.resolve(__dirname, '../../..');
require(path.join(root, 'node_modules/dotenv')).config({ path: path.join(root, '.env') });
const ecpay = require(path.join(root, 'src/services/ecpay'));

const [tradeNo, amount, scenario = 'success'] = process.argv.slice(2);
const overrides = {
  success: {},
  forged: {},
  simulated: { SimulatePaid: '1' },
  failed: { RtnCode: '10100248' },
  'wrong-amount': { TradeAmt: String(Number(amount) + 1) }
};

function fail(message) {
  console.error(message);
  process.exit(1);
}

if (!tradeNo || !amount || !Object.hasOwn(overrides, scenario)) {
  fail(`用法：send-notify.js <MerchantTradeNo> <金額> [${Object.keys(overrides).join('|')}]`);
}

const base = process.env.TEST_BASE_URL || `http://localhost:${process.env.PORT || 3001}`;
if (process.env.ECPAY_ENV === 'production') fail('ECPAY_ENV=production，拒絕執行');
if (!['localhost', '127.0.0.1'].includes(new URL(base).hostname)) fail('只能送往本機');

const params = {
  MerchantID: process.env.ECPAY_MERCHANT_ID,
  MerchantTradeNo: tradeNo,
  TradeAmt: amount,
  RtnCode: '1',
  SimulatePaid: '0',
  ...overrides[scenario]
};
params.CheckMacValue = scenario === 'forged'
  ? 'BAD'
  : ecpay.generateCheckMacValue(params, process.env.ECPAY_HASH_KEY, process.env.ECPAY_HASH_IV);

fetch(`${base}/api/payments/notify`, { method: 'POST', body: new URLSearchParams(params) })
  .then(async (res) => console.log(res.status, await res.text()))
  .catch((err) => fail(`無法連到 ${base}：${err.message}`));
