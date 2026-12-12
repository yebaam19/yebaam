'use client';

import { Description, Dialog, DialogBackdrop, DialogPanel, DialogTitle } from '@headlessui/react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { useChatStore } from '@/features/chat/store/chat.store';

interface Props {
  id: string;
  name: string;
  onClose: () => void;
}

export default function ClearConversationDialog({ id, name, onClose }: Props) {
  const t = useTranslations('common');
  const viewer = useAuthStore(state => state.user?.id);
  const [openedBy] = useState(viewer);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!viewer || viewer !== openedBy) return null;

  async function confirm() {
    if (pending || !viewer) return;
    setPending(true);
    setFailed(false);
    try {
      const response = await fetch(`/api/conversations/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      });
      if (!response.ok) throw new Error('Delete failed');
      const { clearedAt } = await response.json();
      if (!Number.isFinite(Date.parse(clearedAt))) throw new Error('Invalid cutoff');
      if (useAuthStore.getState().user?.id !== viewer) return;
      useChatStore.getState().applyClear(id, clearedAt);
      toast.success(t('clearConversation.success'));
      onClose();
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open onClose={() => { if (!pending) onClose(); }} className="relative z-[250]">
      <DialogBackdrop className="fixed inset-0 bg-black/40" />
      <div className="fixed inset-0 flex items-center justify-center overflow-y-auto p-4">
        <DialogPanel className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl dark:bg-neutral-900">
          <DialogTitle className="text-lg font-semibold break-words text-neutral-950 dark:text-white">
            {t('clearConversation.title', { name })}
          </DialogTitle>
          <Description className="mt-3 text-sm leading-6 text-neutral-600 dark:text-neutral-300">
            {t('clearConversation.description')}
          </Description>
          {failed && <p role="alert" className="mt-3 text-sm text-red-600">{t('clearConversation.failed')}</p>}
          <div className="mt-6 flex justify-end gap-2">
            <button type="button" data-autofocus disabled={pending} onClick={onClose}
              className="rounded-xl px-4 py-2.5 text-sm font-semibold hover:bg-neutral-100 dark:hover:bg-neutral-800">
              {t('cancel')}
            </button>
            <button type="button" disabled={pending} onClick={confirm}
              className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50">
              {pending ? t('loading') : t('delete')}
            </button>
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
