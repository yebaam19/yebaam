import { describe, expect, it } from 'vitest';
import { resolveRobots } from 'next/dist/build/webpack/loaders/metadata/resolve-route-data';
import robots from '@/app/robots';

describe('music crawler policy', () => {
  const policy = robots();
  const rules = Array.isArray(policy.rules) ? policy.rules : [policy.rules];
  const general = rules.find((rule) => rule.userAgent === '*')!;
  it('excludes the entire archive for every crawler alongside other private routes', () => {
    expect(rules).toHaveLength(1);
    expect(general.allow).toBe('/');
    for (const path of ['/admin/', '/api/', '/feed/', '/auth/', '/monitoring', '/musica']) {
      expect(general.disallow).toContain(path);
    }
    expect(policy.sitemap).toMatch(/\/sitemap\.xml$/);
  });

  it('serializes the archive exclusion', () => {
    const output = resolveRobots(policy);
    expect(output).toContain('User-Agent: *\nAllow: /\n');
    expect(output).toContain('Disallow: /musica\n');
    expect(output).toContain(`Sitemap: ${policy.sitemap}`);
  });
});
