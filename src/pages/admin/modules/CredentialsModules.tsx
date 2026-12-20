import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, RefreshCw, Save, Trash2 } from 'lucide-react';
import type {
  AchievementItem,
  CertificatePreviewStatus,
  CertificationItem,
  ContentStatus,
  EducationItem,
  EducationLevel,
} from '../../../types/portfolio.ts';
import { useAuth } from '../../../context/AuthContext.tsx';
import { portfolioService } from '../../../services/dataProvider.ts';
import { ImageUploaderField } from '../components/ImageUploaderField.tsx';

function computePercentage(marksObtained: number | null | undefined, maxMarks: number | null | undefined): number | null {
  if (typeof marksObtained !== 'number' || typeof maxMarks !== 'number') return null;
  if (!Number.isFinite(marksObtained) || !Number.isFinite(maxMarks) || maxMarks <= 0 || marksObtained < 0 || marksObtained > maxMarks) {
    return null;
  }
  return Number(((marksObtained / maxMarks) * 100).toFixed(2));
}

function getPreviewStatusLabel(status?: CertificatePreviewStatus): { text: string; tone: 'success' | 'info' | 'warn' | 'muted' } {
  switch (status) {
    case 'link_image':
      return { text: 'Certificate image available from link', tone: 'success' };
    case 'pdf_preview':
      return { text: 'Using uploaded PDF preview', tone: 'info' };
    case 'link_unverified':
      return { text: 'Link could not be verified', tone: 'warn' };
    case 'preview_failed':
      return { text: 'Preview generation failed', tone: 'warn' };
    default:
      return { text: 'No link or PDF preview resolved yet', tone: 'muted' };
  }
}

