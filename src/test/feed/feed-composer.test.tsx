import { fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { expect, it, vi } from 'vitest';
import FeedPageClient from '@/app/(app)/feed/FeedPageClient';
import { CurrentUserProvider } from '@/features/auth/context/current-user.context';
import feed from '../../../messages/es/feed.json';

const { auth, posts } = vi.hoisted(() => ({
  auth: vi.fn(),
  posts: { openCreateModal: vi.fn(), isCreateModalOpen: false, isEditModalOpen: false },
}));

vi.mock('@/features/auth', () => ({ useAuth: auth }));
vi.mock('@/app/(app)/feed/post/stores/post.store', () => ({
  usePostStore: (select: (state: typeof posts) => unknown) => select(posts),
}));
vi.mock('@/components/FabComposer', () => ({ default: () => null }));
vi.mock('@/components/Stories', () => ({ Stories: () => null }));
vi.mock('@/app/(app)/feed/DeferredFriendSuggestions', () => ({ default: () => null }));

it('keeps the composer in place during session verification and drops the server profile on sign-out', () => {
  const entry = () => (
    <NextIntlClientProvider locale="es" messages={{ feed }}>
      <CurrentUserProvider user={{ id: 'viewer', username: 'ana', displayName: 'Ana López' }}>
        <FeedPageClient timeline={<article />} />
      </CurrentUserProvider>
    </NextIntlClientProvider>
  );
  auth.mockReturnValue({ isInitialized: false, user: { id: 'old', firstName: 'Previous' } });
  const { rerender } = render(entry());
  const button = screen.getByRole('button', { name: /pensando, Ana/ });
  expect(button).toBeDisabled();
  fireEvent.click(button);
  expect(posts.openCreateModal).not.toHaveBeenCalled();

  auth.mockReturnValue({ isInitialized: true, user: { id: 'viewer', firstName: 'Ana' } });
  rerender(entry());
  expect(screen.getByRole('button', { name: /pensando, Ana/ })).toBe(button);
  fireEvent.click(button);
  expect(posts.openCreateModal).toHaveBeenCalledOnce();

  auth.mockReturnValue({ isInitialized: true, user: null });
  rerender(entry());
  expect(screen.queryByRole('button', { name: /pensando/ })).not.toBeInTheDocument();
});
