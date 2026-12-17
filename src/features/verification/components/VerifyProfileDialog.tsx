'use client';

import { Dialog, DialogPanel, Transition, TransitionChild } from '@headlessui/react';
import { Fragment, useMemo, useState } from 'react';
import { useLocalQuery } from '@/lib/hooks/useFetch';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import { supabase } from '@/utils/supabase/client';
import { RequiredInfoTab, PhotosTab, TermsTab, type ProfileSnapshot } from './VerificationTabs';
import { IdDocumentTab } from './IdDocumentTab';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/ui/tabs';
import { submitVerificationRequestAction } from '../actions/verification.actions';
import {
  getOwnIdDocumentUrlAction,
  getOwnVerificationPhotoUrlsAction,
} from '../actions/signed-urls.actions';

interface Props {
  open: boolean;
  onClose: () => void;
  ownerUserId: string;
}

export default function VerifyProfileDialog(props: Props) {
  return props.open ? <VerificationForm key={props.ownerUserId} {...props} /> : null;
}

function VerificationForm({ open, onClose, ownerUserId }: Props) {
  const t = useTranslations('verification');
  const SLOT_LABELS = [
    t('photos.slot1'),
    t('photos.slot2'),
    t('photos.slot3'),
    t('photos.slot4'),
    t('photos.slot5'),
  ];
  const [tab, setTab] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const { data, refetch: refresh } = useLocalQuery(ownerUserId, async () => {
    const [{ data: p }, photoRows, idDocUrl, { data: rejected }] = await Promise.all([
      supabase
        .rpc('my_private_profile')
        .select(
          'first_name, last_name, birth_date, birth_place, residence_country, residence_state, residence_city, study_place, work_place, terms_accepted_at, is_verified, verification_status',
        )
        .eq('id', ownerUserId)
        .maybeSingle(),
      getOwnVerificationPhotoUrlsAction().catch(() => [] as { slot: number; url: string }[]),
      getOwnIdDocumentUrlAction().catch(() => null),
      supabase
        .from('verification_requests')
        .select('rejection_reason, status, reviewed_at')
        .eq('user_id', ownerUserId)
        .eq('status', 'rejected')
        .order('reviewed_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);
    const photoUrls: Record<number, string> = {};
    for (const row of photoRows) photoUrls[row.slot] = row.url;
    return {
      profile: (p as ProfileSnapshot | null) ?? null,
      photoUrls,
      idDocUrl,
      rejection: rejected?.rejection_reason ?? null,
    };
  });
  const profile = data?.profile ?? null;
  const photoUrls = data?.photoUrls ?? {};
  const photoCount = Object.keys(photoUrls).length;

  const requiredFilled = useMemo(() => {
    if (!profile) return false;
    return Boolean(
      profile.first_name &&
        profile.last_name &&
        profile.birth_date &&
        profile.birth_place &&
        profile.residence_country &&
        profile.residence_state &&
        profile.residence_city &&
        profile.study_place &&
        profile.work_place,
    );
  }, [profile]);

  const canSubmit =
    requiredFilled && photoCount >= 5 && Boolean(profile?.terms_accepted_at) && !profile?.is_verified;
  const alreadyPending = profile?.verification_status === 'pending';
  const wasRejected = profile?.verification_status === 'rejected';

  return (
    <Transition show={open} as={Fragment}>
      <Dialog onClose={onClose} className="relative z-50">
        <TransitionChild
          as={Fragment}
          enter="ease-out duration-150"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-100"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/50" />
        </TransitionChild>

        <div className="fixed inset-0 flex items-center justify-center p-4">
          <TransitionChild
            as={Fragment}
            enter="ease-out duration-150"
            enterFrom="opacity-0 scale-95"
            enterTo="opacity-100 scale-100"
            leave="ease-in duration-100"
            leaveFrom="opacity-100 scale-100"
            leaveTo="opacity-0 scale-95"
          >
            <DialogPanel className="max-h-[90vh] w-full max-w-2xl overflow-hidden rounded-2xl border border-black/5 bg-white shadow-xl dark:border-neutral-700 dark:bg-neutral-800">
              <div className="flex items-center justify-between border-b border-neutral-100 px-6 py-4 dark:border-neutral-700">
                <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                  {t('dialog.title')}
                </h3>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded p-1 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-700"
                >
                  <span aria-hidden>×</span>
                </button>
              </div>

              <div className="max-h-[calc(90vh-4rem)] overflow-y-auto px-4 py-4 sm:px-6">
                <Tabs selectedIndex={tab} onChange={setTab}>
                  <TabsList>
                    <TabsTrigger>{t('dialog.tabInfo', { check: requiredFilled ? ' ✓' : '' })}</TabsTrigger>
                    <TabsTrigger>{t('dialog.tabPhotos', { current: photoCount })}</TabsTrigger>
                    <TabsTrigger>{t('dialog.tabTerms', { check: profile?.terms_accepted_at ? ' ✓' : '' })}</TabsTrigger>
                    <TabsTrigger>{t('dialog.tabDocument')}</TabsTrigger>
                  </TabsList>

                  <TabsContent>
                    <RequiredInfoTab
                      key={profile ? 'loaded' : 'empty'}
                      profile={profile}
                      onSaved={async () => {
                        toast.success(t('dialog.savedToast'));
                        await refresh();
                        setTab(1);
                      }}
                    />
                  </TabsContent>

                  <TabsContent>
                    <PhotosTab
                      photoUrls={photoUrls}
                      slotLabels={SLOT_LABELS}
                      onUploaded={async () => {
                        await refresh();
                      }}
                    />
                  </TabsContent>

                  <TabsContent>
                    <TermsTab
                      accepted={Boolean(profile?.terms_accepted_at)}
                      onAccepted={async () => {
                        toast.success(t('dialog.termsAcceptedToast'));
                        await refresh();
                        setTab(3);
                      }}
                    />
                  </TabsContent>

                  <TabsContent>
                    <IdDocumentTab
                      canSubmit={canSubmit}
                      alreadyPending={alreadyPending}
                      wasRejected={wasRejected}
                      rejectionReason={data?.rejection ?? null}
                      pendingDocUrl={data?.idDocUrl ?? null}
                      submitting={submitting}
                      onSubmit={async (cfImageId, mimeType) => {
                        try {
                          setSubmitting(true);
                          await submitVerificationRequestAction({ cfImageId, mimeType });
                          toast.success(t('dialog.submittedToast'));
                          await refresh();
                          onClose();
                        } catch (e) {
                          toast.error(e instanceof Error ? e.message : t('dialog.submitErrorToast'));
                        } finally {
                          setSubmitting(false);
                        }
                      }}
                    />
                  </TabsContent>
                </Tabs>
              </div>
            </DialogPanel>
          </TransitionChild>
        </div>
      </Dialog>
    </Transition>
  );
}
