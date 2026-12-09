import { useEffect, useState } from 'react';

const FALLBACK_SVG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="0 0 300 300">
      <rect width="300" height="300" fill="#F3F4F6"/>
      <rect x="95" y="95" width="110" height="82" rx="10" fill="none" stroke="#CBD5E1" stroke-width="6"/>
      <circle cx="125" cy="122" r="9" fill="#CBD5E1"/>
      <path d="M105 168 L138 136 L163 158 L180 143 L197 168 Z" fill="#CBD5E1"/>
      <text x="150" y="210" text-anchor="middle" font-family="sans-serif" font-size="14" fill="#94A3B8">No Image</text>
    </svg>`
  );

interface ProductImageProps {
  src: string;
  alt: string;
  className?: string;
  loading?: 'lazy' | 'eager';
}

export function ProductImage({
  src,
  alt,
  className = '',
  loading = 'lazy',
}: ProductImageProps) {
  const [imgSrc, setImgSrc] = useState<string>(src || FALLBACK_SVG);

  useEffect(() => {
    setImgSrc(src || FALLBACK_SVG);
  }, [src]);

  return (
    <img
      src={imgSrc}
      alt={alt}
      loading={loading}
      decoding="async"
      onError={() => {
        if (imgSrc !== FALLBACK_SVG) {
          setImgSrc(FALLBACK_SVG);
        }
      }}
      className={className}
    />
  );
}
