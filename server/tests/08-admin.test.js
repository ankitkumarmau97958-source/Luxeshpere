const { setupDB, api, registerUser, createAdmin, auth, makeProduct } = require('./helpers');

setupDB();

const address = { fullName: 'Ankit', phone: '9876543210', address: '12 MG Road', city: 'Pune', pincode: '411001' };

describe('Feature 8: Admin dashboard stats', () => {
  it('is admin only', async () => {
    const u = await registerUser();
    expect((await api().get('/api/admin/stats').set(auth(u.token))).status).toBe(403);
  });

  it('reports totals, revenue (excluding cancelled), status breakdown, low stock, top sellers and monthly sales', async () => {
    const admin = await createAdmin();
    const buyer = await registerUser();
    const p1 = await makeProduct({ name: 'Hot Item', price: 1000, countInStock: 20 });
    await makeProduct({ name: 'Nearly Gone', price: 100, countInStock: 2 });

    const order = (qty) =>
      api().post('/api/orders').set(auth(buyer.token)).send({ items: [{ product: p1._id, quantity: qty }], shippingAddress: address });
    await order(2); // 2000 + 100 tax = 2100
    const c = await order(1);
    await api().put(`/api/orders/${c.body.order._id}/status`).set(auth(admin.token)).send({ status: 'cancelled' });

    const res = await api().get('/api/admin/stats').set(auth(admin.token));
    expect(res.status).toBe(200);
    const s = res.body;
    expect(s.totals).toMatchObject({ products: 2, users: 2, orders: 2, revenue: 2100 });
    expect(s.ordersByStatus).toMatchObject({ pending: 1, cancelled: 1 });
    expect(s.lowStock.map((p) => p.name)).toEqual(['Nearly Gone']);
    expect(s.topProducts[0]).toMatchObject({ name: 'Hot Item', sold: 2 });
    expect(Array.isArray(s.salesByMonth)).toBe(true);
    expect(s.salesByMonth).toHaveLength(6);
    expect(s.salesByMonth[5].revenue).toBe(2100);
    expect(s.recentOrders).toHaveLength(2);
  });
});

describe('Feature 9: Admin user management', () => {
  it('lists and searches users (admin only)', async () => {
    const admin = await createAdmin();
    await registerUser({ name: 'Priya Sharma' });
    const u = await registerUser({ name: 'Rahul' });
    expect((await api().get('/api/users').set(auth(u.token))).status).toBe(403);
    const res = await api().get('/api/users?search=priya').set(auth(admin.token));
    expect(res.body.total).toBe(1);
    expect(res.body.users[0].password).toBeUndefined();
  });

  it('changes role and disables accounts', async () => {
    const admin = await createAdmin();
    const u = await registerUser();
    const res = await api().put(`/api/users/${u.user.id}`).set(auth(admin.token)).send({ role: 'admin', isActive: false });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ role: 'admin', isActive: false });
    expect((await api().get('/api/auth/me').set(auth(u.token))).status).toBe(403);
  });

  it('prevents admins from demoting, disabling or deleting themselves', async () => {
    const admin = await createAdmin();
    expect((await api().put(`/api/users/${admin.user.id}`).set(auth(admin.token)).send({ role: 'user' })).status).toBe(400);
    expect((await api().put(`/api/users/${admin.user.id}`).set(auth(admin.token)).send({ isActive: false })).status).toBe(400);
    expect((await api().delete(`/api/users/${admin.user.id}`).set(auth(admin.token))).status).toBe(400);
  });

  it('deletes other users', async () => {
    const admin = await createAdmin();
    const u = await registerUser();
    expect((await api().delete(`/api/users/${u.user.id}`).set(auth(admin.token))).status).toBe(200);
    expect((await api().get(`/api/users/${u.user.id}`).set(auth(admin.token))).status).toBe(404);
  });
});
