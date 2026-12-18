import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Save, Trash2 } from 'lucide-react';
import { DEFAULT_JOURNEY_STAGES } from '../../../data/initialPortfolio.ts';
import type { HeroConfig, JourneyStage, ProfileData } from '../../../types/portfolio.ts';
import { ImageUploaderField } from '../components/ImageUploaderField.tsx';
import { SafeImage } from '../../../components/ui/SafeImage.tsx';

export function ProfileManagerModule({
  initial,
  saving,
  onSave,
}: {
  initial: ProfileData;
  saving: boolean;
  onSave: (next: ProfileData) => Promise<void>;
}) {
  const [form, setForm] = useState<ProfileData>(() => ({
    ...initial,
    biography: {
      ...initial.biography,
      homeIntroduction:
        initial.biography.homeIntroduction || initial.biography.introduction || '',
      journeyStages:
        initial.biography.journeyStages && initial.biography.journeyStages.length > 0
          ? initial.biography.journeyStages
          : DEFAULT_JOURNEY_STAGES,
    },
  }));

  type TextBiographyField = Exclude<keyof ProfileData['biography'], 'journeyStages'>;

  const updateBio = (key: TextBiographyField, value: string) => {
    setForm((prev) => ({
      ...prev,
      biography: { ...prev.biography, [key]: value },
    }));
  };

  const stages = form.biography.journeyStages ?? DEFAULT_JOURNEY_STAGES;

  const updateStage = (id: string, patch: Partial<JourneyStage>) => {
    setForm((prev) => ({
      ...prev,
      biography: {
        ...prev.biography,
        journeyStages: (prev.biography.journeyStages ?? []).map((st) =>
          st.id === id ? { ...st, ...patch } : st
        ),
      },
    }));
  };

  const moveStage = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= stages.length) return;
    const copy = [...stages];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    setForm((prev) => ({
      ...prev,
      biography: { ...prev.biography, journeyStages: copy },
    }));
  };

  const addStage = () => {
    setForm((prev) => ({
      ...prev,
      biography: {
        ...prev.biography,
        journeyStages: [
          ...(prev.biography.journeyStages ?? []),
          {
            id: `stage-${Date.now()}`,
            stageLabel: `Stage ${String((prev.biography.journeyStages?.length ?? 0) + 1).padStart(2, '0')}`,
            title: 'New Journey Milestone',
            description: '',
          },
        ],
      },
    }));
  };

  const removeStage = (id: string) => {
    setForm((prev) => ({
      ...prev,
      biography: {
        ...prev.biography,
        journeyStages: (prev.biography.journeyStages ?? []).filter((st) => st.id !== id),
      },
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave({ ...form, updatedAt: new Date().toISOString() });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
            Profile Manager
          </h2>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            Edit display identity, taglines, biography chapters, chronological development journey, and About profile photograph.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
          style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-contrast)' }}
        >
          <Save className="w-4 h-4" /> {saving ? 'Publishing...' : 'Save & Publish'}
        </button>
      </div>

      <div
        className="rounded-2xl border p-6 space-y-5"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Display Name
            </label>
            <input
              type="text"
              required
              value={form.displayName}
              onChange={(e) => setForm({ ...form, displayName: e.target.value })}
              className="w-full h-11 px-3.5 rounded-lg border text-sm"
              style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Current Role / Student Status
            </label>
            <input
              type="text"
              required
              value={form.roleLabel}
              onChange={(e) => setForm({ ...form, roleLabel: e.target.value })}
              className="w-full h-11 px-3.5 rounded-lg border text-sm"
              style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Primary Tagline
            </label>
            <input
              type="text"
              required
              value={form.primaryTagline}
              onChange={(e) => setForm({ ...form, primaryTagline: e.target.value })}
              className="w-full h-11 px-3.5 rounded-lg border text-sm"
              style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Supporting Tagline
            </label>
            <input
              type="text"
              required
              value={form.supportingTagline}
              onChange={(e) => setForm({ ...form, supportingTagline: e.target.value })}
              className="w-full h-11 px-3.5 rounded-lg border text-sm"
              style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
            />
          </div>

          <div className="space-y-1.5 md:col-span-2">
            <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Location (Optional — leave blank if undisclosed)
            </label>
            <input
              type="text"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              placeholder="e.g., Maharashtra, India"
              className="w-full h-11 px-3.5 rounded-lg border text-sm"
              style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Professional Introduction (Hero & About Lead)
          </label>
          <textarea
            rows={3}
            required
            value={form.shortIntroduction}
            onChange={(e) => setForm({ ...form, shortIntroduction: e.target.value })}
            className="w-full p-3.5 rounded-lg border text-sm"
            style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
          />
        </div>

        <ImageUploaderField
          label="About Page Profile Photograph (1:1 Circular Frame)"
          value={form.profilePhotoUrl}
          onChange={(url) => setForm({ ...form, profilePhotoUrl: url })}
          aspectClass="aspect-square"
          helperText="Upload a PNG/JPEG/WebP portrait or paste an image URL. Displayed in a circular frame with theme ambient glow."
        />
      </div>

      <div
        className="rounded-2xl border p-6 space-y-4"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <div>
          <h3 className="font-display text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>
            Editorial Biography Chapters
          </h3>
          <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
            Press Enter to create new lines or paragraphs. Line breaks are preserved on the public site.
          </p>
        </div>

        {(
          [
            ['homeIntroduction', 'Homepage Introduction (01. Identity & Direction — First Paragraph)', 'Displayed on the Homepage under "Grounded in fundamentals, oriented toward building."'],
            ['developmentJourney', 'Development Journey Summary (Homepage — Second Paragraph)', 'Displayed on the Homepage directly below the Homepage Introduction.'],
            ['introduction', 'About Page Introduction (First Lead Paragraph)', 'Displayed at the top of the About page beside your portrait.'],
            ['academicBackground', 'University Background (RT-MSSU & 60:40 Model)', 'Displayed in the Academic Foundation section on the About page.'],
            ['problemSolvingMindset', 'How I Approach Work', 'Displayed in the "How I Approach Work" card on the About page.'],
            ['currentLearningGoals', 'Currently Exploring Introduction (Generic Overview)', 'Displayed above the Currently Exploring cards on the About page.'],
          ] as Array<[TextBiographyField, string, string]>
        ).map(([field, label, hint]) => (
          <div key={field} className="space-y-1.5">
            <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              {label}
            </label>
            <textarea
              rows={4}
              value={form.biography[field] ?? ''}
              onChange={(e) => updateBio(field, e.target.value)}
              className="w-full p-3.5 rounded-lg border text-sm"
              style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
            />
            <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {hint}
            </p>
          </div>
        ))}
      </div>

      {/* Interests & Future Path (About Page Card) */}
      <div
        className="rounded-2xl border p-6 space-y-4"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <div>
          <h3 className="font-display text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>
            Interests &amp; Future Path (About Page Card)
          </h3>
          <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
            Powers the two-part &ldquo;Interests &amp; Future Path&rdquo; card on the About page. Line breaks are preserved.
          </p>
        </div>

        {(
          [
            ['technologyInterests', 'Core Technology Interests (Top Paragraph)'],
            ['futureAmbitions', 'Future Direction & Ambitions (Bottom Paragraph)'],
          ] as Array<[TextBiographyField, string]>
        ).map(([field, label]) => (
          <div key={field} className="space-y-1.5">
            <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              {label}
            </label>
            <textarea
              rows={4}
              value={form.biography[field] ?? ''}
              onChange={(e) => updateBio(field, e.target.value)}
              className="w-full p-3.5 rounded-lg border text-sm"
              style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
            />
          </div>
        ))}
      </div>

      {/* Chronological Development Journey Stages */}
      <div
        className="rounded-2xl border p-6 space-y-4"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>
              Development Journey Timeline Stages
            </h3>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Ordered chronologically from early curiosity and academic foundation to recognition and looking ahead.
            </p>
          </div>
          <button
            type="button"
            onClick={addStage}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            style={{ backgroundColor: 'var(--bg-surface-elevated)', borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
          >
            <Plus className="w-3.5 h-3.5" /> Add Stage
          </button>
        </div>

        <div className="space-y-3">
          {stages.map((st, idx) => (
            <div
              key={st.id}
              className="rounded-xl border p-4 space-y-3"
              style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)' }}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => moveStage(idx, -1)}
                    disabled={idx === 0}
                    aria-label="Move stage up"
                    className="p-1 rounded border disabled:opacity-30 cursor-pointer"
                    style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)' }}
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveStage(idx, 1)}
                    disabled={idx === stages.length - 1}
                    aria-label="Move stage down"
                    className="p-1 rounded border disabled:opacity-30 cursor-pointer"
                    style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)' }}
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>

                {stages.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeStage(st.id)}
                    className="text-xs text-red-600 dark:text-red-400 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Remove
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={st.stageLabel}
                  onChange={(e) => updateStage(st.id, { stageLabel: e.target.value })}
                  placeholder="Stage 01"
                  className="h-10 px-3 rounded-lg border text-xs font-mono-tabular"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)', color: 'var(--accent-primary)' }}
                />
                <input
                  type="text"
                  value={st.title}
                  onChange={(e) => updateStage(st.id, { title: e.target.value })}
                  placeholder="Stage Title"
                  className="sm:col-span-2 h-10 px-3 rounded-lg border text-sm font-medium"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                />
              </div>
              <textarea
                rows={2}
                value={st.description}
                onChange={(e) => updateStage(st.id, { description: e.target.value })}
                placeholder="Stage narrative..."
                className="w-full p-3 rounded-lg border text-sm"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
              />
            </div>
          ))}
        </div>
      </div>
    </form>
  );
}

