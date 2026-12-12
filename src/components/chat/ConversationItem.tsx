'use client';

import { useTranslations } from 'next-intl';
import { preloadHistory } from '@/features/chat/lib/recent-history';
import ChatOptionsMenu from './ChatOptionsMenu';
import Avatar from '@/ui/Avatar';
import type { MessageMedia } from '@/features/chat/types';

interface LastMessagePreview {
  content: string;
  media?: MessageMedia | null;
}

interface ConversationItemProps {
  id: string;
  displayName: string;
  displayAvatar: string;
  lastMessage?: LastMessagePreview | null;
  formattedTimestamp?: string;
  unreadCount: number;
  isActive: boolean;
  isOnline?: boolean;
  onClick: () => void;
}

export default function ConversationItem({
  id,
  displayName,
  displayAvatar,
  lastMessage,
  formattedTimestamp,
  unreadCount,
  isActive,
  isOnline = false,
  onClick,
}: ConversationItemProps) {
  const t = useTranslations('chat');

  const getPreviewText = (msg: LastMessagePreview | null | undefined): string => {
    if (!msg) return 'Sin mensajes';
    if (msg.content && msg.content.length > 0) return msg.content;
    const media = msg.media;
    if (media?.type === 'image') return `📷 ${t('attachments.photo')}`;
    if (media?.type === 'video') return `🎥 ${t('attachments.video')}`;
    if (media?.type === 'audio') return `🎵 ${t('attachments.audio')}`;
    if (media) return `📎 ${t('attachments.file')}`;
    return 'Sin mensajes';
  };

  const messageText = getPreviewText(lastMessage);

  return (
    <div className={`flex items-center pr-1 ${isActive ? 'bg-neutral-100 dark:bg-neutral-800' : ''}`}>
      <button
        onPointerDown={event => {
          if (!isActive && event.button === 0 && event.pointerType === 'mouse') preloadHistory(id);
        }}
        onClick={() => {
          if (!isActive) preloadHistory(id);
          onClick();
        }}
        className={`flex min-w-0 flex-1 items-center gap-3 pl-3 pr-1 py-2.5 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors ${
          isActive ? 'bg-neutral-100 dark:bg-neutral-800' : ''
        }`}
      >
        <div className="relative shrink-0">
          <Avatar
            src={displayAvatar}
            alt={displayName}
            initials={displayName.split(' ').map(n => n[0]).join('').slice(0, 2)}
            className="h-12 w-12"
          />
          {isOnline && (
            <div className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-green-500 dark:border-neutral-900" />
          )}
        </div>
        <div className="flex-1 min-w-0 text-left">
          <div className="flex items-center justify-between mb-1">
            <span className="font-semibold text-sm text-neutral-900 dark:text-white truncate">
              {displayName}
            </span>
            {formattedTimestamp && (
              <span className="text-xs text-neutral-500 dark:text-neutral-400 shrink-0 ml-2">
                {formattedTimestamp}
              </span>
            )}
          </div>
          <div className="flex items-center justify-between">
            <p className="text-sm text-neutral-600 dark:text-neutral-400 truncate">
              {messageText}
            </p>
            {unreadCount > 0 && (
              <span className="shrink-0 ml-2 flex h-5 w-5 items-center justify-center rounded-full bg-primary-600 text-xs font-bold text-white">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </div>
        </div>
      </button>
      <ChatOptionsMenu inbox conversationId={id} name={displayName} />
    </div>
  );
}
