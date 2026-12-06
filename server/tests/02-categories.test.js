const { setupDB, api, registerUser, createAdmin, auth, makeProduct } = require('./helpers');

setupDB();

describe('Feature 2: Categories', () => {
  it('lists categories publicly, sorted by name, with product counts', async () => {
    const { token } = await createAdmin();
    await api().post('/api/categories').set(auth(token)).send({ name: 'Watches' });
    const phones = await api().post('/api/categories').set(auth(token)).send({ name: 'Phones' });
    await makeProduct({ category: phones.body.category._id });
    await makeProduct({ category: phones.body.category._id });

    const res = await api().get('/api/categories');
    expect(res.status).toBe(200);
    expect(res.body.categories.map((c) => c.name)).toEqual(['Phones', 'Watches']);
    expect(res.body.categories[0].productCount).toBe(2);
    expect(res.body.categories[1].productCount).toBe(0);
  });

  it('generates a URL slug from the name', async () => {
    const { token } = await createAdmin();
    const res = await api().post('/api/categories').set(auth(token)).send({ name: "Men's Watches & Bands" });
    expect(res.status).toBe(201);
    expect(res.body.category.slug).toBe('men-s-watches-bands');
  });

  it('only admins can create, update or delete', async () => {
    const { token } = await registerUser();
    expect((await api().post('/api/categories').send({ name: 'X' })).status).toBe(401);
    expect((await api().post('/api/categories').set(auth(token)).send({ name: 'X' })).status).toBe(403);
  });

  it('rejects duplicate names', async () => {
    const { token } = await createAdmin();
    await api().post('/api/categories').set(auth(token)).send({ name: 'Bags' });
    const dup = await api().post('/api/categories').set(auth(token)).send({ name: 'Bags' });
    expect(dup.status).toBe(409);
  });

  it('updates a category and its slug', async () => {
    const { token } = await createAdmin();
    const c = await api().post('/api/categories').set(auth(token)).send({ name: 'Old' });
    const res = await api()
      .put(`/api/categories/${c.body.category._id}`)
      .set(auth(token))
      .send({ name: 'Brand New' });
    expect(res.status).toBe(200);
    expect(res.body.category).toMatchObject({ name: 'Brand New', slug: 'brand-new' });
  });

  it('refuses to delete a category that still has products', async () => {
    const { token } = await createAdmin();
    const c = await api().post('/api/categories').set(auth(token)).send({ name: 'Busy' });
    await makeProduct({ category: c.body.category._id });
    const res = await api().delete(`/api/categories/${c.body.category._id}`).set(auth(token));
    expect(res.status).toBe(400);

    const empty = await api().post('/api/categories').set(auth(token)).send({ name: 'Empty' });
    const ok = await api().delete(`/api/categories/${empty.body.category._id}`).set(auth(token));
    expect(ok.status).toBe(200);
  });

  it('returns 404 for unknown ids and 400 for malformed ids', async () => {
    const { token } = await createAdmin();
    const missing = await api().put('/api/categories/64b000000000000000000000').set(auth(token)).send({ name: 'Q' });
    expect(missing.status).toBe(404);
    const bad = await api().delete('/api/categories/not-an-id').set(auth(token));
    expect(bad.status).toBe(400);
  });
});
