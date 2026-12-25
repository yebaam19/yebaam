'use client';

import { CheckBadgeIcon, CheckIcon, ChevronDownIcon, ShieldCheckIcon, XMarkIcon } from '@/components/icons/heroicons-shim';
import { useLocalQuery } from '@/lib/hooks/useFetch';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { loadVerificationBanner } from '../queries/verification-banner';

const VerifyProfileDialog = dynamic(() => import('./VerifyProfileDialog'));

interface Props {
  ownerUserId: string;
}

export default function CompleteAuthenticationBanner({ ownerUserId }: Props) {
  const t = useTranslations('verification.banner');
  const dismissKey = `yebaam.verifBanner.dismissed.${ownerUserId}`;
  const { data: state, refetch, replace } = useLocalQuery(ownerUserId, async () => {
    const banner = await loadVerificationBanner(ownerUserId);
    if (!banner?.isVerified) return banner;
    try {
      return window.localStorage.getItem(dismissKey) === '1' ? null : banner;
    } catch {
      return banner;
    }
  });
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const requirements = useId();
  if (!state) return null;

  if (state.isVerified) {
    function dismiss() {
      replace?.(null);
      try {
        window.localStorage.setItem(dismissKey, '1');
      } catch {
        // A browser that blocks storage can still dismiss this instance.
      }
    }
    return (
      <div className="mx-auto mt-4 max-w-5xl px-3 sm:px-6">
        <div className="relative flex flex-wrap items-center gap-3 rounded-xl border border-green-200 bg-green-50 px-4 py-3 pr-12 text-sm text-green-950 dark:border-green-900 dark:bg-green-950 dark:text-green-100">
          <CheckBadgeIcon className="size-5 shrink-0" aria-hidden />
          <div className="min-w-0 flex-1 basis-60">
            <h2 className="font-semibold">{t('verifiedTitle')}</h2>
            <p className="wrap-anywhere">
              {state.pioneerNumber ? t('verifiedWithPioneer', { n: state.pioneerNumber }) : null}
              {t('verifiedUniqueId')} <span className="font-mono">{state.uniqueIdCode ?? '—'}</span>
            </p>
            <p className="mt-1 text-xs text-green-800 dark:text-green-300">{t('reopenHint')}</p>
          </div>
          {state.uniqueIdCode && (
            <a
              href={`/verification/certificate/${encodeURIComponent(state.uniqueIdCode)}`}
              target="_blank"
              rel="noopener"
              className="font-semibold underline underline-offset-4"
            >
              {t('downloadId')}
            </a>
          )}
          <button
            type="button"
            aria-label={t('dismissAria')}
            onClick={dismiss}
            className="absolute top-1 right-1 grid size-10 place-items-center rounded-full hover:bg-green-100 dark:hover:bg-green-900"
          >
            <XMarkIcon className="size-5" aria-hidden />
          </button>
        </div>
      </div>
    );
  }

  const c = state.checklist;
  const items = [
    { label: t('checklistInfo'), done: c.requiredInfo },
    { label: t('checklistPhotos', { current: Math.min(c.photos, 5) }), done: c.photos >= 5 },
    { label: t('checklistTerms'), done: c.terms },
    { label: t('checklistDocument'), done: c.pending },
  ];
  const pending = state.status === 'pending';
  const rejected = state.status === 'rejected';
  const status = pending ? t('statusPending') : rejected ? t('statusRejected') : t('statusUnstarted');
  const action = pending ? t('actionPending') : rejected ? t('actionRejected') : t('actionUnstarted');

  return (
    <div className="mx-auto mt-4 max-w-5xl px-3 sm:px-6">
      <div className="rounded-xl border border-gray-200 bg-white px-4 py-1 text-sm text-gray-900 dark:border-neutral-800 dark:bg-neutral-900 dark:text-white">
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={requirements}
            onClick={() => setExpanded(!expanded)}
            className="inline-flex min-h-11 items-center gap-2 text-left font-medium"
          >
            <ShieldCheckIcon className="size-5 shrink-0 text-green-700 dark:text-green-400" aria-hidden />
            {status}
            <ChevronDownIcon className={`size-4 shrink-0 ${expanded ? 'rotate-180' : ''}`} aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="min-h-11 font-semibold text-green-800 hover:underline dark:text-green-400"
          >
            {action}
          </button>
        </div>
        {rejected && state.rejectionReason && (
          <p className="pb-3 wrap-anywhere text-red-700 dark:text-red-300">
            {t('rejectionReason', { reason: state.rejectionReason })}
          </p>
        )}
        <div id={requirements} hidden={!expanded} className="pb-4 text-gray-700 dark:text-neutral-300">
          <p>{t('intro')}</p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {items.map(({ label, done }) => (
              <li key={label}>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={done} disabled className="sr-only" />
                  <span className={`grid size-4 shrink-0 place-items-center rounded-full border ${done ? 'border-green-700 bg-green-700 text-white' : 'border-gray-400'}`} aria-hidden>
                    {done && <CheckIcon className="size-3" />}
                  </span>
                  {label}
                </label>
              </li>
            ))}
          </ul>
        </div>
      </div>
      {open && (
        <VerifyProfileDialog
          open
          onClose={() => {
            setOpen(false);
            void refetch();
          }}
          ownerUserId={ownerUserId}
        />
      )}
    </div>
  );
}
