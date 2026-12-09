// Small in-memory response cache for public, read-only API routes (product lists, categories...).
//
// - Entries live for `ttl` seconds and are keyed by the full URL (path + query string).
// - Any successful write to the API (admin edits, new orders, reviews...) clears everything,
//   so shoppers never see stale stock or prices. The TTL is only a safety net.
// - Memory is bounded by an entry count and a total byte budget; the oldest entries go first.
// - It is per process: fine for one server. With several servers, swap the Map for Redis.

const MAX_ENTRIES = Number(process.env.CACHE_MAX_ENTRIES) || 500;
const MAX_BYTES = (Number(process.env.CACHE_MAX_MB) || 40) * 1024 * 1024;

const store = new Map(); // key -> { body, bytes, expires }
let bytes = 0;
let generation = 0; // bumped on every clear, so a slow read that started before a write never stores old data
let enabled = process.env.NODE_ENV !== 'test' && process.env.API_CACHE !== 'off';

const remove = (key) => {
  const e = store.get(key);
  if (!e) return;
  bytes -= e.bytes;
  store.delete(key);
};

const get = (key) => {
  const e = store.get(key);
  if (!e) return null;
  if (e.expires < Date.now()) {
    remove(key);
    return null;
  }
  return e.body;
};

const set = (key, body, ttl) => {
  const size = Buffer.byteLength(body);
  if (size > MAX_BYTES / 4) return; // one huge response must not push out everything else
  remove(key);
  store.set(key, { body, bytes: size, expires: Date.now() + ttl * 1000 });
  bytes += size;
  // Map keeps insertion order, so the first keys are the oldest.
  for (const k of store.keys()) {
    if (store.size <= MAX_ENTRIES && bytes <= MAX_BYTES) break;
    remove(k);
  }
};

const clear = () => {
  store.clear();
  bytes = 0;
  generation += 1;
};

// Route middleware: serve from memory when possible, otherwise run the handler and remember its JSON.
// Browsers are told to revalidate every time; Express's ETag then turns repeat visits into tiny 304s.
const cached = (ttl = 60) => (req, res, next) => {
  res.set('Cache-Control', 'public, max-age=0, must-revalidate');
  if (!enabled) return next();

  const key = req.originalUrl;
  const hit = get(key);
  if (hit) {
    res.set('X-Cache', 'HIT');
    return res.type('application/json').send(hit);
  }

  res.set('X-Cache', 'MISS');
  const startedAt = generation;
  const json = res.json.bind(res);
  res.json = (data) => {
    if (res.statusCode === 200 && startedAt === generation) {
      const body = JSON.stringify(data);
      set(key, body, ttl);
      return res.type('application/json').send(body);
    }
    return json(data);
  };
  next();
};

// App middleware: after any successful write, drop the cache. Login/logout-style routes and a user's own
// wishlist do not change anything public, so they are skipped.
const SKIP_CLEAR = /^\/api\/(auth|wishlist)\b/;
const clearOnWrite = (req, res, next) => {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS' || SKIP_CLEAR.test(req.originalUrl)) return next();
  res.on('finish', () => {
    if (res.statusCode < 400) clear();
  });
  next();
};

module.exports = {
  cached,
  clearOnWrite,
  clear,
  setEnabled: (v) => { enabled = Boolean(v); if (!enabled) clear(); },
  stats: () => ({ entries: store.size, bytes })
};
