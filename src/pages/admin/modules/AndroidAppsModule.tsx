import React, { useState } from 'react';
import { AlertCircle, Eye, Plus, Save, Smartphone, Star, Trash2 } from 'lucide-react';
import type { AndroidAppItem, ContentStatus } from '../../../types/portfolio.ts';
import { isSafeExternalUrl } from '../../../utils/colorContrast.ts';
import { ImageUploaderField } from '../components/ImageUploaderField.tsx';
import { DeviceMockup } from '../../../components/ui/DeviceMockup.tsx';

function toSlug(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || `android-app-${Date.now()}`
  );
}

function isSafeApkUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  return isSafeExternalUrl(trimmed);
}

function isEligiblePublicApp(status: ContentStatus): boolean {
  return status === 'published' || status === 'placeholder';
}

export function AndroidAppsManagerModule({
  initial,
  saving,
  onSave,
}: {
  initial: AndroidAppItem[];
  saving: boolean;
  onSave: (next: AndroidAppItem[]) => Promise<AndroidAppItem[]>;
}) {
  const [apps, setApps] = useState<AndroidAppItem[]>(initial);
  const [editingId, setEditingId] = useState<string>(initial[0]?.id ?? '');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const selected = apps.find((a) => a.id === editingId) ?? null;
  const eligibleApps = apps.filter((a) => isEligiblePublicApp(a.status));
  const benchApps = eligibleApps.filter((a) => a.featured);

  const updateApp = (id: string, patch: Partial<AndroidAppItem>) => {
    setValidationError(null);
    setApps((prev) =>
      prev.map((a) => {
        if (a.id !== id) return a;
        const candidate = { ...a, ...patch };
        if (!isEligiblePublicApp(candidate.status)) {
          candidate.featured = false;
        }
        return { ...candidate, updatedAt: new Date().toISOString() };
      })
    );
  };

  const handleAddApp = () => {
    setValidationError(null);
    setConfirmDeleteId(null);
    const now = new Date().toISOString();
    const id = `android-${Date.now()}`;
    const newItem: AndroidAppItem = {
      id,
      slug: `new-android-app-${Date.now()}`,
      name: 'New Android Application',
      iconUrl: '',
      shortIntroduction: 'Concise overview of this native Android app.',
      detailedDescription: 'Full description of user flows, Kotlin design, and problem solved.',
      screenshots: [],
      coreFeatures: ['Native Kotlin UI built with Jetpack Compose'],
      kotlinAndAndroidTech: ['Kotlin', 'Jetpack Compose', 'Android Studio', 'Material 3'],
      architectureInfo: 'MVVM with clean separation of UI state and repository data.',
      aiCapabilities: '',
      developmentStory: '',
      githubUrl: '',
      apkDownloadUrl: '',
      demoVideoUrl: '',
      status: 'draft',
      featured: false,
      isPlaceholder: false,
      createdAt: now,
      updatedAt: now,
    };
    setApps((prev) => [newItem, ...prev]);
    setEditingId(id);
  };

  const handleDelete = async (id: string) => {
    if (saving) return;
    setValidationError(null);
    const next = apps.filter((a) => a.id !== id);
    try {
      const saved = await onSave(next);
      setApps(saved);
      setConfirmDeleteId(null);
      if (editingId === id) setEditingId(saved[0]?.id ?? '');
    } catch (err) {
      setConfirmDeleteId(null);
      setValidationError(
        err instanceof Error ? err.message : 'Failed to delete Android app. Existing record was preserved.'
      );
    }
  };

  const handleSaveAll = async () => {
    if (saving) return;
    setValidationError(null);
    const seenSlugs = new Set<string>();
    const cleanedApps: AndroidAppItem[] = [];

    for (const app of apps) {
      const name = app.name.trim();
      const slug = app.slug.trim();
      const githubUrl = app.githubUrl.trim();
      const apkDownloadUrl = app.apkDownloadUrl.trim();
      const demoVideoUrl = app.demoVideoUrl.trim();

      if (!name) {
        setEditingId(app.id);
        setValidationError('Every Android application must have a name.');
        return;
      }
      if (!slug) {
        setEditingId(app.id);
        setValidationError(`Application "${name}" requires a valid URL slug.`);
        return;
      }
      if (seenSlugs.has(slug)) {
        setEditingId(app.id);
        setValidationError(`Duplicate URL slug "${slug}". Each Android application must have a unique slug.`);
        return;
      }
      seenSlugs.add(slug);

      if (githubUrl && !isSafeExternalUrl(githubUrl)) {
        setEditingId(app.id);
        setValidationError(
          `Invalid GitHub Repository URL on "${name}". Enter a full http:// or https:// URL, or leave it blank.`
        );
        return;
      }
      if (apkDownloadUrl && !isSafeApkUrl(apkDownloadUrl)) {
        setEditingId(app.id);
        setValidationError(
          `Invalid APK Download URL on "${name}". Enter a full http:// or https:// URL, a /uploads/... path, or leave it blank.`
        );
        return;
      }
      if (demoVideoUrl && !isSafeExternalUrl(demoVideoUrl)) {
        setEditingId(app.id);
        setValidationError(
          `Invalid Demo Video URL on "${name}". Enter a full http:// or https:// URL, or leave it blank.`
        );
        return;
      }

      cleanedApps.push({
        ...app,
        name,
        slug,
        githubUrl,
        apkDownloadUrl,
        demoVideoUrl,
        featured: Boolean(app.featured && isEligiblePublicApp(app.status)),
      });
    }

    const selectedIndex = cleanedApps.findIndex((a) => a.id === editingId);
    try {
      const saved = await onSave(cleanedApps);
      setApps(saved);
      if (selectedIndex >= 0 && saved[selectedIndex]) {
        setEditingId(saved[selectedIndex].id);
      } else if (editingId && !saved.some((a) => a.id === editingId)) {
        setEditingId(saved[0]?.id ?? '');
      }
    } catch (err) {
      setValidationError(
        err instanceof Error ? err.message : 'Failed to save Android applications. Please try again.'
      );
    }
  };

  const selectedGithubInvalid =
    Boolean(selected?.githubUrl.trim()) && !isSafeExternalUrl(selected?.githubUrl ?? '');
  const selectedApkInvalid =
    Boolean(selected?.apkDownloadUrl.trim()) && !isSafeApkUrl(selected?.apkDownloadUrl ?? '');
  const selectedDemoInvalid =
    Boolean(selected?.demoVideoUrl.trim()) && !isSafeExternalUrl(selected?.demoVideoUrl ?? '');
  const selectedEligibleForBench = selected ? isEligiblePublicApp(selected.status) : false;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
            Android Application Manager
          </h2>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            Manage standalone Android Development Lab apps, Device Bench featuring, icons, screenshots, and APK links.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleAddApp}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
          >
            <Plus className="w-4 h-4" /> New Android App
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveAll}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-60"
            style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-contrast)' }}
          >
            <Save className="w-4 h-4" /> {saving ? 'Publishing...' : 'Save & Publish Lab'}
          </button>
        </div>
      </div>

      {/* Interactive Device Bench Selection Interface */}
      <div
        className="rounded-2xl border p-4 sm:p-5 space-y-4"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Star className="w-4 h-4 fill-current" style={{ color: 'var(--accent-primary)' }} aria-hidden="true" />
              <p className="text-xs sm:text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                Interactive Device Bench Selection:{' '}
                <span className="font-mono-tabular" style={{ color: 'var(--accent-primary)' }}>
                  {benchApps.length} / {eligibleApps.length}
                </span>{' '}
                eligible selected
              </p>
            </div>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Choose which eligible applications appear in the Interactive Device Bench (and Home Android Lab). Selected apps are automatically excluded from Android Application Catalog; deselecting restores them to the catalog without deleting their records.
            </p>
          </div>
        </div>

        {eligibleApps.length === 0 ? (
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            No published or placeholder Android applications yet. Set an app&apos;s publication status to Published or Placeholder Slot to include it here.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2.5">
            {eligibleApps.map((app) => {
              const isSelected = Boolean(app.featured);
              return (
                <div
                  key={app.id}
                  className="inline-flex items-center gap-2.5 px-3 py-2 rounded-lg border text-xs transition-colors"
                  style={{
                    backgroundColor: isSelected ? 'var(--accent-tint)' : 'var(--bg-canvas)',
                    borderColor: isSelected ? 'var(--accent-primary)' : 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={(e) => updateApp(app.id, { featured: e.target.checked })}
                      aria-label={`Include ${app.name} in Interactive Device Bench`}
                      className="w-4 h-4 cursor-pointer"
                    />
                    <span className="font-medium truncate max-w-[220px]">{app.name}</span>
                  </label>
                  <span aria-hidden="true" style={{ color: 'var(--border-strong)' }}>·</span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(app.id);
                      setConfirmDeleteId(null);
                    }}
                    className="text-[11px] font-medium hover:underline cursor-pointer whitespace-nowrap"
                    style={{ color: isSelected ? 'var(--accent-primary)' : 'var(--text-muted)' }}
                  >
                    {isSelected ? 'Bench' : 'Catalog'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {validationError && (
        <div
          role="alert"
          className="rounded-xl border px-4 py-3 flex items-center gap-2.5 text-xs sm:text-sm text-red-600 dark:text-red-400"
          style={{
            backgroundColor: 'rgba(220, 38, 38, 0.08)',
            borderColor: '#DC2626',
          }}
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{validationError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left List + Live Device Preview */}
        <div className="xl:col-span-4 space-y-6">
          <div
            className="rounded-2xl border divide-y overflow-hidden"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
          >
            {apps.length === 0 ? (
              <p className="p-6 text-sm" style={{ color: 'var(--text-muted)' }}>
                No Android apps yet. Click &quot;New Android App&quot; to add one.
              </p>
            ) : (
              apps.map((app) => {
                const active = app.id === editingId;
                const eligible = isEligiblePublicApp(app.status);
                const placementLabel = !eligible
                  ? 'Hidden'
                  : app.featured
                  ? 'Device Bench'
                  : 'Catalog';
                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => {
                      setEditingId(app.id);
                      setConfirmDeleteId(null);
                    }}
                    className="w-full p-4 text-left flex items-center justify-between gap-3 cursor-pointer"
                    style={{ backgroundColor: active ? 'var(--accent-tint)' : 'transparent' }}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Smartphone className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-primary)' }} />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                          {app.name}
                        </p>
                        <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                          {app.isPlaceholder ? 'Placeholder' : app.status} · {placementLabel}
                        </p>
                      </div>
                    </div>
                    {app.featured && eligible && (
                      <Star
                        className="w-4 h-4 shrink-0 fill-current"
                        style={{ color: 'var(--accent-primary)' }}
                        aria-label="Featured in Interactive Device Bench"
                      />
                    )}
                  </button>
                );
              })
            )}
          </div>

          {selected && (
            <div
              className="rounded-2xl border p-6 flex flex-col items-center space-y-3"
              style={{
                background: 'var(--lab-surface)',
                color: 'var(--lab-text)',
                borderColor: 'var(--lab-border)',
              }}
            >
              <p className="text-xs font-semibold text-blue-400">Live Smartphone Preview</p>
              <DeviceMockup appName={selected.name} screenshots={selected.screenshots} compact />
            </div>
          )}
        </div>

        {/* Right Editor */}
        {selected && (
          <div
            className="xl:col-span-8 rounded-2xl border p-6 space-y-5"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b" style={{ borderColor: 'var(--border-hairline)' }}>
              <a
                href={`/android-lab/${selected.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium hover:underline"
                style={{ color: 'var(--accent-primary)' }}
              >
                <Eye className="w-3.5 h-3.5" /> Preview Android Lab Page
              </a>

              {confirmDeleteId === selected.id ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-red-600 dark:text-red-400">Delete permanently?</span>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleDelete(selected.id)}
                    className="px-3 py-1.5 rounded bg-red-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {saving ? 'Deleting...' : 'Confirm Delete'}
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setConfirmDeleteId(null)}
                    className="px-3 py-1.5 rounded border text-xs cursor-pointer disabled:opacity-50"
                    style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)' }}
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setConfirmDeleteId(selected.id)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 dark:text-red-400 cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete Application
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Application Name
                </label>
                <input
                  type="text"
                  value={selected.name}
                  onChange={(e) =>
                    updateApp(selected.id, { name: e.target.value, slug: toSlug(e.target.value) })
                  }
                  className="w-full h-11 px-3.5 rounded-lg border text-sm"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  URL Slug
                </label>
                <input
                  type="text"
                  value={selected.slug}
                  onChange={(e) => updateApp(selected.id, { slug: toSlug(e.target.value) })}
                  className="w-full h-11 px-3.5 rounded-lg border text-sm font-mono-tabular"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Publication Status
                </label>
                <select
                  value={selected.status}
                  onChange={(e) => updateApp(selected.id, { status: e.target.value as ContentStatus })}
                  className="w-full h-11 px-3 rounded-lg border text-sm"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                >
                  <option value="published">Published (Live)</option>
                  <option value="placeholder">Placeholder Slot (Visible)</option>
                  <option value="draft">Draft (Hidden)</option>
                  <option value="archived">Archived (Hidden)</option>
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap gap-6">
                <label
                  className={`flex items-center gap-2 text-xs font-medium ${
                    !selectedEligibleForBench ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
                  }`}
                  style={{ color: 'var(--text-primary)' }}
                >
                  <input
                    type="checkbox"
                    checked={selected.featured}
                    disabled={!selectedEligibleForBench}
                    onChange={(e) => updateApp(selected.id, { featured: e.target.checked })}
                    className="w-4 h-4"
                  />
                  Feature in Interactive Device Bench (excludes from Catalog)
                </label>

                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer" style={{ color: 'var(--text-primary)' }}>
                  <input
                    type="checkbox"
                    checked={selected.isPlaceholder}
                    onChange={(e) => updateApp(selected.id, { isPlaceholder: e.target.checked })}
                    className="w-4 h-4"
                  />
                  Mark as Placeholder Template
                </label>
              </div>

              {!selectedEligibleForBench && (
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Set Publication Status to Published or Placeholder Slot to display this app on the Android Lab page and allow featuring in the Interactive Device Bench.
                </p>
              )}
            </div>

            <ImageUploaderField
              label="Application Icon (Square 1:1)"
              value={selected.iconUrl}
              onChange={(url) => updateApp(selected.id, { iconUrl: url })}
              aspectClass="aspect-square"
            />

            <div className="space-y-1.5">
              <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Short Introduction
              </label>
              <textarea
                rows={2}
                value={selected.shortIntroduction}
                onChange={(e) => updateApp(selected.id, { shortIntroduction: e.target.value })}
                className="w-full p-3.5 rounded-lg border text-sm"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Detailed Description
              </label>
              <textarea
                rows={3}
                value={selected.detailedDescription}
                onChange={(e) => updateApp(selected.id, { detailedDescription: e.target.value })}
                className="w-full p-3.5 rounded-lg border text-sm"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
              />
            </div>

            <div className="space-y-3">
              <ImageUploaderField
                label="Upload Phone Screenshot (9:16 recommended)"
                value=""
                onChange={(url) => {
                  if (url) {
                    updateApp(selected.id, { screenshots: [...selected.screenshots, url] });
                  }
                }}
                aspectClass="aspect-[9/16]"
                helperText="Uploaded screenshots appear inside the smartphone mockup preview."
              />

              {selected.screenshots.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {selected.screenshots.map((shot, idx) => (
                    <button
                      key={`${shot}-${idx}`}
                      type="button"
                      onClick={() =>
                        updateApp(selected.id, {
                          screenshots: selected.screenshots.filter((_, i) => i !== idx),
                        })
                      }
                      className="px-3 py-1.5 rounded-lg border text-xs cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)' }}
                    >
                      Remove Screen {idx + 1} ×
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Kotlin &amp; Android Tech (comma-separated)
                </label>
                <input
                  type="text"
                  value={selected.kotlinAndAndroidTech.join(', ')}
                  onChange={(e) =>
                    updateApp(selected.id, {
                      kotlinAndAndroidTech: e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  className="w-full h-11 px-3.5 rounded-lg border text-sm"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                    GitHub Repository URL (optional)
                  </label>
                  {selected.githubUrl && (
                    <button
                      type="button"
                      onClick={() => updateApp(selected.id, { githubUrl: '' })}
                      className="text-xs hover:underline cursor-pointer"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      Clear URL
                    </button>
                  )}
                </div>
                <input
                  type="url"
                  value={selected.githubUrl}
                  onChange={(e) => updateApp(selected.id, { githubUrl: e.target.value })}
                  placeholder="https://github.com/username/repository"
                  className="w-full h-11 px-3.5 rounded-lg border text-sm"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: selectedGithubInvalid ? '#DC2626' : 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                />
                {selectedGithubInvalid && (
                  <p className="text-xs text-red-600 dark:text-red-400">
                    Enter a valid URL starting with https:// or http:// (or clear to hide).
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                    APK Download URL (leave blank if not yet released)
                  </label>
                  {selected.apkDownloadUrl && (
                    <button
                      type="button"
                      onClick={() => updateApp(selected.id, { apkDownloadUrl: '' })}
                      className="text-xs hover:underline cursor-pointer"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      Clear URL
                    </button>
                  )}
                </div>
                <input
                  type="url"
                  value={selected.apkDownloadUrl}
                  onChange={(e) => updateApp(selected.id, { apkDownloadUrl: e.target.value })}
                  placeholder="https://github.com/.../releases/..."
                  className="w-full h-11 px-3.5 rounded-lg border text-sm"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: selectedApkInvalid ? '#DC2626' : 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                />
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  APK availability status is shown only on the individual app inspection page.
                </p>
                {selectedApkInvalid && (
                  <p className="text-xs text-red-600 dark:text-red-400">
                    Enter a valid URL starting with https:// or http:// (or /uploads/...).
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                    Demo Video URL (optional)
                  </label>
                  {selected.demoVideoUrl && (
                    <button
                      type="button"
                      onClick={() => updateApp(selected.id, { demoVideoUrl: '' })}
                      className="text-xs hover:underline cursor-pointer"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      Clear URL
                    </button>
                  )}
                </div>
                <input
                  type="url"
                  value={selected.demoVideoUrl}
                  onChange={(e) => updateApp(selected.id, { demoVideoUrl: e.target.value })}
                  placeholder="https://..."
                  className="w-full h-11 px-3.5 rounded-lg border text-sm"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: selectedDemoInvalid ? '#DC2626' : 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                />
                {selectedDemoInvalid && (
                  <p className="text-xs text-red-600 dark:text-red-400">
                    Enter a valid URL starting with https:// or http://.
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Architecture Details
                </label>
                <textarea
                  rows={3}
                  value={selected.architectureInfo}
                  onChange={(e) => updateApp(selected.id, { architectureInfo: e.target.value })}
                  className="w-full p-3.5 rounded-lg border text-sm"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  AI Capabilities
                </label>
                <textarea
                  rows={3}
                  value={selected.aiCapabilities}
                  onChange={(e) => updateApp(selected.id, { aiCapabilities: e.target.value })}
                  className="w-full p-3.5 rounded-lg border text-sm"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Core Features (one per line)
                </label>
                <textarea
                  rows={3}
                  value={selected.coreFeatures.join('\n')}
                  onChange={(e) =>
                    updateApp(selected.id, {
                      coreFeatures: e.target.value.split('\n').filter((l) => l.trim().length > 0),
                    })
                  }
                  className="w-full p-3.5 rounded-lg border text-sm"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Development Story
                </label>
                <textarea
                  rows={3}
                  value={selected.developmentStory}
                  onChange={(e) => updateApp(selected.id, { developmentStory: e.target.value })}
                  className="w-full p-3.5 rounded-lg border text-sm"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
