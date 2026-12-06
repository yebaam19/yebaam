import { expect, it } from 'vitest';
import type { RegisterDTO } from '../interfaces/auth.interfaces';
import { validateSignupDetails } from './validate-signup-details';

const today = new Date('2026-12-06T00:00:00Z');
const profile: RegisterDTO = {
  firstName: 'Ada', lastName: 'López', email: 'ada@example.invalid', password: '',
  birthDate: '2008-12-06', acceptedTerms: true, termsVersion: 'test', gender: 'OTHER', country: 'CO',
  state: 'CAU', city: 'Popayán', occupation: 'programador',
};
it('accepts a real leap day and the eighteenth birthday', () => {
  expect(validateSignupDetails(profile, today)).toBeNull();
  expect(validateSignupDetails({ ...profile, birthDate: '2000-02-29' }, today)).toBeNull();
});
it.each(['2000-02-31', '2001-02-29', '2030-01-01', '', '2008-12-07', '2020-01-01'])(
  'rejects an invalid or ineligible birthday %s', birthDate => {
    expect(validateSignupDetails({ ...profile, birthDate }, today)).toBeTruthy();
  },
);
it('requires affirmative consent and complete profile data', () => {
  expect(validateSignupDetails({ ...profile, acceptedTerms: false }, today)).toBeTruthy();
  expect(validateSignupDetails({ ...profile, lastName: ' ' }, today)).toBeTruthy();
});

it('preserves apostrophes and rejects markup, control characters and oversized fields', () => {
  expect(validateSignupDetails({ ...profile, lastName: "O’Neill-D'Angelo" }, today)).toBeNull();
  for (const firstName of ['<b>Ada</b>', 'Ada\nCano', 'a'.repeat(161)]) {
    expect(validateSignupDetails({ ...profile, firstName }, today)).toBeTruthy();
  }
  expect(validateSignupDetails({ ...profile, email: 'ada@example.invalid\r\n' }, today)).toBeTruthy();
});
