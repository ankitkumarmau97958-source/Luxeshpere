const { setupDB, api, registerUser, createAdmin, auth, makeCategory, makeProduct } = require('./helpers');

setupDB();

describe('Feature 3: Product catalogue', () => {
  let phones;
  let bags;

  const seed = async () => {
    phones = await makeCategory('Phones');
    bags = await makeCategory('Bags');
    await makeProduct({ name: 'iPhone 15', brand: 'Apple', price: 80000, category: phones._id, rating: 4.8, isFeatured: true });
    await makeProduct({ name: 'Galaxy S24', brand: 'Samsung', price: 70000, discount: 10, category: phones._id, rating: 4.5 });
    await makeProduct({ name: 'Pixel 8', brand: 'Google', price: 50000, category: phones._id, rating: 4.2, countInStock: 0 });
    await makeProduct({ name: 'Leather Tote', brand: 'Hidesign', price: 4000, category: bags._id, rating: 3.9 });
  };

  describe('GET /api/products', () => {
    it('paginates and includes the discounted finalPrice', async () => {
      await seed();
      const res = await api().get('/api/products?limit=2&page=1');
      expect(res.status).toBe(200);
      expect(res.body.products).toHaveLength(2);
      expect(res.body.total).toBe(4);
      expect(res.body.totalPages).toBe(2);
      const galaxy = (await api().get('/api/products?search=galaxy')).body.products[0];
      expect(galaxy.finalPrice).toBe(63000);
      expect(galaxy.reviews).toBeUndefined(); // list stays light
    });

    it('searches by name or brand, case-insensitive, and is safe against regex characters', async () => {
      await seed();
      expect((await api().get('/api/products?search=APPLE')).body.products.map((p) => p.name)).toEqual(['iPhone 15']);
      expect((await api().get('/api/products?search=pix')).body.total).toBe(1);
      const weird = await api().get('/api/products?search=' + encodeURIComponent('(.*'));
      expect(weird.status).toBe(200);
      expect(weird.body.total).toBe(0);
    });

    it('filters by category id or slug, price range, rating, stock and featured', async () => {
      await seed();
      expect((await api().get(`/api/products?category=${bags._id}`)).body.total).toBe(1);
      expect((await api().get('/api/products?category=phones')).body.total).toBe(3);
      expect((await api().get('/api/products?minPrice=60000&maxPrice=75000')).body.products.map((p) => p.name)).toEqual([
        'Galaxy S24'
      ]);
      expect((await api().get('/api/products?minRating=4.5')).body.total).toBe(2);
      expect((await api().get('/api/products?inStock=true')).body.total).toBe(3);
      expect((await api().get('/api/products?featured=true')).body.products[0].name).toBe('iPhone 15');
    });

    it('sorts by price, rating and newest', async () => {
      await seed();
      const asc = (await api().get('/api/products?sort=price_asc')).body.products.map((p) => p.name);
      expect(asc[0]).toBe('Leather Tote');
      const desc = (await api().get('/api/products?sort=price_desc')).body.products.map((p) => p.name);
      expect(desc[0]).toBe('iPhone 15');
      const rated = (await api().get('/api/products?sort=rating')).body.products.map((p) => p.name);
      expect(rated[0]).toBe('iPhone 15');
      const newest = (await api().get('/api/products?sort=newest')).body.products.map((p) => p.name);
      expect(newest[0]).toBe('Leather Tote');
    });

    it('caps the page size to protect the server', async () => {
      await seed();
      const res = await api().get('/api/products?limit=100000');
      expect(res.status).toBe(200);
      expect(res.body.limit).toBeLessThanOrEqual(100);
    });
  });

  describe('GET /api/products/:id', () => {
    it('returns a product by id or slug with category and related products', async () => {
      await seed();
      const list = (await api().get('/api/products?search=iphone')).body.products[0];
      const byId = await api().get(`/api/products/${list._id}`);
      expect(byId.status).toBe(200);
      expect(byId.body.product.category.name).toBe('Phones');
      expect(byId.body.related.map((p) => p.name).sort()).toEqual(['Galaxy S24', 'Pixel 8']);

      const bySlug = await api().get('/api/products/iphone-15');
      expect(bySlug.status).toBe(200);
      expect(bySlug.body.product.name).toBe('iPhone 15');
    });

    it('404s for unknown products', async () => {
      expect((await api().get('/api/products/64b000000000000000000000')).status).toBe(404);
      expect((await api().get('/api/products/no-such-slug')).status).toBe(404);
    });
  });

  describe('Admin product management', () => {
    it('creates, updates and deletes products (admin only)', async () => {
      const { token } = await createAdmin();
      const user = await registerUser();
      const cat = await makeCategory('Laptops');
      const body = { name: 'MacBook Air', price: 99000, countInStock: 5, category: cat._id, images: ['https://x/y.jpg'] };

      expect((await api().post('/api/products').set(auth(user.token)).send(body)).status).toBe(403);

      const created = await api().post('/api/products').set(auth(token)).send(body);
      expect(created.status).toBe(201);
      expect(created.body.product.slug).toBe('macbook-air');

      const id = created.body.product._id;
      const upd = await api().put(`/api/products/${id}`).set(auth(token)).send({ price: 95000, discount: 5 });
      expect(upd.status).toBe(200);
      expect(upd.body.product.finalPrice).toBe(90250);

      expect((await api().delete(`/api/products/${id}`).set(auth(token))).status).toBe(200);
      expect((await api().get(`/api/products/${id}`)).status).toBe(404);
    });

    it('validates price, stock and category', async () => {
      const { token } = await createAdmin();
      const cat = await makeCategory('Cams');
      expect((await api().post('/api/products').set(auth(token)).send({ name: 'X', price: 10 })).status).toBe(400);
      expect(
        (await api().post('/api/products').set(auth(token)).send({ name: 'X', price: -1, category: cat._id })).status
      ).toBe(400);
      expect(
        (
          await api()
            .post('/api/products')
            .set(auth(token))
            .send({ name: 'X', price: 1, countInStock: -3, category: cat._id })
        ).status
      ).toBe(400);
      expect(
        (await api().post('/api/products').set(auth(token)).send({ name: 'X', price: 1, category: '64b000000000000000000000' }))
          .status
      ).toBe(400);
    });

    it('does not let admins overwrite computed fields like rating or reviews', async () => {
      const { token } = await createAdmin();
      const p = await makeProduct();
      const res = await api().put(`/api/products/${p._id}`).set(auth(token)).send({ rating: 5, numReviews: 99, sold: 1000 });
      expect(res.body.product).toMatchObject({ rating: 0, numReviews: 0, sold: 0 });
    });
  });
});
