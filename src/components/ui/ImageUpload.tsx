'use client';

import { useCallback, useEffect, useId, useRef, useState, type DragEvent } from 'react';
import { ImagePlus, Loader2, Trash2, Upload } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getErrorMessage } from '@/lib/api/index';
import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_MB, uploadApi, validateImageFile, type UploadKind } from '@/lib/api/uploads';

interface ImageUploadProps {
  /** Current image address (an uploaded image, or any existing URL). */
  value?: string | null;
  /** Called with the new address after a successful upload, or null when the image is removed. */
  onChange: (url: string | null) => void;
  kind: UploadKind;
  label?: string;
  hint?: string;
  /** `round` for people (avatars), `square` for products and stores. */
  shape?: 'square' | 'round';
  disabled?: boolean;
  /** Error from the surrounding form (for example a failed save). */
  error?: string;
  /** Lets the form disable its submit button while a file is uploading. */
  onBusyChange?: (busy: boolean) => void;
  className?: string;
}

/**
 * Pick, drop or replace an image. The file is uploaded as soon as it is chosen and the form receives the stored
 * address, so saving the form never carries file data. Checks type and size first; the server checks again.
 */
export function ImageUpload({
  value, onChange, kind, label, hint, shape = 'square', disabled, error, onBusyChange, className,
}: ImageUploadProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [broken, setBroken] = useState(false);
  // Show the chosen file straight away, before the server answers.
  const [localPreview, setLocalPreview] = useState<string | null>(null);

  useEffect(() => setBroken(false), [value]);
  useEffect(() => () => { if (localPreview) URL.revokeObjectURL(localPreview); }, [localPreview]);
  useEffect(() => onBusyChange?.(busy), [busy, onBusyChange]);

  const handleFile = useCallback(async (file: File | undefined) => {
    if (!file || disabled) return;
    setProblem(null);
    const invalid = validateImageFile(file);
    if (invalid) { setProblem(invalid); return; }

    setLocalPreview(URL.createObjectURL(file));
    setBusy(true);
    try {
      const uploaded = await uploadApi.uploadImage(kind, file);
      onChange(uploaded.url);
    } catch (e) {
      setProblem(getErrorMessage(e) || 'The upload failed. Please try again.');
    } finally {
      setBusy(false);
      setLocalPreview(null);
      if (inputRef.current) inputRef.current.value = ''; // allow choosing the same file again
    }
  }, [kind, onChange, disabled]);

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    void handleFile(e.dataTransfer.files?.[0]);
  };

  const shown = localPreview ?? (value && !broken ? value : null);
  const round = shape === 'round';
  const message = problem ?? error;

  return (
    <div className={cn('space-y-2', className)}>
      {label && <label htmlFor={inputId} className="block text-sm font-medium text-neutral-700 dark:text-neutral-300">{label}</label>}

      <div className="flex items-center gap-4">
        <div
          onDragOver={(e) => { e.preventDefault(); if (!disabled) setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cn(
            'relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden border-2 border-dashed transition-colors',
            round ? 'rounded-full' : 'rounded-xl',
            dragging ? 'border-primary-500 bg-primary-500/5' : 'border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900',
            disabled && 'opacity-60',
          )}
        >
          {shown ? (
            // Plain <img>: uploads live on the storage host, which next/image would need configured.
            <img src={shown} alt="" className="h-full w-full object-cover" onError={() => setBroken(true)} />
          ) : (
            <ImagePlus className="h-7 w-7 text-neutral-400" aria-hidden="true" />
          )}
          {busy && (
            <div className="absolute inset-0 flex items-center justify-center bg-white/70 dark:bg-neutral-900/70" role="status" aria-label="Uploading">
              <Loader2 className="h-6 w-6 animate-spin text-primary-600" />
            </div>
          )}
        </div>

        <div className="space-y-2">
          <input
            ref={inputRef}
            id={inputId}
            type="file"
            accept={ALLOWED_IMAGE_TYPES.join(',')}
            className="sr-only"
            disabled={disabled || busy}
            onChange={(e) => void handleFile(e.target.files?.[0])}
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={disabled || busy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 px-3 py-1.5 text-sm font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              {value || localPreview ? 'Replace' : 'Upload image'}
            </button>
            {value && !busy && (
              <button
                type="button"
                onClick={() => { setProblem(null); onChange(null); }}
                disabled={disabled}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-error-600 hover:bg-error-50 dark:hover:bg-error-500/10 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-error-500"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" /> Remove
              </button>
            )}
          </div>
          <p className="text-xs text-neutral-500">{hint ?? `JPG, PNG, GIF or WebP, up to ${MAX_IMAGE_MB} MB. You can also drop a file on the picture.`}</p>
        </div>
      </div>

      {message && <p role="alert" className="text-sm text-error-600 dark:text-error-400">{message}</p>}
    </div>
  );
}
