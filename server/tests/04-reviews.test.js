const { setupDB, api, registerUser, createAdmin, auth, makeProduct } = require('./helpers');

setupDB();

describe('Feature 4: Product reviews & ratings', () => {
  it('requires login to review', async () => {
    const p = await makeProduct();
    expect((await api().post(`/api/products/${p._id}/reviews`).send({ rating: 5, comment: 'Great' })).status).toBe(401);
  });

  it('adds a review and recalculates the average rating', async () => {
    const p = await makeProduct();
    const a = await registerUser({ name: 'Asha' });
    const b = await registerUser({ name: 'Ben' });

    const r1 = await api().post(`/api/products/${p._id}/reviews`).set(auth(a.token)).send({ rating: 5, comment: 'Love it' });
    expect(r1.status).toBe(201);
    await api().post(`/api/products/${p._id}/reviews`).set(auth(b.token)).send({ rating: 2, comment: 'Meh' });

    const res = await api().get(`/api/products/${p._id}`);
    expect(res.body.product.numReviews).toBe(2);
    expect(res.body.product.rating).toBe(3.5);
    expect(res.body.product.reviews.map((r) => r.name)).toEqual(['Ben', 'Asha']); // newest first
    expect(res.body.product.reviews[1]).toMatchObject({ name: 'Asha', rating: 5, comment: 'Love it' });
  });

  it('a second review from the same user updates the first one instead of duplicating', async () => {
    const p = await makeProduct();
    const a = await registerUser();
    await api().post(`/api/products/${p._id}/reviews`).set(auth(a.token)).send({ rating: 1, comment: 'Bad' });
    const again = await api().post(`/api/products/${p._id}/reviews`).set(auth(a.token)).send({ rating: 4, comment: 'Better now' });
    expect(again.status).toBe(200);
    const res = await api().get(`/api/products/${p._id}`);
    expect(res.body.product.numReviews).toBe(1);
    expect(res.body.product.rating).toBe(4);
  });

  it('validates rating (1-5) and comment', async () => {
    const p = await makeProduct();
    const a = await registerUser();
    expect((await api().post(`/api/products/${p._id}/reviews`).set(auth(a.token)).send({ rating: 6, comment: 'x' })).status).toBe(400);
    expect((await api().post(`/api/products/${p._id}/reviews`).set(auth(a.token)).send({ rating: 3 })).status).toBe(400);
  });

  it('lets the author or an admin delete a review, nobody else', async () => {
    const p = await makeProduct();
    const author = await registerUser();
    const other = await registerUser();
    const admin = await createAdmin();
    const r = await api().post(`/api/products/${p._id}/reviews`).set(auth(author.token)).send({ rating: 3, comment: 'ok' });
    const reviewId = r.body.review._id;

    expect((await api().delete(`/api/products/${p._id}/reviews/${reviewId}`).set(auth(other.token))).status).toBe(403);
    expect((await api().delete(`/api/products/${p._id}/reviews/${reviewId}`).set(auth(admin.token))).status).toBe(200);
    const res = await api().get(`/api/products/${p._id}`);
    expect(res.body.product).toMatchObject({ numReviews: 0, rating: 0 });
  });
});
