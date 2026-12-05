import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import Country from 'country-state-city/lib/cjs/country';
import State from 'country-state-city/lib/cjs/state';
import City from 'country-state-city/lib/cjs/city';
import { buildSignupLocations } from '../../../scripts/build-signup-locations';

it('preserves every selectable state and city, including countries without subdivisions', () => {
  const root = mkdtempSync(join(tmpdir(), 'signup-locations-'));
  try {
    const version = buildSignupLocations(root);
    const cities = new Map<string, string[]>();
    for (const city of City.getAllCities()) {
      const key = city.countryCode + '/' + city.stateCode;
      const rows = cities.get(key) ?? [];
      rows.push(city.name);
      cities.set(key, rows);
    }
    for (const { isoCode: country } of Country.getAllCountries()) {
      const file = join(root, 'public/signup-locations', version, country + '.json');
      const catalog = JSON.parse(readFileSync(file, 'utf8'));
      const states = State.getStatesOfCountry(country);
      expect(catalog.states.map((s: { name: string; isoCode: string }) => [s.isoCode, s.name]).sort())
        .toEqual(states.map(s => [s.isoCode, s.name]).sort());
      for (const state of states) {
        expect(catalog.cities[state.isoCode] ?? []).toEqual(cities.get(country + '/' + state.isoCode) ?? []);
      }
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
