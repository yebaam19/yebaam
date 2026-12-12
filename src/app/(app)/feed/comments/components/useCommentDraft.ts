import { useState, type FormEvent } from 'react';
import { useCommentStore } from '../store/comment.store';

interface DraftOptions {
  postId: string;
  parentId?: string;
  onCreated?: () => void;
  empty: string;
  tooLong: string;
  failed: string;
}

export function useCommentDraft({ postId, parentId, onCreated, empty, tooLong, failed }: DraftOptions) {
  const createComment = useCommentStore(state => state.createComment);
  const [content, setContent] = useState('');
  const [pending, setPending] = useState<{ id: string; text: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const delivered = useCommentStore(state => {
    if (!pending) return false;
    const thread = state.commentsByPost[postId];
    const rows = parentId ? thread?.find(row => row.id === parentId)?.replies : thread;
    return rows?.some(row => row.id === pending.id) ?? false;
  });

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    const text = content.trim();
    if (!text || content.length > 500) {
      setError(text ? tooLong : empty);
      return;
    }

    const id = crypto.randomUUID();
    setPending({ id, text });
    setContent('');
    setError(null);
    try {
      await createComment({ postId, parentId, content: text, id });
    } catch (err) {
      setContent(content);
      setError(err instanceof Error ? err.message : failed);
      return;
    } finally {
      setPending(null);
    }
    onCreated?.();
  }

  return { content, setContent, handleSubmit, error, isSubmitting: !!pending, preview: delivered ? null : pending?.text };
}
