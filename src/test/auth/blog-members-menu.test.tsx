import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { BlogSideMenu } from '@/features/blogs/components/detail/BlogSideMenu'

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))

it('keeps the follower roster exclusive to the owner regardless of popularity', () => {
  const onSelect = vi.fn()
  const { rerender } = render(<BlogSideMenu followersCount={100000} isOwner={false} onSelect={onSelect} />)
  expect(screen.queryByRole('button', { name: 'members' })).toBeNull()
  expect(screen.getByRole('button', { name: 'events' })).toBeEnabled()

  rerender(<BlogSideMenu followersCount={0} isOwner onSelect={onSelect} />)
  screen.getByRole('button', { name: 'members' }).click()
  expect(onSelect).toHaveBeenCalledWith('members')
})
