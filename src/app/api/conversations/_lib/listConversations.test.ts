import { describe, expect, it, vi } from 'vitest';
import { loadConversationList } from './listConversations';

function query<T>(result: T) {
  const builder = {
    select: vi.fn(() => builder),
    eq: vi.fn(() => builder),
    is: vi.fn(() => builder),
    in: vi.fn(() => builder),
    order: vi.fn(() => builder),
    limit: vi.fn(() => builder),
    then: (resolve: (value: T) => unknown) => Promise.resolve(result).then(resolve),
  };
  return builder;
}

describe('loadConversationList', () => {
  it('uses one bounded embedded message read and preserves empty conversations', async () => {
    const member = (id: string) => ({ conversation_id: id, user_id: 'viewer', last_read_at: null });
    const conversations = query({
      data: [{
        membership: [member('conv-1')], participants: [member('conv-1')],
        id: 'conv-1', type: 'group', name: 'Club chat', avatar: null,
        created_by: 'viewer', club_id: 'club-1', metadata: null,
        created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-02T00:00:00Z',
        messages: [{
          id: 'msg-1', conversation_id: 'conv-1', sender_id: 'viewer',
          content: 'Hello', media: null, created_at: '2026-01-02T00:00:00Z',
        }],
      }, {
        membership: [member('conv-2')], participants: [member('conv-2')],
        id: 'conv-2', type: 'group', name: 'Empty chat', avatar: null,
        created_by: 'viewer', club_id: 'club-1', metadata: null,
        created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
        messages: [],
      }],
      error: null,
    });
    const from = vi.fn().mockReturnValueOnce(conversations);

    const result = await loadConversationList(
      { from } as unknown as Parameters<typeof loadConversationList>[0],
      'viewer',
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data[0].lastMessage?.content).toBe('Hello');
    expect(result.data[1].lastMessage).toBeNull();
    expect(from.mock.calls).toEqual([['conversations']]);
    expect(conversations.select).toHaveBeenCalledWith(expect.stringContaining('conversation_participants!inner'));
    expect(conversations.eq).toHaveBeenCalledWith('membership.user_id', 'viewer');
    expect(conversations.eq).toHaveBeenCalledWith('removed.hidden', true);
    expect(conversations.is).toHaveBeenCalledWith('removed', null);
    expect(conversations.limit).toHaveBeenCalledWith(100);
    expect(conversations.select).toHaveBeenCalledWith(expect.stringContaining('messages('));
    expect(conversations.limit).toHaveBeenCalledWith(1, { referencedTable: 'messages' });
  });
});

it('keeps the peer and the viewer read marker in the same direct conversation', async () => {
  const viewer = { user_id: 'viewer', conversation_id: 'room', last_read_at: '2026-01-01T00:00:00Z' };
  const peer = { user_id: 'peer', conversation_id: 'room', last_read_at: null };
  const conversations = query({
    data: [{
      id: 'room', type: 'direct', membership: [viewer], participants: [peer, viewer], messages: [],
    }],
    error: null,
  });
  const profiles = query({ data: [{ id: 'peer', first_name: 'Ada' }], error: null });
  const from = vi.fn().mockReturnValueOnce(conversations).mockReturnValueOnce(profiles);
  const result = await loadConversationList(
    { from } as unknown as Parameters<typeof loadConversationList>[0],
    'viewer',
  );

  expect(from.mock.calls).toEqual([['conversations'], ['profiles']]);
  expect(profiles.in).toHaveBeenCalledWith('id', ['peer']);
  expect(result).toMatchObject({
    ok: true, data: [{ name: 'Ada', lastReadAt: viewer.last_read_at, participantIds: ['peer', 'viewer'] }],
  });
});
