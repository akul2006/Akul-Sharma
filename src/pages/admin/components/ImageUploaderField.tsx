import React, { useRef, useState } from 'react';
import { ExternalLink, FileText, Trash2, Upload } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.tsx';
import { portfolioService } from '../../../services/dataProvider.ts';
import { SafeImage } from '../../../components/ui/SafeImage.tsx';

interface ImageUploaderFieldProps {
  label: string;
  value: string;
  onChange: (nextUrl: string) => void;
  helperText?: string;
  aspectClass?: string;
  acceptDocuments?: boolean;
  uploadButtonLabel?: string;
}

export function isPdfAssetUrl(url: string): boolean {
  const cleaned = url.trim().toLowerCase();
  return (
    cleaned.startsWith('data:application/pdf') ||
    /\.pdf(\?|#|$)/i.test(cleaned)
  );
}

export function ImageUploaderField({
  label,
  value,
  onChange,
  helperText,
  aspectClass = 'aspect-[4/3]',
  acceptDocuments = false,
  uploadButtonLabel,
}: ImageUploaderFieldProps) {
  const { token } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const isPdf = Boolean(value && isPdfAssetUrl(value));

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !token) return;
    setUploadError(null);

    if (file.size > 5 * 1024 * 1024) {
      setUploadError('Please choose a file smaller than 5MB.');
      return;
    }

    setUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read selected file.'));
        reader.readAsDataURL(file);
      });
      const uploadedUrl = await portfolioService.uploadImage(dataUrl, token);
      onChange(uploadedUrl);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const defaultButtonText = acceptDocuments ? 'Upload Image or PDF' : 'Upload Image';

  return (
    <div className="space-y-2.5">
      <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
        {label}
      </label>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
        <div
          className={`sm:col-span-4 rounded-xl border overflow-hidden ${aspectClass}`}
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          {isPdf ? (
            <div className="w-full h-full p-4 flex flex-col items-center justify-center text-center gap-2">
              <FileText className="w-7 h-7" style={{ color: 'var(--accent-primary)' }} aria-hidden="true" />
              <span className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
                PDF Document Attached
              </span>
              <a
                href={value}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
                style={{ color: 'var(--accent-primary)' }}
              >
                Open PDF <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            </div>
          ) : (
            <SafeImage
              src={value}
              alt={label}
              fallbackTitle={acceptDocuments ? 'No file selected' : 'No image selected'}
            />
          )}
        </div>

        <div className="sm:col-span-8 space-y-2.5">
          <input
            type="url"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={
              acceptDocuments
                ? 'Paste image/PDF URL or upload a file below'
                : 'Paste image URL or upload a file below'
            }
            className="w-full h-11 px-3.5 rounded-lg border text-sm"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
            }}
          />

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              ref={fileInputRef}
              type="file"
              accept={
                acceptDocuments
                  ? 'image/png,image/jpeg,image/webp,image/svg+xml,application/pdf,.pdf'
                  : 'image/png,image/jpeg,image/webp,image/svg+xml'
              }
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border text-xs font-medium cursor-pointer disabled:opacity-60"
              style={{
                backgroundColor: 'var(--bg-surface-elevated)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              {uploading ? 'Uploading...' : uploadButtonLabel ?? defaultButtonText}
            </button>

            {value && (
              <button
                type="button"
                onClick={() => onChange('')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border text-xs font-medium text-red-600 dark:text-red-400 cursor-pointer"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                Remove
              </button>
            )}
          </div>

          {helperText && (
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {helperText}
            </p>
          )}
          {uploadError && (
            <p className="text-xs text-red-600 dark:text-red-400" role="alert">
              {uploadError}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
