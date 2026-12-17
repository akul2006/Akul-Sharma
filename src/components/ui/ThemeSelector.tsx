import React, { useEffect, useRef, useState } from 'react';
import { Check, Moon, Palette, RotateCcw, Sparkles, Sun } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext.tsx';
import { VIBGYOR_PRESETS, getVibgyorPreset } from '../../theme/vibgyorPresets.ts';
import type { ThemeMode } from '../../types/portfolio.ts';

const MODE_OPTIONS: Array<{ id: ThemeMode; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'multicolor', label: 'Multicolor', icon: Palette },
  { id: 'vibgyor', label: 'VIBGYOR', icon: Sparkles },
];

export function ThemeSelector() {
  const {
    theme,
    vibgyorPreset,
    hasVisitorOverride,
    setVisitorTheme,
    setVisitorVibgyorPreset,
    resetVisitorThemeToSiteDefault,
  } = useTheme();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const currentOption = MODE_OPTIONS.find((m) => m.id === theme) ?? MODE_OPTIONS[0];
  const CurrentIcon = currentOption.icon;
  const activePreset = getVibgyorPreset(vibgyorPreset);

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`Change appearance theme (current: ${
          theme === 'vibgyor' ? `VIBGYOR ${activePreset.name}` : currentOption.label
        })`}
        className="h-10 px-3.5 rounded-lg border text-xs font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
          color: 'var(--text-primary)',
          outlineColor: 'var(--accent-primary)',
        }}
      >
        <CurrentIcon className="w-3.5 h-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">
          {theme === 'vibgyor' ? `VIBGYOR · ${activePreset.name}` : currentOption.label}
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Theme mode and VIBGYOR preset selection"
          className="absolute right-0 mt-2 w-72 sm:w-80 rounded-xl border p-4 shadow-xl z-50"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-primary)',
          }}
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold tracking-wide" style={{ color: 'var(--text-muted)' }}>
              Theme Mode
            </span>
            {hasVisitorOverride && (
              <button
                type="button"
                onClick={resetVisitorThemeToSiteDefault}
                className="text-xs flex items-center gap-1 hover:underline cursor-pointer"
                style={{ color: 'var(--accent-primary)' }}
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                Site default
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            {MODE_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = theme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setVisitorTheme(opt.id)}
                  aria-pressed={active}
                  className="flex items-center justify-between px-3 py-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--accent-tint)' : 'var(--bg-surface-elevated)',
                    borderColor: active ? 'var(--accent-primary)' : 'var(--border-hairline)',
                    color: active ? 'var(--accent-primary)' : 'var(--text-primary)',
                  }}
                >
                  <span className="flex items-center gap-2">
                    <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    {opt.label}
                  </span>
                  {active && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                </button>
              );
            })}
          </div>

          {theme === 'vibgyor' && (
            <div
              className="mt-4 pt-3.5 border-t space-y-2.5"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold" style={{ color: 'var(--text-muted)' }}>
                  VIBGYOR Background Presets
                </span>
                <span className="text-[11px] font-medium" style={{ color: 'var(--accent-primary)' }}>
                  {activePreset.name}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="VIBGYOR Presets">
                {VIBGYOR_PRESETS.map((preset) => {
                  const selected = vibgyorPreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setVisitorVibgyorPreset(preset.id)}
                      aria-pressed={selected}
                      className="flex items-center justify-between px-2.5 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer"
                      style={{
                        backgroundColor: selected ? 'var(--accent-tint)' : 'var(--bg-surface-elevated)',
                        borderColor: selected ? 'var(--accent-primary)' : 'var(--border-hairline)',
                        color: selected ? 'var(--accent-primary)' : 'var(--text-primary)',
                      }}
                    >
                      <span className="flex items-center gap-2">
                        <span
                          className="w-3.5 h-3.5 rounded-full border shrink-0"
                          style={{
                            backgroundColor: preset.swatchHex,
                            borderColor: 'rgba(255,255,255,0.45)',
                          }}
                          aria-hidden="true"
                        />
                        {preset.name}
                      </span>
                      {selected && <Check className="w-3 h-3 shrink-0" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
