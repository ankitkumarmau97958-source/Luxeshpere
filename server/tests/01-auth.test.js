const { setupDB, api, registerUser, auth } = require('./helpers');

setupDB();

describe('Feature 1: Authentication & profile', () => {
  describe('POST /api/auth/register', () => {
    it('creates a user, returns a token and never returns the password', async () => {
      const res = await api()
        .post('/api/auth/register')
        .send({ name: 'Ankit', email: 'Ankit@Example.com', password: 'secret123' });
      expect(res.status).toBe(201);
      expect(res.body.token).toBeTruthy();
      expect(res.body.user).toMatchObject({ name: 'Ankit', email: 'ankit@example.com', role: 'user' });
      expect(res.body.user.password).toBeUndefined();
    });

    it('never lets a client choose its own role', async () => {
      const res = await api()
        .post('/api/auth/register')
        .send({ name: 'Hacker', email: 'h@x.com', password: 'secret123', role: 'admin' });
      expect(res.status).toBe(201);
      expect(res.body.user.role).toBe('user');
    });

    it('rejects missing fields, short passwords, bad emails and duplicates', async () => {
      expect((await api().post('/api/auth/register').send({ email: 'a@b.com' })).status).toBe(400);
      expect(
        (await api().post('/api/auth/register').send({ name: 'A', email: 'a@b.com', password: '123' })).status
      ).toBe(400);
      expect(
        (await api().post('/api/auth/register').send({ name: 'A', email: 'not-an-email', password: 'secret123' }))
          .status
      ).toBe(400);
      await registerUser({ email: 'dup@test.com' });
      const dup = await api()
        .post('/api/auth/register')
        .send({ name: 'B', email: 'dup@test.com', password: 'secret123' });
      expect(dup.status).toBe(409);
    });
  });

  describe('POST /api/auth/login', () => {
    it('logs in with correct credentials (email is case-insensitive)', async () => {
      await registerUser({ email: 'login@test.com', password: 'secret123' });
      const res = await api().post('/api/auth/login').send({ email: 'LOGIN@test.com', password: 'secret123' });
      expect(res.status).toBe(200);
      expect(res.body.token).toBeTruthy();
    });

    it('rejects a wrong password with a generic message', async () => {
      await registerUser({ email: 'login2@test.com' });
      const res = await api().post('/api/auth/login').send({ email: 'login2@test.com', password: 'wrong-pass' });
      expect(res.status).toBe(401);
      expect(res.body.message).toBe('Invalid email or password');
    });

    it('blocks disabled accounts', async () => {
      const User = require('../models/User');
      const { user } = await registerUser({ email: 'off@test.com' });
      await User.updateOne({ _id: user.id }, { isActive: false });
      const res = await api().post('/api/auth/login').send({ email: 'off@test.com', password: 'secret123' });
      expect(res.status).toBe(403);
    });
  });

  describe('GET/PUT /api/auth/me', () => {
    it('requires a token', async () => {
      expect((await api().get('/api/auth/me')).status).toBe(401);
      expect((await api().get('/api/auth/me').set(auth('garbage'))).status).toBe(401);
    });

    it('returns and updates the current profile (name, phone, avatar only)', async () => {
      const { token } = await registerUser();
      const me = await api().get('/api/auth/me').set(auth(token));
      expect(me.status).toBe(200);

      const upd = await api()
        .put('/api/auth/me')
        .set(auth(token))
        .send({ name: 'New Name', phone: '9999999999', role: 'admin', email: 'changed@x.com' });
      expect(upd.status).toBe(200);
      expect(upd.body.user).toMatchObject({ name: 'New Name', phone: '9999999999', role: 'user' });
      expect(upd.body.user.email).not.toBe('changed@x.com');
    });
  });

  describe('PUT /api/auth/password', () => {
    it('changes the password only when the current one is correct', async () => {
      const { token } = await registerUser({ email: 'pw@test.com' });
      const bad = await api()
        .put('/api/auth/password')
        .set(auth(token))
        .send({ currentPassword: 'nope', newPassword: 'newsecret1' });
      expect(bad.status).toBe(400);

      const ok = await api()
        .put('/api/auth/password')
        .set(auth(token))
        .send({ currentPassword: 'secret123', newPassword: 'newsecret1' });
      expect(ok.status).toBe(200);

      const login = await api().post('/api/auth/login').send({ email: 'pw@test.com', password: 'newsecret1' });
      expect(login.status).toBe(200);
    });
  });

  describe('Saved addresses /api/auth/addresses', () => {
    const addr = { fullName: 'Ankit', phone: '9876543210', address: '12 MG Road', city: 'Pune', pincode: '411001' };

    it('adds, lists, updates and deletes addresses; first one becomes default', async () => {
      const { token } = await registerUser();
      const add = await api().post('/api/auth/addresses').set(auth(token)).send(addr);
      expect(add.status).toBe(201);
      expect(add.body.addresses).toHaveLength(1);
      expect(add.body.addresses[0].isDefault).toBe(true);

      const add2 = await api()
        .post('/api/auth/addresses')
        .set(auth(token))
        .send({ ...addr, city: 'Mumbai', isDefault: true });
      expect(add2.body.addresses).toHaveLength(2);
      const defaults = add2.body.addresses.filter((a) => a.isDefault);
      expect(defaults).toHaveLength(1);
      expect(defaults[0].city).toBe('Mumbai');

      const id = add2.body.addresses[0]._id;
      const upd = await api().put(`/api/auth/addresses/${id}`).set(auth(token)).send({ city: 'Nagpur' });
      expect(upd.status).toBe(200);
      expect(upd.body.addresses.find((a) => a._id === id).city).toBe('Nagpur');

      const del = await api().delete(`/api/auth/addresses/${id}`).set(auth(token));
      expect(del.status).toBe(200);
      expect(del.body.addresses).toHaveLength(1);
    });

    it('validates required address fields', async () => {
      const { token } = await registerUser();
      const res = await api().post('/api/auth/addresses').set(auth(token)).send({ city: 'Pune' });
      expect(res.status).toBe(400);
    });
  });
});
