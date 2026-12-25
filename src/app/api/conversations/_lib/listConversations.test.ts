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
    overrideTypes: vi.fn(() => builder),
    then: (resolve: (value: T) => unknown) => Promise.resolve(result).then(resolve),
  };
  return builder;
}

describe('loadConversationList', () => {
  it('uses one bounded embedded message read and preserves empty conversations', async () => {
    const member = (id: string) => ({ conversation_id: id, user_id: 'viewer', last_read_at: null });
    const conversations = query({
      data: [{
        ...member('conv-1'),
        conversation: {
          participants: [member('conv-1')],
          id: 'conv-1', type: 'group', name: 'Club chat', avatar: null,
          created_by: 'viewer', club_id: 'club-1', metadata: null,
          created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-02T00:00:00Z',
          messages: [{
            id: 'msg-1', conversation_id: 'conv-1', sender_id: 'viewer',
            content: 'Hello', media: null, created_at: '2026-01-02T00:00:00Z',
            updated_at: '2026-01-02T01:00:00Z',
          }],
        },
      }, {
        ...member('conv-2'),
        conversation: {
          participants: [member('conv-2')],
          id: 'conv-2', type: 'group', name: 'Empty chat', avatar: null,
          created_by: 'viewer', club_id: 'club-1', metadata: null,
          created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
          messages: [],
        },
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
    expect(result.data[0].lastMessage).toMatchObject({
      content: 'Hello', updatedAt: '2026-01-02T01:00:00Z',
    });
    expect(result.data[1].lastMessage).toBeNull();
    expect(from.mock.calls).toEqual([['conversation_participants']]);
    expect(conversations.select).toHaveBeenCalledWith(expect.stringContaining('conversation:conversations!inner'));
    expect(conversations.eq).toHaveBeenCalledWith('user_id', 'viewer');
    expect(conversations.eq).toHaveBeenCalledWith('conversation.removed.hidden', true);
    expect(conversations.is).toHaveBeenCalledWith('conversation.removed', null);
    expect(conversations.order).toHaveBeenCalledWith('conversation(updated_at)', { ascending: false });
    expect(conversations.limit).toHaveBeenCalledWith(100);
    expect(conversations.select).toHaveBeenCalledWith(expect.stringContaining('messages('));
    expect(conversations.eq).toHaveBeenCalledWith('conversation.messages.is_deleted', false);
    expect(conversations.limit).toHaveBeenCalledWith(1, { referencedTable: 'conversation.messages' });
  });
});

it('keeps the peer and the viewer read marker in the same direct conversation', async () => {
  const viewer = { user_id: 'viewer', conversation_id: 'room', last_read_at: '2026-01-01T00:00:00Z' };
  const peer = { user_id: 'peer', conversation_id: 'room', last_read_at: null };
  const conversations = query({
    data: [{
      ...viewer, conversation: { id: 'room', type: 'direct', participants: [peer, viewer], messages: [] },
    }],
    error: null,
  });
  const profiles = query({ data: [{ id: 'peer', first_name: 'Ada' }], error: null });
  const from = vi.fn().mockReturnValueOnce(conversations).mockReturnValueOnce(profiles);
  const result = await loadConversationList(
    { from } as unknown as Parameters<typeof loadConversationList>[0],
    'viewer',
  );

  expect(from.mock.calls).toEqual([['conversation_participants'], ['profiles']]);
  expect(profiles.in).toHaveBeenCalledWith('id', ['peer']);
  expect(result).toMatchObject({
    ok: true, data: [{ name: 'Ada', lastReadAt: viewer.last_read_at, participantIds: ['peer', 'viewer'] }],
  });
});

it('bounds profile filters for unnamed groups while preserving the list and display name', async () => {
  const ids = Array.from({ length: 108 }, (_, i) => 'peer-' + i);
  const participants = ['viewer', ...ids].map(user_id => ({ user_id, conversation_id: 'group' }));
  const memberships = query({
    data: [{ ...participants[0], conversation: { id: 'group', type: 'group', participants, messages: [] } }],
    error: null,
  });
  const profiles = (batch: string[]) => query({ data: batch.map(id => ({ id, first_name: id })), error: null });
  const first = profiles(ids.slice(0, 100));
  const rest = profiles(ids.slice(100));
  const from = vi.fn().mockReturnValueOnce(memberships).mockReturnValueOnce(first).mockReturnValueOnce(rest);
  const result = await loadConversationList({ from } as unknown as Parameters<typeof loadConversationList>[0], 'viewer');
  expect(first.in).toHaveBeenCalledWith('id', ids.slice(0, 100));
  expect(rest.in).toHaveBeenCalledWith('id', ids.slice(100));
  expect(result).toMatchObject({
    ok: true, data: [{ name: 'peer-0, peer-1 y 106 más', participantIds: ['viewer', ...ids] }],
  });
});
