import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Smartphone } from 'lucide-react';
import { SafeImage } from './SafeImage.tsx';

interface DeviceMockupProps {
  appName: string;
  screenshots: string[];
  compact?: boolean;
  hideInternalPager?: boolean;
}

export function DeviceMockup({
  appName,
  screenshots,
  compact = false,
  hideInternalPager = false,
}: DeviceMockupProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const validShots = screenshots.filter(Boolean);

  useEffect(() => {
    setActiveIndex(0);
  }, [appName, validShots.length]);

  const currentShot = validShots[activeIndex] ?? '';
  const widthClass = compact ? 'w-[220px] sm:w-[240px]' : 'w-[250px] sm:w-[280px]';

  return (
    <div className="flex flex-col items-center">
      <div
        className={`${widthClass} relative rounded-[36px] p-[10px] bg-slate-900 border border-slate-700/80 shadow-2xl`}
      >
        {/* Subtle side hardware keys */}
        <span
          aria-hidden="true"
          className="hidden sm:block absolute -right-[3px] top-24 w-[3px] h-10 rounded-r bg-slate-700"
        />
        <span
          aria-hidden="true"
          className="hidden sm:block absolute -right-[3px] top-38 w-[3px] h-14 rounded-r bg-slate-700"
        />

        {/* Inner screen bezel (9:19 portrait smartphone aspect ratio) */}
        <div className="relative rounded-[28px] overflow-hidden bg-slate-950 aspect-[9/19] border border-slate-800">
          {/* Punch-hole camera */}
          <div
            aria-hidden="true"
            className="absolute top-2.5 left-1/2 -translate-x-1/2 z-10 w-3 h-3 rounded-full bg-slate-950 border border-slate-800"
          />

          {currentShot ? (
            <SafeImage
              src={currentShot}
              alt={`${appName} screenshot ${activeIndex + 1}`}
              className="w-full h-full object-contain bg-slate-950"
              fallbackVariant="android"
              fallbackTitle={appName}
              loading="eager"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center px-6 py-8 text-center bg-slate-950 text-slate-200">
              <div className="w-12 h-12 rounded-2xl bg-blue-500/15 text-blue-400 flex items-center justify-center mb-4 border border-blue-500/25">
                <Smartphone className="w-6 h-6" aria-hidden="true" />
              </div>
              <p className="text-[11px] font-mono-tabular tracking-wide text-blue-400 mb-1.5">
                Android Studio · Kotlin
              </p>
              <p className="text-sm font-semibold text-slate-100 leading-snug text-balance">
                {appName}
              </p>
              <p className="text-xs text-slate-400 mt-2.5 leading-relaxed">
                Portrait screenshot slot ready. Upload real app screens via Admin.
              </p>
            </div>
          )}

          {/* Gesture indicator bar */}
          <div
            aria-hidden="true"
            className="absolute bottom-2 left-1/2 -translate-x-1/2 w-20 h-1 rounded-full bg-white/35"
          />
        </div>
      </div>

      {!hideInternalPager && validShots.length > 1 && (
        <div className="mt-4 flex items-center gap-3">
          <button
            type="button"
            onClick={() =>
              setActiveIndex((prev) => (prev - 1 + validShots.length) % validShots.length)
            }
            aria-label="Previous screenshot"
            className="w-10 h-10 rounded-lg border flex items-center justify-center transition-colors cursor-pointer"
            style={{
              borderColor: 'var(--lab-border, var(--border-hairline))',
              color: 'inherit',
            }}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-mono-tabular opacity-85">
            {activeIndex + 1} / {validShots.length}
          </span>
          <button
            type="button"
            onClick={() => setActiveIndex((prev) => (prev + 1) % validShots.length)}
            aria-label="Next screenshot"
            className="w-10 h-10 rounded-lg border flex items-center justify-center transition-colors cursor-pointer"
            style={{
              borderColor: 'var(--lab-border, var(--border-hairline))',
              color: 'inherit',
            }}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
