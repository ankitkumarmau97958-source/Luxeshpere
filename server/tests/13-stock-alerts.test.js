const { setupDB, api, registerUser, createAdmin, auth, makeProduct } = require('./helpers');
const mailer = require('../utils/mailer');
const StockAlert = require('../models/StockAlert');

setupDB();

const address = { fullName: 'Ankit', phone: '9876543210', address: '12 MG Road', city: 'Pune', pincode: '411001' };
beforeEach(() => mailer.outbox.splice(0));

describe('Feature 13: Back-in-stock alerts', () => {
  it('subscribes a signed-in shopper to an out-of-stock product (once)', async () => {
    const p = await makeProduct({ countInStock: 0 });
    expect((await api().post(`/api/products/${p._id}/notify-me`)).status).toBe(401);
    const { token } = await registerUser();
    const res = await api().post(`/api/products/${p._id}/notify-me`).set(auth(token));
    expect(res.status).toBe(201);
    expect(res.body.subscribed).toBe(true);
    expect((await api().post(`/api/products/${p._id}/notify-me`).set(auth(token))).status).toBe(200);
    expect(await StockAlert.countDocuments()).toBe(1);
    expect((await api().get(`/api/products/${p._id}/notify-me`).set(auth(token))).body.subscribed).toBe(true);
  });

  it('refuses alerts for products that are in stock or do not exist', async () => {
    const { token } = await registerUser();
    const p = await makeProduct({ countInStock: 3 });
    expect((await api().post(`/api/products/${p._id}/notify-me`).set(auth(token))).status).toBe(400);
    expect((await api().post('/api/products/000000000000000000000000/notify-me').set(auth(token))).status).toBe(404);
  });

  it('can unsubscribe', async () => {
    const p = await makeProduct({ countInStock: 0 });
    const { token } = await registerUser();
    await api().post(`/api/products/${p._id}/notify-me`).set(auth(token));
    const res = await api().delete(`/api/products/${p._id}/notify-me`).set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.subscribed).toBe(false);
    expect(await StockAlert.countDocuments()).toBe(0);
  });

  it('emails every subscriber when the admin restocks, then clears the alerts', async () => {
    const p = await makeProduct({ name: 'Rare Watch', countInStock: 0 });
    const a = await registerUser({ email: 'a@test.com' });
    const b = await registerUser({ email: 'b@test.com' });
    await api().post(`/api/products/${p._id}/notify-me`).set(auth(a.token));
    await api().post(`/api/products/${p._id}/notify-me`).set(auth(b.token));
    const admin = await createAdmin();

    await api().put(`/api/products/${p._id}`).set(auth(admin.token)).send({ name: 'Rare Watch' }); // still 0
    expect(mailer.outbox).toHaveLength(0);

    const res = await api().put(`/api/products/${p._id}`).set(auth(admin.token)).send({ countInStock: 4 });
    expect(res.status).toBe(200);
    expect(mailer.outbox.map((m) => m.to).sort()).toEqual(['a@test.com', 'b@test.com']);
    expect(mailer.outbox[0].subject).toMatch(/Rare Watch.*back in stock/i);
    expect(mailer.outbox[0].html).toContain(`/product/${p.slug}`);
    expect(await StockAlert.countDocuments()).toBe(0);
  });

  it('also notifies when a cancelled order puts the last units back', async () => {
    const p = await makeProduct({ name: 'Last One', countInStock: 1 });
    const buyer = await registerUser();
    const waiter = await registerUser({ email: 'waiter@test.com' });
    const order = (await api().post('/api/orders').set(auth(buyer.token)).send({ items: [{ product: p._id, quantity: 1 }], shippingAddress: address })).body.order;
    await api().post(`/api/products/${p._id}/notify-me`).set(auth(waiter.token));
    await api().put(`/api/orders/${order._id}/cancel`).set(auth(buyer.token));
    expect(mailer.outbox.map((m) => m.to)).toEqual(['waiter@test.com']);
  });
});
