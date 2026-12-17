import { describe, expect, it, vi } from 'vitest';
import type { NextRequest } from 'next/server';
import { GET } from './route';
import { getServerClient } from '@/utils/supabase/server';
vi.mock('@/utils/supabase/server', () => ({ getServerClient: vi.fn() }));

describe('blog music metadata', () => {
  it('rejects guests before reading the blog', async () => {
    const from = vi.fn();
    const auth = { getUser: async () => ({ data: { user: null } }) };
    vi.mocked(getServerClient).mockResolvedValue({ from, auth } as never);
    const response = await GET({} as NextRequest, { params: Promise.resolve({ idOrSlug: 'blog' }) });
    expect(response.status).toBe(401);
    expect(from).not.toHaveBeenCalled();
  });

  it('rejects a signed-in account without archive access', async () => {
    const from = vi.fn();
    const auth = { getUser: async () => ({ data: { user: { id: 'other' } } }) };
    const rpc = async () => ({ data: false });
    vi.mocked(getServerClient).mockResolvedValue({ from, auth, rpc } as never);
    const response = await GET({} as NextRequest, { params: Promise.resolve({ idOrSlug: 'blog' }) });
    expect(response.status).toBe(403);
    expect(from).not.toHaveBeenCalled();
  });

  it('contains availability instead of cached bearer URLs or object keys', async () => {
    const results = [
      { id: 'blog', music_artist_id: 'artist' },
      { id: 'artist', name: 'Artist', slug: 'artist' },
      [{ id: 'album', title: 'Album', slug: 'album', year: 2000, cover_cf_image_id: null }],
      [{ id: 'track', album_id: 'album', title: 'Song', r2_key: 'private/music.mp3' },
        { id: 'empty', album_id: 'album', title: 'Empty', r2_key: null }],
    ];
    const from = vi.fn(() => {
      const result = Promise.resolve({ data: results.shift() });
      const query = { select: () => query, eq: () => query, in: () => query,
        order: () => result, maybeSingle: () => result };
      return query;
    });
    const auth = { getUser: async () => ({ data: { user: { id: 'viewer' } } }) };
    const rpc = async () => ({ data: true });
    vi.mocked(getServerClient).mockResolvedValue({ from, auth, rpc } as never);
    const response = await GET({} as NextRequest, { params: Promise.resolve({ idOrSlug: 'blog' }) });
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    const data = await response.json();
    expect(data.albums[0].tracks.map((track: { hasAudio: boolean }) => track.hasAudio)).toEqual([true, false]);
    expect(JSON.stringify(data)).not.toMatch(/audioUrl|r2_key|private\/music|X-Amz/);
  });
});
