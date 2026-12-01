import * as Sentry from '@sentry/electron/main';
import { app } from 'electron';

const DSN =
  'https://b7d178800145aa026fe0a505faf9fb14@o4512526487977984.ingest.de.sentry.io/4512526628356176';

/** Local filesystem paths routinely carry the OS username (clipboard file
 * items, stack trace frames); strip it before anything leaves the machine. */
function scrubPaths(value: string): string {
  return value
    .replace(/([A-Za-z]:\\Users\\)[^\\]+/g, '$1<user>')
    .replace(/(\/home\/)[^/]+/g, '$1<user>')
    .replace(/(\/Users\/)[^/]+/g, '$1<user>');
}

function deepScrub<T>(value: T): T {
  if (typeof value === 'string') return scrubPaths(value) as T;
  if (Array.isArray(value)) return value.map(deepScrub) as T;
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, v]) => [key, deepScrub(v)])) as T;
  }
  return value;
}

/**
 * Consent is enforced here rather than by toggling `enabled`, so a setting
 * flipped mid-session takes effect on the very next event without a restart.
 */
export function initSentry(getConsent: () => boolean): void {
  Sentry.init({
    dsn: DSN,
    release: app.getVersion(),
    beforeSend: (event) => (getConsent() ? deepScrub(event) : null),
    beforeBreadcrumb: (breadcrumb) => (getConsent() ? deepScrub(breadcrumb) : null),
  });
}
