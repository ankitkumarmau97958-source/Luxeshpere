const { setupDB, api, registerUser, createAdmin, auth, makeProduct } = require('./helpers');
const cache = require('../utils/cache');

setupDB();

// The cache is off in tests by default (other files change the database directly); switch it on here.
beforeAll(() => cache.setEnabled(true));
beforeEach(() => cache.clear());
afterAll(() => cache.setEnabled(false));

describe('Feature 16: API response cache', () => {
  it('serves repeat public reads from memory and tells browsers to revalidate', async () => {
    await makeProduct({ name: 'Cached Watch' });
    const first = await api().get('/api/products?limit=5');
    expect(first.headers['x-cache']).toBe('MISS');
    expect(first.headers['cache-control']).toContain('must-revalidate');

    const second = await api().get('/api/products?limit=5');
    expect(second.headers['x-cache']).toBe('HIT');
    expect(second.body).toEqual(first.body);

    // A different query string is a different entry.
    expect((await api().get('/api/products?limit=6')).headers['x-cache']).toBe('MISS');

    // The ETag lets the browser get a tiny 304 instead of the whole list.
    const again = await api().get('/api/products?limit=5').set('If-None-Match', first.headers.etag);
    expect(again.status).toBe(304);
  });

  it('is emptied by an admin edit, so the new price shows immediately', async () => {
    const admin = await createAdmin();
    const p = await makeProduct({ name: 'Price Watch', price: 1000 });
    expect((await api().get(`/api/products/${p.slug}`)).body.product.finalPrice).toBe(1000);
    expect((await api().get(`/api/products/${p.slug}`)).headers['x-cache']).toBe('HIT');

    await api().put(`/api/products/${p._id}`).set(auth(admin.token)).send({ price: 800 }).expect(200);

    const after = await api().get(`/api/products/${p.slug}`);
    expect(after.headers['x-cache']).toBe('MISS');
    expect(after.body.product.finalPrice).toBe(800);
  });

  it('is emptied by an order, so stock counts stay correct', async () => {
    const p = await makeProduct({ name: 'Stock Watch', countInStock: 3 });
    expect((await api().get(`/api/products/${p._id}`)).body.product.countInStock).toBe(3);

    const buyer = await registerUser();
    const address = { fullName: 'A B', phone: '9876543210', address: '1 Road', city: 'Pune', pincode: '411001' };
    await api().post('/api/orders').set(auth(buyer.token)).send({ items: [{ product: p._id, quantity: 2 }], shippingAddress: address, paymentMethod: 'COD' }).expect(201);

    expect((await api().get(`/api/products/${p._id}`)).body.product.countInStock).toBe(1);
  });

  it('is not emptied by a failed write, and never caches errors', async () => {
    await makeProduct();
    await api().get('/api/products');
    await api().put('/api/products/000000000000000000000000').send({ price: 1 }).expect(401);
    expect((await api().get('/api/products')).headers['x-cache']).toBe('HIT');

    await api().get('/api/products/no-such-product').expect(404);
    expect((await api().get('/api/products/no-such-product')).headers['x-cache']).toBe('MISS');
  });
});

describe('Feature 16b: Indexed search', () => {
  it('finds whole words through the text index and partial words through the fallback', async () => {
    await makeProduct({ name: 'Pixel 8 Pro', brand: 'Google' });
    await makeProduct({ name: 'Galaxy S24', brand: 'Samsung', description: 'Not a Pixel' });

    expect((await api().get('/api/products?search=pixel')).body.products.map((p) => p.name)).toEqual(['Pixel 8 Pro']);
    expect((await api().get('/api/products?search=SAMSUNG')).body.total).toBe(1);
    expect((await api().get('/api/products?search=gala')).body.products.map((p) => p.name)).toEqual(['Galaxy S24']);
    expect((await api().get('/api/products?search=' + encodeURIComponent('-"pixel'))).body.total).toBe(0);
  });

  it('keeps lists light: no reviews or description, but finalPrice and inStock are present', async () => {
    await makeProduct({ name: 'Light Watch', price: 1000, discount: 25, description: 'Long text' });
    const [p] = (await api().get('/api/products')).body.products;
    expect(p.reviews).toBeUndefined();
    expect(p.description).toBeUndefined();
    expect(p).toMatchObject({ finalPrice: 750, inStock: true });
    expect(p.id).toBe(p._id);
  });
});
