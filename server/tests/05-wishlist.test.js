const { setupDB, api, registerUser, auth, makeProduct } = require('./helpers');

setupDB();

describe('Feature 5: Wishlist', () => {
  it('requires login', async () => {
    expect((await api().get('/api/wishlist')).status).toBe(401);
  });

  it('adds products (no duplicates), lists them populated, and removes them', async () => {
    const { token } = await registerUser();
    const p1 = await makeProduct({ name: 'Watch' });
    const p2 = await makeProduct({ name: 'Bag' });

    expect((await api().post(`/api/wishlist/${p1._id}`).set(auth(token))).status).toBe(200);
    await api().post(`/api/wishlist/${p1._id}`).set(auth(token));
    await api().post(`/api/wishlist/${p2._id}`).set(auth(token));

    const list = await api().get('/api/wishlist').set(auth(token));
    expect(list.status).toBe(200);
    expect(list.body.wishlist.map((p) => p.name).sort()).toEqual(['Bag', 'Watch']);
    expect(list.body.wishlist[0].finalPrice).toBeDefined();

    const del = await api().delete(`/api/wishlist/${p1._id}`).set(auth(token));
    expect(del.status).toBe(200);
    expect(del.body.ids).toEqual([String(p2._id)]);
  });

  it('404s when the product does not exist', async () => {
    const { token } = await registerUser();
    expect((await api().post('/api/wishlist/64b000000000000000000000').set(auth(token))).status).toBe(404);
  });

  it('keeps each user wishlist private', async () => {
    const a = await registerUser();
    const b = await registerUser();
    const p = await makeProduct();
    await api().post(`/api/wishlist/${p._id}`).set(auth(a.token));
    const res = await api().get('/api/wishlist').set(auth(b.token));
    expect(res.body.wishlist).toEqual([]);
  });

  it('silently drops products that were deleted', async () => {
    const Product = require('../models/Product');
    const { token } = await registerUser();
    const p = await makeProduct();
    await api().post(`/api/wishlist/${p._id}`).set(auth(token));
    await Product.deleteOne({ _id: p._id });
    const res = await api().get('/api/wishlist').set(auth(token));
    expect(res.body.wishlist).toEqual([]);
  });
});
