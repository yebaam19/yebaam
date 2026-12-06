import 'server-only';
import { createHash } from 'node:crypto';
import { LEGAL_DOCS } from './legal-docs.generated';

export const signupTermsVersion = createHash('sha256').update(LEGAL_DOCS.terminos.html).digest('hex');
