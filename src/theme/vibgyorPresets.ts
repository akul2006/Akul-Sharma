import type { VibgyorPresetId } from '../types/portfolio.ts';

export interface VibgyorPresetTheme {
  id: VibgyorPresetId;
  name: string;
  subtitle: string;
  swatchHex: string;
  isDark: boolean;
  tokens: {
    bgCanvas: string;
    bgSectionAlt: string;
    bgSectionHero: string;
    bgSectionAbout: string;
    bgSectionProjects: string;
    bgSectionCta: string;
    bgSurface: string;
    bgSurfaceElevated: string;
    bgSubtle: string;
    textPrimary: string;
    textSecondary: string;
    textMuted: string;
    accentPrimary: string;
    accentSecondary: string;
    accentStrong: string;
    accentTint: string;
    accentContrast: string;
    borderHairline: string;
    borderStrong: string;
    labSurface: string;
    labText: string;
    labBorder: string;
  };
}

export const VIBGYOR_PRESETS: VibgyorPresetTheme[] = [
  {
    id: 'violet',
    name: 'Violet',
    subtitle: 'Editorial plum mist with crisp amethyst accents',
    swatchHex: '#7C3AED',
    isDark: false,
    tokens: {
      bgCanvas: '#FAF8FF',
      bgSectionAlt: '#F3EEFF',
      bgSectionHero: 'radial-gradient(circle at 82% 18%, rgba(124, 58, 237, 0.11), transparent 55%), #FAF8FF',
      bgSectionAbout: '#F4F0FC',
      bgSectionProjects: '#FAF8FF',
      bgSectionCta: '#F1ECFB',
      bgSurface: '#FFFFFF',
      bgSurfaceElevated: '#F3EEFF',
      bgSubtle: '#E6DDFB',
      textPrimary: '#1E1433',
      textSecondary: '#3E2F5B',
      textMuted: '#685985',
      accentPrimary: '#6D28D9',
      accentSecondary: '#7C3AED',
      accentStrong: '#5B21B6',
      accentTint: 'rgba(109, 40, 217, 0.1)',
      accentContrast: '#FFFFFF',
      borderHairline: 'rgba(30, 20, 51, 0.11)',
      borderStrong: 'rgba(109, 40, 217, 0.25)',
      labSurface: 'linear-gradient(135deg, #160F29 0%, #241744 100%)',
      labText: '#F8FAFC',
      labBorder: 'rgba(167, 139, 250, 0.24)',
    },
  },
  {
    id: 'indigo',
    name: 'Indigo',
    subtitle: 'Deep midnight slate with crisp indigo contrast',
    swatchHex: '#4F46E5',
    isDark: true,
    tokens: {
      bgCanvas: '#0C1024',
      bgSectionAlt: '#131936',
      bgSectionHero: 'radial-gradient(circle at 80% 18%, rgba(99, 102, 241, 0.18), transparent 55%), #0C1024',
      bgSectionAbout: '#121833',
      bgSectionProjects: '#0E142C',
      bgSectionCta: '#151D3D',
      bgSurface: '#192247',
      bgSurfaceElevated: '#212D5C',
      bgSubtle: '#29376D',
      textPrimary: '#F8FAFC',
      textSecondary: '#CBD5E1',
      textMuted: '#94A3B8',
      accentPrimary: '#6366F1',
      accentSecondary: '#818CF8',
      accentStrong: '#4F46E5',
      accentTint: 'rgba(99, 102, 241, 0.18)',
      accentContrast: '#FFFFFF',
      borderHairline: 'rgba(199, 210, 254, 0.14)',
      borderStrong: 'rgba(129, 140, 248, 0.34)',
      labSurface: 'linear-gradient(135deg, #070A18 0%, #101636 100%)',
      labText: '#F8FAFC',
      labBorder: 'rgba(129, 140, 248, 0.26)',
    },
  },
  {
    id: 'blue',
    name: 'Blue',
    subtitle: 'Architectural ice slate with Electric Blue focus',
    swatchHex: '#2563EB',
    isDark: false,
    tokens: {
      bgCanvas: '#F4F8FF',
      bgSectionAlt: '#EAF2FF',
      bgSectionHero: 'radial-gradient(circle at 82% 18%, rgba(37, 99, 235, 0.12), transparent 55%), #F4F8FF',
      bgSectionAbout: '#ECF3FE',
      bgSectionProjects: '#F7FAFF',
      bgSectionCta: '#E8F0FD',
      bgSurface: '#FFFFFF',
      bgSurfaceElevated: '#EDF4FF',
      bgSubtle: '#DBEAFE',
      textPrimary: '#0F172A',
      textSecondary: '#334155',
      textMuted: '#5B6B82',
      accentPrimary: '#2563EB',
      accentSecondary: '#3B82F6',
      accentStrong: '#1D4ED8',
      accentTint: 'rgba(37, 99, 235, 0.1)',
      accentContrast: '#FFFFFF',
      borderHairline: 'rgba(15, 23, 42, 0.1)',
      borderStrong: 'rgba(37, 99, 235, 0.28)',
      labSurface: 'linear-gradient(135deg, #0B152B 0%, #102448 100%)',
      labText: '#F8FAFC',
      labBorder: 'rgba(96, 165, 250, 0.24)',
    },
  },
  {
    id: 'green',
    name: 'Green',
    subtitle: 'Mineral sage canvas with deep forest emerald',
    swatchHex: '#059669',
    isDark: false,
    tokens: {
      bgCanvas: '#F4FAF7',
      bgSectionAlt: '#E7F4ED',
      bgSectionHero: 'radial-gradient(circle at 82% 18%, rgba(5, 150, 105, 0.11), transparent 55%), #F4FAF7',
      bgSectionAbout: '#EAF6F0',
      bgSectionProjects: '#F6FBF8',
      bgSectionCta: '#E5F2EB',
      bgSurface: '#FFFFFF',
      bgSurfaceElevated: '#ECF7F1',
      bgSubtle: '#D1FAE5',
      textPrimary: '#0B241B',
      textSecondary: '#24473A',
      textMuted: '#4D6E61',
      accentPrimary: '#047857',
      accentSecondary: '#059669',
      accentStrong: '#065F46',
      accentTint: 'rgba(4, 120, 87, 0.1)',
      accentContrast: '#FFFFFF',
      borderHairline: 'rgba(11, 36, 27, 0.11)',
      borderStrong: 'rgba(4, 120, 87, 0.28)',
      labSurface: 'linear-gradient(135deg, #071D15 0%, #0D2D21 100%)',
      labText: '#F8FAFC',
      labBorder: 'rgba(52, 211, 153, 0.24)',
    },
  },
  {
    id: 'yellow',
    name: 'Yellow',
    subtitle: 'Warm parchment ivory with deep ochre gold',
    swatchHex: '#CA8A04',
    isDark: false,
    tokens: {
      bgCanvas: '#FEFDF6',
      bgSectionAlt: '#FBF6E3',
      bgSectionHero: 'radial-gradient(circle at 82% 18%, rgba(202, 138, 4, 0.11), transparent 55%), #FEFDF6',
      bgSectionAbout: '#FAF4DD',
      bgSectionProjects: '#FEFDF7',
      bgSectionCta: '#F7EED2',
      bgSurface: '#FFFFFF',
      bgSurfaceElevated: '#FBF6E5',
      bgSubtle: '#FEF08A',
      textPrimary: '#1F1A0C',
      textSecondary: '#443B21',
      textMuted: '#6B6042',
      accentPrimary: '#A16207',
      accentSecondary: '#CA8A04',
      accentStrong: '#854D0E',
      accentTint: 'rgba(161, 98, 7, 0.11)',
      accentContrast: '#FFFFFF',
      borderHairline: 'rgba(31, 26, 12, 0.12)',
      borderStrong: 'rgba(161, 98, 7, 0.3)',
      labSurface: 'linear-gradient(135deg, #1B160B 0%, #2B220F 100%)',
      labText: '#FEFCE8',
      labBorder: 'rgba(250, 204, 21, 0.24)',
    },
  },
  {
    id: 'orange',
    name: 'Orange',
    subtitle: 'Warm sandstone paper with terracotta copper accents',
    swatchHex: '#EA580C',
    isDark: false,
    tokens: {
      bgCanvas: '#FFF8F3',
      bgSectionAlt: '#FDEEE3',
      bgSectionHero: 'radial-gradient(circle at 82% 18%, rgba(234, 88, 12, 0.1), transparent 55%), #FFF8F3',
      bgSectionAbout: '#FCEFE6',
      bgSectionProjects: '#FFF9F5',
      bgSectionCta: '#FAE9DC',
      bgSurface: '#FFFFFF',
      bgSurfaceElevated: '#FDF1E8',
      bgSubtle: '#FED7AA',
      textPrimary: '#24140B',
      textSecondary: '#4A2F20',
      textMuted: '#735341',
      accentPrimary: '#C2410C',
      accentSecondary: '#EA580C',
      accentStrong: '#9A3412',
      accentTint: 'rgba(194, 65, 12, 0.1)',
      accentContrast: '#FFFFFF',
      borderHairline: 'rgba(36, 20, 11, 0.11)',
      borderStrong: 'rgba(194, 65, 12, 0.28)',
      labSurface: 'linear-gradient(135deg, #1F110A 0%, #311A0F 100%)',
      labText: '#FFF7ED',
      labBorder: 'rgba(251, 146, 60, 0.25)',
    },
  },
  {
    id: 'red',
    name: 'Red',
    subtitle: 'Editorial alabaster rose with deep crimson focus',
    swatchHex: '#DC2626',
    isDark: false,
    tokens: {
      bgCanvas: '#FFF6F6',
      bgSectionAlt: '#FDEAEA',
      bgSectionHero: 'radial-gradient(circle at 82% 18%, rgba(220, 38, 38, 0.1), transparent 55%), #FFF6F6',
      bgSectionAbout: '#FCECEC',
      bgSectionProjects: '#FFF8F8',
      bgSectionCta: '#FAE3E3',
      bgSurface: '#FFFFFF',
      bgSurfaceElevated: '#FDF0F0',
      bgSubtle: '#FECACA',
      textPrimary: '#260E10',
      textSecondary: '#4D2327',
      textMuted: '#75464B',
      accentPrimary: '#B91C1C',
      accentSecondary: '#DC2626',
      accentStrong: '#991B1B',
      accentTint: 'rgba(185, 28, 28, 0.1)',
      accentContrast: '#FFFFFF',
      borderHairline: 'rgba(38, 14, 16, 0.11)',
      borderStrong: 'rgba(185, 28, 28, 0.28)',
      labSurface: 'linear-gradient(135deg, #210C0E 0%, #341216 100%)',
      labText: '#FEF2F2',
      labBorder: 'rgba(248, 113, 113, 0.24)',
    },
  },
];

