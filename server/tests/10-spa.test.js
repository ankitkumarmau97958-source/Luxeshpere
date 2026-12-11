// Feature 10: one server serves both the API and the React app (single deploy).
const fs = require('fs');
const os = require('os');
const path = require('path');

const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-dist-'));
fs.mkdirSync(path.join(dist, 'assets'));
fs.writeFileSync(path.join(dist, 'index.html'), '<!doctype html><title>LuxeSphere</title><div id="root"></div>');
fs.writeFileSync(path.join(dist, 'assets', 'app.js'), 'console.log(1)');
process.env.CLIENT_DIST = dist;

const { setupDB, api } = require('./helpers');

setupDB();

describe('Feature 10: serving the React app from the API server', () => {
  it('serves index.html for client-side routes', async () => {
    for (const url of ['/', '/shop', '/product/some-slug', '/admin/orders']) {
      const res = await api().get(url);
      expect(res.status).toBe(200);
      expect(res.text).toContain('<title>LuxeSphere</title>');
    }
  });

  it('serves built static assets', async () => {
    const res = await api().get('/assets/app.js');
    expect(res.status).toBe(200);
    expect(res.text).toBe('console.log(1)');
  });

  it('answers a missing build file with a 404, not the HTML page (old tabs after a deploy)', async () => {
    for (const url of ['/assets/Checkout-OLD123.js', '/assets/old.css', '/img/products/nope.webp']) {
      const res = await api().get(url);
      expect(res.status).toBe(404);
      expect(res.text).not.toContain('<title>LuxeSphere</title>');
    }
  });

  it('tells browsers to revalidate the page itself', async () => {
    expect((await api().get('/checkout')).headers['cache-control']).toBe('no-cache');
  });

  it('keeps unknown API routes as JSON 404s (not the HTML page)', async () => {
    const res = await api().get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ success: false, message: 'Route not found' });
  });

  it('still answers the API normally', async () => {
    expect((await api().get('/api/health')).body.success).toBe(true);
  });
});
