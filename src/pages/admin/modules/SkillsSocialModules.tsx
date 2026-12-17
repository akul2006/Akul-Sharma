import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Compass,
  Edit3,
  Eye,
  EyeOff,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import {
  STANDARD_SKILL_CATEGORIES,
  type LearningInterestItem,
  type SkillGroupName,
  type SkillItem,
  type SocialLinks,
} from '../../../types/portfolio.ts';

const ICON_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'code', label: 'Code' },
  { value: 'globe', label: 'Web / Globe' },
  { value: 'layout', label: 'UI / Layout' },
  { value: 'smartphone', label: 'Android / Mobile' },
  { value: 'database', label: 'Database' },
  { value: 'server', label: 'Server / API' },
  { value: 'cpu', label: 'AI / Compute' },
  { value: 'terminal', label: 'Tools / CLI' },
  { value: 'layers', label: 'Architecture' },
];

const DEFAULT_ICON_BY_GROUP: Record<string, string> = {
  'Programming Languages': 'code',
  'Web Development': 'globe',
  'Android Development': 'smartphone',
  Databases: 'database',
  'AI and Machine Learning': 'cpu',
  'Tools and Platforms': 'terminal',
  Other: 'layers',
};

export function SkillsManagerModule({
  initial,
  saving,
  onSave,
}: {
  initial: SkillItem[];
  saving: boolean;
  onSave: (next: SkillItem[]) => Promise<void>;
}) {
  const [skills, setSkills] = useState<SkillItem[]>(() =>
    [...initial]
      .map((s, idx) => ({
        ...s,
        description: s.description ?? '',
        orderIndex: typeof s.orderIndex === 'number' ? s.orderIndex : idx + 1,
        published: typeof s.published === 'boolean' ? s.published : true,
      }))
      .sort((a, b) => a.orderIndex - b.orderIndex)
  );

  // Add form state
  const [newName, setNewName] = useState('');
  const [newGroup, setNewGroup] = useState<SkillGroupName>('Programming Languages');
  const [customGroup, setCustomGroup] = useState('');
  const [newIconKey, setNewIconKey] = useState('code');
  const [newLevelLabel, setNewLevelLabel] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newPublished, setNewPublished] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [filterMode, setFilterMode] = useState<'all' | 'published' | 'unpublished'>('all');

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<SkillItem | null>(null);
  const [editCustomGroup, setEditCustomGroup] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const availableCategories = useMemo(() => {
    const base = [...STANDARD_SKILL_CATEGORIES] as string[];
    for (const s of skills) {
      if (s.group && !base.includes(s.group)) {
        base.push(s.group);
      }
    }
    return base;
  }, [skills]);

  const handleSelectAddCategory = (val: string) => {
    setNewGroup(val);
    if (val !== '__custom__' && DEFAULT_ICON_BY_GROUP[val]) {
      setNewIconKey(DEFAULT_ICON_BY_GROUP[val]);
    }
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const trimmedName = newName.trim();
    const resolvedGroup = newGroup === '__custom__' ? customGroup.trim() : newGroup.trim();
    const trimmedLevel = newLevelLabel.trim();
    const trimmedDesc = newDescription.trim();

    if (!trimmedName) {
      setFormError('Please enter a technology name.');
      return;
    }
    if (trimmedName.length > 80) {
      setFormError('Technology name must be 80 characters or fewer.');
      return;
    }
    if (!resolvedGroup) {
      setFormError('Please select or enter a category.');
      return;
    }
    if (trimmedLevel.length > 50) {
      setFormError('Knowledge level label must be 50 characters or fewer.');
      return;
    }
    if (trimmedDesc.length > 200) {
      setFormError('Short description must be 200 characters or fewer.');
      return;
    }
    const isDuplicate = skills.some(
      (s) =>
        s.name.trim().toLowerCase() === trimmedName.toLowerCase() &&
        s.group.trim().toLowerCase() === resolvedGroup.toLowerCase()
    );
    if (isDuplicate) {
      setFormError(`"${trimmedName}" already exists in "${resolvedGroup}".`);
      return;
    }

    setSkills((prev) => [
      ...prev,
      {
        id: `sk-${Date.now()}`,
        name: trimmedName,
        group: resolvedGroup,
        iconKey: newIconKey || DEFAULT_ICON_BY_GROUP[resolvedGroup] || 'code',
        levelLabel: trimmedLevel,
        description: trimmedDesc,
        orderIndex: prev.length + 1,
        published: newPublished,
      },
    ]);
    setNewName('');
    setNewLevelLabel('');
    setNewDescription('');
    if (newGroup === '__custom__') {
      setNewGroup(resolvedGroup);
      setCustomGroup('');
    }
  };

  const startEdit = (item: SkillItem) => {
    setFormError(null);
    setEditingId(item.id);
    setEditDraft({ ...item });
    setEditCustomGroup('');
  };

  const saveEdit = () => {
    if (!editDraft) return;
    setFormError(null);
    const trimmedName = editDraft.name.trim();
    const resolvedGroup = editDraft.group === '__custom__' ? editCustomGroup.trim() : editDraft.group.trim();
    const trimmedLevel = (editDraft.levelLabel ?? '').trim();
    const trimmedDesc = (editDraft.description ?? '').trim();

    if (!trimmedName) {
      setFormError('Technology name cannot be empty.');
      return;
    }
    if (!resolvedGroup) {
      setFormError('Category cannot be empty.');
      return;
    }
    if (trimmedLevel.length > 50) {
      setFormError('Knowledge level label must be 50 characters or fewer.');
      return;
    }
    const duplicate = skills.some(
      (s) =>
        s.id !== editDraft.id &&
        s.name.trim().toLowerCase() === trimmedName.toLowerCase() &&
        s.group.trim().toLowerCase() === resolvedGroup.toLowerCase()
    );
    if (duplicate) {
      setFormError(`"${trimmedName}" already exists in "${resolvedGroup}".`);
      return;
    }

    setSkills((prev) =>
      prev.map((s) =>
        s.id === editDraft.id
          ? {
              ...editDraft,
              name: trimmedName,
              group: resolvedGroup,
              levelLabel: trimmedLevel,
              description: trimmedDesc,
            }
          : s
      )
    );
    setEditingId(null);
    setEditDraft(null);
  };

  const moveWithinCategory = (id: string, category: string, direction: -1 | 1) => {
    const categoryItems = skills.filter((s) => s.group === category);
    const idx = categoryItems.findIndex((s) => s.id === id);
    const target = idx + direction;
    if (idx < 0 || target < 0 || target >= categoryItems.length) return;

    const swapped = [...categoryItems];
    const [moved] = swapped.splice(idx, 1);
    swapped.splice(target, 0, moved);

    let pointer = 0;
    const rebuilt = skills.map((s) => (s.group === category ? swapped[pointer++] : s));
    setSkills(rebuilt.map((item, i) => ({ ...item, orderIndex: i + 1 })));
  };

  const togglePublished = (id: string) => {
    setSkills((prev) => prev.map((s) => (s.id === id ? { ...s, published: !s.published } : s)));
  };

  const removeSkill = (id: string) => {
    setSkills((prev) => prev.filter((s) => s.id !== id).map((item, i) => ({ ...item, orderIndex: i + 1 })));
    setConfirmDeleteId(null);
    if (editingId === id) {
      setEditingId(null);
      setEditDraft(null);
    }
  };

  const visibleCategories = useMemo(() => {
    const ordered: string[] = [];
    for (const cat of availableCategories) {
      if (skills.some((s) => s.group === cat) || (STANDARD_SKILL_CATEGORIES as readonly string[]).includes(cat)) {
        if (!ordered.includes(cat)) ordered.push(cat);
      }
    }
    return ordered;
  }, [availableCategories, skills]);

  const publishedCount = skills.filter((s) => s.published).length;
  const unpublishedCount = skills.length - publishedCount;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
            Technology Stack Manager
          </h2>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            Add, edit, categorize, reorder, and publish or hide technologies shown on your About page (without artificial proficiency ratings).
          </p>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={() => onSave(skills.map((s, i) => ({ ...s, orderIndex: i + 1 })))}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
          style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-contrast)' }}
        >
          <Save className="w-4 h-4" /> {saving ? 'Publishing...' : 'Save & Publish'}
        </button>
      </div>

      {formError && (
        <div
          role="alert"
          className="rounded-xl border px-4 py-3 text-xs sm:text-sm flex items-center justify-between gap-3"
          style={{
            backgroundColor: 'rgba(220, 38, 38, 0.08)',
            borderColor: '#DC2626',
            color: 'var(--text-primary)',
          }}
        >
          <span>{formError}</span>
          <button type="button" onClick={() => setFormError(null)} className="text-xs underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* Add Technology Form */}
      <form
        onSubmit={handleAdd}
        className="rounded-2xl border p-5 space-y-4"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <p className="text-xs font-semibold" style={{ color: 'var(--accent-primary)' }}>
          Add New Technology
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Technology Name *
            </label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g., Room Database, Docker"
              className="w-full h-11 px-3.5 rounded-lg border text-sm"
              style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Category *
            </label>
            <select
              value={newGroup}
              onChange={(e) => handleSelectAddCategory(e.target.value)}
              className="w-full h-11 px-3 rounded-lg border text-sm"
              style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
            >
              {availableCategories.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
              <option value="__custom__">+ Custom Category...</option>
            </select>
          </div>

          {newGroup === '__custom__' && (
            <div className="space-y-1.5">
              <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Custom Category Name *
              </label>
              <input
                type="text"
                value={customGroup}
                onChange={(e) => setCustomGroup(e.target.value)}
                placeholder="e.g., Cloud & DevOps"
                className="w-full h-11 px-3.5 rounded-lg border text-sm"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Icon
            </label>
            <select
              value={newIconKey}
              onChange={(e) => setNewIconKey(e.target.value)}
              className="w-full h-11 px-3 rounded-lg border text-sm"
              style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
            >
              {ICON_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Knowledge Level (optional)
            </label>
            <input
              type="text"
              list="skill-level-presets"
              value={newLevelLabel}
              onChange={(e) => setNewLevelLabel(e.target.value)}
              placeholder="e.g., Foundational Knowledge, Basic"
              maxLength={50}
              className="w-full h-11 px-3.5 rounded-lg border text-sm"
              style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
            />
            <datalist id="skill-level-presets">
              <option value="Foundational Knowledge" />
              <option value="Foundational" />
              <option value="Basic" />
              <option value="Working Familiarity" />
            </datalist>
          </div>

          <div className="space-y-1.5 lg:col-span-3">
            <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Short Description (optional)
            </label>
            <input
              type="text"
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              placeholder="Brief note on how you use it (max 200 chars)"
              maxLength={200}
              className="w-full h-11 px-3.5 rounded-lg border text-sm"
              style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
            />
          </div>

          <div className="flex items-center justify-between gap-3 sm:col-span-2 lg:col-span-2">
            <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer" style={{ color: 'var(--text-primary)' }}>
              <input
                type="checkbox"
                checked={newPublished}
                onChange={(e) => setNewPublished(e.target.checked)}
                className="w-4 h-4"
              />
              Publish on public website
            </label>

            <button
              type="submit"
              className="h-11 px-5 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
              style={{ backgroundColor: 'var(--bg-surface-elevated)', borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
            >
              <Plus className="w-4 h-4" /> Add Technology
            </button>
          </div>
        </div>
      </form>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border p-1 gap-1" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}>
          {(
            [
              ['all', `All (${skills.length})`],
              ['published', `Published (${publishedCount})`],
              ['unpublished', `Hidden (${unpublishedCount})`],
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => setFilterMode(mode)}
              className="px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors"
              style={{
                backgroundColor: filterMode === mode ? 'var(--accent-tint)' : 'transparent',
                color: filterMode === mode ? 'var(--accent-primary)' : 'var(--text-secondary)',
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
          Remember to click “Save & Publish” after making changes.
        </p>
      </div>

      {/* Category Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {visibleCategories.map((group) => {
          const allInGroup = skills.filter((s) => s.group === group);
          const visibleItems = allInGroup.filter((s) => {
            if (filterMode === 'published') return s.published;
            if (filterMode === 'unpublished') return !s.published;
            return true;
          });

          return (
            <div
              key={group}
              className="rounded-2xl border p-5 space-y-3"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
            >
              <div className="flex items-center justify-between pb-2.5 border-b" style={{ borderColor: 'var(--border-hairline)' }}>
                <h3 className="font-display text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {group}
                </h3>
                <span className="text-xs font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                  {allInGroup.filter((s) => s.published).length}/{allInGroup.length} live
                </span>
              </div>

              {visibleItems.length === 0 ? (
                <p className="text-xs py-2" style={{ color: 'var(--text-muted)' }}>
                  No matching technologies in this category.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {visibleItems.map((item) => {
                    const indexInCat = allInGroup.findIndex((x) => x.id === item.id);
                    const isEditing = editingId === item.id && editDraft;

                    if (isEditing && editDraft) {
                      return (
                        <li
                          key={item.id}
                          className="rounded-xl border p-3.5 space-y-3"
                          style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--accent-primary)' }}
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <input
                              type="text"
                              value={editDraft.name}
                              onChange={(e) => setEditDraft({ ...editDraft, name: e.target.value })}
                              placeholder="Technology name"
                              className="h-9 px-3 rounded-lg border text-xs"
                              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                            />
                            <select
                              value={editDraft.group}
                              onChange={(e) => setEditDraft({ ...editDraft, group: e.target.value })}
                              className="h-9 px-2.5 rounded-lg border text-xs"
                              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                            >
                              {availableCategories.map((g) => (
                                <option key={g} value={g}>
                                  {g}
                                </option>
                              ))}
                              <option value="__custom__">+ Custom Category...</option>
                            </select>
                            {editDraft.group === '__custom__' && (
                              <input
                                type="text"
                                value={editCustomGroup}
                                onChange={(e) => setEditCustomGroup(e.target.value)}
                                placeholder="Custom category name"
                                className="h-9 px-3 rounded-lg border text-xs sm:col-span-2"
                                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                              />
                            )}
                            <select
                              value={editDraft.iconKey}
                              onChange={(e) => setEditDraft({ ...editDraft, iconKey: e.target.value })}
                              className="h-9 px-2.5 rounded-lg border text-xs"
                              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                            >
                              {ICON_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                            <label className="flex items-center gap-2 text-xs cursor-pointer px-1" style={{ color: 'var(--text-primary)' }}>
                              <input
                                type="checkbox"
                                checked={editDraft.published}
                                onChange={(e) => setEditDraft({ ...editDraft, published: e.target.checked })}
                              />
                              Published
                            </label>
                          </div>
                          <input
                            type="text"
                            list="skill-level-presets"
                            value={editDraft.levelLabel ?? ''}
                            onChange={(e) => setEditDraft({ ...editDraft, levelLabel: e.target.value })}
                            placeholder="Optional knowledge level (e.g., Foundational Knowledge, Basic)"
                            maxLength={50}
                            className="w-full h-9 px-3 rounded-lg border text-xs"
                            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                          />
                          <input
                            type="text"
                            value={editDraft.description ?? ''}
                            onChange={(e) => setEditDraft({ ...editDraft, description: e.target.value })}
                            placeholder="Optional short description"
                            maxLength={200}
                            className="w-full h-9 px-3 rounded-lg border text-xs"
                            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                          />
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(null);
                                setEditDraft(null);
                              }}
                              className="px-3 py-1.5 rounded-lg border text-xs cursor-pointer"
                              style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)' }}
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={saveEdit}
                              className="px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                              style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-contrast)' }}
                            >
                              <Check className="w-3.5 h-3.5" /> Apply
                            </button>
                          </div>
                        </li>
                      );
                    }

                    return (
                      <li
                        key={item.id}
                        className="rounded-xl border p-3 flex flex-col gap-2 transition-opacity"
                        style={{
                          backgroundColor: 'var(--bg-surface-elevated)',
                          borderColor: 'var(--border-hairline)',
                          opacity: item.published ? 1 : 0.65,
                        }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                                {item.name}
                                {item.levelLabel ? (
                                  <span className="font-normal" style={{ color: 'var(--text-secondary)' }}>
                                    {' '}— {item.levelLabel}
                                  </span>
                                ) : null}
                              </span>
                              <span
                                className="text-[11px] font-mono-tabular"
                                style={{ color: item.published ? 'var(--accent-primary)' : 'var(--text-muted)' }}
                              >
                                {item.published ? 'Live' : 'Hidden'}
                              </span>
                            </div>
                            {item.description && (
                              <p className="text-xs mt-0.5 leading-snug" style={{ color: 'var(--text-muted)' }}>
                                {item.description}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => moveWithinCategory(item.id, group, -1)}
                              disabled={indexInCat === 0}
                              aria-label={`Move ${item.name} up`}
                              className="p-1.5 rounded border disabled:opacity-30 cursor-pointer"
                              style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)' }}
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveWithinCategory(item.id, group, 1)}
                              disabled={indexInCat === allInGroup.length - 1}
                              aria-label={`Move ${item.name} down`}
                              className="p-1.5 rounded border disabled:opacity-30 cursor-pointer"
                              style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)' }}
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => togglePublished(item.id)}
                              aria-label={item.published ? `Unpublish ${item.name}` : `Publish ${item.name}`}
                              title={item.published ? 'Hide from public site' : 'Show on public site'}
                              className="p-1.5 rounded border cursor-pointer"
                              style={{ borderColor: 'var(--border-hairline)', color: item.published ? 'var(--accent-primary)' : 'var(--text-muted)' }}
                            >
                              {item.published ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => startEdit(item)}
                              aria-label={`Edit ${item.name}`}
                              className="p-1.5 rounded border cursor-pointer"
                              style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)' }}
                            >
                              <Edit3 className="w-3 h-3" />
                            </button>
                            {confirmDeleteId === item.id ? (
                              <button
                                type="button"
                                onClick={() => removeSkill(item.id)}
                                className="px-2 py-1 rounded bg-red-600 text-white text-[11px] font-semibold cursor-pointer"
                              >
                                Confirm
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(item.id)}
                                aria-label={`Remove ${item.name}`}
                                className="p-1.5 rounded border text-red-600 dark:text-red-400 cursor-pointer"
                                style={{ borderColor: 'var(--border-hairline)' }}
                              >
                                <X className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function LearningInterestsManagerModule({
  initial,
  saving,
  onSave,
}: {
  initial: LearningInterestItem[];
  saving: boolean;
  onSave: (next: LearningInterestItem[]) => Promise<void>;
}) {
  const [items, setItems] = useState<LearningInterestItem[]>(() =>
    [...initial]
      .map((item, idx) => ({
        ...item,
        description: item.description ?? '',
        orderIndex: typeof item.orderIndex === 'number' ? item.orderIndex : idx + 1,
        published: typeof item.published === 'boolean' ? item.published : true,
      }))
      .sort((a, b) => a.orderIndex - b.orderIndex)
  );
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newPublished, setNewPublished] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = newTitle.trim();
    const trimmedDesc = newDesc.trim();
    if (!trimmed) {
      setError('Please enter a learning topic or interest.');
      return;
    }
    if (trimmed.length > 120) {
      setError('Topic title must be 120 characters or fewer.');
      return;
    }
    if (items.some((x) => x.title.trim().toLowerCase() === trimmed.toLowerCase())) {
      setError(`"${trimmed}" is already in your learning interests list.`);
      return;
    }
    setItems((prev) => [
      ...prev,
      {
        id: `li-${Date.now()}`,
        title: trimmed,
        description: trimmedDesc,
        orderIndex: prev.length + 1,
        published: newPublished,
      },
    ]);
    setNewTitle('');
    setNewDesc('');
  };

  const updateItem = (id: string, patch: Partial<LearningInterestItem>) => {
    setItems((prev) => prev.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  };

  const moveItem = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    setItems(copy.map((x, idx) => ({ ...x, orderIndex: idx + 1 })));
  };

  const handlePublish = async () => {
    setError(null);
    for (const item of items) {
      if (!item.title.trim()) {
        setError('Every learning interest must have a non-empty title.');
        return;
      }
    }
    await onSave(
      items.map((item, idx) => ({
        ...item,
        title: item.title.trim(),
        description: (item.description ?? '').trim(),
        orderIndex: idx + 1,
      }))
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
            Currently Exploring Manager
          </h2>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            Manage editable learning interests displayed beneath the “Currently Exploring” introduction on the About page.
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={() => void handlePublish()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
          style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-contrast)' }}
        >
          <Save className="w-4 h-4" /> {saving ? 'Publishing...' : 'Save & Publish'}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border px-4 py-3 text-xs sm:text-sm flex items-center justify-between"
          style={{ backgroundColor: 'rgba(220, 38, 38, 0.08)', borderColor: '#DC2626', color: 'var(--text-primary)' }}
        >
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="text-xs underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      <form
        onSubmit={handleAdd}
        className="rounded-2xl border p-5 space-y-3"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--accent-primary)' }}>
          <Compass className="w-4 h-4" />
          <span>Add Learning Interest / Topic</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-5 space-y-1.5">
            <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Topic Title *
            </label>
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g., Distributed Systems Fundamentals"
              maxLength={120}
              className="w-full h-11 px-3.5 rounded-lg border text-sm"
              style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
            />
          </div>

          <div className="md:col-span-5 space-y-1.5">
            <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Short Context (optional)
            </label>
            <input
              type="text"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Optional summary of what you are exploring"
              maxLength={260}
              className="w-full h-11 px-3.5 rounded-lg border text-sm"
              style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
            />
          </div>

          <div className="md:col-span-2 flex flex-col gap-2">
            <label className="inline-flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--text-primary)' }}>
              <input
                type="checkbox"
                checked={newPublished}
                onChange={(e) => setNewPublished(e.target.checked)}
              />
              Publish
            </label>
            <button
              type="submit"
              className="h-11 px-4 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              style={{ backgroundColor: 'var(--bg-surface-elevated)', borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
            >
              <Plus className="w-4 h-4" /> Add Topic
            </button>
          </div>
        </div>
      </form>

      {items.length === 0 ? (
        <div
          className="rounded-2xl border p-8 text-center text-sm"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}
        >
          No learning topics added yet. The About page will still display your generic “Currently Exploring” intro gracefully.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item, idx) => (
            <div
              key={item.id}
              className="rounded-2xl border p-5 space-y-3"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                opacity: item.published ? 1 : 0.72,
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono-tabular font-semibold" style={{ color: 'var(--accent-primary)' }}>
                    #{idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => moveItem(idx, -1)}
                    disabled={idx === 0}
                    aria-label="Move topic up"
                    className="p-1.5 rounded border disabled:opacity-30 cursor-pointer"
                    style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)' }}
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveItem(idx, 1)}
                    disabled={idx === items.length - 1}
                    aria-label="Move topic down"
                    className="p-1.5 rounded border disabled:opacity-30 cursor-pointer"
                    style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)' }}
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <label className="inline-flex items-center gap-1.5 text-xs ml-2 cursor-pointer" style={{ color: 'var(--text-primary)' }}>
                    <input
                      type="checkbox"
                      checked={item.published}
                      onChange={(e) => updateItem(item.id, { published: e.target.checked })}
                    />
                    {item.published ? 'Published' : 'Hidden'}
                  </label>
                </div>

                {confirmDeleteId === item.id ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setItems((prev) => prev.filter((x) => x.id !== item.id));
                        setConfirmDeleteId(null);
                      }}
                      className="px-3 py-1 rounded bg-red-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      Confirm Remove
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-3 py-1 rounded border text-xs cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)' }}
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(item.id)}
                    className="text-xs text-red-600 dark:text-red-400 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Remove
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={item.title}
                  onChange={(e) => updateItem(item.id, { title: e.target.value })}
                  maxLength={120}
                  className="h-10 px-3.5 rounded-lg border text-sm font-medium"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                />
                <input
                  type="text"
                  value={item.description ?? ''}
                  onChange={(e) => updateItem(item.id, { description: e.target.value })}
                  placeholder="Optional short description"
                  maxLength={260}
                  className="h-10 px-3.5 rounded-lg border text-sm"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function SocialLinksManagerModule({
  initial,
  saving,
  onSave,
}: {
  initial: SocialLinks;
  saving: boolean;
  onSave: (next: SocialLinks) => Promise<void>;
}) {
  const [form, setForm] = useState<SocialLinks>(initial);

  const handleAddExtra = () => {
    setForm((prev) => ({
      ...prev,
      additionalLinks: [
        ...prev.additionalLinks,
        { id: `link-${Date.now()}`, label: 'Portfolio / Blog', url: '' },
      ],
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave(form);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
            Social Links Manager
          </h2>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            Manage verified LinkedIn, GitHub, email address, and external developer links.
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
          style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-contrast)' }}
        >
          <Save className="w-4 h-4" /> {saving ? 'Publishing...' : 'Save & Publish'}
        </button>
      </div>

      <div
        className="rounded-2xl border p-6 space-y-4"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <div className="space-y-1.5">
          <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>LinkedIn URL</label>
          <input
            type="url"
            value={form.linkedin}
            onChange={(e) => setForm({ ...form, linkedin: e.target.value })}
            className="w-full h-11 px-3.5 rounded-lg border text-sm"
            style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>GitHub URL</label>
          <input
            type="url"
            value={form.github}
            onChange={(e) => setForm({ ...form, github: e.target.value })}
            className="w-full h-11 px-3.5 rounded-lg border text-sm"
            style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Public Email Address (optional — leave blank until ready)
          </label>
          <input
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="your-email@domain.com"
            className="w-full h-11 px-3.5 rounded-lg border text-sm"
            style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
          />
        </div>

        <div className="pt-4 border-t space-y-3" style={{ borderColor: 'var(--border-hairline)' }}>
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>Additional Links</p>
            <button
              type="button"
              onClick={handleAddExtra}
              className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
              style={{ color: 'var(--accent-primary)' }}
            >
              <Plus className="w-3.5 h-3.5" /> Add Link
            </button>
          </div>

          {form.additionalLinks.map((lnk) => (
            <div key={lnk.id} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
              <input
                type="text"
                value={lnk.label}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    additionalLinks: prev.additionalLinks.map((x) =>
                      x.id === lnk.id ? { ...x, label: e.target.value } : x
                    ),
                  }))
                }
                placeholder="Label"
                className="sm:col-span-4 h-10 px-3 rounded-lg border text-sm"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
              />
              <input
                type="url"
                value={lnk.url}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    additionalLinks: prev.additionalLinks.map((x) =>
                      x.id === lnk.id ? { ...x, url: e.target.value } : x
                    ),
                  }))
                }
                placeholder="https://..."
                className="sm:col-span-7 h-10 px-3 rounded-lg border text-sm"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
              />
              <button
                type="button"
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    additionalLinks: prev.additionalLinks.filter((x) => x.id !== lnk.id),
                  }))
                }
                className="sm:col-span-1 h-10 flex items-center justify-center text-red-600 dark:text-red-400 cursor-pointer"
                aria-label="Remove link"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </form>
  );
}
