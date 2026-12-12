import { useEffect, useState } from 'react'
import type { MediaMode } from './MediaGallery'
import { createClient } from '@/utils/supabase/client'
import { subscribeToTable, unsubscribe } from '@/utils/supabase/realtime'
import { resolveMessageSenderAvatars } from '../lib/avatar'
import type {
  PublicMessageRow,
  PublicMessageWithSender,
} from '../types'

const SELECT_COLS =
  'id, content, sender_id, sender_kind, sender_nickname, sender_avatar_url, created_at, is_deleted, topic_id, media_url, media_type, parent_message_id, reply_count, reaction_count, is_trending, trending_at, sender:sender_id(username, display_name, avatar_url, avatar_cloudflare_id)'

function matchesMode(mode: MediaMode, row: PublicMessageRow): boolean {
  if (row.is_deleted) return false
  if (mode === 'photos') return row.media_type === 'image' || row.media_type === 'gif'
  if (mode === 'videos') return row.media_type === 'video'
  return !!row.is_trending
}

const DAY = 24 * 60 * 60 * 1000
const LIMIT = 120

async function loadRows(roomId: string, mode: MediaMode, signal: AbortSignal) {
  const cutoff = new Date(Date.now() - DAY).toISOString()
  const client = createClient()
  let q = client
    .from('public_chat_messages')
    .select(SELECT_COLS)
    .eq('topic_id', roomId)
    .eq('is_deleted', false)
    .gte('created_at', cutoff)
    .order('created_at', { ascending: false })
    .limit(LIMIT)

  if (mode === 'photos') q = q.in('media_type', ['image', 'gif'])
  else if (mode === 'videos') q = q.eq('media_type', 'video')
  else q = q.eq('is_trending', true)

  const { data, error: err } = await q.abortSignal(signal)
  if (err) throw err
  return resolveMessageSenderAvatars((data as unknown as PublicMessageWithSender[] | null) ?? [])
}

export function useGalleryRows(roomId: string, mode: MediaMode) {
  const [rows, setRows] = useState<PublicMessageWithSender[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    const changed = new Set<string>()
    let fetching = true

    void loadRows(roomId, mode, controller.signal).then(initial => {
      if (controller.signal.aborted) return
      const remaining = initial.filter(row => !changed.has(row.id))
      setRows(current => [...current, ...remaining].slice(0, LIMIT))
    }).catch(cause => {
      if (!controller.signal.aborted) setError(cause?.message || 'No se pudo cargar.')
    }).finally(() => {
      fetching = false
      changed.clear()
      if (!controller.signal.aborted) setLoading(false)
    })

    const channel = subscribeToTable<PublicMessageRow>({
      channel: `chat-publico:media:${roomId}:${mode}`,
      table: 'public_chat_messages',
      filter: `topic_id=eq.${roomId}`,
      events: ['INSERT', 'UPDATE', 'DELETE'],
      onChange: (payload) => {
        if (controller.signal.aborted) return
        if (payload.eventType === 'DELETE') {
          const old = payload.old as PublicMessageRow
          if (!old?.id) return
          if (fetching) changed.add(old.id)
          setRows((prev) => prev.filter((r) => r.id !== old.id))
          return
        }
        const row = payload.new as PublicMessageRow
        if (!row?.id) return
        if (fetching) changed.add(row.id)
        if (!matchesMode(mode, row) || Date.parse(row.created_at) < Date.now() - DAY) {
          setRows((prev) => prev.filter((r) => r.id !== row.id))
          return
        }
        setRows((prev) => {
          const idx = prev.findIndex((r) => r.id === row.id)
          const enriched: PublicMessageWithSender = {
            ...row,
            sender: prev[idx]?.sender ?? null,
          }
          if (idx === -1) return [enriched, ...prev].slice(0, LIMIT)
          const next = prev.slice()
          next[idx] = { ...next[idx], ...row }
          return next
        })
      },
    })
    return () => {
      controller.abort()
      unsubscribe(channel)
    }
  }, [roomId, mode])

  return { rows, loading, error }
}
