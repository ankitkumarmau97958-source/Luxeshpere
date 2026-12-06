const { setupDB, api, registerUser, createAdmin, auth } = require('./helpers');
const { calculateTotals } = require('../utils/pricing');

setupDB();

describe('Feature 6: Coupons & pricing rules', () => {
  describe('pricing maths', () => {
    it('charges ₹49 shipping below ₹999 and 5% tax', () => {
      expect(calculateTotals(500)).toEqual({ itemsTotal: 500, discount: 0, shippingFee: 49, tax: 25, totalAmount: 574 });
    });
    it('ships free at or above ₹999 (after discount)', () => {
      expect(calculateTotals(1000).shippingFee).toBe(0);
      expect(calculateTotals(1000, { type: 'fixed', value: 100 }).shippingFee).toBe(49);
    });
    it('applies percent coupons with a cap, and never discounts below zero', () => {
      expect(calculateTotals(10000, { type: 'percent', value: 20, maxDiscount: 500 }).discount).toBe(500);
      expect(calculateTotals(300, { type: 'fixed', value: 1000 }).discount).toBe(300);
    });
  });

  describe('admin coupon management', () => {
    it('only admins can manage coupons; codes are stored uppercase', async () => {
      const user = await registerUser();
      const { token } = await createAdmin();
      const body = { code: 'save10', type: 'percent', value: 10 };
      expect((await api().post('/api/coupons').set(auth(user.token)).send(body)).status).toBe(403);
      const res = await api().post('/api/coupons').set(auth(token)).send(body);
      expect(res.status).toBe(201);
      expect(res.body.coupon.code).toBe('SAVE10');

      const list = await api().get('/api/coupons').set(auth(token));
      expect(list.body.coupons).toHaveLength(1);

      const upd = await api().put(`/api/coupons/${res.body.coupon._id}`).set(auth(token)).send({ isActive: false });
      expect(upd.body.coupon.isActive).toBe(false);
      expect((await api().delete(`/api/coupons/${res.body.coupon._id}`).set(auth(token))).status).toBe(200);
    });

    it('rejects a percent value over 100', async () => {
      const { token } = await createAdmin();
      const res = await api().post('/api/coupons').set(auth(token)).send({ code: 'X', type: 'percent', value: 150 });
      expect(res.status).toBe(400);
    });
  });

  describe('POST /api/coupons/validate', () => {
    const make = async (token, extra = {}) =>
      api().post('/api/coupons').set(auth(token)).send({ code: 'WELCOME', type: 'percent', value: 10, ...extra });

    it('returns the discount for a valid code (any case)', async () => {
      const admin = await createAdmin();
      await make(admin.token);
      const user = await registerUser();
      const res = await api().post('/api/coupons/validate').set(auth(user.token)).send({ code: 'welcome', subtotal: 2000 });
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ valid: true, code: 'WELCOME', discount: 200 });
    });

    it('works for guests too (so the cart page can show the discount before login)', async () => {
      const admin = await createAdmin();
      await make(admin.token);
      const res = await api().post('/api/coupons/validate').send({ code: 'WELCOME', subtotal: 3000 });
      expect(res.status).toBe(200);
      expect(res.body.discount).toBe(300);
    });

    it('rejects unknown, inactive, expired, used-up and below-minimum coupons with a reason', async () => {
      const admin = await createAdmin();
      const user = await registerUser();
      const check = (code, subtotal = 2000) =>
        api().post('/api/coupons/validate').set(auth(user.token)).send({ code, subtotal });

      expect((await check('NOPE')).status).toBe(404);

      await make(admin.token, { code: 'OFF', isActive: false });
      expect((await check('OFF')).body.message).toMatch(/not active/i);

      await make(admin.token, { code: 'OLD', expiresAt: new Date(Date.now() - 86400000) });
      expect((await check('OLD')).body.message).toMatch(/expired/i);

      await make(admin.token, { code: 'GONE', usageLimit: 1 });
      const Coupon = require('../models/Coupon');
      await Coupon.updateOne({ code: 'GONE' }, { usedCount: 1 });
      expect((await check('GONE')).body.message).toMatch(/usage limit/i);

      await make(admin.token, { code: 'BIG', minOrder: 5000 });
      const r = await check('BIG');
      expect(r.status).toBe(400);
      expect(r.body.message).toMatch(/5,?000/);
    });
  });
});
