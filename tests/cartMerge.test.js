const { app, request, getAdminToken, registerUser } = require('./setup');
const db = require('../src/database');

describe('Guest cart merge', () => {
  let adminToken;
  const productIds = [];

  async function createProduct(stock) {
    const res = await request(app)
      .post('/api/admin/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: '合併測試商品', price: 100, stock });
    productIds.push(res.body.data.id);
    return res.body.data.id;
  }

  const newSession = () => `merge-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const newEmail = () => `${newSession()}@example.com`;

  async function addToCart(headers, productId, quantity) {
    const res = await request(app).post('/api/cart').set(headers).send({ productId, quantity });
    expect(res.status).toBe(200);
  }

  // 回傳 { productId: quantity }
  async function cartOf(headers) {
    const res = await request(app).get('/api/cart').set(headers);
    return Object.fromEntries(res.body.data.items.map((i) => [i.product_id, i.quantity]));
  }

  async function login(email, sessionId, password = 'password123') {
    return request(app).post('/api/auth/login').set('X-Session-Id', sessionId).send({ email, password });
  }

  beforeAll(async () => {
    adminToken = await getAdminToken();
  });

  // 清掉自建商品，避免影響其他使用 products[0] 的測試
  afterAll(() => {
    for (const id of productIds) {
      db.prepare('DELETE FROM cart_items WHERE product_id = ?').run(id);
      db.prepare('DELETE FROM products WHERE id = ?').run(id);
    }
  });

  it('should move guest items to the account on register', async () => {
    const productId = await createProduct(10);
    const sessionId = newSession();
    await addToCart({ 'X-Session-Id': sessionId }, productId, 2);

    const res = await request(app)
      .post('/api/auth/register')
      .set('X-Session-Id', sessionId)
      .send({ email: newEmail(), password: 'password123', name: '合併' });

    expect(res.status).toBe(201);
    expect(await cartOf({ Authorization: `Bearer ${res.body.data.token}` })).toEqual({ [productId]: 2 });
    expect(await cartOf({ 'X-Session-Id': sessionId })).toEqual({});
  });

  it('should sum quantities on login and cap at stock', async () => {
    const summed = await createProduct(10);
    const capped = await createProduct(5);
    const guestOnly = await createProduct(10);
    const email = newEmail();
    const { token } = await registerUser({ email });
    const auth = { Authorization: `Bearer ${token}` };
    await addToCart(auth, summed, 2);
    await addToCart(auth, capped, 4);

    const sessionId = newSession();
    const guest = { 'X-Session-Id': sessionId };
    await addToCart(guest, summed, 3);
    await addToCart(guest, capped, 4);
    await addToCart(guest, guestOnly, 1);

    expect((await login(email, sessionId)).status).toBe(200);
    expect(await cartOf(auth)).toEqual({ [summed]: 5, [capped]: 5, [guestOnly]: 1 });
    expect(await cartOf(guest)).toEqual({});
  });

  it('should not reduce the account quantity when stock has dropped', async () => {
    const productId = await createProduct(10);
    const email = newEmail();
    const { token } = await registerUser({ email });
    const auth = { Authorization: `Bearer ${token}` };
    await addToCart(auth, productId, 4);
    const sessionId = newSession();
    await addToCart({ 'X-Session-Id': sessionId }, productId, 1);
    db.prepare('UPDATE products SET stock = 0 WHERE id = ?').run(productId);

    expect((await login(email, sessionId)).status).toBe(200);
    expect(await cartOf(auth)).toEqual({ [productId]: 4 });
  });

  it('should keep the guest cart when login fails', async () => {
    const productId = await createProduct(10);
    const email = newEmail();
    await registerUser({ email });
    const sessionId = newSession();
    await addToCart({ 'X-Session-Id': sessionId }, productId, 1);

    expect((await login(email, sessionId, 'wrong-password')).status).toBe(401);
    expect(await cartOf({ 'X-Session-Id': sessionId })).toEqual({ [productId]: 1 });
  });
});
