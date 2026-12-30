const { app, request, getAdminToken, registerUser } = require('./setup');

describe('Admin Products API', () => {
  let adminToken;
  let createdProductId;

  beforeAll(async () => {
    adminToken = await getAdminToken();
  });

  it('should get admin product list', async () => {
    const res = await request(app)
      .get('/api/admin/products')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('data');
    expect(res.body).toHaveProperty('error', null);
    expect(res.body).toHaveProperty('message');
    expect(res.body.data).toHaveProperty('products');
    expect(res.body.data).toHaveProperty('pagination');
    expect(Array.isArray(res.body.data.products)).toBe(true);
  });

  it('should create a new product', async () => {
    const res = await request(app)
      .post('/api/admin/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: '測試花卉商品',
        description: '這是一個測試商品',
        price: 500,
        stock: 100,
        image_url: 'https://images.unsplash.com/photo-test',
      });

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('data');
    expect(res.body).toHaveProperty('error', null);
    expect(res.body.data).toHaveProperty('id');
    expect(res.body.data).toHaveProperty('name', '測試花卉商品');
    expect(res.body.data).toHaveProperty('price', 500);
    expect(res.body.data).toHaveProperty('stock', 100);

    createdProductId = res.body.data.id;
  });

  it('should update a product', async () => {
    const res = await request(app)
      .put(`/api/admin/products/${createdProductId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: '更新後的花卉商品', price: 600 });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('data');
    expect(res.body).toHaveProperty('error', null);
    expect(res.body.data).toHaveProperty('name', '更新後的花卉商品');
    expect(res.body.data).toHaveProperty('price', 600);
  });

  it('should delete a product', async () => {
    const res = await request(app)
      .delete(`/api/admin/products/${createdProductId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('error', null);

    // Verify product is gone
    const getRes = await request(app).get(`/api/products/${createdProductId}`);
    expect(getRes.status).toBe(404);
  });

  it('should delete a product that is in guest and member carts', async () => {
    const created = await request(app)
      .post('/api/admin/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: '購物車中的商品', price: 100, stock: 5 });
    const productId = created.body.data.id;

    const { token } = await registerUser();
    const member = { Authorization: `Bearer ${token}` };
    const guest = { 'X-Session-Id': `del-${Date.now()}-${Math.random().toString(36).slice(2)}` };
    for (const headers of [member, guest]) {
      const added = await request(app).post('/api/cart').set(headers).send({ productId, quantity: 1 });
      expect(added.status).toBe(200);
    }

    const res = await request(app)
      .delete(`/api/admin/products/${productId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ data: null, error: null });
    for (const headers of [member, guest]) {
      const cart = await request(app).get('/api/cart').set(headers);
      expect(cart.body.data.items).toEqual([]);
    }
  });

  it('should return 409 and keep carts when the product is in a pending order', async () => {
    const created = await request(app)
      .post('/api/admin/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: '有未完成訂單的商品', price: 100, stock: 5 });
    const productId = created.body.data.id;

    const { token } = await registerUser();
    const member = { Authorization: `Bearer ${token}` };
    await request(app).post('/api/cart').set(member).send({ productId, quantity: 1 });
    const order = await request(app)
      .post('/api/orders')
      .set(member)
      .send({ recipientName: '測試', recipientEmail: 'a@example.com', recipientAddress: '台北市' });
    expect(order.status).toBe(201);
    await request(app).post('/api/cart').set(member).send({ productId, quantity: 1 });

    const res = await request(app)
      .delete(`/api/admin/products/${productId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ data: null, error: 'CONFLICT' });
    const cart = await request(app).get('/api/cart').set(member);
    expect(cart.body.data.items).toHaveLength(1);
  });

  it('should deny access to regular user', async () => {
    const { token } = await registerUser();
    const res = await request(app)
      .get('/api/admin/products')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
    expect(res.body).toHaveProperty('error');
    expect(res.body.error).not.toBeNull();
  });

  it('should deny access without token', async () => {
    const res = await request(app).get('/api/admin/products');

    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('error');
    expect(res.body.error).not.toBeNull();
  });
});
