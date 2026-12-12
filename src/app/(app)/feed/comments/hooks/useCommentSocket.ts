import { useEffect } from 'react';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { supabase } from '@/utils/supabase/client';
import { subscribeToTable, unsubscribe } from '@/utils/supabase/realtime';
import { withImageVariant } from '@/lib/media/urls';
import { useCommentStore } from '../store/comment.store';
import { usePostStore } from '@/app/(app)/feed/post/stores/post.store';
import type { Comment, CommentAuthor } from '../interfaces/comment.interfaces';

export function channelForPostComments(postId: string): string {
  return `comments:post:${postId}`;
}

type DbCommentRow = {
  id: string;
  post_id: string;
  parent_comment_id: string | null;
  author_id: string;
  content: string;
  likes_count: number;
  replies_count: number;
  is_edited: boolean;
  edited_at: string | null;
  created_at: string;
  updated_at: string;
};

type DbProfileRow = {
  id: string;
  username: string | null;
  first_name: string | null;
  last_name: string | null;
  avatar_url: string | null;
};

async function getAuthor(userId: string): Promise<CommentAuthor> {
  const { data } = await supabase
    .from('profiles')
    .select('id, username, first_name, last_name, avatar_url')
    .eq('id', userId)
    .maybeSingle();
  const row = (data as DbProfileRow | null) ?? null;
  const author: CommentAuthor = {
    id: userId,
    username: row?.username ?? '',
    firstName: row?.first_name ?? '',
    lastName: row?.last_name ?? '',
    avatar: row?.avatar_url ? withImageVariant(row.avatar_url, 'avatar') : null,
  };
  return author;
}

function rowToComment(row: DbCommentRow, author: CommentAuthor): Comment {
  return {
    id: row.id,
    postId: row.post_id,
    content: row.content,
    author,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    parentId: row.parent_comment_id,
    isEdited: row.is_edited,
    editedAt: row.edited_at ?? undefined,
    likesCount: row.likes_count,
    repliesCount: row.replies_count,
  };
}

/**
 * Subscribes to Supabase Realtime postgres_changes on the `comments` table
 * filtered by post_id, and keeps the comment + post stores in sync. Replaces
 * the old pub/sub model — senders just INSERT/UPDATE/DELETE the row and
 * every subscriber watching the same filter gets the change for free.
 */
export function useCommentSocket(postId: string | null | undefined) {
  const viewer = useAuthStore(state => state.user?.id);

  useEffect(() => {
    if (!postId || !viewer) return;

    let active = true;
    const authors = new Map<string, Promise<CommentAuthor>>();
    const channel = subscribeToTable<DbCommentRow>({
      channel: channelForPostComments(postId),
      table: 'comments',
      filter: `post_id=eq.${postId}`,
      onChange: (payload) => {
        if (!active) return;
        if (payload.eventType === 'DELETE') {
          const row = payload.old;
          if (!row?.id || row.post_id !== postId) return;
          useCommentStore.getState().removeComment(row.id, postId, row.parent_comment_id ?? undefined);
          usePostStore.getState().decrementCommentsCount(postId);
          return;
        }
        const row = payload.new as DbCommentRow;
        if (!row?.id || row.post_id !== postId) return;
        const author = authors.get(row.author_id) ?? getAuthor(row.author_id);
        if (authors.size >= 100) authors.delete(authors.keys().next().value!);
        authors.set(row.author_id, author);
        void author.then(profile => {
          if (!active || useAuthStore.getState().user?.id !== viewer) return;
          const comment = rowToComment(row, profile);
          const store = useCommentStore.getState();
          if (payload.eventType === 'INSERT') {
            store.addComment(comment);
            usePostStore.getState().incrementCommentsCount(postId);
          } else {
            store.updateCommentInList(comment);
          }
        }, () => authors.delete(row.author_id));
      },
    });

    return () => {
      active = false;
      unsubscribe(channel);
    };
  }, [postId, viewer]);
}
