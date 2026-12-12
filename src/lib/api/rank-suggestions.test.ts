import { expect, it } from 'vitest';
import { rankSuggestions } from './rank-suggestions';
import { mapPost, type PostRow } from './posts';

const now = Date.parse('2026-12-12T12:00:00Z');
function post(id: string, author: string, hours: number, likes = 0, reacted = false) {
  return mapPost({
    id, author_id: author, created_at: new Date(now - hours * 3600000).toISOString(),
    reactions_count: { like: likes }, media_files: [],
  } as PostRow, new Map(), reacted ? 'like' : null);
}

it('balances recency, bounded engagement and familiar authors inside the original candidate set', () => {
  const items = [post('1', 'a', 0), post('2', 'b', 1, 10), post('3', 'b', 2, 4),
    post('4', 'c', 0, 1, true), post('5', 'd', 720, 9000)];
  expect(rankSuggestions(items, now).map(item => item.id)).toEqual(['2', '4', '1', '5', '3']);
  expect(items.map(item => item.id)).toEqual(['1', '2', '3', '4', '5']);
});

it('retains stable source order for ties and supports an empty page', () => {
  const items = [post('a', '1', 0), post('b', '2', 0)];
  expect(rankSuggestions(items, now)).toEqual(items);
  expect(rankSuggestions([])).toEqual([]);
});
