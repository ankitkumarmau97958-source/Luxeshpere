# LuxeSphere — MERN e-commerce store

A complete online store with a customer storefront and an admin dashboard, built with
**MongoDB, Express, React (Vite) and Node.js**. Frontend and backend live in this one folder
and deploy as **one service**: Express serves the built React app and the API on the same
origin, so there is no CORS setup or second deployment.

## Features

**Customers**
- Home page with hero, categories, featured, best sellers and new arrivals
- Shop with search, category / price / rating / stock filters, sorting and pagination
- Product page with image gallery, stock status, quantity picker, related products
- Ratings & reviews (one per customer, editable, deletable)
- Cart (works without login, saved in the browser) with free-shipping progress
- Wishlist
- Checkout with saved addresses, coupons, Cash/UPI on delivery
- Order history, order tracking timeline, cancel before shipping, printable invoice
- Profile, saved addresses, password change
- Light / dark mode, keyboard & screen-reader friendly, mobile responsive

**Admins** (`/admin`)
- Dashboard: revenue, orders, products, users, 6-month revenue chart, status breakdown,
  low-stock alerts, top sellers, recent orders
- Products: list, search, filter, create / edit (upload or link images), delete
- Categories, coupons, orders (status updates, invoice), users (role, enable/disable, delete)

**Security & correctness**
- Prices, discounts, tax and totals are always calculated on the server
- Stock is reserved atomically; it's restored when an order is cancelled
- JWT auth, bcrypt passwords, role checks, rate-limited auth routes, Helmet headers
- Customers can't make themselves admin; admins can't lock themselves out

## Quick start (local)

Requirements: Node 20.19+ and MongoDB (local or Atlas).

```bash
npm install                 # server dependencies
npm install --prefix client # client dependencies
cp .env.example .env        # then edit MONGO_URI / JWT_SECRET (already done on this machine)
npm run seed                # admin account + 50 demo products + coupons
npm run dev                 # API on :5000, React on http://localhost:3000
```

Demo admin login: values of `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `.env`
(default `admin@luxesphere.com` / `Admin@123` — **change it before deploying**).

Demo coupons: `WELCOME10` (10% off), `FLAT500` (₹500 off ₹4,999+), `LUXE20` (20% off ₹9,999+).

### Production build on your machine
```bash
npm run build   # builds client/dist
npm start       # http://localhost:5000 serves both the store and the API
```

## Tests

Every feature was built test-first.

```bash
npm test             # everything
npm run test:server  # API: 69 tests across 10 features (Node test runner + Supertest)
npm run test:client  # UI: 43 tests (Vitest + React Testing Library)
```

Server tests need MongoDB running; each test file uses its own temporary database
(`MONGO_URI_TEST`, default `mongodb://127.0.0.1:27017/luxesphere_test`) and drops it afterwards.

## Deploy (single service)

1. Create a free MongoDB Atlas cluster and copy its connection string.
2. Push this folder to a GitHub repository.
3. On [Render](https://render.com): **New → Blueprint**, pick the repo (uses `render.yaml`),
   and fill in `MONGO_URI`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (and optionally `GOOGLE_CLIENT_ID` + `VITE_GOOGLE_CLIENT_ID` for Google sign-in).
   Or any Node host: build `npm install && npm run build`, start `npm start`.
4. Run the seed once against the production DB: `MONGO_URI=... npm run seed`.

## Project layout

```
luxesphere-app/
├── server/            Express API
│   ├── app.js         app (also serves client/dist in production)
│   ├── index.js       starts the server
│   ├── models/ controllers/ routes/ middleware/ utils/
│   ├── seed/          seed script + demo catalogue
│   └── tests/         API tests (one file per feature)
├── client/            React (Vite) app
│   └── src/ pages/ components/ context/ utils/ tests/
├── .env.example
└── render.yaml
```
