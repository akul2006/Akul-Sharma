import React, { useEffect, useState } from 'react';
import { ImageOff, Smartphone, User } from 'lucide-react';

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  objectPosition?: string;
  fallbackTitle?: string;
  fallbackVariant?: 'portrait' | 'android' | 'editorial';
  loading?: 'eager' | 'lazy';
}

export function SafeImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  objectPosition = 'center center',
  fallbackTitle,
  fallbackVariant = 'editorial',
  loading = 'lazy',
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    const Icon =
      fallbackVariant === 'portrait'
        ? User
        : fallbackVariant === 'android'
        ? Smartphone
        : ImageOff;

    return (
      <div
        role="img"
        aria-label={alt}
        className="w-full h-full flex flex-col items-center justify-center p-6 text-center select-none"
        style={{
          background:
            'linear-gradient(145deg, var(--bg-surface-elevated) 0%, var(--bg-surface) 100%)',
          color: 'var(--text-muted)',
        }}
      >
        <div
          className="w-12 h-12 rounded-xl flex items-center justify-center mb-3 border"
          style={{
            borderColor: 'var(--border-hairline)',
            backgroundColor: 'var(--accent-tint)',
            color: 'var(--accent-primary)',
          }}
        >
          <Icon className="w-5 h-5" aria-hidden="true" />
        </div>
        <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
          {fallbackTitle || alt}
        </p>
        <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
          Replaceable visual slot
        </p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      style={{ objectPosition }}
    />
  );
}
