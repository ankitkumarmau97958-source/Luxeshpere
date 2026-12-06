const { setupDB, api, registerUser, auth } = require('./helpers');
const mailer = require('../utils/mailer');

setupDB();
beforeEach(() => mailer.outbox.splice(0));

const tokenFromEmail = () => {
  const m = mailer.outbox[0].html.match(/\/reset-password\/([a-f0-9]{64})/);
  return m && m[1];
};

describe('Feature 14: Password reset by email', () => {
  it('emails a one-time reset link to a registered address', async () => {
    await registerUser({ email: 'riya@test.com' });
    const res = await api().post('/api/auth/forgot-password').send({ email: ' RIYA@test.com ' });
    expect(res.status).toBe(200);
    expect(res.body.message).toMatch(/if an account exists/i);
    expect(mailer.outbox).toHaveLength(1);
    expect(mailer.outbox[0].to).toBe('riya@test.com');
    expect(mailer.outbox[0].subject).toMatch(/reset your password/i);
    expect(tokenFromEmail()).toBeTruthy();
  });

  it('gives the same answer for unknown emails (no account enumeration) and sends nothing', async () => {
    const res = await api().post('/api/auth/forgot-password').send({ email: 'nobody@test.com' });
    expect(res.status).toBe(200);
    expect(res.body.message).toMatch(/if an account exists/i);
    expect(mailer.outbox).toHaveLength(0);
    expect((await api().post('/api/auth/forgot-password').send({})).status).toBe(400);
  });

  it('resets the password with the link, signs the user in, and the link works only once', async () => {
    const { token: oldToken } = await registerUser({ email: 'sam@test.com', password: 'oldpass1' });
    await api().post('/api/auth/forgot-password').send({ email: 'sam@test.com' });
    const t = tokenFromEmail();

    expect((await api().post(`/api/auth/reset-password/${t}`).send({ password: '123' })).status).toBe(400);
    const res = await api().post(`/api/auth/reset-password/${t}`).send({ password: 'newpass1' });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.email).toBe('sam@test.com');

    expect((await api().post('/api/auth/login').send({ email: 'sam@test.com', password: 'oldpass1' })).status).toBe(401);
    expect((await api().post('/api/auth/login').send({ email: 'sam@test.com', password: 'newpass1' })).status).toBe(200);
    expect((await api().post(`/api/auth/reset-password/${t}`).send({ password: 'another1' })).status).toBe(400);

    // Sessions from before the reset are signed out; the new one works.
    expect((await api().get('/api/auth/me').set(auth(oldToken))).status).toBe(401);
    expect((await api().get('/api/auth/me').set(auth(res.body.token))).status).toBe(200);
  });

  it('rejects invalid or expired links', async () => {
    const User = require('../models/User');
    await registerUser({ email: 'old@test.com' });
    expect((await api().post(`/api/auth/reset-password/${'a'.repeat(64)}`).send({ password: 'newpass1' })).status).toBe(400);
    await api().post('/api/auth/forgot-password').send({ email: 'old@test.com' });
    const t = tokenFromEmail();
    await User.updateOne({ email: 'old@test.com' }, { resetPasswordExpires: new Date(Date.now() - 1000) });
    const res = await api().post(`/api/auth/reset-password/${t}`).send({ password: 'newpass1' });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/invalid or has expired/i);
  });

  it('never exposes the reset token in API responses', async () => {
    const { token } = await registerUser({ email: 'priv@test.com' });
    await api().post('/api/auth/forgot-password').send({ email: 'priv@test.com' });
    const me = await api().get('/api/auth/me').set(auth(token));
    expect(JSON.stringify(me.body)).not.toMatch(/resetPassword/);
  });
});
