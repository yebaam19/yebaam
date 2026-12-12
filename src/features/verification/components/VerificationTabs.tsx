import { useState } from 'react';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import { uploadService } from '@/lib/service/upload.service';
import { acceptVerificationTermsAction, savePhotoSlotAction, saveRequiredInfoAction } from '../actions/verification.actions';

export interface ProfileSnapshot {
  first_name: string | null;
  last_name: string | null;
  birth_date: string | null;
  birth_place: string | null;
  residence_country: string | null;
  residence_state: string | null;
  residence_city: string | null;
  study_place: string | null;
  work_place: string | null;
  terms_accepted_at: string | null;
  is_verified: boolean | null;
  verification_status: string | null;
}

export function RequiredInfoTab({
  profile,
  onSaved,
}: {
  profile: ProfileSnapshot | null;
  onSaved: () => Promise<void>;
}) {
  const t = useTranslations('verification.requiredInfo');
  const [form, setForm] = useState(() => ({
      firstName: profile?.first_name ?? '',
      lastName: profile?.last_name ?? '',
      birthDate: profile?.birth_date ?? '',
      birthPlace: profile?.birth_place ?? '',
      residenceCountry: profile?.residence_country ?? '',
      residenceState: profile?.residence_state ?? '',
      residenceCity: profile?.residence_city ?? '',
      studyPlace: profile?.study_place ?? '',
      workPlace: profile?.work_place ?? '',
  }));
  const [busy, setBusy] = useState(false);

  const onChange = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((p) => ({ ...p, [k]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setBusy(true);
      await saveRequiredInfoAction(form);
      await onSaved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('saveErrorToast'));
    } finally {
      setBusy(false);
    }
  };

  const inputCls =
    'w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none dark:border-neutral-600 dark:bg-neutral-700 dark:text-neutral-100';

  return (
    <form onSubmit={handleSubmit} className="space-y-3 py-2">
      <p className="text-xs text-neutral-600 dark:text-neutral-400">
        {t('intro')}
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <input className={inputCls} placeholder={t('firstName')} value={form.firstName} onChange={onChange('firstName')} required />
        <input className={inputCls} placeholder={t('lastName')} value={form.lastName} onChange={onChange('lastName')} required />
        <input className={inputCls} type="date" value={form.birthDate} onChange={onChange('birthDate')} required />
        <input className={inputCls} placeholder={t('birthPlace')} value={form.birthPlace} onChange={onChange('birthPlace')} required />
        <input className={inputCls} placeholder={t('residenceCountry')} value={form.residenceCountry} onChange={onChange('residenceCountry')} required />
        <input className={inputCls} placeholder={t('residenceState')} value={form.residenceState} onChange={onChange('residenceState')} required />
        <input className={inputCls} placeholder={t('residenceCity')} value={form.residenceCity} onChange={onChange('residenceCity')} required />
        <input className={inputCls} placeholder={t('studyPlace')} value={form.studyPlace} onChange={onChange('studyPlace')} required />
        <input className={inputCls} placeholder={t('workPlace')} value={form.workPlace} onChange={onChange('workPlace')} required />
      </div>
      <div className="flex justify-end pt-2">
        <button
          type="submit"
          disabled={busy}
          className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:bg-neutral-400"
        >
          {busy ? t('saving') : t('saveContinue')}
        </button>
      </div>
    </form>
  );
}

export function PhotosTab({
  photoUrls,
  slotLabels,
  onUploaded,
}: {
  photoUrls: Record<number, string>;
  slotLabels: string[];
  onUploaded: () => Promise<void>;
}) {
  const t = useTranslations('verification.photos');
  const [busySlot, setBusySlot] = useState<number | null>(null);

  const handlePick = (slot: number) => async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error(t('onlyImages'));
      return;
    }
    try {
      setBusySlot(slot);
      const { id } = await uploadService.uploadImage(file, undefined, {
        metadata: { kind: 'verification_photo', slot: String(slot) },
        requireSignedURLs: true,
      });
      await savePhotoSlotAction({ slot, cfImageId: id });
      await onUploaded();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('uploadErrorToast'));
    } finally {
      setBusySlot(null);
    }
  };

  return (
    <div className="space-y-3 py-2">
      <p className="text-xs text-neutral-600 dark:text-neutral-400">
        {t('intro')}
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[1, 2, 3, 4, 5].map((slot) => {
          const url = photoUrls[slot] ?? null;
          return (
            <label
              key={slot}
              className="relative flex aspect-square cursor-pointer items-center justify-center overflow-hidden rounded-md border border-dashed border-neutral-300 bg-neutral-50 text-xs text-neutral-600 hover:border-emerald-500 dark:border-neutral-600 dark:bg-neutral-700"
            >
              {url ? (
                <img src={url} alt={slotLabels[slot - 1]} className="h-full w-full object-cover" decoding="async" loading="lazy" />
              ) : (
                <div className="flex flex-col items-center gap-1 px-2 text-center">
                  <span className="font-semibold">{slotLabels[slot - 1]}</span>
                  <span className="text-[10px]">{t('tapToUpload')}</span>
                </div>
              )}
              {busySlot === slot && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/40 text-xs text-white">
                  {t('uploading')}
                </div>
              )}
              <input type="file" accept="image/*" className="hidden" onChange={handlePick(slot)} />
            </label>
          );
        })}
      </div>
    </div>
  );
}

export function TermsTab({ accepted, onAccepted }: { accepted: boolean; onAccepted: () => Promise<void> }) {
  const t = useTranslations('verification.terms');
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);

  return (
    <div className="space-y-3 py-2">
      <div className="max-h-48 overflow-y-auto rounded border border-neutral-200 bg-neutral-50 p-3 text-xs text-neutral-700 dark:border-neutral-600 dark:bg-neutral-700/50 dark:text-neutral-200">
        {t('body')}
      </div>
      {accepted ? (
        <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
          {t('accepted')}
        </p>
      ) : (
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-neutral-300 text-emerald-600 focus:ring-emerald-500"
          />
          <span className="text-neutral-700 dark:text-neutral-300">
            {t('acceptLabel')}
          </span>
        </label>
      )}
      <div className="flex justify-end">
        <button
          type="button"
          disabled={!checked || busy || accepted}
          onClick={async () => {
            try {
              setBusy(true);
              await acceptVerificationTermsAction();
              await onAccepted();
            } catch (e) {
              toast.error(e instanceof Error ? e.message : t('errorToast'));
            } finally {
              setBusy(false);
            }
          }}
          className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:bg-neutral-400"
        >
          {accepted ? t('alreadyAccepted') : busy ? t('saving') : t('acceptContinue')}
        </button>
      </div>
    </div>
  );
}
