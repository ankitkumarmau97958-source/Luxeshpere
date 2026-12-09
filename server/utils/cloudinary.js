// Cloudinary image hosting (free plan) for admin uploads.
// The browser uploads straight to Cloudinary using a short-lived signature from our API, so the
// file never passes through this server and the API secret never reaches the browser.
//
// Configure with either CLOUDINARY_URL=cloudinary://<api_key>:<api_secret>@<cloud_name>
// or the three variables CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET.
const crypto = require('crypto');

const config = () => {
  const url = process.env.CLOUDINARY_URL;
  if (url) {
    const m = /^cloudinary:\/\/([^:]+):([^@]+)@(.+)$/.exec(url.trim());
    if (m) return { apiKey: m[1], apiSecret: m[2], cloudName: m[3] };
  }
  const { CLOUDINARY_CLOUD_NAME: cloudName, CLOUDINARY_API_KEY: apiKey, CLOUDINARY_API_SECRET: apiSecret } = process.env;
  return cloudName && apiKey && apiSecret ? { cloudName, apiKey, apiSecret } : null;
};

// Cloudinary's signature: the parameters sorted by name as "a=1&b=2", followed by the secret, SHA-1 hashed.
const sign = (params, secret) => {
  const toSign = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  return crypto.createHash('sha1').update(toSign + secret).digest('hex');
};

const FOLDER = process.env.CLOUDINARY_FOLDER || 'luxesphere/products';

// Everything the browser needs for one signed upload (valid for about an hour).
const uploadSignature = () => {
  const c = config();
  if (!c) return { configured: false };
  const params = { folder: FOLDER, timestamp: Math.floor(Date.now() / 1000) };
  return {
    configured: true,
    cloudName: c.cloudName,
    apiKey: c.apiKey,
    ...params,
    signature: sign(params, c.apiSecret),
    uploadUrl: `https://api.cloudinary.com/v1_1/${c.cloudName}/image/upload`
  };
};

module.exports = { config, sign, uploadSignature };
