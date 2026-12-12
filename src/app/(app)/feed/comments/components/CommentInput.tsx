'use client';

import { useTranslations } from 'next-intl';
import { useAuth } from '@/features/auth';
import { useCommentDraft } from './useCommentDraft';
import { PendingComment } from './PendingComment';
import { CommentAuthorAvatar } from './CommentAuthorAvatar';
import { CommentTextarea } from './CommentTextarea';
import { SubmitButton } from './SubmitButton';

interface CommentInputProps {
  postId: string;
  placeholder?: string;
  onCommentCreated?: () => void;
  className?: string;
}

/**
 * Input principal para crear comentarios
 * Incluye: Avatar + Textarea auto-resize + Botón enviar
 */
export function CommentInput({
  postId,
  placeholder,
  onCommentCreated,
  className = ''
}: CommentInputProps) {
  const t = useTranslations('feed');
  const { user } = useAuth();
  const { content, setContent, handleSubmit, error, isSubmitting, preview } = useCommentDraft({
    postId, onCreated: onCommentCreated,
    empty: t('comments.errors.empty'),
    tooLong: t('comments.errors.tooLong'),
    failed: t('comments.errors.createDefault'),
  });

  if (!user) {
    return null; // No mostrar si no hay usuario autenticado
  }

  return (
    <>
      <form
        onSubmit={handleSubmit}
        className={`flex items-start gap-2 ${className}`}
      >
        <CommentAuthorAvatar
          src={user.avatar}
          username={user.username}
          alt={`${user.firstName} ${user.lastName}`}
        />

        <CommentTextarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={placeholder ?? t('comments.inputPlaceholder')}
          error={error || undefined}
          disabled={isSubmitting}
          maxLength={500}
        />

        <SubmitButton
          aria-label="Enviar comentario"
          isLoading={isSubmitting}
          hasContent={content.trim().length > 0}
        />
      </form>
      <PendingComment text={preview} />
    </>
  );
}
