import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { net, protocol } from 'electron';

const legacyProtocol = Number(process.versions.electron.split('.')[0]) < 25;

// The renderer is loaded through this scheme instead of file://, because
// Chromium refuses to load type="module" scripts (what Vite emits) from a
// file:// origin — that left the window painting only its background color.
// "standard" + "secure" give it a real origin, so module scripts, fetch and
// CSS all behave like they do in dev under http://localhost.
export const APP_SCHEME = 'app';

// Chromium blocks file:// image loads from an app:// origin (cross-scheme).
// local-file:// is a privileged custom scheme that proxies arbitrary local
// files through the main process, keeping the app:// security context intact.
export const LOCAL_FILE_SCHEME = 'local-file';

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
  {
    scheme: LOCAL_FILE_SCHEME,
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
  if (legacyProtocol) {
    protocol.registerFileProtocol(APP_SCHEME, (request, callback) => {
      const { pathname } = new URL(request.url);
      const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
      const filePath = path.normalize(path.join(RENDERER_ROOT, decodeURIComponent(relative)));
      callback(filePath.startsWith(RENDERER_ROOT + path.sep) ? filePath : { error: -10 });
    });
    return;
  }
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

export function registerLocalFileProtocol(): void {
  if (legacyProtocol) {
    protocol.registerFileProtocol(LOCAL_FILE_SCHEME, (request, callback) => {
      const url = new URL(request.url);
      const host = url.hostname;
      const pathname = decodeURIComponent(url.pathname);
      callback(path.normalize(host ? `${host}:${pathname}` : pathname));
    });
    return;
  }
  protocol.handle(LOCAL_FILE_SCHEME, (request) => {
    const url = new URL(request.url);
    // Reconstruct the absolute path from host+pathname (Windows drive letter
    // ends up as the host component: local-file://C/path → C:/path).
    const host = url.hostname; // e.g. "c" on Windows, "" on Unix
    const pathname = decodeURIComponent(url.pathname);
    const filePath = host ? path.normalize(`${host}:${pathname}`) : path.normalize(pathname);
    return net.fetch(pathToFileURL(filePath).toString());
  });
}