export function HeroManagerModule({
  initial,
  profile,
  saving,
  onSave,
}: {
  initial: HeroConfig;
  profile: ProfileData;
  saving: boolean;
  onSave: (next: HeroConfig) => Promise<void>;
}) {
  const [form, setForm] = useState<HeroConfig>(initial);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave({ ...form, updatedAt: new Date().toISOString() });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
            Hero Section Manager
          </h2>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            Upload, replace, or remove the hero portrait, adjust image framing, and edit primary CTA buttons.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
          style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-contrast)' }}
        >
          <Save className="w-4 h-4" /> {saving ? 'Publishing...' : 'Save & Publish'}
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div
          className="xl:col-span-7 rounded-2xl border p-6 space-y-5"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
        >
          <ImageUploaderField
            label="Hero Portrait Photograph (Replaceable)"
            value={form.photoUrl}
            onChange={(url) => setForm({ ...form, photoUrl: url })}
            aspectClass="aspect-[3/4]"
            helperText="Uploading or removing updates the Home page hero frame immediately upon saving."
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Image Focal Position
              </label>
              <select
                value={form.photoObjectPosition}
                onChange={(e) =>
                  setForm({
                    ...form,
                    photoObjectPosition: e.target.value as HeroConfig['photoObjectPosition'],
                  })
                }
                className="w-full h-11 px-3 rounded-lg border text-sm"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
              >
                <option value="center top">Center Top (Recommended for portraits)</option>
                <option value="center center">Center</option>
                <option value="center bottom">Center Bottom</option>
                <option value="left center">Left Center</option>
                <option value="right center">Right Center</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Portrait Alt Text
              </label>
              <input
                type="text"
                value={form.photoAlt}
                onChange={(e) => setForm({ ...form, photoAlt: e.target.value })}
                className="w-full h-11 px-3.5 rounded-lg border text-sm"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Primary Button Label
              </label>
              <input
                type="text"
                value={form.primaryCtaLabel}
                onChange={(e) => setForm({ ...form, primaryCtaLabel: e.target.value })}
                className="w-full h-11 px-3.5 rounded-lg border text-sm"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Primary Button Route
              </label>
              <input
                type="text"
                value={form.primaryCtaLink}
                onChange={(e) => setForm({ ...form, primaryCtaLink: e.target.value })}
                className="w-full h-11 px-3.5 rounded-lg border text-sm"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Secondary Button Label
              </label>
              <input
                type="text"
                value={form.secondaryCtaLabel}
                onChange={(e) => setForm({ ...form, secondaryCtaLabel: e.target.value })}
                className="w-full h-11 px-3.5 rounded-lg border text-sm"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Secondary Button Route
              </label>
              <input
                type="text"
                value={form.secondaryCtaLink}
                onChange={(e) => setForm({ ...form, secondaryCtaLink: e.target.value })}
                className="w-full h-11 px-3.5 rounded-lg border text-sm"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm cursor-pointer pt-1" style={{ color: 'var(--text-primary)' }}>
            <input
              type="checkbox"
              checked={form.showPortrait}
              onChange={(e) => setForm({ ...form, showPortrait: e.target.checked })}
              className="w-4 h-4"
            />
            Display portrait frame in Hero section
          </label>
        </div>

        {/* Live Hero Preview Card */}
        <div
          className="xl:col-span-5 rounded-2xl border p-6 space-y-4"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
        >
          <p className="text-xs font-semibold" style={{ color: 'var(--accent-primary)' }}>
            Live Hero Preview
          </p>
          <div
            className="rounded-xl border p-5 space-y-4"
            style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)' }}
          >
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
              <div className={form.showPortrait ? 'sm:col-span-7 space-y-2' : 'sm:col-span-12 space-y-2'}>
                <p className="font-display text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
                  {profile.displayName.toUpperCase()}
                  <span style={{ color: 'var(--accent-primary)' }}>.</span>
                </p>
                <p className="font-display italic text-sm" style={{ color: 'var(--text-secondary)' }}>
                  “{profile.primaryTagline}”
                </p>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {profile.supportingTagline}
                </p>
                <div className="flex flex-wrap gap-2 pt-2">
                  <span
                    className="px-3 py-1.5 rounded text-xs font-semibold"
                    style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-contrast)' }}
                  >
                    {form.primaryCtaLabel}
                  </span>
                  <span
                    className="px-3 py-1.5 rounded border text-xs font-medium"
                    style={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
                  >
                    {form.secondaryCtaLabel}
                  </span>
                </div>
              </div>

              {form.showPortrait && (
                <div className="sm:col-span-5 aspect-[3/4] rounded-xl overflow-hidden border" style={{ borderColor: 'var(--border-hairline)' }}>
                  <SafeImage
                    src={form.photoUrl}
                    alt={form.photoAlt}
                    objectPosition={form.photoObjectPosition}
                    fallbackVariant="portrait"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
