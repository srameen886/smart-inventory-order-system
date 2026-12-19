import { useEffect, useState } from 'react';
import { PLACEHOLDER_PRODUCT_IMAGE } from '../../utils/formatters';

// Last-resort fallback that needs no network, so a broken placeholder can never loop or show a broken icon.
const INLINE_FALLBACK =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="450" viewBox="0 0 600 450">' +
      '<rect width="600" height="450" fill="#f1f5f9"/>' +
      '<g fill="none" stroke="#94a3b8" stroke-width="12" stroke-linecap="round" stroke-linejoin="round">' +
      '<rect x="230" y="165" width="140" height="120" rx="14"/>' +
      '<circle cx="268" cy="203" r="12"/>' +
      '<path d="M236 270l46-44 34 30 24-20 30 34"/></g></svg>'
  );

/**
 * <img> that falls back gracefully: product image -> placeholder -> inline icon.
 * Handles missing URLs (legacy products) and Cloudinary/CDN load failures.
 */
export default function SafeImage({ src, alt = '', ...props }) {
  const sources = [src, PLACEHOLDER_PRODUCT_IMAGE, INLINE_FALLBACK].filter(Boolean);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    setIndex(0);
  }, [src]);

  return (
    <img
      loading="lazy"
      {...props}
      src={sources[Math.min(index, sources.length - 1)]}
      alt={alt}
      onError={() => setIndex((i) => Math.min(i + 1, sources.length - 1))}
    />
  );
}
