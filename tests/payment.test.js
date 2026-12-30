const { app, request, getAdminToken, registerUser } = require('./setup');
const ecpay = require('../src/services/ecpay');

// 綠界公開測試帳號
process.env.ECPAY_MERCHANT_ID = '3002607';
process.env.ECPAY_HASH_KEY = 'pwFHCqoQZGmho4w6';
process.env.ECPAY_HASH_IV = 'EkRm7iFT261dpevs';
process.env.ECPAY_ENV = 'staging';

const sign = (params) => ({
  ...params,
  CheckMacValue: ecpay.generateCheckMacValue(params, process.env.ECPAY_HASH_KEY, process.env.ECPAY_HASH_IV)
});

describe('ECPay payment', () => {
  let token;
  let adminToken;
  let productId;
  let orderId;
  let checkout;

  const auth = (req) => req.set('Authorization', `Bearer ${token}`);
  const status = async () => (await auth(request(app).get(`/api/orders/${orderId}`))).body.data.status;
  const notify = (body) => request(app).post('/api/payments/notify').type('form').send(body);
  const result = (overrides = {}) => sign({
    MerchantID: '3002607',
    MerchantTradeNo: checkout.params.MerchantTradeNo,
    TradeAmt: checkout.params.TotalAmount,
    RtnCode: '1',
    SimulatePaid: '0',
    ...overrides
  });

  beforeAll(async () => {
    ({ token } = await registerUser());
    // 自建商品，避免扣到其他測試共用商品的庫存
    adminToken = await getAdminToken();
    const product = await request(app)
      .post('/api/admin/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: '金流測試商品', price: 600, stock: 5 });
    productId = product.body.data.id;
    await auth(request(app).post('/api/cart')).send({ productId, quantity: 1 });
    const order = await auth(request(app).post('/api/orders'))
      .send({ recipientName: '測試', recipientEmail: 'a@example.com', recipientAddress: '台北市' });
    orderId = order.body.data.id;
  });

  afterEach(() => vi.unstubAllGlobals());

  afterAll(async () => {
    await request(app)
      .delete(`/api/admin/products/${productId}`)
      .set('Authorization', `Bearer ${adminToken}`);
  });

  it('matches the official CheckMacValue test vectors', () => {
    const { vectors } = require('../skills/ecpay/test-vectors/checkmacvalue.json');
    const sha256 = vectors.filter((x) => x.method === 'SHA256' && x.hashKey === process.env.ECPAY_HASH_KEY);
    expect(sha256.length).toBeGreaterThan(0);
    for (const v of sha256) {
      expect(ecpay.generateCheckMacValue(v.params, v.hashKey, v.hashIV)).toBe(v.expected);
    }
  });

  it('should build signed checkout params', async () => {
    const res = await auth(request(app).post(`/api/orders/${orderId}/checkout`));
    expect(res.status).toBe(200);
    checkout = res.body.data;
    expect(checkout.action).toContain('payment-stage.ecpay.com.tw');
    expect(checkout.params.MerchantTradeNo).toMatch(/^[A-Z0-9]{1,20}$/);
    expect(ecpay.isFromEcpay(checkout.params)).toBe(true);
  });

  it('should not allow checkout of another user order', async () => {
    const other = await registerUser();
    const res = await request(app)
      .post(`/api/orders/${orderId}/checkout`)
      .set('Authorization', `Bearer ${other.token}`);
    expect(res.status).toBe(404);
  });

  it('should reject a forged notification', async () => {
    const res = await notify({ ...result(), CheckMacValue: 'BAD' });
    expect(res.status).toBe(400);
    expect(await status()).toBe('pending');
  });

  it('should ignore simulated, failed and wrong-amount notifications', async () => {
    for (const overrides of [{ SimulatePaid: '1' }, { RtnCode: '10100248' }, { TradeAmt: '1' }]) {
      const res = await notify(result(overrides));
      expect(res.text).toBe('1|OK');
    }
    expect(await status()).toBe('pending');
  });

  it('should stay pending when ECPay says unpaid, and 502 on bad response', async () => {
    vi.stubGlobal('fetch', async () => new Response(new URLSearchParams(result({ TradeStatus: '0' })).toString()));
    let res = await auth(request(app).post(`/api/orders/${orderId}/payment/sync`));
    expect(res.body.data.status).toBe('pending');

    vi.stubGlobal('fetch', async () => new Response('TradeStatus=1&CheckMacValue=BAD'));
    res = await auth(request(app).post(`/api/orders/${orderId}/payment/sync`));
    expect(res.status).toBe(502);
    expect(await status()).toBe('pending');
  });

  it('should mark paid from query result', async () => {
    vi.stubGlobal('fetch', async () => new Response(new URLSearchParams(result({ TradeStatus: '1' })).toString()));
    const res = await auth(request(app).post(`/api/orders/${orderId}/payment/sync`));
    expect(res.body.data.status).toBe('paid');
  });

  it('should handle repeated notification and redirect the browser', async () => {
    expect((await notify(result())).text).toBe('1|OK');
    const res = await request(app).post('/api/payments/result').type('form').send(result());
    expect(res.status).toBe(303);
    expect(res.headers.location).toBe(`/orders/${orderId}?payment=return`);
    expect((await auth(request(app).post(`/api/orders/${orderId}/checkout`))).status).toBe(400);
  });
});
