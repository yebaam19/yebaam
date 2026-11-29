// In-memory only. A reload discards the hint and the user can enter it again.
type EmailStep = 'verify' | 'reset' | 'login';
const emails = new Map<EmailStep, string>();

export function setAuthEmail(step: EmailStep, email: string) {
  if (email) emails.set(step, email);
  else emails.delete(step);
}

export function getAuthEmail(step: EmailStep) {
  return emails.get(step) ?? '';
}
