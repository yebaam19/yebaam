import { getServerClient } from '@/utils/supabase/server';
import { withRetry } from '@/utils/supabase/with-retry';
import { decryptChatContent } from '@/lib/server/chat-crypto';
import { type PeerProfileRow } from '@/features/chat/lib/resolvePeerDisplay';
import type { ConversationRow, MessageRow, ParticipantRow } from './conversations.types';
import { serializeConversationRow } from './serializeConversation';

type Client = Awaited<ReturnType<typeof getServerClient>>;

/** Newest N conversations answered per request — the inbox is not infinite. */
const MAX_CONVERSATIONS_PER_REQUEST = 100;
const PROFILES_PER_REQUEST = 100;

type InboxRow = ConversationRow & {
  messages: MessageRow[];
  participants: ParticipantRow[];
};
type InboxMembership = ParticipantRow & { conversation: InboxRow };

export type ConversationListItem = ReturnType<typeof serializeConversationRow>;

export type LoadConversationListResult =
  | { ok: true; data: ConversationListItem[] }
  | { ok: false; error: string };

export async function loadConversationList(
  client: Client,
  userId: string,
): Promise<LoadConversationListResult> {
  // Start at the viewer's indexed memberships. Starting at conversations runs
  // the membership policy even for unrelated rooms before applying the limit.
  const { data: convs, error: convErr } = await withRetry(() =>
    client
      .from('conversation_participants')
      .select(`conversation_id,user_id,last_read_at,
        conversation:conversations!inner(*,
          removed:conversation_clears(),
          participants:conversation_participants(conversation_id,user_id,last_read_at),
          messages(id,conversation_id,sender_id,content,media,created_at)
        )`)
      .eq('user_id', userId)
      .eq('conversation.removed.hidden', true)
      .is('conversation.removed', null)
      .order('conversation(updated_at)', { ascending: false })
      .limit(MAX_CONVERSATIONS_PER_REQUEST)
      .eq('conversation.messages.is_deleted', false)
      .order('created_at', { referencedTable: 'conversation.messages', ascending: false })
      .limit(1, { referencedTable: 'conversation.messages' })
      .overrideTypes<InboxMembership[], { merge: false }>(),
  );

  if (convErr) {
    return { ok: false, error: convErr.message };
  }

  const conversationRows: InboxRow[] = [];
  const partsByConv = new Map<string, ParticipantRow[]>();
  const mine = new Map<string, ParticipantRow>();
  for (const membership of convs ?? []) {
    const { conversation } = membership;
    conversationRows.push(conversation);
    partsByConv.set(conversation.id, conversation.participants);
    mine.set(conversation.id, membership);
  }

  // PostgREST applies the embedded limit to each parent conversation. This
  // keeps the one-message bound without N separate requests to the database.
  const recentMsgs = conversationRows
    .flatMap((c) => c.messages ?? [])
    // Sidebar/inbox previews ship `lastMessage.content` — decrypt here, inside
    // the participant-authenticated request, so ciphertext never reaches the UI.
    .map((m) => ({ ...m, content: decryptChatContent(m.content, m.conversation_id) }));

  const lastMsgByConv = new Map<string, MessageRow>();
  for (const m of recentMsgs) {
    lastMsgByConv.set(m.conversation_id, m);
  }

  // For DIRECT chats, `conversations.name`/`avatar` are NULL — populate them
  // from the peer's profile so consumers (header dropdown, etc.) can render
  // the row without re-fetching. For auto-named GROUP chats we likewise need
  // the other members' first names to build the per-viewer display name.
  const peerByConv = new Map<string, string>();
  const peerIds = new Set<string>();
  // Group conv id -> ordered list of the *other* members' user ids.
  const groupOthersByConv = new Map<string, string[]>();
  for (const c of conversationRows) {
    if (c.type === 'direct') {
      const peer = (partsByConv.get(c.id) ?? []).find((p) => p.user_id !== userId);
      if (peer) {
        peerByConv.set(c.id, peer.user_id);
        peerIds.add(peer.user_id);
      }
      continue;
    }
    // Group: only fetch member names when we'll need to auto-name it.
    if (!c.name) {
      const others = (partsByConv.get(c.id) ?? [])
        .map((p) => p.user_id)
        .filter((id) => id !== userId);
      groupOthersByConv.set(c.id, others);
      for (const id of others) peerIds.add(id);
    }
  }

  const profileById = new Map<string, PeerProfileRow>();
  // Unnamed groups can put more than a page of UUIDs in one PostgREST URL.
  const peers = [...peerIds];
  for (let start = 0; start < peers.length; start += PROFILES_PER_REQUEST) {
    const { data: profiles } = await withRetry(() =>
      client
        .from('profiles')
        .select('id,username,first_name,last_name,avatar_url')
        .in('id', peers.slice(start, start + PROFILES_PER_REQUEST)),
    );
    for (const p of (profiles ?? []) as PeerProfileRow[]) {
      profileById.set(p.id, p);
    }
  }

  const result = conversationRows.map((c) =>
    serializeConversationRow({
      c,
      partsByConv,
      lastMsgByConv,
      mine,
      peerByConv,
      groupOthersByConv,
      profileById,
    }),
  );

  return { ok: true, data: result };
}
