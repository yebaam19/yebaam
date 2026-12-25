import type { ExhaustiveDataCollection } from '@sentry/nextjs';

export const SENTRY_TUNNEL = { path: '/monitoring' };

// Sentry 11 enables omitted categories. Require a decision for any new one.
export const SENTRY_OPTIONS = {
  environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT || 'local',
  tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
    urlQueryParams: false,
    graphQL: { document: false, variables: false },
    genAI: { inputs: false, outputs: false },
    mcp: { inputs: false, outputs: false },
    databaseQueryData: false,
    queues: false,
    stackFrameVariables: false,
    frameContextLines: 5,
  } satisfies ExhaustiveDataCollection,
};
