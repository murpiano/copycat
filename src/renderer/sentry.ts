import * as Sentry from '@sentry/electron/renderer';

/**
 * dsn/release/environment have no effect here — renderer events are proxied
 * to the main process, which is where consent and scrubbing are enforced
 * (see src/main/sentry.ts). This call only wires up that proxy.
 */
export function initRendererSentry(): void {
  Sentry.init({});
}

export { captureException } from '@sentry/electron/renderer';
