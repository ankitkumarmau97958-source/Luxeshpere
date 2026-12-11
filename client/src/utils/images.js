import api from './api';

const CLD_UPLOAD = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(?!(?:[a-z]{1,3}_[^/]*,?)+\/)(.*)$/;

// Demo images used to come from cdn.dummyjson.com; the app now serves its own copies. Old links
// (e.g. in a cart saved in the browser) are mapped here. Keep in step with server/utils/localImages.js.
const DEMO = /^https?:\/\/cdn\.dummyjson\.com\/product-images\/(.+)$/i;
export const localImage = (src) => {
  const m = typeof src === 'string' && DEMO.exec(src);
  return m ? `/img/products/${m[1].toLowerCase().replace(/[^a-z0-9/._-]/g, '')}` : src;
};

// For Cloudinary images, ask the CDN for a resized copy in the best format the browser supports
// (WebP/AVIF) at automatic quality. Any other URL is returned unchanged.
export function imgUrl(src, width = 600) {
  if (!src || typeof src !== 'string') return src;
  if (DEMO.test(src)) return localImage(src);
  const m = CLD_UPLOAD.exec(src);
  if (!m) return src;
  return `${m[1]}f_auto,q_auto,c_limit,w_${Math.round(width)}/${m[2]}`;
}

// Shrink an image in the browser before upload (keeps uploads fast and the free quota small).
export const shrinkImage = (file, max = 1600, quality = 0.85) =>
  new Promise((resolve, reject) => {
    if (!file.type?.startsWith('image/')) return reject(new Error(`"${file.name}" is not an image`));
    const img = new Image();
    const reader = new FileReader();
    reader.onload = () => { img.src = reader.result; };
    reader.onerror = reject;
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => reject(new Error(`"${file.name}" is not a valid image`));
    reader.readAsDataURL(file);
  });

// Uploads images and returns their URLs. With Cloudinary set up on the server, files go straight to
// Cloudinary with a signed request; otherwise they are kept small and stored inline (data URLs).
export async function uploadImages(files) {
  const { data: sig } = await api.get('/admin/upload-signature');
  if (!sig.configured) return Promise.all(files.map((f) => shrinkImage(f, 900, 0.8)));

  return Promise.all(
    files.map(async (file) => {
      const body = new FormData();
      body.append('file', await shrinkImage(file));
      body.append('api_key', sig.apiKey);
      body.append('timestamp', String(sig.timestamp));
      body.append('folder', sig.folder);
      body.append('signature', sig.signature);
      const res = await fetch(sig.uploadUrl, { method: 'POST', body });
      const out = await res.json().catch(() => ({}));
      if (!res.ok || !out.secure_url) throw new Error(out.error?.message || `Upload of "${file.name}" failed`);
      return out.secure_url;
    })
  );
}
