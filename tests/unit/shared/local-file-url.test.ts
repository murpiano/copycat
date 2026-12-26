import path from 'node:path';
import { localFileUrlToPath, toLocalFileUrl } from '../../../src/shared/local-file-url';

describe('toLocalFileUrl', () => {
  it.each(['wsl.localhost', 'wsl$', 'file-server'])(
    'preserves the UNC server and share for %s',
    (server) => {
      const file = `\\\\${server}\\Ubuntu-24.04\\home\\user\\Проект #1\\100% готово.png`;
      const url = toLocalFileUrl(file);
      expect(url).toMatch(/^local-file:\/\/unc\//);
      expect(localFileUrlToPath(url)).toBe(file);
      expect(path.win32.isAbsolute(localFileUrlToPath(url))).toBe(true);
    },
  );

  it('preserves WSL image references inside hidden project directories', () => {
    const file = String.raw`\\wsl.localhost\Ubuntu-24.04\home\user\project\.assets\Image.png`;
    expect(localFileUrlToPath(toLocalFileUrl(file))).toBe(file);
  });

  it('accepts forward slashes in UNC paths', () => {
    expect(localFileUrlToPath(toLocalFileUrl('//wsl$/Ubuntu/image.png'))).toBe(
      String.raw`\\wsl$\Ubuntu\image.png`,
    );
  });

  it('keeps existing Windows drive URLs compatible', () => {
    const url = toLocalFileUrl(String.raw`C:\Users\user\Image #1.png`);
    expect(url).toBe('local-file://c/Users/user/Image%20%231.png');
    expect(path.win32.normalize(localFileUrlToPath(url))).toBe(
      String.raw`c:\Users\user\Image #1.png`,
    );
  });

  it('keeps POSIX paths distinct from UNC paths and decodes each segment once', () => {
    const file = '/wsl.localhost/Проект/100% ready #1?.png';
    expect(toLocalFileUrl(file)).toMatch(/^local-file:\/\/\/wsl.localhost\//);
    expect(localFileUrlToPath(toLocalFileUrl(file))).toBe(file);
    expect(localFileUrlToPath(toLocalFileUrl('/tmp/literal%20name.png'))).toBe(
      '/tmp/literal%20name.png',
    );
  });
});
