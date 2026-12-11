const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const rateLimit = require('express-rate-limit');

const { notFound, errorHandler } = require('./middleware/errorMiddleware');
const { clearOnWrite } = require('./utils/cache');

const app = express();
const isTest = process.env.NODE_ENV === 'test';

app.set('trust proxy', 1);
app.use(
  helmet({
    // The SPA loads product images from any https host and Google sign-in scripts.
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        'img-src': ["'self'", 'data:', 'blob:', 'https:'],
        'script-src': ["'self'", 'https://accounts.google.com'],
        'frame-src': ["'self'", 'https://accounts.google.com'],
        'connect-src': ["'self'", 'https://accounts.google.com', 'https://api.cloudinary.com'],
        'style-src': ["'self'", "'unsafe-inline'", 'https://accounts.google.com']
      }
    },
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' }
  })
);
app.use(compression());
// Frontend and API share one origin in production; CORS only matters for the Vite dev server.
app.use(cors({ origin: process.env.CLIENT_URL || true, credentials: true }));
app.use(express.json({ limit: '8mb' }));
if (!isTest) app.use(morgan('dev'));

if (!isTest) {
  app.use(
    '/api/auth',
    rateLimit({ windowMs: 15 * 60 * 1000, limit: 100, standardHeaders: true, legacyHeaders: false })
  );
  // Coupon checks are public, so limit them to stop people guessing codes.
  app.use(
    '/api/coupons/validate',
    rateLimit({ windowMs: 15 * 60 * 1000, limit: 60, standardHeaders: true, legacyHeaders: false })
  );
}

// Any successful write (new order, admin edit, review...) empties the public response cache.
app.use('/api', clearOnWrite);

app.get('/api/health', (req, res) => res.json({ success: true, message: 'LuxeSphere API is running' }));

app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/categories', require('./routes/categoryRoutes'));
app.use('/api/products', require('./routes/productRoutes'));
app.use('/api/wishlist', require('./routes/wishlistRoutes'));
app.use('/api/coupons', require('./routes/couponRoutes'));
app.use('/api/orders', require('./routes/orderRoutes'));
app.use('/api/users', require('./routes/userRoutes'));
app.use('/api/questions', require('./routes/questionRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));

app.use('/api', notFound);

// Serve the built React app (single-service deploy: no separate frontend hosting needed).
const clientDist = process.env.CLIENT_DIST || path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist, { maxAge: '7d', index: false }));
  // SPA fallback: any other GET (e.g. /shop, /product/x) gets index.html; React Router takes over.
  // (A middleware rather than app.get('*'): Express 5 no longer accepts '*' as a path.)
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    // A missing file (e.g. an old build's /assets/Checkout-abc.js) must be a real 404, not the HTML page,
    // so the browser reports a load error the app can recover from.
    if (req.path.startsWith('/assets/') || /\.(js|mjs|css|map|json|png|jpe?g|gif|webp|avif|svg|ico|woff2?|ttf|txt|xml)$/i.test(req.path)) return next();
    // Always revalidate the page itself so visitors pick up a new deploy straight away.
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use(notFound);
app.use(errorHandler);

module.exports = app;
