import type { getServerClient } from '@/utils/supabase/server';

type Reader = Pick<Awaited<ReturnType<typeof getServerClient>>, 'from'>;

// The first read and the post-subscription check must cover the same visible rooms.
export function inboxPage(client: Reader, userId: string, fields: string) {
  const projection: string = `conversation_id,last_read_at,conversation:conversations!inner(
    removed:conversation_clears(),${fields}
  )`;
  return client
    .from('conversation_participants')
    .select(projection)
    .eq('user_id', userId)
    .eq('conversation.removed.hidden', true)
    .is('conversation.removed', null)
    .order('conversation(updated_at)', { ascending: false })
    .limit(100)
    .eq('conversation.messages.is_deleted', false)
    .order('created_at', { referencedTable: 'conversation.messages', ascending: false })
    .limit(1, { referencedTable: 'conversation.messages' });
}
