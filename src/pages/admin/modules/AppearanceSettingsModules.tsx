import React, { useState } from 'react';
import { Check, Moon, Palette, Save, Sparkles, Sun, Trash2 } from 'lucide-react';
import type {
  ContactInquiry,
  SectionHeadings,
  SiteSettings,
  ThemeMode,
  VibgyorPresetId,
} from '../../../types/portfolio.ts';
import { DEFAULT_SECTION_HEADINGS } from '../../../data/initialPortfolio.ts';
import { VIBGYOR_PRESETS, getVibgyorPreset } from '../../../theme/vibgyorPresets.ts';
import { useTheme } from '../../../context/ThemeContext.tsx';
import { TwoFactorSecuritySection } from '../components/TwoFactorSecuritySection.tsx';

export function AppearanceStudioModule({
  initial,
  saving,
  onSave,
}: {
  initial: SiteSettings;
  saving: boolean;
  onSave: (next: SiteSettings) => Promise<void>;
}) {
  const { resetVisitorThemeToSiteDefault, setVisitorVibgyorPreset, setVisitorTheme } = useTheme();
  const [form, setForm] = useState<SiteSettings>(initial);

  const headings: Required<SectionHeadings> = {
    ...DEFAULT_SECTION_HEADINGS,
    ...(form.sectionHeadings ?? {}),
  };

  const updateHeading = (key: keyof SectionHeadings, value: string) => {
    setForm((prev) => ({
      ...prev,
      sectionHeadings: {
        ...(prev.sectionHeadings ?? {}),
        [key]: value,
      },
    }));
  };

  const HEADING_GROUPS: Array<{
    group: string;
    fields: Array<{ key: keyof SectionHeadings; label: string }>;
  }> = [
    {
      group: 'Home Page',
      fields: [
        { key: 'homeAboutEyebrow', label: 'About Preview Eyebrow' },
        { key: 'homeAboutHeading', label: 'About Preview Heading' },
        { key: 'homeProjectsEyebrow', label: 'Projects Eyebrow' },
        { key: 'homeProjectsHeading', label: 'Projects Heading' },
        { key: 'homeAndroidLabHeading', label: 'Android Lab Heading' },
        { key: 'homeAchievementEyebrow', label: 'Achievement Card Eyebrow' },
        { key: 'homeContactEyebrow', label: 'Contact Card Eyebrow' },
        { key: 'homeContactHeading', label: 'Contact Card Heading' },
      ],
    },
    {
      group: 'About Page',
      fields: [
        { key: 'aboutEducationHeading', label: 'Education Section Heading' },
        { key: 'aboutJourneyHeading', label: 'Development Journey Heading' },
        { key: 'aboutApproachHeading', label: 'How I Approach Work Heading' },
        { key: 'aboutInterestsHeading', label: 'Interests & Future Path Heading' },
        { key: 'aboutExploringHeading', label: 'Currently Exploring Heading' },
        { key: 'aboutTechStackHeading', label: 'Technology Stack Heading' },
      ],
    },
    {
      group: 'Projects & Android Lab',
      fields: [
        { key: 'projectsPageHeading', label: 'Projects Page Main Heading' },
        { key: 'projectsOverviewHeading', label: 'Projects Overview Heading' },
        { key: 'androidLabPageHeading', label: 'Android Lab Page Heading' },
        { key: 'androidLabCatalogHeading', label: 'Android Lab Catalog Heading' },
      ],
    },
    {
      group: 'Achievements, Certificates & Contact',
      fields: [
        { key: 'achievementsPageHeading', label: 'Achievements & Certifications Page Heading' },
        { key: 'achievementsSectionHeading', label: 'Achievements Section Heading' },
        { key: 'certificationsSectionHeading', label: 'Featured Certifications Heading' },
        { key: 'otherCertificationsHeading', label: 'Other Certifications Heading' },
        { key: 'contactPageHeading', label: 'Contact Page Main Heading' },
        { key: 'contactChannelsHeading', label: 'Verified Channels Heading' },
      ],
    },
  ];

  const selectedPreset = getVibgyorPreset(form.vibgyorPreset);

  const previewTokens =
    form.defaultTheme === 'dark'
      ? {
          bg: '#0B1120',
          surface: '#18263A',
          text: '#F8FAFC',
          muted: '#CBD5E1',
          primary: '#3B82F6',
          onPrimary: '#FFFFFF',
        }
      : form.defaultTheme === 'multicolor'
      ? {
          bg: '#D7E6FD',
          surface: '#FFFFFF',
          text: '#0F172A',
          muted: '#1E293B',
          primary: '#1D4ED8',
          onPrimary: '#FFFFFF',
        }
      : form.defaultTheme === 'vibgyor'
      ? {
          bg: selectedPreset.tokens.bgCanvas,
          surface: selectedPreset.tokens.bgSurface,
          text: selectedPreset.tokens.textPrimary,
          muted: selectedPreset.tokens.textMuted,
          primary: selectedPreset.tokens.accentPrimary,
          onPrimary: selectedPreset.tokens.accentContrast,
        }
      : {
          bg: '#F8FAFC',
          surface: '#FFFFFF',
          text: '#0F172A',
          muted: '#64748B',
          primary: '#3B82F6',
          onPrimary: '#FFFFFF',
        };

  const selectVibgyorPreset = (presetId: VibgyorPresetId) => {
    setForm((prev) => ({
      ...prev,
      defaultTheme: 'vibgyor',
      vibgyorPreset: presetId,
    }));
  };

  const handleSave = async () => {
    await onSave({ ...form, updatedAt: new Date().toISOString() });
    // Also preview the saved site default immediately for the admin
    resetVisitorThemeToSiteDefault();
  };

  const handlePreviewInSession = () => {
    if (form.defaultTheme === 'vibgyor') {
      setVisitorVibgyorPreset(form.vibgyorPreset);
    } else {
      setVisitorTheme(form.defaultTheme);
    }
  };

  const modes: Array<{ id: ThemeMode; label: string; desc: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'light', label: 'Light', desc: 'Clean editorial off-white & crisp typography', icon: Sun },
    { id: 'dark', label: 'Dark', desc: 'Layered navy slate with Electric Blue accents', icon: Moon },
    { id: 'multicolor', label: 'Multicolor', desc: 'Distinct coordinated section washes across homepage', icon: Palette },
    { id: 'vibgyor', label: 'VIBGYOR', desc: 'Seven curated V-I-B-G-Y-O-R theme presets', icon: Sparkles },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
            Appearance Studio
          </h2>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            Set the default public appearance for new visitors and choose from curated VIBGYOR presets.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handlePreviewInSession}
            className="px-4 py-2.5 rounded-lg border text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
          >
            Apply to Current View
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-60"
            style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-contrast)' }}
          >
            <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Site Default'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 space-y-6">
          <div
            className="rounded-2xl border p-6 space-y-4"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
          >
            <h3 className="font-display text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
              Default Public Theme Mode
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {modes.map((m) => {
                const Icon = m.icon;
                const active = form.defaultTheme === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setForm({ ...form, defaultTheme: m.id })}
                    className="p-4 rounded-xl border text-left transition-colors cursor-pointer space-y-1.5"
                    style={{
                      backgroundColor: active ? 'var(--accent-tint)' : 'var(--bg-surface-elevated)',
                      borderColor: active ? 'var(--accent-primary)' : 'var(--border-hairline)',
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                        <Icon className="w-4 h-4" /> {m.label}
                      </span>
                      {active && <Check className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />}
                    </div>
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      {m.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className="rounded-2xl border p-6 space-y-4"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
                  VIBGYOR Background Presets
                </h3>
                <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                  Selecting a preset switches the default mode to VIBGYOR with verified contrast and cohesive surface tokens.
                </p>
              </div>
              <span className="text-xs font-semibold" style={{ color: 'var(--accent-primary)' }}>
                Active Preset: {selectedPreset.name}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {VIBGYOR_PRESETS.map((preset) => {
                const isSelected = form.vibgyorPreset === preset.id;
                const isActiveMode = form.defaultTheme === 'vibgyor' && isSelected;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => selectVibgyorPreset(preset.id)}
                    aria-pressed={isActiveMode}
                    className="p-3.5 rounded-xl border text-left transition-colors cursor-pointer flex items-start gap-3"
                    style={{
                      backgroundColor: isActiveMode ? 'var(--accent-tint)' : 'var(--bg-canvas)',
                      borderColor: isActiveMode ? 'var(--accent-primary)' : 'var(--border-hairline)',
                    }}
                  >
                    <div className="flex flex-col gap-1 shrink-0 pt-0.5" aria-hidden="true">
                      <span
                        className="w-7 h-7 rounded-lg border shadow-xs"
                        style={{
                          backgroundColor: preset.swatchHex,
                          borderColor: 'rgba(255,255,255,0.35)',
                        }}
                      />
                      <div className="flex gap-0.5">
                        <span
                          className="w-3 h-1.5 rounded-xs border"
                          style={{
                            backgroundColor: preset.tokens.bgCanvas,
                            borderColor: 'var(--border-hairline)',
                          }}
                        />
                        <span
                          className="w-3 h-1.5 rounded-xs"
                          style={{ backgroundColor: preset.tokens.accentSecondary }}
                        />
                      </div>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                          {preset.name}
                        </span>
                        {isActiveMode && (
                          <Check className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-primary)' }} />
                        )}
                      </div>
                      <p className="text-xs mt-0.5 leading-snug" style={{ color: 'var(--text-muted)' }}>
                        {preset.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Live Theme Preview Card */}
        <div
          className="xl:col-span-5 rounded-2xl border p-6 space-y-4"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
        >
          <p className="text-xs font-semibold" style={{ color: 'var(--accent-primary)' }}>
            Live Appearance Preview ({form.defaultTheme === 'vibgyor' ? `VIBGYOR · ${selectedPreset.name.toUpperCase()}` : form.defaultTheme.toUpperCase()})
          </p>

          <div
            className="rounded-2xl border p-6 space-y-5 transition-colors"
            style={{
              backgroundColor: previewTokens.bg,
              color: previewTokens.text,
              borderColor: 'rgba(148, 163, 184, 0.25)',
            }}
          >
            <div className="flex items-center justify-between">
              <span className="font-display font-bold text-base">
                AKUL SHARMA<span style={{ color: previewTokens.primary }}>.</span>
              </span>
              <span className="text-xs opacity-70">Projects · Android Lab</span>
            </div>

            <div
              className="rounded-xl p-5 border space-y-3"
              style={{
                backgroundColor: previewTokens.surface,
                borderColor: 'rgba(148, 163, 184, 0.2)',
              }}
            >
              <p className="font-display text-xl font-bold">Building ideas into reality.</p>
              <p className="text-xs leading-relaxed opacity-80">
                Curious mind. Ambitious builder. Previewing typography, surface elevation, and button contrast.
              </p>
              <div className="pt-1 flex gap-2">
                <span
                  className="px-3.5 py-2 rounded-lg text-xs font-semibold"
                  style={{
                    backgroundColor: previewTokens.primary,
                    color: previewTokens.onPrimary,
                  }}
                >
                  Explore My Work
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function WebsiteSettingsModule({
  initial,
  inquiries,
  persistenceMode,
  saving,
  onSave,
  onDeleteInquiry,
}: {
  initial: SiteSettings;
  inquiries: ContactInquiry[];
  persistenceMode: 'prototype-local' | 'supabase';
  saving: boolean;
  onSave: (next: SiteSettings) => Promise<void>;
  onDeleteInquiry: (id: string) => Promise<void>;
}) {
  const [form, setForm] = useState<SiteSettings>(initial);

  const headings: Required<SectionHeadings> = {
    ...DEFAULT_SECTION_HEADINGS,
    ...(form.sectionHeadings ?? {}),
  };

  const updateHeading = (key: keyof SectionHeadings, value: string) => {
    setForm((prev) => ({
      ...prev,
      sectionHeadings: {
        ...(prev.sectionHeadings ?? {}),
        [key]: value,
      },
    }));
  };

  const HEADING_GROUPS: Array<{
    group: string;
    fields: Array<{ key: keyof SectionHeadings; label: string }>;
  }> = [
    {
      group: 'Home Page',
      fields: [
        { key: 'homeAboutEyebrow', label: 'About Preview Eyebrow' },
        { key: 'homeAboutHeading', label: 'About Preview Heading' },
        { key: 'homeProjectsEyebrow', label: 'Projects Eyebrow' },
        { key: 'homeProjectsHeading', label: 'Projects Heading' },
        { key: 'homeAndroidLabHeading', label: 'Android Lab Heading' },
        { key: 'homeAchievementEyebrow', label: 'Achievement Card Eyebrow' },
        { key: 'homeContactEyebrow', label: 'Contact Card Eyebrow' },
        { key: 'homeContactHeading', label: 'Contact Card Heading' },
      ],
    },
    {
      group: 'About Page',
      fields: [
        { key: 'aboutEducationHeading', label: 'Education Section Heading' },
        { key: 'aboutJourneyHeading', label: 'Development Journey Heading' },
        { key: 'aboutApproachHeading', label: 'How I Approach Work Heading' },
        { key: 'aboutInterestsHeading', label: 'Interests & Future Path Heading' },
        { key: 'aboutExploringHeading', label: 'Currently Exploring Heading' },
        { key: 'aboutTechStackHeading', label: 'Technology Stack Heading' },
      ],
    },
    {
      group: 'Projects & Android Lab',
      fields: [
        { key: 'projectsPageHeading', label: 'Projects Page Main Heading' },
        { key: 'projectsOverviewHeading', label: 'Projects Overview Heading' },
        { key: 'androidLabPageHeading', label: 'Android Lab Page Heading' },
        { key: 'androidLabCatalogHeading', label: 'Android Lab Catalog Heading' },
      ],
    },
    {
      group: 'Achievements, Certificates & Contact',
      fields: [
        { key: 'achievementsPageHeading', label: 'Achievements & Certifications Page Heading' },
        { key: 'achievementsSectionHeading', label: 'Achievements Section Heading' },
        { key: 'certificationsSectionHeading', label: 'Featured Certifications Heading' },
        { key: 'otherCertificationsHeading', label: 'Other Certifications Heading' },
        { key: 'contactPageHeading', label: 'Contact Page Main Heading' },
        { key: 'contactChannelsHeading', label: 'Verified Channels Heading' },
      ],
    },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave({ ...form, updatedAt: new Date().toISOString() });
  };

  return (
    <div className="space-y-8">
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
              Website Settings & SEO
            </h2>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              Configure website title, SEO metadata, section visibility, and domain readiness.
            </p>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
            style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-contrast)' }}
          >
            <Save className="w-4 h-4" /> {saving ? 'Publishing...' : 'Save Settings'}
          </button>
        </div>

        <div
          className="rounded-2xl border p-6 space-y-4"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Website Title</label>
              <input
                type="text"
                required
                value={form.siteTitle}
                onChange={(e) => setForm({ ...form, siteTitle: e.target.value })}
                className="w-full h-11 px-3.5 rounded-lg border text-sm"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Global Tagline</label>
              <input
                type="text"
                required
                value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                className="w-full h-11 px-3.5 rounded-lg border text-sm"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Meta Description (SEO & Open Graph)</label>
            <textarea
              rows={2}
              value={form.metaDescription}
              onChange={(e) => setForm({ ...form, metaDescription: e.target.value })}
              className="w-full p-3.5 rounded-lg border text-sm"
              style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Custom Domain & Deployment Note</label>
            <input
              type="text"
              value={form.canonicalDomainNote}
              onChange={(e) => setForm({ ...form, canonicalDomainNote: e.target.value })}
              className="w-full h-11 px-3.5 rounded-lg border text-sm"
              style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Contact Form Prototype Notice</label>
            <input
              type="text"
              value={form.contactFormNote}
              onChange={(e) => setForm({ ...form, contactFormNote: e.target.value })}
              className="w-full h-11 px-3.5 rounded-lg border text-sm"
              style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
            />
          </div>

          <div className="pt-2 flex flex-wrap gap-6">
            <label className="flex items-center gap-2 text-sm cursor-pointer" style={{ color: 'var(--text-primary)' }}>
              <input
                type="checkbox"
                checked={form.showAndroidLabInNav}
                onChange={(e) => setForm({ ...form, showAndroidLabInNav: e.target.checked })}
                className="w-4 h-4"
              />
              Show Android Lab in Top Navigation
            </label>

            <label className="flex items-center gap-2 text-sm cursor-pointer" style={{ color: 'var(--text-primary)' }}>
              <input
                type="checkbox"
                checked={form.showCertificationsSection}
                onChange={(e) => setForm({ ...form, showCertificationsSection: e.target.checked })}
                className="w-4 h-4"
              />
              Show Certifications Section
            </label>
          </div>
        </div>

        {/* Editable Section Headings */}
        <div
          className="rounded-2xl border p-6 space-y-5"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
                Section Headings
              </h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Customize public page and section headings. Click &quot;Save Settings&quot; above to publish changes.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setForm((prev) => ({ ...prev, sectionHeadings: { ...DEFAULT_SECTION_HEADINGS } }))}
              className="px-3.5 py-2 rounded-lg border text-xs font-medium cursor-pointer self-start sm:self-auto"
              style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)' }}
            >
              Reset Headings to Defaults
            </button>
          </div>

          <div className="space-y-6">
            {HEADING_GROUPS.map((grp) => (
              <div key={grp.group} className="space-y-3 pt-4 border-t first:pt-0 first:border-t-0" style={{ borderColor: 'var(--border-hairline)' }}>
                <p className="text-xs font-semibold tracking-wide" style={{ color: 'var(--accent-primary)' }}>
                  {grp.group}
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {grp.fields.map((field) => (
                    <div key={field.key} className="space-y-1.5">
                      <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                        {field.label}
                      </label>
                      <input
                        type="text"
                        maxLength={200}
                        value={headings[field.key]}
                        onChange={(e) => updateHeading(field.key, e.target.value)}
                        className="w-full h-10 px-3 rounded-lg border text-sm"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--text-primary)',
                        }}
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </form>

      {/* Database & Supabase Readiness Info */}
      <div
        className="rounded-2xl border p-6 space-y-2"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <h3 className="font-display text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
          Backend & Supabase Connection Status
        </h3>
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          Active mode: <span className="font-mono-tabular font-semibold">{persistenceMode === 'supabase' ? 'Supabase Connected' : 'Development Prototype Store'}</span>.
        </p>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          To migrate to production Supabase PostgreSQL + Supabase Auth + Storage, run <span className="font-mono-tabular">supabase/schema.sql</span> in your Supabase SQL Editor and set <span className="font-mono-tabular">SUPABASE_URL</span> / <span className="font-mono-tabular">SUPABASE_ANON_KEY</span> in environment secrets.
        </p>
      </div>

      {/* Two-Factor Authentication */}
      <TwoFactorSecuritySection />

      {/* Captured Contact Inquiries */}
      <div
        className="rounded-2xl border p-6 space-y-4"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <h3 className="font-display text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
          Captured Contact Inquiries ({inquiries.length})
        </h3>
        {inquiries.length === 0 ? (
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            No inquiries received yet.
          </p>
        ) : (
          <div className="space-y-3">
            {inquiries.map((inq) => (
              <div
                key={inq.id}
                className="rounded-xl border p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)' }}
              >
                <div className="space-y-1">
                  <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {inq.subject}
                  </p>
                  <p className="text-xs" style={{ color: 'var(--accent-primary)' }}>
                    {inq.name} · {inq.email} · {new Date(inq.createdAt).toLocaleString()}
                  </p>
                  <p className="text-sm pt-1" style={{ color: 'var(--text-secondary)' }}>
                    {inq.message}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteInquiry(inq.id)}
                  className="text-xs text-red-600 dark:text-red-400 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