export function EducationManagerModule({
  initial,
  saving,
  onSave,
}: {
  initial: EducationItem[];
  saving: boolean;
  onSave: (next: EducationItem[]) => Promise<void>;
}) {
  const [items, setItems] = useState<EducationItem[]>(initial);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    setItems(initial);
  }, [initial]);

  const updateItem = (id: string, patch: Partial<EducationItem>) => {
    setValidationError(null);
    setItems((prev) => prev.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  };

  const handleAdd = () => {
    setValidationError(null);
    setItems((prev) => [
      ...prev,
      {
        id: `edu-${Date.now()}`,
        degree: 'Degree / Diploma',
        branch: 'Field of Study',
        institution: 'Institution Name',
        academicYear: 'Year Range',
        cgpa: '',
        sgpa: '',
        isCurrent: false,
        notes: '',
        orderIndex: prev.length + 1,
        recordType: 'university',
      },
    ]);
  };

  const handleAddBoard = (level: 'class12' | 'class10') => {
    setValidationError(null);
    const is12th = level === 'class12';
    setItems((prev) => [
      ...prev,
      {
        id: `edu-${Date.now()}`,
        degree: is12th ? 'Class 12th (Senior Secondary)' : 'Class 10th (Secondary)',
        branch: 'Board Examination',
        institution: '',
        academicYear: '',
        cgpa: '',
        sgpa: '',
        isCurrent: false,
        notes: '',
        orderIndex: prev.length + 1,
        recordType: level,
        boardName: '',
        passingYear: '',
        marksObtained: null,
        maxMarks: 500,
        percentage: null,
      },
    ]);
  };

  const handleSave = async () => {
    setValidationError(null);
    for (const edu of items) {
      const level = edu.recordType ?? 'university';
      if (level === 'class10' || level === 'class12') {
        const label = level === 'class12' ? '12th Board' : '10th Board';
        if (!edu.boardName?.trim()) {
          setValidationError(`${label}: Board name is required.`);
          return;
        }
        if (!edu.institution?.trim()) {
          setValidationError(`${label}: School / institution name is required.`);
          return;
        }
        if (!edu.passingYear?.trim()) {
          setValidationError(`${label}: Passing year is required.`);
          return;
        }
        if (typeof edu.marksObtained !== 'number' || !Number.isFinite(edu.marksObtained) || edu.marksObtained < 0) {
          setValidationError(`${label}: Marks obtained must be 0 or greater.`);
          return;
        }
        if (typeof edu.maxMarks !== 'number' || !Number.isFinite(edu.maxMarks) || edu.maxMarks <= 0) {
          setValidationError(`${label}: Maximum marks must be greater than 0.`);
          return;
        }
        if (edu.marksObtained > edu.maxMarks) {
          setValidationError(`${label}: Marks obtained cannot exceed maximum marks.`);
          return;
        }
      }
    }
    await onSave(items);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
            Education Manager
          </h2>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            Maintain verified degree, branch, institution, CGPA, SGPA, and academic history.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleAdd}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
          >
            <Plus className="w-4 h-4" /> Add Education
          </button>
          <button
            type="button"
            onClick={() => handleAddBoard('class12')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
          >
            <Plus className="w-4 h-4" /> Add 10th / 12th Marks
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-60"
            style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-contrast)' }}
          >
            <Save className="w-4 h-4" /> {saving ? 'Publishing...' : 'Save & Publish'}
          </button>
        </div>
      </div>

      {validationError && (
        <div
          role="alert"
          className="rounded-xl border px-4 py-3 text-xs sm:text-sm text-red-600 dark:text-red-400"
          style={{
            backgroundColor: 'rgba(220, 38, 38, 0.08)',
            borderColor: '#DC2626',
          }}
        >
          {validationError}
        </div>
      )}

      <div className="space-y-4">
        {items.map((edu) => {
          const recordType: EducationLevel = edu.recordType ?? 'university';
          const isBoard = recordType === 'class10' || recordType === 'class12';
          const autoPct = computePercentage(edu.marksObtained, edu.maxMarks);

          return (
          <div
            key={edu.id}
            className="rounded-2xl border p-6 space-y-4"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              {isBoard ? (
                <div className="flex items-center gap-3">
                  <span className="text-xs font-semibold" style={{ color: 'var(--accent-primary)' }}>
                    Board Qualification:
                  </span>
                  <select
                    value={recordType}
                    onChange={(e) => {
                      const nextType = e.target.value as 'class10' | 'class12';
                      updateItem(edu.id, {
                        recordType: nextType,
                        degree: nextType === 'class12' ? 'Class 12th (Senior Secondary)' : 'Class 10th (Secondary)',
                      });
                    }}
                    className="h-9 px-3 rounded-lg border text-xs font-medium"
                    style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                  >
                    <option value="class12">12th Board</option>
                    <option value="class10">10th Board</option>
                  </select>
                </div>
              ) : (
                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer" style={{ color: 'var(--text-primary)' }}>
                  <input
                    type="checkbox"
                    checked={edu.isCurrent}
                    onChange={(e) => updateItem(edu.id, { isCurrent: e.target.checked })}
                    className="w-4 h-4"
                  />
                  Current Active Program (displayed in Home Academic Highlights)
                </label>
              )}

              {confirmDeleteId === edu.id ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setItems((prev) => prev.filter((x) => x.id !== edu.id));
                      setConfirmDeleteId(null);
                    }}
                    className="px-3 py-1 rounded bg-red-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    Confirm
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
                  onClick={() => setConfirmDeleteId(edu.id)}
                  className="text-xs text-red-600 dark:text-red-400 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Remove
                </button>
              )}
            </div>

            {isBoard ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Board Name</label>
                  <input
                    type="text"
                    placeholder="e.g., CBSE / Maharashtra State Board"
                    value={edu.boardName ?? ''}
                    onChange={(e) => updateItem(edu.id, { boardName: e.target.value })}
                    className="w-full h-11 px-3.5 rounded-lg border text-sm"
                    style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>School / Institution Name</label>
                  <input
                    type="text"
                    value={edu.institution}
                    onChange={(e) => updateItem(edu.id, { institution: e.target.value })}
                    className="w-full h-11 px-3.5 rounded-lg border text-sm"
                    style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Passing Year</label>
                  <input
                    type="text"
                    placeholder="e.g., 2024"
                    value={edu.passingYear ?? ''}
                    onChange={(e) => updateItem(edu.id, { passingYear: e.target.value, academicYear: e.target.value })}
                    className="w-full h-11 px-3.5 rounded-lg border text-sm font-mono-tabular"
                    style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Marks Obtained</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={edu.marksObtained ?? ''}
                    onChange={(e) => {
                      const val = e.target.value === '' ? null : Number(e.target.value);
                      updateItem(edu.id, {
                        marksObtained: val,
                        percentage: computePercentage(val, edu.maxMarks),
                      });
                    }}
                    className="w-full h-11 px-3.5 rounded-lg border text-sm font-mono-tabular"
                    style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Maximum / Total Marks</label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    value={edu.maxMarks ?? ''}
                    onChange={(e) => {
                      const val = e.target.value === '' ? null : Number(e.target.value);
                      updateItem(edu.id, {
                        maxMarks: val,
                        percentage: computePercentage(edu.marksObtained, val),
                      });
                    }}
                    className="w-full h-11 px-3.5 rounded-lg border text-sm font-mono-tabular"
                    style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Percentage (Auto-calculated)</label>
                  <input
                    type="text"
                    readOnly
                    value={autoPct !== null ? `${autoPct}%` : '—'}
                    className="w-full h-11 px-3.5 rounded-lg border text-sm font-mono-tabular font-semibold"
                    style={{ backgroundColor: 'var(--bg-surface-elevated)', borderColor: 'var(--border-hairline)', color: 'var(--accent-primary)' }}
                  />
                </div>
              </div>
            ) : (
            <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Degree</label>
                <input
                  type="text"
                  value={edu.degree}
                  onChange={(e) => updateItem(edu.id, { degree: e.target.value })}
                  className="w-full h-11 px-3.5 rounded-lg border text-sm"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Branch</label>
                <input
                  type="text"
                  value={edu.branch}
                  onChange={(e) => updateItem(edu.id, { branch: e.target.value })}
                  className="w-full h-11 px-3.5 rounded-lg border text-sm"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Institution</label>
                <input
                  type="text"
                  value={edu.institution}
                  onChange={(e) => updateItem(edu.id, { institution: e.target.value })}
                  className="w-full h-11 px-3.5 rounded-lg border text-sm"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Academic Year</label>
                <input
                  type="text"
                  value={edu.academicYear}
                  onChange={(e) => updateItem(edu.id, { academicYear: e.target.value })}
                  className="w-full h-11 px-3.5 rounded-lg border text-sm"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>CGPA</label>
                <input
                  type="text"
                  value={edu.cgpa}
                  onChange={(e) => updateItem(edu.id, { cgpa: e.target.value })}
                  className="w-full h-11 px-3.5 rounded-lg border text-sm font-mono-tabular"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>SGPA</label>
                <input
                  type="text"
                  value={edu.sgpa}
                  onChange={(e) => updateItem(edu.id, { sgpa: e.target.value })}
                  className="w-full h-11 px-3.5 rounded-lg border text-sm font-mono-tabular"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Notes</label>
              <input
                type="text"
                value={edu.notes}
                onChange={(e) => updateItem(edu.id, { notes: e.target.value })}
                className="w-full h-11 px-3.5 rounded-lg border text-sm"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
              />
            </div>
            </>
            )}
          </div>
          );
        })}
      </div>
    </div>
  );
}

function isValidHttpUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return (parsed.protocol === 'https:' || parsed.protocol === 'http:') && Boolean(parsed.hostname?.includes('.'));
  } catch {
    return false;
  }
}

export function AchievementsManagerModule({
  initial,
  saving,
  onSave,
}: {
  initial: AchievementItem[];
  saving: boolean;
  onSave: (next: AchievementItem[]) => Promise<void>;
}) {
  const [items, setItems] = useState<AchievementItem[]>(
    [...initial].sort((a, b) => a.orderIndex - b.orderIndex)
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const updateItem = (id: string, patch: Partial<AchievementItem>) => {
    setValidationError(null);
    setItems((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  };

  const moveItem = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const [removed] = copy.splice(index, 1);
    copy.splice(target, 0, removed);
    setItems(copy.map((item, idx) => ({ ...item, orderIndex: idx + 1 })));
  };

  const handleAdd = () => {
    setValidationError(null);
    setItems((prev) => [
      ...prev,
      {
        id: `ach-${Date.now()}`,
        title: 'New Achievement',
        category: 'Technical',
        dateLabel: '',
        issuerOrContext: '',
        description: '',
        externalUrl: '',
        mediaUrl: '',
        featured: prev.length === 0,
        isVerifiedInitial: false,
        status: 'published',
        orderIndex: prev.length + 1,
      },
    ]);
  };

  const handleSave = async () => {
    setValidationError(null);
    for (const ach of items) {
      if (!ach.title.trim()) {
        setValidationError('Every achievement must have a title.');
        return;
      }
      if (ach.externalUrl?.trim() && !isValidHttpUrl(ach.externalUrl)) {
        setValidationError(
          `External link for "${ach.title}" must be a valid http:// or https:// URL.`
        );
        return;
      }
    }
    const normalized = items.map((ach, idx) => ({
      ...ach,
      title: ach.title.trim(),
      issuerOrContext: ach.issuerOrContext.trim(),
      dateLabel: ach.dateLabel.trim(),
      description: ach.description.trim(),
      externalUrl: ach.externalUrl?.trim() ?? '',
      mediaUrl: ach.mediaUrl?.trim() ?? '',
      orderIndex: idx + 1,
    }));
    setItems(normalized);
    await onSave(normalized);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
            Manage Achievements
          </h2>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            Add, edit, feature, reorder, upload supporting images or PDFs, and manage achievement visibility.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleAdd}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
          >
            <Plus className="w-4 h-4" /> Add Achievement
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-60"
            style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-contrast)' }}
          >
            <Save className="w-4 h-4" /> {saving ? 'Publishing...' : 'Save & Publish'}
          </button>
        </div>
      </div>

      {validationError && (
        <div
          role="alert"
          className="rounded-xl border px-4 py-3 text-xs sm:text-sm text-red-600 dark:text-red-400"
          style={{
            backgroundColor: 'rgba(220, 38, 38, 0.08)',
            borderColor: '#DC2626',
          }}
        >
          {validationError}
        </div>
      )}

      {items.length === 0 ? (
        <div
          className="rounded-2xl border p-8 text-center space-y-2"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
        >
          <p className="font-display text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
            No achievements added yet
          </p>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            Click &quot;Add Achievement&quot; to create your first milestone entry.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((ach, index) => (
            <div
              key={ach.id}
              className="rounded-2xl border p-6 space-y-5"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-xs font-mono-tabular font-semibold" style={{ color: 'var(--accent-primary)' }}>
                    #{index + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => moveItem(index, -1)}
                    disabled={index === 0}
                    aria-label="Move achievement up"
                    className="p-1.5 rounded border disabled:opacity-30 cursor-pointer"
                    style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)' }}
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveItem(index, 1)}
                    disabled={index === items.length - 1}
                    aria-label="Move achievement down"
                    className="p-1.5 rounded border disabled:opacity-30 cursor-pointer"
                    style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)' }}
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer ml-1" style={{ color: 'var(--text-primary)' }}>
                    <input
                      type="checkbox"
                      checked={Boolean(ach.featured)}
                      onChange={(e) => updateItem(ach.id, { featured: e.target.checked })}
                      className="w-4 h-4"
                    />
                    Featured highlight
                  </label>
                </div>

                {confirmDeleteId === ach.id ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setItems((prev) =>
                          prev
                            .filter((x) => x.id !== ach.id)
                            .map((item, idx) => ({ ...item, orderIndex: idx + 1 }))
                        );
                        setConfirmDeleteId(null);
                      }}
                      className="px-3 py-1 rounded bg-red-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      Confirm Delete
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
                    onClick={() => setConfirmDeleteId(ach.id)}
                    className="text-xs text-red-600 dark:text-red-400 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                    Title
                  </label>
                  <input
                    type="text"
                    value={ach.title}
                    onChange={(e) => updateItem(ach.id, { title: e.target.value })}
                    className="w-full h-11 px-3.5 rounded-lg border text-sm"
                    style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                    Category
                  </label>
                  <select
                    value={ach.category}
                    onChange={(e) => updateItem(ach.id, { category: e.target.value as AchievementItem['category'] })}
                    className="w-full h-11 px-3 rounded-lg border text-sm"
                    style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                  >
                    <option value="Hackathon">Hackathon</option>
                    <option value="Academic">Academic</option>
                    <option value="Competition">Competition</option>
                    <option value="Technical">Technical</option>
                    <option value="Milestone">Milestone</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                    Status
                  </label>
                  <select
                    value={ach.status}
                    onChange={(e) => updateItem(ach.id, { status: e.target.value as ContentStatus })}
                    className="w-full h-11 px-3 rounded-lg border text-sm"
                    style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                  >
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                    Organisation or Event
                  </label>
                  <input
                    type="text"
                    value={ach.issuerOrContext}
                    onChange={(e) => updateItem(ach.id, { issuerOrContext: e.target.value })}
                    className="w-full h-11 px-3.5 rounded-lg border text-sm"
                    style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                    Date or Year (optional)
                  </label>
                  <input
                    type="text"
                    value={ach.dateLabel}
                    placeholder="Leave blank if unverified or omitted"
                    onChange={(e) => updateItem(ach.id, { dateLabel: e.target.value })}
                    className="w-full h-11 px-3.5 rounded-lg border text-sm"
                    style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2 lg:col-span-4">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                      External Reference URL (optional)
                    </label>
                    {ach.externalUrl && (
                      <button
                        type="button"
                        onClick={() => updateItem(ach.id, { externalUrl: '' })}
                        className="text-xs hover:underline cursor-pointer"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        Clear URL
                      </button>
                    )}
                  </div>
                  <input
                    type="url"
                    value={ach.externalUrl ?? ''}
                    placeholder="https://..."
                    onChange={(e) => updateItem(ach.id, { externalUrl: e.target.value })}
                    className="w-full h-11 px-3.5 rounded-lg border text-sm"
                    style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Description
                </label>
                <textarea
                  rows={2}
                  value={ach.description}
                  onChange={(e) => updateItem(ach.id, { description: e.target.value })}
                  className="w-full p-3.5 rounded-lg border text-sm"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                />
              </div>

              <ImageUploaderField
                label="Supporting Photo or PDF Document (optional)"
                value={ach.mediaUrl ?? ''}
                onChange={(url) => updateItem(ach.id, { mediaUrl: url })}
                acceptDocuments
                helperText="Supports PNG, JPEG, WebP, SVG images, or PDF certificates/letters (max 5MB)."
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function CertificationsManagerModule({
  initial,
  saving,
  onSave,
}: {
  initial: CertificationItem[];
  saving: boolean;
  onSave: (next: CertificationItem[]) => Promise<void>;
}) {
  const { token } = useAuth();
  const [items, setItems] = useState<CertificationItem[]>(
    [...initial].sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0))
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [resolvingId, setResolvingId] = useState<string | null>(null);

  useEffect(() => {
    setItems([...initial].sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0)));
  }, [initial]);

  const handleResolvePreview = async (cert: CertificationItem) => {
    if (!token) return;
    setValidationError(null);
    setResolvingId(cert.id);
    try {
      const result = await portfolioService.resolveCertificationPreview(
        {
          verificationUrl: cert.verificationUrl,
          certificateImageUrl: cert.certificateImageUrl,
          pdfPreviewUrl: cert.pdfPreviewUrl,
          forceRefresh: true,
        },
        token
      );
      updateItem(cert.id, {
        resolvedImageUrl: result.resolvedImageUrl,
        pdfPreviewUrl: result.pdfPreviewUrl,
        previewStatus: result.previewStatus,
        previewCheckedAt: result.previewCheckedAt,
      });
    } catch (err) {
      setValidationError(
        err instanceof Error ? err.message : 'Unable to verify certificate preview.'
      );
    } finally {
      setResolvingId(null);
    }
  };

  const updateItem = (id: string, patch: Partial<CertificationItem>) => {
    setValidationError(null);
    setItems((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const moveItem = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const [removed] = copy.splice(index, 1);
    copy.splice(target, 0, removed);
    setItems(copy.map((item, idx) => ({ ...item, orderIndex: idx + 1 })));
  };

  const handleAdd = () => {
    setValidationError(null);
    setItems((prev) => [
      ...prev,
      {
        id: `cert-${Date.now()}`,
        name: 'New Certification',
        issuingOrganization: 'Issuing Organisation',
        issueDate: '',
        credentialId: '',
        verificationUrl: '',
        certificateImageUrl: '',
        featured: true,
        orderIndex: prev.length + 1,
        status: 'published',
      },
    ]);
  };

  const handleSave = async () => {
    setValidationError(null);
    for (const cert of items) {
      if (!cert.name.trim()) {
        setValidationError('Every certification must have a title.');
        return;
      }
      if (!cert.issuingOrganization.trim()) {
        setValidationError(`Certification "${cert.name}" requires an issuing organisation.`);
        return;
      }
      if (cert.verificationUrl.trim() && !isValidHttpUrl(cert.verificationUrl)) {
        setValidationError(
          `Verification URL for "${cert.name}" must be a valid http:// or https:// URL.`
        );
        return;
      }
    }
    const normalized = items.map((cert, idx) => ({
      ...cert,
      name: cert.name.trim(),
      issuingOrganization: cert.issuingOrganization.trim(),
      issueDate: cert.issueDate.trim(),
      credentialId: cert.credentialId.trim(),
      verificationUrl: cert.verificationUrl.trim(),
      certificateImageUrl: cert.certificateImageUrl.trim(),
      featured: typeof cert.featured === 'boolean' ? cert.featured : true,
      orderIndex: idx + 1,
    }));
    setItems(normalized);
    await onSave(normalized);
  };

  const featuredCount = items.filter((c) => c.status === 'published' && c.featured !== false).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
            Manage Certifications
          </h2>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            Curate featured certifications, verification links, credential IDs, draft status, and certificate files.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleAdd}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
          >
            <Plus className="w-4 h-4" /> Add Certification
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-60"
            style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-contrast)' }}
          >
            <Save className="w-4 h-4" /> {saving ? 'Publishing...' : 'Save & Publish'}
          </button>
        </div>
      </div>

      {validationError && (
        <div
          role="alert"
          className="rounded-xl border px-4 py-3 text-xs sm:text-sm text-red-600 dark:text-red-400"
          style={{
            backgroundColor: 'rgba(220, 38, 38, 0.08)',
            borderColor: '#DC2626',
          }}
        >
          {validationError}
        </div>
      )}

      {items.length > 0 && (
        <section
          aria-label="Featured Certifications Overview"
          className="rounded-2xl border p-5 space-y-3"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Featured Certifications Selection ({featuredCount} currently visible publicly)
            </h3>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Only entries that are both Published and Featured appear in Featured Certifications.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {items.map((cert) => {
              const isDraftOrHidden = cert.status !== 'published';
              return (
                <label
                  key={`feat-${cert.id}`}
                  className="rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                      {cert.name || 'Untitled Certification'}
                    </p>
                    <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                      {cert.issuingOrganization} · {isDraftOrHidden ? `Hidden (${cert.status})` : 'Published'}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={cert.featured !== false}
                    onChange={(e) => updateItem(cert.id, { featured: e.target.checked })}
                    aria-label={`Feature ${cert.name}`}
                    className="w-4 h-4 shrink-0"
                  />
                </label>
              );
            })}
          </div>
        </section>
      )}

      {items.length === 0 ? (
        <div
          className="rounded-2xl border p-8 text-center space-y-2"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
        >
          <p className="font-display text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
            No certifications added yet
          </p>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            Click &quot;Add Certification&quot; when you have a verified credential to publish.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((cert, index) => {
            const needsConfirmation =
              cert.status === 'draft' && cert.name.toLowerCase().includes('title to be confirmed');
            return (
              <div
                key={cert.id}
                className="rounded-2xl border p-6 space-y-5"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-xs font-mono-tabular font-semibold" style={{ color: 'var(--accent-primary)' }}>
                      #{index + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => moveItem(index, -1)}
                      disabled={index === 0}
                      aria-label="Move certification up"
                      className="p-1.5 rounded border disabled:opacity-30 cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)' }}
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveItem(index, 1)}
                      disabled={index === items.length - 1}
                      aria-label="Move certification down"
                      className="p-1.5 rounded border disabled:opacity-30 cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)' }}
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>

                    <select
                      value={cert.status}
                      onChange={(e) => updateItem(cert.id, { status: e.target.value as ContentStatus })}
                      aria-label={`Publication status for ${cert.name}`}
                      className="h-9 px-3 rounded-lg border text-xs"
                      style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                    >
                      <option value="published">Published</option>
                      <option value="draft">Draft (Hidden Publicly)</option>
                      <option value="archived">Archived</option>
                    </select>

                    <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer" style={{ color: 'var(--text-primary)' }}>
                      <input
                        type="checkbox"
                        checked={cert.featured !== false}
                        onChange={(e) => updateItem(cert.id, { featured: e.target.checked })}
                        className="w-4 h-4"
                      />
                      Featured on public page
                    </label>
                  </div>

                  {confirmDeleteId === cert.id ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setItems((prev) =>
                            prev
                              .filter((x) => x.id !== cert.id)
                              .map((item, idx) => ({ ...item, orderIndex: idx + 1 }))
                          );
                          setConfirmDeleteId(null);
                        }}
                        className="px-3 py-1 rounded bg-red-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        Confirm Delete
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
                      onClick={() => setConfirmDeleteId(cert.id)}
                      className="text-xs text-red-600 dark:text-red-400 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Remove
                    </button>
                  )}
                </div>

                {needsConfirmation && (
                  <p
                    className="rounded-lg border px-3.5 py-2 text-xs"
                    style={{
                      backgroundColor: 'var(--accent-tint)',
                      borderColor: 'var(--accent-primary)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    Saved as Draft: confirm the exact Microsoft Learn achievement title from the verification link before switching Status to Published.
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                      Certification Title
                    </label>
                    <input
                      type="text"
                      value={cert.name}
                      onChange={(e) => updateItem(cert.id, { name: e.target.value })}
                      className="w-full h-11 px-3.5 rounded-lg border text-sm"
                      style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                      Issuing Organisation
                    </label>
                    <input
                      type="text"
                      value={cert.issuingOrganization}
                      onChange={(e) => updateItem(cert.id, { issuingOrganization: e.target.value })}
                      className="w-full h-11 px-3.5 rounded-lg border text-sm"
                      style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                      Issue Date (optional)
                    </label>
                    <input
                      type="text"
                      value={cert.issueDate}
                      placeholder="Leave blank if omitted"
                      onChange={(e) => updateItem(cert.id, { issueDate: e.target.value })}
                      className="w-full h-11 px-3.5 rounded-lg border text-sm"
                      style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                      Credential ID (optional)
                    </label>
                    <input
                      type="text"
                      value={cert.credentialId}
                      onChange={(e) => updateItem(cert.id, { credentialId: e.target.value })}
                      className="w-full h-11 px-3.5 rounded-lg border text-sm font-mono-tabular"
                      style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                        Verification URL (optional)
                      </label>
                      {cert.verificationUrl && (
                        <button
                          type="button"
                          onClick={() => updateItem(cert.id, { verificationUrl: '' })}
                          className="text-xs hover:underline cursor-pointer"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          Clear URL
                        </button>
                      )}
                    </div>
                    <input
                      type="url"
                      value={cert.verificationUrl}
                      placeholder="https://..."
                      onChange={(e) => updateItem(cert.id, { verificationUrl: e.target.value })}
                      className="w-full h-11 px-3.5 rounded-lg border text-sm"
                      style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                    />
                  </div>
                </div>

                <ImageUploaderField
                  label="Certificate Image or PDF (optional)"
                  value={cert.certificateImageUrl}
                  onChange={(url) =>
                    updateItem(cert.id, {
                      certificateImageUrl: url,
                      pdfPreviewUrl: '',
                    })
                  }
                  acceptDocuments
                  helperText="Supports PNG, JPEG, WebP images, or PDF certificates (max 5MB). PDFs automatically generate a first-page fallback preview."
                />

                {/* Certificate Link & PDF Fallback Status */}
                <div
                  className="rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <div className="space-y-1 min-w-0">
                    <p className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                      Certificate Display Status:{' '}
                      <span style={{ color: 'var(--accent-primary)' }}>
                        {getPreviewStatusLabel(cert.previewStatus).text}
                      </span>
                    </p>
                    {cert.previewCheckedAt && (
                      <p className="text-[11px] font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                        Last checked: {new Date(cert.previewCheckedAt).toLocaleString()}
                      </p>
                    )}
                    {(cert.resolvedImageUrl || cert.pdfPreviewUrl) && (
                      <img
                        src={cert.resolvedImageUrl || cert.pdfPreviewUrl}
                        alt={`${cert.name} preview`}
                        className="mt-2 max-h-28 rounded-lg border object-contain"
                        style={{ borderColor: 'var(--border-hairline)' }}
                      />
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={resolvingId === cert.id || (!cert.verificationUrl.trim() && !cert.certificateImageUrl.trim())}
                    onClick={() => void handleResolvePreview(cert)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-50 shrink-0 self-start sm:self-center"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${resolvingId === cert.id ? 'animate-spin' : ''}`} />
                    {resolvingId === cert.id ? 'Checking...' : 'Check Link & Preview'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
