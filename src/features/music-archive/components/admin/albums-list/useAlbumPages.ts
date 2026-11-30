'use client';

import { useRef, useState } from 'react';
import { useDebouncedCallback } from '@/lib/hooks/useScheduledCallback';
import { listAdminAlbums } from '../../../actions/albums.actions';
import type { AdminAlbumPage } from '../../../types/music.types';

export function useAlbumPages(initial: AdminAlbumPage) {
  const [rows, setRows] = useState(initial.rows);
  const [pages, setPages] = useState(initial.pages);
  const [total, setTotal] = useState(initial.total);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const request = useRef(0);

  async function fetchPage(value: string, target: number, id: number) {
    try {
      const result = await listAdminAlbums(value, target);
      if (id !== request.current) return;
      if (!result.ok) throw new Error(result.error);
      setRows(result.data.rows);
      setPages(result.data.pages);
      setTotal(result.data.total);
      setPage(target);
    } catch (cause) {
      if (id === request.current) setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      if (id === request.current) setPending(false);
    }
  }

  const schedule = useDebouncedCallback(fetchPage, 250);
  function search(value: string) {
    setQuery(value);
    setPending(true);
    setError(null);
    schedule(value, 1, ++request.current);
  }

  function load(target: number) {
    schedule.cancel();
    setPending(true);
    setError(null);
    void fetchPage(query, target, ++request.current);
  }

  return { rows, setRows, page, pages, total, query, pending, error, search, load };
}
