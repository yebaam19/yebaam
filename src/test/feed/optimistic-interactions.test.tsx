import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { ReactionButton } from '@/app/(app)/feed/reacions/components/ReactionButton/ReactionButton';
import { useReactionStore } from '@/app/(app)/feed/reacions/store/reaction.store';
import { CommentReplyInput } from '@/app/(app)/feed/comments/components/CommentReplyInput';
import { CommentInput } from '@/app/(app)/feed/comments/components/CommentInput';
import { ReactionType } from '@/app/(app)/feed/reacions/interfaces/reaction.interfaces';

const { react, createComment, viewer } = vi.hoisted(() => ({
  react: vi.fn(), createComment: vi.fn(), viewer: { id: 'a' },
}));
vi.mock('@/app/(app)/feed/reacions/services/reaction.service', () => ({
  reactionService: { react, updateReaction: react, unreact: react },
}));
vi.mock('@/features/auth/store/auth.store', () => ({ useAuthStore: { getState: () => ({ user: viewer }), subscribe: vi.fn() } }));
vi.mock('@/features/auth', () => ({ useAuth: () => ({ user: viewer }) }));
vi.mock('@/app/(app)/feed/comments/store/comment.store', () => ({
  useCommentStore: (select: (state: { commentsByPost: object; createComment: typeof createComment }) => unknown) => select({ createComment, commentsByPost: {} }),
}));
vi.mock('@/app/(app)/feed/comments/components/CommentAuthorAvatar', () => ({ CommentAuthorAvatar: () => null }));
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));

beforeEach(() => {
  viewer.id = 'a';
  vi.clearAllMocks();
  useReactionStore.getState().reset();
});

it('paints a like immediately, prevents a duplicate and rolls back an offline write', async () => {
  const request = Promise.withResolvers<never>();
  react.mockReturnValueOnce(request.promise);
  render(<ReactionButton postId="p" />);
  const like = screen.getByRole('button', { name: 'Me gusta' });
  fireEvent.click(like);
  expect(like).toHaveAttribute('aria-pressed', 'true');
  expect(like).toBeDisabled();
  fireEvent.click(like);
  expect(react).toHaveBeenCalledOnce();
  await act(async () => request.reject(new Error('offline')));
  expect(like).toHaveAttribute('aria-pressed', 'false');
  expect(like).toBeEnabled();
});

it('keeps totals intact on failed edits and ignores a late write from a previous viewer', async () => {
  const actions = useReactionStore.getState();
  react.mockResolvedValueOnce({ type: ReactionType.LIKE, userId: 'a' });
  await actions.reactToPost('p', ReactionType.LIKE);
  react.mockRejectedValueOnce(new Error('offline'));
  await expect(actions.updateReaction('p', ReactionType.LOVE)).rejects.toThrow('offline');
  expect(useReactionStore.getState().countsByPost.p.LIKE).toBe(1);
  const request = Promise.withResolvers<void>();
  react.mockReturnValueOnce(request.promise);
  const removal = actions.unreactToPost('p');
  viewer.id = 'b';
  actions.reset();
  request.resolve();
  await removal;
  expect(useReactionStore.getState().myReactionsByPost).toEqual({});
});

it('previews a pending comment and restores its draft on failure', async () => {
  const request = Promise.withResolvers<never>();
  createComment.mockReturnValueOnce(request.promise);
  render(<CommentInput postId="p" />);
  const input = screen.getByRole('textbox');
  fireEvent.change(input, { target: { value: 'hola' } });
  fireEvent.click(screen.getByRole('button'));
  expect(screen.getByRole('status')).toHaveTextContent('hola');
  expect(input).toHaveValue('');
  await act(async () => request.reject(new Error('offline')));
  expect(input).toHaveValue('hola');
  expect(screen.queryByRole('status')).toBeNull();
  expect(screen.getByText('offline')).toBeVisible();
});

it('previews a reply, prevents duplicate submits and restores the text on error', async () => {
  const request = Promise.withResolvers<never>();
  createComment.mockReturnValueOnce(request.promise);
  const cancel = vi.fn();
  render(<CommentReplyInput postId="p" parentCommentId="c" onCancel={cancel}
    replyingTo={{ username: 'ana', fullName: 'Ana' }} />);
  const input = screen.getByRole('textbox');
  fireEvent.change(input, { target: { value: 'respuesta' } });
  const send = screen.getByRole('button', { name: 'Enviar respuesta' });
  fireEvent.click(send);
  fireEvent.click(send);
  expect(screen.getByRole('status')).toHaveTextContent('respuesta');
  expect(createComment).toHaveBeenCalledExactlyOnceWith({
    postId: 'p', parentId: 'c', content: 'respuesta', id: expect.any(String),
  });
  await act(async () => request.reject(new Error('offline')));
  expect(input).toHaveValue('respuesta');
  expect(cancel).not.toHaveBeenCalled();
  expect(send).toBeEnabled();
});
