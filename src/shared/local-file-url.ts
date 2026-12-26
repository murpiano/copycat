/** Encode local paths without losing the server/share in Windows UNC paths. */
export function toLocalFileUrl(filePath: string): string {
  const normalized = filePath.replaceAll('\\', '/');
  const unc = normalized.startsWith('//');
  const windowsDrive = normalized.match(/^[A-Za-z]:/);
  const pathPart = (windowsDrive ? normalized.slice(2) : normalized).replace(/^\/+/, '');
  const encodedPath = pathPart
    .split('/')
    .filter(Boolean)
    .map((part) => encodeURIComponent(part))
    .join('/');
  // Keep the existing drive/POSIX URLs. A separate authority distinguishes
  // UNC shares from POSIX paths whose first directory looks like a server.
  const host = unc ? 'unc' : windowsDrive ? normalized.slice(0, 1).toLowerCase() : '';
  return `local-file://${host}/${encodedPath}`;
}

/** Shared by the modern and legacy main-process protocol handlers. */
export function localFileUrlToPath(value: string): string {
  const url = new URL(value);
  const pathname = decodeURIComponent(url.pathname);
  if (url.hostname === 'unc') {
    return `\\\\${pathname.replace(/^\/+/, '').replaceAll('/', '\\')}`;
  }
  return url.hostname ? `${url.hostname}:${pathname}` : pathname;
}
