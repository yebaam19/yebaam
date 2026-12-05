import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { MUSIC_SHELL_NAMESPACES, type MusicCatalogAssets } from '../src/i18n/music-catalog';
import { LOCALES } from '../src/i18n/locales';

export function buildMusicCatalogs(root: string) {
  const result: Record<string, MusicCatalogAssets> = {};
  const shell = new Set<string>(MUSIC_SHELL_NAMESPACES);
  for (const locale of LOCALES) {
    const source = join(root, 'messages', locale);
    const directory = join(root, 'public/i18n-assets', locale);
    mkdirSync(directory, { recursive: true });
    const groups: Record<keyof MusicCatalogAssets, Record<string, unknown>> = { shell: {}, music: {}, blogs: {}, additional: {} };
    for (const file of readdirSync(source).filter(f => f.endsWith('.json')).sort()) {
      const namespace = file.slice(0, -5);
      const group = shell.has(namespace) ? groups.shell
        : namespace === 'musica' ? groups.music : namespace === 'blogs' ? groups.blogs : groups.additional;
      group[namespace] = JSON.parse(readFileSync(join(source, file), 'utf8'));
    }
    function write(group: keyof MusicCatalogAssets) {
      const body = JSON.stringify(groups[group]);
      const hash = createHash('sha256').update(body).digest('hex').slice(0, 20);
      const filename = `${group}.${hash}.json`;
      writeFileSync(join(directory, filename), body);
      return `${locale}/${filename}`;
    }
    result[locale] = { shell: write('shell'), music: write('music'), blogs: write('blogs'), additional: write('additional') };
  }
  writeFileSync(join(root, 'public/i18n-assets/_headers'), [
    '/*',
    '  Access-Control-Allow-Origin: *',
    '  Timing-Allow-Origin: *',
    '  Cache-Control: public, max-age=31536000, immutable',
    '',
  ].join('\n'));
  return result;
}
