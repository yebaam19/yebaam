import { beforeEach, expect, it, vi } from 'vitest';
import { commentService } from '@/app/(app)/feed/comments/services/comment.service';
import { ReactionType } from '@/app/(app)/feed/reacions/interfaces/reaction.interfaces';
import { reactionService } from '@/app/(app)/feed/reacions/services/reaction.service';
import { notificationService } from '@/features/notification/services/notification.service';

const db = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn() }));
vi.mock('@/utils/supabase/client', () => ({ supabase: db }));
vi.mock('@/utils/supabase/current-user', () => ({ getCurrentUserId: async () => 'viewer' }));
vi.mock('@/features/notification/actions/notification.actions', () => ({}));

const profile = { id: 'viewer', username: 'test', first_name: 'Test' };

function query(data: unknown) {
  const response = { data, error: null };
  return {
    insert: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(response),
  };
}

beforeEach(() => vi.resetAllMocks());

it.each(['post', 'comment'])('saves a %s reaction in a single caller-bound request', async (kind) => {
  const post = kind === 'post';
  const result = query({ id: 'r', user_id: 'viewer', type: 'like', profile });
  db.rpc.mockReturnValue(result);
  const reaction = post
    ? await reactionService.react({ postId: 'p', type: ReactionType.LIKE })
    : await reactionService.reactToComment('c', ReactionType.LIKE);
  expect(db.rpc).toHaveBeenCalledExactlyOnceWith('save_social_reaction', {
    p_type: 'like', p_post_id: post ? 'p' : null, p_comment_id: post ? null : 'c',
  });
  expect(result.select).toHaveBeenCalledWith(expect.stringContaining('profile:reaction_user_profile('));
  expect(reaction.user?.username).toBe('test');
  expect(db.from).not.toHaveBeenCalled();
});

it('returns the author with the inserted comment', async () => {
  const result = query({ id: 'c', author_id: 'viewer', author: profile });
  db.from.mockReturnValue(result);
  const comment = await commentService.create({ postId: 'p', content: 'Hola' });
  expect(db.from).toHaveBeenCalledExactlyOnceWith('comments');
  expect(result.select).toHaveBeenCalledWith(expect.stringContaining('author:comment_author_profile('));
  expect(comment.author.username).toBe('test');
});

it('preserves a notification when the actor is hidden by RLS', async () => {
  const result = query({ id: 'n', type: 'like', actor_id: 'hidden', actor: null });
  db.from.mockReturnValue(result);
  const notification = await notificationService.getById('n');
  expect(db.from).toHaveBeenCalledExactlyOnceWith('notifications');
  expect(result.select).toHaveBeenCalledWith(expect.stringContaining('actor:notification_actor_profile('));
  expect(notification.actor.id).toBe('hidden');
});