export function getVibgyorPreset(id?: string): VibgyorPresetTheme {
  return VIBGYOR_PRESETS.find((p) => p.id === id) ?? VIBGYOR_PRESETS[2];
}

export function applyVibgyorPresetVariables(root: HTMLElement, preset: VibgyorPresetTheme): void {
  const t = preset.tokens;
  root.style.setProperty('--bg-canvas', t.bgCanvas);
  root.style.setProperty('--bg-section-alt', t.bgSectionAlt);
  root.style.setProperty('--bg-section-hero', t.bgSectionHero);
  root.style.setProperty('--bg-section-about', t.bgSectionAbout);
  root.style.setProperty('--bg-section-projects', t.bgSectionProjects);
  root.style.setProperty('--bg-section-cta', t.bgSectionCta);
  root.style.setProperty('--bg-surface', t.bgSurface);
  root.style.setProperty('--bg-surface-elevated', t.bgSurfaceElevated);
  root.style.setProperty('--bg-subtle', t.bgSubtle);
  root.style.setProperty('--text-primary', t.textPrimary);
  root.style.setProperty('--text-secondary', t.textSecondary);
  root.style.setProperty('--text-muted', t.textMuted);
  root.style.setProperty('--accent-primary', t.accentPrimary);
  root.style.setProperty('--accent-secondary', t.accentSecondary);
  root.style.setProperty('--accent-strong', t.accentStrong);
  root.style.setProperty('--accent-tint', t.accentTint);
  root.style.setProperty('--accent-contrast', t.accentContrast);
  root.style.setProperty('--border-hairline', t.borderHairline);
  root.style.setProperty('--border-strong', t.borderStrong);
  root.style.setProperty('--lab-surface', t.labSurface);
  root.style.setProperty('--lab-text', t.labText);
  root.style.setProperty('--lab-border', t.labBorder);
}

export function clearVibgyorPresetVariables(root: HTMLElement): void {
  const vars = [
    '--bg-canvas',
    '--bg-section-alt',
    '--bg-section-hero',
    '--bg-section-about',
    '--bg-section-projects',
    '--bg-section-cta',
    '--bg-surface',
    '--bg-surface-elevated',
    '--bg-subtle',
    '--text-primary',
    '--text-secondary',
    '--text-muted',
    '--accent-primary',
    '--accent-secondary',
    '--accent-strong',
    '--accent-tint',
    '--accent-contrast',
    '--border-hairline',
    '--border-strong',
    '--lab-surface',
    '--lab-text',
    '--lab-border',
  ];
  vars.forEach((v) => root.style.removeProperty(v));
}
