import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import { uploadService } from '@/lib/service/upload.service';

export function IdDocumentTab({
  canSubmit,
  alreadyPending,
  wasRejected,
  rejectionReason,
  pendingDocUrl,
  submitting,
  onSubmit,
}: {
  canSubmit: boolean;
  alreadyPending: boolean;
  wasRejected: boolean;
  rejectionReason: string | null;
  pendingDocUrl: string | null;
  submitting: boolean;
  onSubmit: (cfImageId: string, mimeType: string) => Promise<void>;
}) {
  const t = useTranslations('verification.document');
  const [selection, setSelection] = useState<{ file: File; url: string } | null>(null);
  const file = selection?.file;
  const previewUrl = selection?.url;
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => {
    if (previewUrl) return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const accept = (f: File | null | undefined) => {
    if (!f) return;
    if (!f.type.startsWith('image/')) {
      toast.error(t('onlyImagesToast'));
      return;
    }
    if (f.size > 10 * 1024 * 1024) {
      toast.error(t('tooLargeToast'));
      return;
    }
    setSelection({ file: f, url: URL.createObjectURL(f) });
  };

  const handleSubmit = async () => {
    if (!file) return;
    try {
      setUploading(true);
      // Upload to Cloudflare Images. Privacy is enforced at the DB layer:
      // `id_documents` RLS restricts SELECT to platform_admins + owner, so the
      // unguessable CF image id is only ever visible to those roles.
      const { id } = await uploadService.uploadImage(file, undefined, {
        metadata: { kind: 'id_document' },
        requireSignedURLs: true,
      });
      await onSubmit(id, file.type);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t('uploadErrorToast'));
    } finally {
      setUploading(false);
    }
  };

  if (alreadyPending) {
    const docUrl = pendingDocUrl;
    return (
      <div className="space-y-3 py-4">
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 dark:border-emerald-800 dark:bg-emerald-900/20 dark:text-emerald-200">
          <p className="font-semibold">{t('pendingTitle')}</p>
          <p className="mt-1 text-xs">
            {t('pendingBody')}
          </p>
        </div>

        {docUrl && (
          <div>
            <p className="mb-2 text-xs font-semibold text-neutral-700 dark:text-neutral-300">
              {t('submittedDocLabel')}
            </p>
            <a href={docUrl} target="_blank" rel="noopener" className="block">
              <img
                src={docUrl}
                alt={t('sentDocAlt')}
                className="max-h-64 w-full rounded-md border border-neutral-200 object-contain dark:border-neutral-700"
                decoding="async"
                loading="lazy"
              />
            </a>
            <p className="mt-1 text-[10px] text-neutral-500">{t('openFullSize')}</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3 py-2">
      {wasRejected && rejectionReason && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm dark:border-red-800 dark:bg-red-900/20">
          <p className="font-semibold text-red-900 dark:text-red-200">
            {t('rejectedTitle')}
          </p>
          <p className="mt-1 text-xs text-red-800 dark:text-red-300">
            <span className="font-medium">{t('rejectedReason')}</span> {rejectionReason}
          </p>
          <p className="mt-2 text-xs text-red-800 dark:text-red-300">
            {t('rejectedHint')}
          </p>
        </div>
      )}
      <p className="text-xs text-neutral-600 dark:text-neutral-400">
        {t('intro')}
      </p>

      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          accept(e.dataTransfer.files?.[0]);
        }}
        className={`relative flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-6 text-center transition ${
          dragOver
            ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20'
            : 'border-neutral-300 bg-neutral-50 hover:border-emerald-400 hover:bg-emerald-50/40 dark:border-neutral-600 dark:bg-neutral-700/40 dark:hover:border-emerald-500 dark:hover:bg-emerald-900/10'
        }`}
      >
        <input
          type="file"
          accept="image/*"
          onChange={(e) => {
            accept(e.target.files?.[0]);
            e.target.value = '';
          }}
          className="absolute inset-0 cursor-pointer opacity-0"
        />
        {previewUrl ? (
          <div className="flex w-full flex-col items-center gap-2">
            <img
              src={previewUrl}
              alt={t('previewAlt')}
              className="max-h-48 w-auto rounded-md border border-neutral-200 object-contain dark:border-neutral-600"
              decoding="async"
              loading="lazy"
            />
            <p className="text-xs text-neutral-600 dark:text-neutral-300">
              <span className="font-semibold">{file?.name}</span>
              {file ? ` · ${t('fileSize', { size: (file.size / 1024 / 1024).toFixed(2) })}` : ''}
            </p>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setSelection(null);
              }}
              className="text-xs font-medium text-red-600 hover:underline"
            >
              {t('removeFile')}
            </button>
          </div>
        ) : (
          <>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={1.5}
              stroke="currentColor"
              className="h-10 w-10 text-emerald-600 dark:text-emerald-400"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5"
              />
            </svg>
            <p className="text-sm font-semibold text-neutral-800 dark:text-neutral-100">
              {t('dropPromptStart')}
              <span className="text-emerald-600 underline dark:text-emerald-400">{t('dropPromptLink')}</span>
            </p>
            <p className="text-[11px] text-neutral-500">{t('fileTypes')}</p>
          </>
        )}
      </label>

      {!canSubmit && (
        <p className="text-xs text-yellow-700 dark:text-yellow-400">
          {t('stepsHint')}
        </p>
      )}
      <div className="flex justify-end">
        <button
          type="button"
          disabled={!file || !canSubmit || uploading || submitting}
          onClick={handleSubmit}
          className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:bg-neutral-400"
        >
          {uploading || submitting
            ? t('submitting')
            : wasRejected
            ? t('resubmit')
            : t('submit')}
        </button>
      </div>
    </div>
  );
}
