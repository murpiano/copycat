import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { net, protocol } from 'electron';

// The renderer is loaded through this scheme instead of file://, because
// Chromium refuses to load type="module" scripts (what Vite emits) from a
// file:// origin — that left the window painting only its background color.
// "standard" + "secure" give it a real origin, so module scripts, fetch and
// CSS all behave like they do in dev under http://localhost.
export const APP_SCHEME = 'app';

protocol.registerSchemesAsPrivileged([
  {
    scheme: APP_SCHEME,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
    },
  },
]);

const RENDERER_ROOT = path.join(__dirname, '../renderer');

export function registerAppProtocol(): void {
  protocol.handle(APP_SCHEME, (request) => {
    const { pathname } = new URL(request.url);
    const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const filePath = path.normalize(path.join(RENDERER_ROOT, relative));
    if (!filePath.startsWith(RENDERER_ROOT)) {
      return new Response('Forbidden', { status: 403 });
    }
    return net.fetch(pathToFileURL(filePath).toString());
  });
}
