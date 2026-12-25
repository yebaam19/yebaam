import { afterEach, expect, it, vi } from 'vitest';
import { PHASE_PRODUCTION_SERVER } from 'next/constants';
import { resolveSentryEnvironment } from '@/lib/sentry-environment';

const sentry = vi.hoisted(() => ({ init: vi.fn() }));
vi.mock('@sentry/nextjs/config', () => ({ withSentryConfig: (config: unknown) => config }));
vi.mock('@sentry/nextjs', () => ({
  init: sentry.init,
  serveTunnelIntegration: (options: { path: string }) => ({ name: 'ServeTunnel', ...options }),
  captureRouterTransitionStart: vi.fn(),
}));
vi.mock('next-intl/plugin', () => ({ default: () => (config: unknown) => config }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  sentry.init.mockClear();
});

it.each([
  [undefined, undefined, undefined, 'local'],
  ['', '', undefined, 'local'],
  [undefined, undefined, 'preview', 'preview'],
  [undefined, undefined, 'production', 'production'],
  [undefined, 'qa', 'preview', 'qa'],
  ['staging', 'qa', 'preview', 'staging'],
  ['  ', '  ', ' preview ', 'preview'],
])('resolves deployment labels without using optimization mode', (explicit, app, deployment, expected) => {
  expect(resolveSentryEnvironment(explicit, app, deployment)).toBe(expected);
});

it.each(['', 'preview', 'production'])('embeds one shared label for all SDKs with VERCEL_ENV=%s', async (deployment) => {
  vi.resetModules();
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubEnv('NEXT_PUBLIC_ENV', '');
  vi.stubEnv('NEXT_PUBLIC_SENTRY_ENVIRONMENT', '');
  vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', '');
  vi.stubEnv('VERCEL_ENV', deployment);
  const { default: config } = await import('../../next.config');
  const label = config(PHASE_PRODUCTION_SERVER).env?.NEXT_PUBLIC_SENTRY_ENVIRONMENT;
  expect(label).toBe(deployment || 'local');
  // Next replaces this property at build time in each of the three bundles.
  vi.stubEnv('NEXT_PUBLIC_SENTRY_ENVIRONMENT', String(label));
  await import('@/sentry.server.config');
  await import('@/sentry.edge.config');
  await import('@/instrumentation-client');
  expect(sentry.init).toHaveBeenCalledTimes(3);
  for (const [options] of sentry.init.mock.calls) {
    expect(options.environment).toBe(label);
    expect(options.dataCollection).toMatchObject({
      userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false,
      stackFrameVariables: false, databaseQueryData: false,
      genAI: { inputs: false, outputs: false }, mcp: { inputs: false, outputs: false },
      graphQL: { document: false, variables: false }, queues: false,
    });
  }
  const [[server], , [browser]] = sentry.init.mock.calls;
  expect(browser.tunnel).toEqual({ path: '/monitoring' });
  expect(server.integrations).toContainEqual({ name: 'ServeTunnel', path: browser.tunnel.path });
});

it('drops only the known extension rejection and preserves application errors', async () => {
  vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', '');
  await import('@/instrumentation-client');
  const { beforeSend } = sentry.init.mock.calls[0][0];
  const filename = 'app:///executors/200.js';
  const frames = [1442, 761].map(colno => ({ filename, lineno: 1, colno }));
  const error = {
    type: 'TypeError',
    value: "Cannot read properties of undefined (reading 'M_ID')",
    mechanism: { type: 'auto.browser.global_handlers.onunhandledrejection' },
    stacktrace: { frames },
  };
  const event = { exception: { values: [error] } };
  expect(beforeSend(event)).toBeNull();
  const extensionFrames = frames.map(frame => ({
    ...frame,
    filename: 'chrome-extension://eppiocemhmnlbhjplcgkofciiegomcon/executors/200.js',
  }));
  expect(beforeSend({ exception: { values: [{ ...error, stacktrace: { frames: extensionFrames } }] } })).toBeNull();

  const appFrame = { ...frames[0], filename: 'app:///_next/static/chunks/feed.js' };
  for (const other of [
    {},
    { exception: { values: [error, error] } },
    ...[
      { value: 'Another error' },
      { type: 'Error' },
      { mechanism: undefined },
      { stacktrace: undefined },
      { stacktrace: { frames: [appFrame, frames[1]] } },
      { stacktrace: { frames: [...frames, appFrame] } },
      { stacktrace: { frames: [frames[0], { ...frames[1], colno: 762 }] } },
    ].map(change => ({ exception: { values: [{ ...error, ...change }] } })),
  ]) {
    expect(beforeSend(other)).toBe(other);
  }
});
