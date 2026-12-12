import type { mapPost } from './posts';

type Candidate = Pick<ReturnType<typeof mapPost>, 'author' | 'createdAt' | 'currentUserReaction' | 'commentsCount' | 'reactionsCount'>;

// Rank only the authorized page. Nothing crosses a cursor or changes who can see a post.
export function rankSuggestions<T extends Candidate>(posts: T[], now = Date.now()): T[] {
  const familiar = new Set(posts.filter(post => post.currentUserReaction).map(post => post.author.id));
  const scored = posts.map(post => {
    const hours = Math.max(0, now - Date.parse(post.createdAt)) / 3_600_000;
    const reactions = Object.values(post.reactionsCount).reduce((sum, count) => sum + count, 0);
    const engagement = Math.min(3, Math.log1p(reactions + post.commentsCount * 2));
    const affinity = familiar.has(post.author.id) ? 1 : 0;
    return { post, score: (1 + engagement + affinity) / (1 + hours / 24) };
  });
  scored.sort((a, b) => b.score - a.score);

  const seen = new Set<string>();
  const first: T[] = [];
  const repeated: T[] = [];
  for (const { post } of scored) {
    (seen.has(post.author.id) ? repeated : first).push(post);
    seen.add(post.author.id);
  }
  return first.concat(repeated);
}
