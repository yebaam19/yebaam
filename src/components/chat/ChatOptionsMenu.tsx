'use client';

import { Menu, MenuButton, MenuItem, MenuItems } from '@headlessui/react';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { EllipsisHorizontalIcon, EllipsisVerticalIcon, EyeSlashIcon, TrashIcon } from '@/components/icons/heroicons-shim';
import { cn } from '@/lib/utils';
import AnonymousChatInviteDialog from '@/features/anonymous-chat/components/AnonymousChatInviteDialog';
import ClearConversationDialog from './ClearConversationDialog';

interface ChatOptionsMenuProps {
  recipientId?: string;
  conversationId?: string;
  name?: string;
  inbox?: boolean;
  className?: string;
}

export default function ChatOptionsMenu({ recipientId, conversationId, name, inbox, className }: ChatOptionsMenuProps) {
  const t = useTranslations('chat.anonymous');
  const clear = useTranslations('common.clearConversation');
  const [dialog, setDialog] = useState<'invite' | 'delete' | null>(null);
  const Icon = inbox ? EllipsisHorizontalIcon : EllipsisVerticalIcon;
  const label = name ? clear('options', { name }) : t('options');
  const action = 'flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm data-focus:bg-neutral-100 dark:data-focus:bg-neutral-800';

  return (
    <>
      <Menu as="div" className={className}>
        <MenuButton
          type="button"
          className="rounded-full p-2 text-neutral-600 transition-colors hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
          title={label}
          aria-label={label}
        >
          <Icon className="size-5" />
        </MenuButton>
        <MenuItems anchor="bottom end" transition
          className="z-[190] w-60 origin-top-right rounded-xl border border-neutral-200 bg-white py-1 shadow-lg transition duration-100 [--anchor-gap:4px] focus:outline-none data-closed:scale-95 data-closed:opacity-0 dark:border-neutral-700 dark:bg-neutral-900">
          {recipientId && (
            <MenuItem>
              <button type="button" className={cn(action, 'text-neutral-800 dark:text-neutral-100')} onClick={() => setDialog('invite')}>
                <EyeSlashIcon className="size-5 shrink-0 text-primary-600" />
                {t('menuItem')}
              </button>
            </MenuItem>
          )}
          {conversationId && (
            <MenuItem>
              <button type="button" className={cn(action, 'text-red-600 dark:text-red-400')} onClick={() => setDialog('delete')}>
                <TrashIcon className="size-5 shrink-0" />
                {clear('action')}
              </button>
            </MenuItem>
          )}
        </MenuItems>
      </Menu>

      {recipientId && dialog === 'invite' && (
        <AnonymousChatInviteDialog open onClose={() => setDialog(null)} recipientId={recipientId} />
      )}
      {conversationId && dialog === 'delete' && (
        <ClearConversationDialog id={conversationId} name={name || t('options')} onClose={() => setDialog(null)} />
      )}
    </>
  );
}
