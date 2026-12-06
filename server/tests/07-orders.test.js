const { setupDB, api, registerUser, createAdmin, auth, makeProduct } = require('./helpers');
const Product = require('../models/Product');
const Coupon = require('../models/Coupon');

setupDB();

const address = { fullName: 'Ankit', phone: '9876543210', address: '12 MG Road', city: 'Pune', pincode: '411001' };

describe('Feature 7: Checkout & orders', () => {
  describe('POST /api/orders (checkout)', () => {
    it('requires login', async () => {
      expect((await api().post('/api/orders').send({})).status).toBe(401);
    });

    it('computes prices on the server, ignoring any client-sent prices or totals', async () => {
      const { token } = await registerUser();
      const p = await makeProduct({ price: 1000, discount: 10, countInStock: 5 }); // final 900
      const res = await api()
        .post('/api/orders')
        .set(auth(token))
        .send({
          items: [{ product: p._id, quantity: 2, price: 1 }],
          shippingAddress: address,
          totalAmount: 1
        });
      expect(res.status).toBe(201);
      const o = res.body.order;
      expect(o.items[0]).toMatchObject({ name: 'Test Product', price: 900, quantity: 2 });
      expect(o).toMatchObject({ itemsTotal: 1800, shippingFee: 0, tax: 90, totalAmount: 1890, status: 'pending' });
      expect(o.orderNumber).toMatch(/^LS-/);
    });

    it('decrements stock and increments sold count', async () => {
      const { token } = await registerUser();
      const p = await makeProduct({ countInStock: 5 });
      await api().post('/api/orders').set(auth(token)).send({ items: [{ product: p._id, quantity: 3 }], shippingAddress: address });
      const after = await Product.findById(p._id);
      expect(after.countInStock).toBe(2);
      expect(after.sold).toBe(3);
    });

    it('rejects orders exceeding stock and leaves all stock untouched', async () => {
      const { token } = await registerUser();
      const a = await makeProduct({ name: 'A', countInStock: 5 });
      const b = await makeProduct({ name: 'B', countInStock: 1 });
      const res = await api()
        .post('/api/orders')
        .set(auth(token))
        .send({ items: [{ product: a._id, quantity: 2 }, { product: b._id, quantity: 2 }], shippingAddress: address });
      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/B/);
      expect((await Product.findById(a._id)).countInStock).toBe(5);
      expect((await Product.findById(b._id)).countInStock).toBe(1);
    });

    it('rejects empty carts, bad quantities, unknown products and missing address', async () => {
      const { token } = await registerUser();
      const p = await makeProduct();
      const post = (body) => api().post('/api/orders').set(auth(token)).send(body);
      expect((await post({ items: [], shippingAddress: address })).status).toBe(400);
      expect((await post({ items: [{ product: p._id, quantity: 0 }], shippingAddress: address })).status).toBe(400);
      expect((await post({ items: [{ product: p._id, quantity: 1.5 }], shippingAddress: address })).status).toBe(400);
      expect((await post({ items: [{ product: '64b000000000000000000000', quantity: 1 }], shippingAddress: address })).status).toBe(400);
      expect((await post({ items: [{ product: p._id, quantity: 1 }] })).status).toBe(400);
    });

    it('merges duplicate lines of the same product', async () => {
      const { token } = await registerUser();
      const p = await makeProduct({ countInStock: 3 });
      const res = await api()
        .post('/api/orders')
        .set(auth(token))
        .send({ items: [{ product: p._id, quantity: 2 }, { product: p._id, quantity: 2 }], shippingAddress: address });
      expect(res.status).toBe(400); // 4 > 3 in stock
    });

    it('applies a coupon and counts its usage', async () => {
      const { token } = await registerUser();
      await Coupon.create({ code: 'FLAT200', type: 'fixed', value: 200 });
      const p = await makeProduct({ price: 2000 });
      const res = await api()
        .post('/api/orders')
        .set(auth(token))
        .send({ items: [{ product: p._id, quantity: 1 }], shippingAddress: address, couponCode: 'flat200' });
      expect(res.status).toBe(201);
      expect(res.body.order).toMatchObject({ discount: 200, couponCode: 'FLAT200', tax: 90, totalAmount: 1890 });
      expect((await Coupon.findOne({ code: 'FLAT200' })).usedCount).toBe(1);
    });

    it('fails the order when the coupon is invalid', async () => {
      const { token } = await registerUser();
      const p = await makeProduct();
      const res = await api()
        .post('/api/orders')
        .set(auth(token))
        .send({ items: [{ product: p._id, quantity: 1 }], shippingAddress: address, couponCode: 'FAKE' });
      expect(res.status).toBe(404);
      expect((await Product.findById(p._id)).countInStock).toBe(10);
    });
  });

  describe('customer order history', () => {
    it('lists only my orders and lets me view my own order but not others', async () => {
      const me = await registerUser();
      const other = await registerUser();
      const p = await makeProduct();
      const mine = await api().post('/api/orders').set(auth(me.token)).send({ items: [{ product: p._id, quantity: 1 }], shippingAddress: address });
      await api().post('/api/orders').set(auth(other.token)).send({ items: [{ product: p._id, quantity: 1 }], shippingAddress: address });

      const list = await api().get('/api/orders/mine').set(auth(me.token));
      expect(list.status).toBe(200);
      expect(list.body.orders).toHaveLength(1);

      const id = mine.body.order._id;
      expect((await api().get(`/api/orders/${id}`).set(auth(me.token))).status).toBe(200);
      expect((await api().get(`/api/orders/${id}`).set(auth(other.token))).status).toBe(403);
    });

    it('lets me cancel a pending order, restoring stock; not once shipped', async () => {
      const me = await registerUser();
      const admin = await createAdmin();
      const p = await makeProduct({ countInStock: 5 });
      const o = await api().post('/api/orders').set(auth(me.token)).send({ items: [{ product: p._id, quantity: 2 }], shippingAddress: address });
      const id = o.body.order._id;

      const cancel = await api().put(`/api/orders/${id}/cancel`).set(auth(me.token));
      expect(cancel.status).toBe(200);
      expect(cancel.body.order.status).toBe('cancelled');
      const after = await Product.findById(p._id);
      expect(after.countInStock).toBe(5);
      expect(after.sold).toBe(0);

      expect((await api().put(`/api/orders/${id}/cancel`).set(auth(me.token))).status).toBe(400);

      const o2 = await api().post('/api/orders').set(auth(me.token)).send({ items: [{ product: p._id, quantity: 1 }], shippingAddress: address });
      await api().put(`/api/orders/${o2.body.order._id}/status`).set(auth(admin.token)).send({ status: 'shipped' });
      expect((await api().put(`/api/orders/${o2.body.order._id}/cancel`).set(auth(me.token))).status).toBe(400);
    });
  });

  describe('admin order management', () => {
    it('lists all orders with filters and updates status with history', async () => {
      const admin = await createAdmin();
      const me = await registerUser();
      const p = await makeProduct();
      const o = await api().post('/api/orders').set(auth(me.token)).send({ items: [{ product: p._id, quantity: 1 }], shippingAddress: address });

      expect((await api().get('/api/orders').set(auth(me.token))).status).toBe(403);
      const all = await api().get('/api/orders?status=pending').set(auth(admin.token));
      expect(all.body.total).toBe(1);
      expect(all.body.orders[0].user.email).toBeDefined();

      const upd = await api().put(`/api/orders/${o.body.order._id}/status`).set(auth(admin.token)).send({ status: 'delivered' });
      expect(upd.status).toBe(200);
      expect(upd.body.order.status).toBe('delivered');
      expect(upd.body.order.isPaid).toBe(true); // COD is collected on delivery
      expect(upd.body.order.statusHistory.map((h) => h.status)).toEqual(['pending', 'delivered']);

      const bad = await api().put(`/api/orders/${o.body.order._id}/status`).set(auth(admin.token)).send({ status: 'lost' });
      expect(bad.status).toBe(400);
    });

    it('restores stock when an admin cancels', async () => {
      const admin = await createAdmin();
      const me = await registerUser();
      const p = await makeProduct({ countInStock: 4 });
      const o = await api().post('/api/orders').set(auth(me.token)).send({ items: [{ product: p._id, quantity: 4 }], shippingAddress: address });
      await api().put(`/api/orders/${o.body.order._id}/status`).set(auth(admin.token)).send({ status: 'cancelled' });
      expect((await Product.findById(p._id)).countInStock).toBe(4);
      // cancelled is final
      const again = await api().put(`/api/orders/${o.body.order._id}/status`).set(auth(admin.token)).send({ status: 'processing' });
      expect(again.status).toBe(400);
    });

    it('searches orders by order number', async () => {
      const admin = await createAdmin();
      const me = await registerUser();
      const p = await makeProduct();
      const o = await api().post('/api/orders').set(auth(me.token)).send({ items: [{ product: p._id, quantity: 1 }], shippingAddress: address });
      const res = await api().get(`/api/orders?search=${o.body.order.orderNumber.slice(-4)}`).set(auth(admin.token));
      expect(res.body.total).toBe(1);
    });
  });
});
