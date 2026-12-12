import { describe, expect, it } from 'vitest';
import { resolveRobots } from 'next/dist/build/webpack/loaders/metadata/resolve-route-data';
import robots from '@/app/robots';

describe('music crawler policy', () => {
  const policy = robots();
  const rules = Array.isArray(policy.rules) ? policy.rules : [policy.rules];
  const general = rules.find((rule) => rule.userAgent === '*')!;
  const training = rules.find((rule) => rule.userAgent === 'ClaudeBot')!;
  const generalDisallow = general.disallow as string[];

  it('keeps the full archive exclusion for ClaudeBot', () => {
    expect(training.disallow).toEqual([
      ...generalDisallow, '/musica$', '/musica/',
    ]);
    expect(training.allow).toBe('/');
    expect(training.disallow).not.toContain('/');
  });

  it.each(['GPTBot', 'meta-externalagent', 'SERankingBacklinksBot'])(
    'excludes the landing page for %s but keeps album pages accessible',
    (agent) => {
      const rule = rules.find((r) => Array.isArray(r.userAgent) && r.userAgent.includes(agent));
      expect(rule?.disallow).toEqual([...generalDisallow, '/musica$']);
    },
  );

  it.each(['Googlebot', 'Bingbot', 'OAI-SearchBot', 'Claude-SearchBot', 'Claude-User'])(
    'leaves %s able to crawl the music root and album pages',
    (agent) => {
      expect(rules.some((rule) => rule.userAgent === agent)).toBe(false);
      expect(general.allow).toBe('/');
      expect(general.disallow).not.toContain('/');
      expect(generalDisallow.filter((path) => path.startsWith('/musica'))).toEqual(['/musica?']);
    },
  );

  it('retains private exclusions in the specific group instead of overriding them', () => {
    for (const path of ['/admin/', '/api/', '/feed/', '/auth/', '/monitoring']) {
      expect(general.disallow).toContain(path);
      expect(training.disallow).toContain(path);
    }
    expect(policy.sitemap).toMatch(/\/sitemap\.xml$/);
  });

  it('serializes separate groups into the actual Next.js robots format', () => {
    const output = resolveRobots(policy);
    expect(output).toContain('User-Agent: *\nAllow: /\n');
    expect(output).toContain('User-Agent: GPTBot\nUser-Agent: meta-externalagent\nUser-Agent: SERankingBacklinksBot\nAllow: /\n');
    expect(output).toContain('User-Agent: ClaudeBot\nAllow: /\n');
    expect(output).toContain('Disallow: /musica?\nDisallow: /musica$\nDisallow: /musica/\n');
    expect(output).toContain(`Sitemap: ${policy.sitemap}`);
  });
});
