import React, { useState } from 'react';
import { AlertCircle, Eye, Plus, Save, Star, Trash2, X } from 'lucide-react';
import type { ContentStatus, ProjectCategory, ProjectItem } from '../../../types/portfolio.ts';
import { isSafeExternalUrl } from '../../../utils/colorContrast.ts';
import {
  isAndroidProject,
  isEligiblePublicProject,
} from '../../../utils/projectEligibility.ts';
import { ImageUploaderField } from '../components/ImageUploaderField.tsx';

function toSlug(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || `project-${Date.now()}`
  );
}

const MAX_FEATURED_PROJECTS = 2;

export function ProjectsManagerModule({
  initial,
  saving,
  onSave,
}: {
  initial: ProjectItem[];
  saving: boolean;
  onSave: (next: ProjectItem[]) => Promise<ProjectItem[]>;
}) {
  const [projects, setProjects] = useState<ProjectItem[]>(initial);
  const [editingId, setEditingId] = useState<string>(initial[0]?.id ?? '');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const selected = projects.find((p) => p.id === editingId) ?? null;
  const featuredProjects = projects.filter((p) => p.featured);
  const featuredCount = featuredProjects.length;
  const featuredLimitReached = featuredCount >= MAX_FEATURED_PROJECTS;

  const updateProject = (id: string, patch: Partial<ProjectItem>) => {
    setValidationError(null);
    setProjects((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        const candidate = { ...p, ...patch };
        if (!isEligiblePublicProject(candidate)) {
          candidate.featured = false;
        }
        if (candidate.featured && !p.featured) {
          const otherFeatured = prev.filter((item) => item.featured && item.id !== id).length;
          if (otherFeatured >= MAX_FEATURED_PROJECTS) {
            return p;
          }
        }
        return { ...candidate, updatedAt: new Date().toISOString() };
      })
    );
  };

  const handleToggleFeatured = (id: string, nextFeatured: boolean) => {
    const target = projects.find((p) => p.id === id);
    if (!target) return;
    if (nextFeatured) {
      if (isAndroidProject(target)) {
        setValidationError(
          'Android Development projects are showcased in the Android Development Lab and cannot be featured on the Projects page.'
        );
        return;
      }
      if (!isEligiblePublicProject(target)) {
        setValidationError(
          'Only published (or visible placeholder) non-Android projects can be featured in Featured Entries.'
        );
        return;
      }
      const otherFeatured = projects.filter((p) => p.featured && p.id !== id).length;
      if (otherFeatured >= MAX_FEATURED_PROJECTS) {
        setValidationError(
          'A maximum of 2 projects can be featured at any given time. Deselect one before featuring another.'
        );
        return;
      }
    }
    updateProject(id, { featured: nextFeatured });
  };

  const handleAddProject = () => {
    setValidationError(null);
    const now = new Date().toISOString();
    const id = `proj-${Date.now()}`;
    const newItem: ProjectItem = {
      id,
      slug: `new-project-${Date.now()}`,
      title: 'New Verified Project',
      shortDescription: 'Concise summary of what this project does and why it matters.',
      detailedDescription: 'Detailed technical architecture, design choices, and outcomes.',
      coverImageUrl: '',
      screenshots: [],
      techStack: ['TypeScript', 'React'],
      category: 'Web Development',
      keyFeatures: ['Core capability one'],
      developmentChallenges: ['Key technical challenge solved'],
      githubUrl: '',
      liveDemoUrl: '',
      status: 'draft',
      featured: false,
      isPlaceholder: false,
      createdAt: now,
      updatedAt: now,
    };
    setProjects((prev) => [newItem, ...prev]);
    setEditingId(id);
  };

  const handleDelete = async (id: string) => {
    if (saving) return;
    setValidationError(null);
    const next = projects.filter((p) => p.id !== id);
    try {
      const saved = await onSave(next);
      setProjects(saved);
      setConfirmDeleteId(null);
      if (editingId === id) setEditingId(saved[0]?.id ?? '');
    } catch (err) {
      setConfirmDeleteId(null);
      setValidationError(
        err instanceof Error ? err.message : 'Failed to delete project. Existing record was preserved.'
      );
    }
  };

  const handleSaveAll = async () => {
    if (saving) return;
    setValidationError(null);

    if (featuredCount > MAX_FEATURED_PROJECTS) {
      setValidationError(
        'A maximum of 2 projects can be featured at any given time. Deselect one before saving.'
      );
      return;
    }

    const seenSlugs = new Set<string>();
    const cleanedProjects: ProjectItem[] = [];

    for (const proj of projects) {
      const title = proj.title.trim();
      const slug = proj.slug.trim();
      const githubUrl = proj.githubUrl.trim();
      const liveDemoUrl = proj.liveDemoUrl.trim();

      if (!title) {
        setEditingId(proj.id);
        setValidationError('Every project must have a title.');
        return;
      }
      if (!slug) {
        setEditingId(proj.id);
        setValidationError(`Project "${title}" requires a valid URL slug.`);
        return;
      }
      if (seenSlugs.has(slug)) {
        setEditingId(proj.id);
        setValidationError(`Duplicate URL slug "${slug}". Each project must have a unique slug.`);
        return;
      }
      seenSlugs.add(slug);

      if (githubUrl && !isSafeExternalUrl(githubUrl)) {
        setEditingId(proj.id);
        setValidationError(
          `Invalid GitHub Repository URL on "${title}". Enter a full http:// or https:// URL, or leave it blank.`
        );
        return;
      }
      if (liveDemoUrl && !isSafeExternalUrl(liveDemoUrl)) {
        setEditingId(proj.id);
        setValidationError(
          `Invalid Live Demo URL on "${title}". Enter a full http:// or https:// URL, or leave it blank.`
        );
        return;
      }

      if (proj.featured && !isEligiblePublicProject(proj)) {
        setEditingId(proj.id);
        setValidationError(
          `Project "${title}" is not eligible for Featured Entries (must be published and non-Android).`
        );
        return;
      }

      cleanedProjects.push({
        ...proj,
        title,
        slug,
        githubUrl,
        liveDemoUrl,
      });
    }

    const selectedIndex = cleanedProjects.findIndex((p) => p.id === editingId);
    try {
      const saved = await onSave(cleanedProjects);
      setProjects(saved);
      if (selectedIndex >= 0 && saved[selectedIndex]) {
        setEditingId(saved[selectedIndex].id);
      } else if (editingId && !saved.some((p) => p.id === editingId)) {
        setEditingId(saved[0]?.id ?? '');
      }
    } catch (err) {
      setValidationError(
        err instanceof Error ? err.message : 'Failed to save projects. Please try again.'
      );
    }
  };

  const selectedGithubInvalid =
    Boolean(selected?.githubUrl.trim()) && !isSafeExternalUrl(selected?.githubUrl ?? '');
  const selectedDemoInvalid =
    Boolean(selected?.liveDemoUrl.trim()) && !isSafeExternalUrl(selected?.liveDemoUrl ?? '');
  const selectedIsAndroid = selected ? isAndroidProject(selected) : false;
  const selectedEligibleForFeatured = selected ? isEligiblePublicProject(selected) : false;
  const featuredCheckboxDisabled = Boolean(
    selected && !selected.featured && (!selectedEligibleForFeatured || featuredLimitReached)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
            Project Manager
          </h2>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            Create, edit, feature (max 2), manage repository links, publish, or archive projects.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleAddProject}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
          >
            <Plus className="w-4 h-4" /> New Project
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveAll}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-60"
            style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-contrast)' }}
          >
            <Save className="w-4 h-4" /> {saving ? 'Publishing...' : 'Save & Publish All'}
          </button>
        </div>
      </div>

      {/* Featured Entries Allocation Bar */}
      <div
        className="rounded-2xl border p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Star className="w-4 h-4 fill-current" style={{ color: 'var(--accent-primary)' }} aria-hidden="true" />
            <p className="text-xs sm:text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Featured Entries Selection:{' '}
              <span className="font-mono-tabular" style={{ color: 'var(--accent-primary)' }}>
                {featuredCount} / {MAX_FEATURED_PROJECTS}
              </span>
            </p>
          </div>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Featured projects appear in Featured Entries and are automatically excluded from All Projects.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {featuredProjects.length === 0 ? (
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
              None selected
            </span>
          ) : (
            featuredProjects.map((fp) => (
              <div
                key={fp.id}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              >
                <button
                  type="button"
                  onClick={() => setEditingId(fp.id)}
                  className="font-medium hover:underline truncate max-w-[200px] cursor-pointer"
                >
                  {fp.title}
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleFeatured(fp.id, false)}
                  aria-label={`Remove ${fp.title} from Featured Entries`}
                  title="Remove from Featured"
                  className="p-0.5 rounded hover:opacity-75 cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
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
        {/* Project Selector List */}
        <div
          className="xl:col-span-4 rounded-2xl border divide-y overflow-hidden"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
        >
          {projects.length === 0 ? (
            <p className="p-6 text-sm" style={{ color: 'var(--text-muted)' }}>
              No projects yet. Click &quot;New Project&quot; to create one.
            </p>
          ) : (
            projects.map((p) => {
              const active = p.id === editingId;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setEditingId(p.id)}
                  className="w-full p-4 text-left transition-colors cursor-pointer flex items-start justify-between gap-3"
                  style={{
                    backgroundColor: active ? 'var(--accent-tint)' : 'transparent',
                  }}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                      {p.title}
                    </p>
                    <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--text-muted)' }}>
                      {p.category} · {p.isPlaceholder ? 'Placeholder' : p.status}
                      {isAndroidProject(p) ? ' · Android Lab only' : ''}
                    </p>
                  </div>
                  {p.featured && (
                    <Star
                      className="w-4 h-4 shrink-0 fill-current"
                      style={{ color: 'var(--accent-primary)' }}
                      aria-label="Featured"
                    />
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Selected Project Editor */}
        {selected && (
          <div
            className="xl:col-span-8 rounded-2xl border p-6 space-y-5"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b" style={{ borderColor: 'var(--border-hairline)' }}>
              <div className="flex items-center gap-3">
                <a
                  href={`/projects/${selected.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium hover:underline"
                  style={{ color: 'var(--accent-primary)' }}
                >
                  <Eye className="w-3.5 h-3.5" /> Preview Public Page
                </a>
              </div>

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
                  <Trash2 className="w-3.5 h-3.5" /> Delete Project
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Project Title
                </label>
                <input
                  type="text"
                  value={selected.title}
                  onChange={(e) =>
                    updateProject(selected.id, {
                      title: e.target.value,
                      slug: toSlug(e.target.value),
                    })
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
                  onChange={(e) => updateProject(selected.id, { slug: toSlug(e.target.value) })}
                  className="w-full h-11 px-3.5 rounded-lg border text-sm font-mono-tabular"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Category
                </label>
                <select
                  value={selected.category}
                  onChange={(e) =>
                    updateProject(selected.id, { category: e.target.value as ProjectCategory })
                  }
                  className="w-full h-11 px-3 rounded-lg border text-sm"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                >
                  <option value="Web Development">Web Development</option>
                  <option value="Android Development">Android Development</option>
                  <option value="AI-Powered Applications">AI-Powered Applications</option>
                  <option value="Experimental Projects">Experimental Projects</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Publication Status
                </label>
                <select
                  value={selected.status}
                  onChange={(e) =>
                    updateProject(selected.id, { status: e.target.value as ContentStatus })
                  }
                  className="w-full h-11 px-3 rounded-lg border text-sm"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                >
                  <option value="published">Published (Live)</option>
                  <option value="placeholder">Placeholder Slot (Visible)</option>
                  <option value="draft">Draft (Hidden from Public)</option>
                  <option value="archived">Archived (Hidden from Public)</option>
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap gap-6">
                <label
                  className={`flex items-center gap-2 text-xs font-medium ${
                    featuredCheckboxDisabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
                  }`}
                  style={{ color: 'var(--text-primary)' }}
                >
                  <input
                    type="checkbox"
                    checked={selected.featured}
                    disabled={featuredCheckboxDisabled}
                    onChange={(e) => handleToggleFeatured(selected.id, e.target.checked)}
                    className="w-4 h-4"
                  />
                  Feature in Featured Entries (max 2)
                </label>

                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer" style={{ color: 'var(--text-primary)' }}>
                  <input
                    type="checkbox"
                    checked={selected.isPlaceholder}
                    onChange={(e) => updateProject(selected.id, { isPlaceholder: e.target.checked })}
                    className="w-4 h-4"
                  />
                  Mark as Placeholder Slot
                </label>
              </div>

              {selectedIsAndroid && (
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Android Development records are preserved in the database and showcased separately in the Android Development Lab; they are excluded from the public Projects page and Featured Entries.
                </p>
              )}
              {!selectedIsAndroid && !selectedEligibleForFeatured && (
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Set Publication Status to Published or Placeholder Slot to include this project on the public Projects page and allow featuring.
                </p>
              )}
              {selectedEligibleForFeatured && !selected.featured && featuredLimitReached && (
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Maximum of 2 featured projects reached. Deselect one from the Featured Entries bar above to feature this project.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Short Description
              </label>
              <textarea
                rows={2}
                value={selected.shortDescription}
                onChange={(e) => updateProject(selected.id, { shortDescription: e.target.value })}
                className="w-full p-3.5 rounded-lg border text-sm"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Detailed Description
              </label>
              <textarea
                rows={4}
                value={selected.detailedDescription}
                onChange={(e) => updateProject(selected.id, { detailedDescription: e.target.value })}
                className="w-full p-3.5 rounded-lg border text-sm"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
              />
            </div>

            <ImageUploaderField
              label="Cover Image"
              value={selected.coverImageUrl}
              onChange={(url) => updateProject(selected.id, { coverImageUrl: url })}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Technology Stack (comma-separated)
                </label>
                <input
                  type="text"
                  value={selected.techStack.join(', ')}
                  onChange={(e) =>
                    updateProject(selected.id, {
                      techStack: e.target.value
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
                      onClick={() => updateProject(selected.id, { githubUrl: '' })}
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
                  onChange={(e) => updateProject(selected.id, { githubUrl: e.target.value })}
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

              <div className="space-y-1.5 sm:col-span-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                    Live Demo URL (optional)
                  </label>
                  {selected.liveDemoUrl && (
                    <button
                      type="button"
                      onClick={() => updateProject(selected.id, { liveDemoUrl: '' })}
                      className="text-xs hover:underline cursor-pointer"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      Clear URL
                    </button>
                  )}
                </div>
                <input
                  type="url"
                  value={selected.liveDemoUrl}
                  onChange={(e) => updateProject(selected.id, { liveDemoUrl: e.target.value })}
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
                  Key Features (one per line)
                </label>
                <textarea
                  rows={4}
                  value={selected.keyFeatures.join('\n')}
                  onChange={(e) =>
                    updateProject(selected.id, {
                      keyFeatures: e.target.value.split('\n').filter((l) => l.trim().length > 0),
                    })
                  }
                  className="w-full p-3.5 rounded-lg border text-sm"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Development Challenges (one per line)
                </label>
                <textarea
                  rows={4}
                  value={selected.developmentChallenges.join('\n')}
                  onChange={(e) =>
                    updateProject(selected.id, {
                      developmentChallenges: e.target.value
                        .split('\n')
                        .filter((l) => l.trim().length > 0),
                    })
                  }
                  className="w-full p-3.5 rounded-lg border text-sm"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                />
              </div>
            </div>

            <ImageUploaderField
              label="Add Additional Screenshot (appends to gallery)"
              value=""
              onChange={(url) => {
                if (url) {
                  updateProject(selected.id, {
                    screenshots: [...selected.screenshots, url],
                  });
                }
              }}
              helperText={`Current screenshots count: ${selected.screenshots.length}`}
            />
          </div>
        )}
      </div>
    </div>
  );
}
