const { setupDB, api, registerUser, auth, makeProduct } = require('./helpers');

setupDB();

describe('Feature 15: Home page testimonials (latest good reviews)', () => {
  it('returns the newest 4- and 5-star reviews with their product, newest first', async () => {
    const p = await makeProduct({ name: 'Aurum Watch' });
    const q = await makeProduct({ name: 'Onyx Phone' });
    const a = await registerUser({ name: 'Asha' });
    const b = await registerUser({ name: 'Ben' });
    const c = await registerUser({ name: 'Chen' });

    await api().post(`/api/products/${p._id}/reviews`).set(auth(a.token)).send({ rating: 5, comment: 'Stunning' });
    await api().post(`/api/products/${q._id}/reviews`).set(auth(b.token)).send({ rating: 2, comment: 'Meh' });
    await api().post(`/api/products/${q._id}/reviews`).set(auth(c.token)).send({ rating: 4, comment: 'Solid phone' });

    const res = await api().get('/api/products/reviews/latest');
    expect(res.status).toBe(200);
    expect(res.body.reviews.map((r) => r.name)).toEqual(['Chen', 'Asha']);
    expect(res.body.reviews[0]).toMatchObject({ rating: 4, comment: 'Solid phone', product: { name: 'Onyx Phone', slug: q.slug } });
    expect(res.body.reviews[0].user).toBeUndefined();
  });

  it('limits the result (max 12) and returns an empty list when there are none', async () => {
    expect((await api().get('/api/products/reviews/latest')).body.reviews).toEqual([]);
    const p = await makeProduct();
    for (let i = 0; i < 3; i += 1) {
      const u = await registerUser();
      await api().post(`/api/products/${p._id}/reviews`).set(auth(u.token)).send({ rating: 5, comment: `Great ${i}` });
    }
    expect((await api().get('/api/products/reviews/latest?limit=2')).body.reviews).toHaveLength(2);
    expect((await api().get('/api/products/reviews/latest?limit=999')).body.reviews).toHaveLength(3);
  });
});

describe('Feature 15b: Deals (products on sale)', () => {
  it('onSale=true lists only discounted products and sort=discount puts the biggest discount first', async () => {
    await makeProduct({ name: 'Full price', discount: 0 });
    await makeProduct({ name: 'Small deal', discount: 10 });
    await makeProduct({ name: 'Big deal', discount: 40 });
    const res = await api().get('/api/products?onSale=true&sort=discount');
    expect(res.status).toBe(200);
    expect(res.body.products.map((p) => p.name)).toEqual(['Big deal', 'Small deal']);
    expect(res.body.total).toBe(2);
  });
});
