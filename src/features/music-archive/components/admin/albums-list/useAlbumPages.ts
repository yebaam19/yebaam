'use client';

import { useRef, useState } from 'react';
import { useDebouncedCallback } from '@/lib/hooks/useScheduledCallback';
import { listAdminAlbums } from '../../../actions/albums.actions';
import type { AdminAlbumPage } from '../../../types/music.types';

export function useAlbumPages(initial: AdminAlbumPage | null) {
  const [rows, setRows] = useState(initial?.rows ?? []);
  const [pages, setPages] = useState(initial?.pages ?? 1);
  const [total, setTotal] = useState(initial?.total ?? 0);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  const [pending, setPending] = useState(false);
  const [failedPage, setFailedPage] = useState<number | null>(initial === null ? 1 : null);
  const request = useRef(0);

  async function fetchPage(value: string, target: number, id: number) {
    try {
      const result = await listAdminAlbums(value, target);
      if (id !== request.current) return;
      if (!result.ok) {
        setFailedPage(target);
        return;
      }
      setRows(result.data.rows);
      setPages(result.data.pages);
      setTotal(result.data.total);
      setPage(target);
    } catch {
      if (id === request.current) setFailedPage(target);
    } finally {
      if (id === request.current) setPending(false);
    }
  }

  const schedule = useDebouncedCallback(fetchPage, 250);
  function search(value: string) {
    setQuery(value);
    setPending(true);
    setFailedPage(null);
    schedule(value, 1, ++request.current);
  }

  function load(target: number) {
    schedule.cancel();
    setPending(true);
    setFailedPage(null);
    void fetchPage(query, target, ++request.current);
  }

  return { rows, setRows, page, pages, total, query, pending, failedPage, search, load };
}
