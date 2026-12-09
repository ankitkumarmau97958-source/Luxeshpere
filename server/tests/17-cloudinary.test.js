const crypto = require('crypto');
const { setupDB, api, registerUser, createAdmin, auth } = require('./helpers');

setupDB();

const KEYS = ['CLOUDINARY_URL', 'CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'];
const saved = {};
beforeAll(() => KEYS.forEach((k) => { saved[k] = process.env[k]; delete process.env[k]; }));
afterEach(() => KEYS.forEach((k) => delete process.env[k]));
afterAll(() => KEYS.forEach((k) => { if (saved[k] !== undefined) process.env[k] = saved[k]; }));

describe('Feature 17: Cloudinary signed uploads', () => {
  it('is admin-only', async () => {
    await api().get('/api/admin/upload-signature').expect(401);
    const user = await registerUser();
    await api().get('/api/admin/upload-signature').set(auth(user.token)).expect(403);
  });

  it('reports "not configured" when no Cloudinary keys are set', async () => {
    const admin = await createAdmin();
    const res = await api().get('/api/admin/upload-signature').set(auth(admin.token)).expect(200);
    expect(res.body).toMatchObject({ success: true, configured: false });
  });

  it('returns a valid signature from CLOUDINARY_URL without exposing the secret', async () => {
    process.env.CLOUDINARY_URL = 'cloudinary://123456789:s3cr3t@demo-cloud';
    const admin = await createAdmin();
    const res = await api().get('/api/admin/upload-signature').set(auth(admin.token)).expect(200);
    const { cloudName, apiKey, folder, timestamp, signature, uploadUrl } = res.body;

    expect({ cloudName, apiKey, folder }).toEqual({ cloudName: 'demo-cloud', apiKey: '123456789', folder: 'luxesphere/products' });
    expect(uploadUrl).toBe('https://api.cloudinary.com/v1_1/demo-cloud/image/upload');
    expect(Math.abs(timestamp - Date.now() / 1000)).toBeLessThan(5);
    const expected = crypto.createHash('sha1').update(`folder=${folder}&timestamp=${timestamp}s3cr3t`).digest('hex');
    expect(signature).toBe(expected);
    expect(JSON.stringify(res.body)).not.toContain('s3cr3t');
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('also accepts the three separate variables', async () => {
    Object.assign(process.env, { CLOUDINARY_CLOUD_NAME: 'c2', CLOUDINARY_API_KEY: 'k2', CLOUDINARY_API_SECRET: 'x2' });
    const admin = await createAdmin();
    const res = await api().get('/api/admin/upload-signature').set(auth(admin.token)).expect(200);
    expect(res.body).toMatchObject({ configured: true, cloudName: 'c2', apiKey: 'k2' });
  });
});
