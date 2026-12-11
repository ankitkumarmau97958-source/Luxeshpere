const fs = require('fs');
const path = require('path');
require('./helpers');
const { toLocalImage } = require('../utils/localImages');

describe('Feature 18: Self-hosted product images', () => {
  it('maps demo CDN links to safe local paths and leaves others alone', () => {
    expect(toLocalImage("https://cdn.dummyjson.com/product-images/womens-bags/blue-women's-handbag/1.webp"))
      .toBe('/img/products/womens-bags/blue-womens-handbag/1.webp');
    expect(toLocalImage('https://res.cloudinary.com/x/image/upload/v1/a.jpg')).toBe('https://res.cloudinary.com/x/image/upload/v1/a.jpg');
    expect(toLocalImage('data:image/png;base64,xx')).toBe('data:image/png;base64,xx');
  });

  it('every seed image exists in client/public', () => {
    const products = require('../seed/products.json');
    const images = products.flatMap((p) => p.images);
    expect(images.length).toBeGreaterThan(0);
    const missing = images.filter((src) => !src.startsWith('/img/products/') || !fs.existsSync(path.join(__dirname, '..', '..', 'client', 'public', src)));
    expect(missing).toEqual([]);
  });
});
