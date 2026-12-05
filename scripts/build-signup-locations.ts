import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
// Keep the worldwide source files out of the runtime and the TypeScript program.
function readDataset<T>(name: string): T[] {
  const path = require.resolve(`country-state-city/lib/assets/${name}.json`);
  return JSON.parse(readFileSync(path, 'utf8'));
}

export function buildSignupLocations(root: string) {
  const countries = readDataset<{ isoCode: string }>('country');
  const states = readDataset<{ name: string; countryCode: string; isoCode: string }>('state');
  const cities = readDataset<string[]>('city');
  const catalogs = new Map(countries.map(country => [country.isoCode, {
    states: [] as { name: string; isoCode: string }[],
    cities: {} as Record<string, string[]>,
  }]));
  for (const { countryCode, isoCode, name } of states) {
    catalogs.get(countryCode)?.states.push({ isoCode, name });
  }
  for (const [name, country, state] of cities) {
    const catalog = catalogs.get(country);
    if (catalog) (catalog.cities[state] ??= []).push(name);
  }
  const files = Array.from(catalogs, ([code, catalog]) => [code, JSON.stringify(catalog)] as const);
  const digest = createHash('sha256');
  for (const [code, body] of files) digest.update(code).update(body);
  const version = digest.digest('hex').slice(0, 20);
  const directory = join(root, 'public/signup-locations', version);
  mkdirSync(directory, { recursive: true });
  for (const [code, body] of files) writeFileSync(join(directory, code + '.json'), body);
  return version;
}
