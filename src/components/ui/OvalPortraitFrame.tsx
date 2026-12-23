import React from 'react';
import { SafeImage } from './SafeImage.tsx';

interface OvalPortraitFrameProps {
  src: string;
  alt: string;
  fallbackTitle: string;
  photoObjectPosition?: string;
}

/**
 * Shared vertically elongated oval portrait frame (0.73 width-to-height ratio)
 * used identically across the Home hero and About introduction sections.
 */
export function OvalPortraitFrame({
  src,
  alt,
  fallbackTitle,
  photoObjectPosition,
}: OvalPortraitFrameProps) {
  const calibratedPosition =
    !photoObjectPosition || photoObjectPosition === 'center top'
      ? '50% 22%'
      : photoObjectPosition;

  return (
    <div className="relative w-48 sm:w-56 md:w-64 lg:w-[270px] xl:w-[295px] aspect-[73/100] flex items-center justify-center shrink-0">
      {/* Outer theme-reactive atmospheric radial bloom */}
      <div
        aria-hidden="true"
        className="portrait-ambient-aura pointer-events-none absolute -inset-6 sm:-inset-8 rounded-[50%] blur-3xl"
        style={{
          opacity: 'var(--portrait-glow-opacity, 0.38)',
          background:
            'radial-gradient(ellipse at 38% 36%, var(--accent-primary) 0%, color-mix(in srgb, var(--accent-secondary) 75%, transparent) 46%, transparent 74%)',
        }}
      />
      {/* Inner soft luminous halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-2 rounded-[50%] blur-xl"
        style={{
          background:
            'radial-gradient(ellipse, color-mix(in srgb, var(--accent-primary) 34%, transparent) 0%, transparent 72%)',
        }}
      />
      {/* Crisp Vertical Oval Frame */}
      <div
        className="relative z-10 w-full h-full rounded-[50%] border-2 p-1.5"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'color-mix(in srgb, var(--accent-primary) 38%, var(--border-strong))',
          boxShadow:
            '0 14px 38px -10px color-mix(in srgb, var(--accent-primary) 34%, transparent)',
        }}
      >
        <div className="w-full h-full rounded-[50%] overflow-hidden">
          <SafeImage
            src={src}
            alt={alt}
            objectPosition={calibratedPosition}
            fallbackVariant="portrait"
            fallbackTitle={fallbackTitle}
            loading="eager"
            className="w-full h-full object-cover"
          />
        </div>
      </div>
    </div>
  );
}
