'use client';

import { useState, FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { useAuth } from '@/features/auth';
import { useCommentStore } from '../store/comment.store';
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
  const createComment = useCommentStore(state => state.createComment);

  const [content, setContent] = useState('');
  const [pending, setPending] = useState('');
  const isSubmitting = Boolean(pending);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!content.trim()) {
      setError(t('comments.errors.empty'));
      return;
    }

    if (content.length > 500) {
      setError(t('comments.errors.tooLong'));
      return;
    }

    const draft = content;
    setContent('');
    setPending(draft);
    setError(null);

    try {
      await createComment({ postId, content: draft.trim() });
      onCommentCreated?.();
    } catch (err) {
      setContent(draft);
      setError(err instanceof Error ? err.message : t('comments.errors.createDefault'));
    } finally {
      setPending('');
    }
  };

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
      {pending && (
        <div role="status" className="mt-2 rounded-lg bg-neutral-100 p-3 text-sm break-words dark:bg-neutral-800">
          <p className="whitespace-pre-wrap">{pending}</p>
          <span className="text-xs text-neutral-500">Enviando…</span>
        </div>
      )}
    </>
  );
}
