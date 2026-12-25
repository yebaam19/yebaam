import * as Sentry from '@sentry/nextjs';
import { SENTRY_OPTIONS, SENTRY_TUNNEL } from '@/config/sentry';

const dsn = process.env.SENTRY_DSN ?? process.env.NEXT_PUBLIC_SENTRY_DSN;

Sentry.init({
  dsn,
  enabled: !!dsn,
  ...SENTRY_OPTIONS,
  integrations: [Sentry.serveTunnelIntegration(SENTRY_TUNNEL)],
});
