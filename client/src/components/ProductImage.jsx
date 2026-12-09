import { useState } from 'react';
import { MdImageNotSupported } from 'react-icons/md';
import { imgUrl } from '../utils/images';

// Product image with a graceful fallback when the URL is missing or broken.
export default function ProductImage({ src, alt, className, style, width = 500 }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) {
    return (
      <div className={`ph ${className || ''}`} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8', width: '100%', height: '100%', ...style }} role="img" aria-label={alt}>
        <MdImageNotSupported size={32} aria-hidden="true" />
      </div>
    );
  }
  return <img src={imgUrl(src, width)} alt={alt} className={className} style={style} loading="lazy" onError={() => setBroken(true)} />;
}
