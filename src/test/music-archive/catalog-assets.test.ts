import { mkdtempSync, cpSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { buildMusicCatalogs } from '../../../scripts/build-music-catalogs';
import { ALL_NAMESPACES, namespacesForPath } from '@/i18n/route-namespaces';
import { LOCALES } from '@/i18n/locales';
import { catalogScope, MUSIC_SHELL_NAMESPACES } from '@/i18n/music-catalog';

it('reconstructs every locale from the shell and the versioned assets', () => {
  const root = mkdtempSync(join(tmpdir(), 'yebaam-catalogs-'));
  try {
    cpSync('messages', join(root, 'messages'), { recursive: true });
    const manifest = buildMusicCatalogs(root);
    expect(buildMusicCatalogs(root)).toEqual(manifest);
    for (const locale of LOCALES) {
      const assets = manifest[locale];
      const read = (file: string) => JSON.parse(readFileSync(join(root, 'public/i18n-assets', file), 'utf8'));
      const shell = read(assets.shell);
      expect(Object.keys(shell).sort()).toEqual([...MUSIC_SHELL_NAMESPACES].sort());
      const music = read(assets.music);
      const blogs = read(assets.blogs);
      const rest = read(assets.additional);
      expect(Object.keys(music)).toEqual(['musica']);
      expect(Object.keys(blogs)).toEqual(['blogs']);
      expect([...MUSIC_SHELL_NAMESPACES, 'musica', 'blogs', ...Object.keys(rest)].sort())
        .toEqual([...ALL_NAMESPACES].sort());
      for (const [name, messages] of Object.entries({ ...shell, ...music, ...blogs, ...rest })) {
        expect(messages).toEqual(JSON.parse(readFileSync(join(root, 'messages', locale, name + '.json'), 'utf8')));
      }
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it('covers the feed with the shared shell and keeps subroutes on their own catalogs', () => {
  expect(catalogScope('/feed')).toBe('shell');
  expect(MUSIC_SHELL_NAMESPACES).toEqual(expect.arrayContaining([...namespacesForPath('/feed'), 'common']));
  expect(catalogScope('/feed/article')).toBe('all');
  expect(catalogScope('/feed/post/123')).toBe('all');
});

it('loads the complete remainder on unverified routes and profile transitions', () => {
  expect(catalogScope('/musica/albumes/disco')).toBe('music');
  expect(catalogScope('/musica/buscar')).toBe('music');
  expect(catalogScope('/musica/blog')).toBe('blogs');
  expect(catalogScope('/musica/blog/example')).toBe('all');
  expect(catalogScope('/someone')).toBe('all');
});
