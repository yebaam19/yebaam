import 'server-only';

import { createHmac } from 'node:crypto';
import { getServiceClient } from '@/utils/supabase/server';
import { getRemoteIp } from './_otp-shared';

export async function allowVerification(purpose: 'signup' | 'password_reset', email: string) {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new Error('Verification limit unavailable');

  const ip = await getRemoteIp();
  const bucket = (kind: 'email' | 'ip', value: string) =>
    createHmac('sha256', secret).update(`verification:${purpose}:${kind}:${value}`).digest('hex');

  // Only the service role can charge these counters before a session exists.
  const { data, error } = await getServiceClient().rpc('consume_verification_limit', {
    p_email_hash: bucket('email', email.trim().toLowerCase()),
    p_ip_hash: ip ? bucket('ip', ip.trim().toLowerCase()) : null,
  });
  if (error || typeof data !== 'boolean') throw new Error('Verification limit unavailable');
  return data;
}
