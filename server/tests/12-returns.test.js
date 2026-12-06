const { setupDB, api, registerUser, createAdmin, auth, makeProduct } = require('./helpers');
const Product = require('../models/Product');
const Order = require('../models/Order');

setupDB();

const address = { fullName: 'Ankit', phone: '9876543210', address: '12 MG Road', city: 'Pune', pincode: '411001' };

const deliveredOrder = async () => {
  const admin = await createAdmin();
  const customer = await registerUser();
  const product = await makeProduct({ price: 2000, countInStock: 5 });
  const order = (await api().post('/api/orders').set(auth(customer.token)).send({ items: [{ product: product._id, quantity: 2 }], shippingAddress: address })).body.order;
  await api().put(`/api/orders/${order._id}/status`).set(auth(admin.token)).send({ status: 'delivered' });
  return { admin, customer, product, order };
};

describe('Feature 12: Returns', () => {
  it('lets the customer request a return for a delivered order with a reason', async () => {
    const { customer, order } = await deliveredOrder();
    const res = await api().post(`/api/orders/${order._id}/return`).set(auth(customer.token)).send({ reason: 'The size does not fit me.' });
    expect(res.status).toBe(200);
    expect(res.body.order.returnRequest).toMatchObject({ status: 'requested', reason: 'The size does not fit me.' });
    expect(res.body.order.returnRequest.requestedAt).toBeTruthy();
  });

  it('refuses returns that are not delivered, too late, without a reason, repeated or not yours', async () => {
    const { customer, order } = await deliveredOrder();
    const stranger = await registerUser();
    expect((await api().post(`/api/orders/${order._id}/return`).set(auth(stranger.token)).send({ reason: 'Not mine at all' })).status).toBe(404);
    expect((await api().post(`/api/orders/${order._id}/return`).set(auth(customer.token)).send({ reason: 'bad' })).status).toBe(400);

    // Not delivered yet
    const p = await makeProduct();
    const pending = (await api().post('/api/orders').set(auth(customer.token)).send({ items: [{ product: p._id, quantity: 1 }], shippingAddress: address })).body.order;
    const r1 = await api().post(`/api/orders/${pending._id}/return`).set(auth(customer.token)).send({ reason: 'Changed my mind' });
    expect(r1.status).toBe(400);
    expect(r1.body.message).toMatch(/delivered/i);

    // Asked twice
    expect((await api().post(`/api/orders/${order._id}/return`).set(auth(customer.token)).send({ reason: 'Damaged on arrival' })).status).toBe(200);
    const twice = await api().post(`/api/orders/${order._id}/return`).set(auth(customer.token)).send({ reason: 'Damaged on arrival' });
    expect(twice.status).toBe(400);
    expect(twice.body.message).toMatch(/already/i);
  });

  it('closes the return window 7 days after delivery', async () => {
    const { customer, order } = await deliveredOrder();
    await Order.updateOne({ _id: order._id }, { deliveredAt: new Date(Date.now() - 8 * 86400000) });
    const res = await api().post(`/api/orders/${order._id}/return`).set(auth(customer.token)).send({ reason: 'Stopped working' });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/7 days/i);
  });

  it('admin approves: order becomes returned, stock goes back, refund recorded', async () => {
    const { admin, customer, product, order } = await deliveredOrder();
    await api().post(`/api/orders/${order._id}/return`).set(auth(customer.token)).send({ reason: 'Wrong colour delivered' });
    expect((await Product.findById(product._id)).countInStock).toBe(3);

    expect((await api().put(`/api/orders/${order._id}/return`).set(auth(customer.token)).send({ action: 'approve' })).status).toBe(403);
    expect((await api().put(`/api/orders/${order._id}/return`).set(auth(admin.token)).send({ action: 'maybe' })).status).toBe(400);

    const res = await api().put(`/api/orders/${order._id}/return`).set(auth(admin.token)).send({ action: 'approve', note: 'Pickup on Monday' });
    expect(res.status).toBe(200);
    expect(res.body.order.status).toBe('returned');
    expect(res.body.order.returnRequest).toMatchObject({ status: 'approved', note: 'Pickup on Monday', refundAmount: order.totalAmount });
    expect(res.body.order.statusHistory.map((h) => h.status)).toContain('returned');
    const p = await Product.findById(product._id);
    expect(p.countInStock).toBe(5);
    expect(p.sold).toBe(0);

    // Already decided
    expect((await api().put(`/api/orders/${order._id}/return`).set(auth(admin.token)).send({ action: 'reject' })).status).toBe(400);
  });

  it('admin rejects: order stays delivered with the reason shown; returned orders leave revenue', async () => {
    const { admin, customer, order } = await deliveredOrder();
    await api().post(`/api/orders/${order._id}/return`).set(auth(customer.token)).send({ reason: 'Not as described' });
    const res = await api().put(`/api/orders/${order._id}/return`).set(auth(admin.token)).send({ action: 'reject', note: 'Item was used' });
    expect(res.status).toBe(200);
    expect(res.body.order.status).toBe('delivered');
    expect(res.body.order.returnRequest).toMatchObject({ status: 'rejected', note: 'Item was used' });

    const before = (await api().get('/api/admin/stats').set(auth(admin.token))).body.totals.revenue;
    const second = await deliveredOrder();
    await api().post(`/api/orders/${second.order._id}/return`).set(auth(second.customer.token)).send({ reason: 'Broken screen' });
    await api().put(`/api/orders/${second.order._id}/return`).set(auth(admin.token)).send({ action: 'approve' });
    const after = (await api().get('/api/admin/stats').set(auth(admin.token))).body.totals.revenue;
    expect(after).toBe(before);
  });

  it('admin can list pending return requests; status endpoint cannot fake a return', async () => {
    const { admin, customer, order } = await deliveredOrder();
    await api().post(`/api/orders/${order._id}/return`).set(auth(customer.token)).send({ reason: 'Ordered by mistake' });
    const list = await api().get('/api/orders?returnStatus=requested').set(auth(admin.token));
    expect(list.status).toBe(200);
    expect(list.body.orders.map((o) => o._id)).toEqual([order._id]);

    const p = await makeProduct();
    const o2 = (await api().post('/api/orders').set(auth(customer.token)).send({ items: [{ product: p._id, quantity: 1 }], shippingAddress: address })).body.order;
    expect((await api().put(`/api/orders/${o2._id}/status`).set(auth(admin.token)).send({ status: 'returned' })).status).toBe(400);
  });
});
