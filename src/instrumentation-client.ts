import * as Sentry from '@sentry/nextjs';
import { SENTRY_ENVIRONMENT } from '@/config/sentry';

// Extensions can stamp the server-rendered DOM before React hydrates it.
if (process.env.NODE_ENV === 'development') {
  document.querySelectorAll('[bis_skin_checked="1"]').forEach((element) => {
    element.removeAttribute('bis_skin_checked');
  });
}

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  enabled: !!process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: SENTRY_ENVIRONMENT,
  tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
  // Read when the replay integration attaches (lazy-loaded below).
  // Kept very low: a session replay runs a continuous rrweb MutationObserver +
  // serialization + upload on the user's device, and many users are on low-end Android.
  // Errors still always get a replay via replaysOnErrorSampleRate below.
  replaysSessionSampleRate: 0.01,
  replaysOnErrorSampleRate: 1.0,
  // YEBAAM-3G: Next.js can normalize the extension origin to app:///.
  beforeSend(event) {
    const errors = event.exception?.values;
    if (errors?.length !== 1) return event;
    const [error] = errors;
    const frames = error.stacktrace?.frames;
    if (
      error.type !== 'TypeError' ||
      error.value !== "Cannot read properties of undefined (reading 'M_ID')" ||
      error.mechanism?.type !== 'auto.browser.global_handlers.onunhandledrejection' ||
      frames?.length !== 2
    ) return event;

    const [caller, origin] = frames;
    const extension = origin.filename === 'app:///executors/200.js' ||
      origin.filename === 'chrome-extension://eppiocemhmnlbhjplcgkofciiegomcon/executors/200.js';
    if (extension && caller.filename === origin.filename &&
        caller.lineno === 1 && caller.colno === 1442 && origin.lineno === 1 && origin.colno === 761) {
      return null;
    }
    return event;
  },
  sendDefaultPii: false,
  enableLogs: true,
});

// Lazy-load Session Replay so it stays out of the initial client bundle.
if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
  Sentry.lazyLoadIntegration('replayIntegration')
    .then((replay) => {
      Sentry.addIntegration(replay({ maskAllText: true, blockAllMedia: true }));
    })
    .catch(() => {});
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
