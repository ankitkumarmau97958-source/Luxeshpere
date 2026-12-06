// Shared test setup for Node's built-in test runner (`node --test`).
// Exposes Jest-style globals (describe/it/beforeAll/.../expect) so tests read naturally.
// Each test file runs in its own process with its own throwaway database.
process.env.NODE_ENV = 'test';
require('dotenv').config({ path: require('path').join(__dirname, '..', '..', '.env'), quiet: true });
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';

const nodeTest = require('node:test');
Object.assign(global, {
  describe: nodeTest.describe,
  it: nodeTest.it,
  test: nodeTest.test,
  beforeAll: nodeTest.before,
  afterAll: nodeTest.after,
  beforeEach: nodeTest.beforeEach,
  afterEach: nodeTest.afterEach,
  expect: require('expect').expect
});

const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../app');

const BASE_URI = process.env.MONGO_URI_TEST || 'mongodb://127.0.0.1:27017/luxesphere_test';
// Unique database per test file/process, so files can run in parallel safely.
const TEST_URI = BASE_URI.replace(/\/([^/?]+)(\?|$)/, `/$1_${process.pid}$2`);

const setupDB = () => {
  beforeAll(async () => {
    await mongoose.connect(TEST_URI);
    await mongoose.connection.db.dropDatabase();
    await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
  });
  afterEach(async () => {
    const collections = await mongoose.connection.db.collections();
    await Promise.all(collections.map((c) => c.deleteMany({})));
  });
  afterAll(async () => {
    await mongoose.connection.db.dropDatabase();
    await mongoose.disconnect();
  });
};

const api = () => request(app);

let counter = 0;
const registerUser = async (overrides = {}) => {
  counter += 1;
  const body = { name: `User ${counter}`, email: `user${counter}@test.com`, password: 'secret123', ...overrides };
  const res = await api().post('/api/auth/register').send(body);
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { token: res.body.token, user: res.body.user, password: body.password };
};

const createAdmin = async () => {
  const User = require('../models/User');
  const { token, user } = await registerUser({ name: 'Admin' });
  await User.updateOne({ _id: user.id }, { role: 'admin' });
  return { token, user: { ...user, role: 'admin' } };
};

const auth = (token) => ({ Authorization: `Bearer ${token}` });

const makeCategory = async (name = 'Phones') => {
  const Category = require('../models/Category');
  return Category.create({ name });
};

const makeProduct = async (overrides = {}) => {
  const Product = require('../models/Product');
  const category = overrides.category || (await makeCategory(`Cat ${Date.now()}${Math.random()}`))._id;
  return Product.create({
    name: 'Test Product',
    price: 500,
    countInStock: 10,
    images: ['https://example.com/a.jpg'],
    ...overrides,
    category
  });
};

module.exports = { setupDB, api, registerUser, createAdmin, auth, makeCategory, makeProduct };
