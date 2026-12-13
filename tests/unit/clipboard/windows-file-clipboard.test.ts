import { spawnSync } from 'node:child_process';
import { writeWindowsFilePaths } from '../../../src/main/clipboard/windows-file-clipboard';

jest.mock('node:child_process', () => ({ spawnSync: jest.fn() }));
const spawn = jest.mocked(spawnSync);

beforeEach(() => {
  jest.clearAllMocks();
  spawn.mockReturnValue({ status: 0 } as ReturnType<typeof spawnSync>);
});

describe('writeWindowsFilePaths', () => {
  it('passes Unicode and shell metacharacters as data in a separate STA process', () => {
    const paths = ['C:\\файлы\\a [1] & $test.txt', "C:\\files\\it's a file.txt"];
    writeWindowsFilePaths(paths);
    const [executable, args, options] = spawn.mock.calls[0];
    expect(executable).toBe('powershell.exe');
    expect(args).toContain('-STA');
    const script = (args as string[]).at(-1)!;
    expect(script).not.toContain('ConvertFrom-Json');
    expect(script).not.toContain('Set-Clipboard');
    for (const path of paths) expect(script).not.toContain(path);
    const encoded = options!.env!.COPYCAT_CLIPBOARD_PATHS!;
    expect(Buffer.from(encoded, 'base64').toString('utf16le').split('\0')).toEqual(paths);
    expect(options).toMatchObject({ windowsHide: true, timeout: 10_000 });
  });

  it('replaces the requested list on successive copies', () => {
    writeWindowsFilePaths(['C:\\first.txt']);
    writeWindowsFilePaths(['C:\\second.txt']);
    const paths = spawn.mock.calls.map((call) =>
      Buffer.from(call[2]!.env!.COPYCAT_CLIPBOARD_PATHS!, 'base64').toString('utf16le'),
    );
    expect(paths).toEqual(['C:\\first.txt', 'C:\\second.txt']);
  });

  it.each([[], [''], ['C:\\bad\0path']])(
    'rejects invalid input %j before launching PowerShell',
    (...paths) => {
      expect(() => writeWindowsFilePaths(paths as string[])).toThrow('empty or invalid');
      expect(spawn).not.toHaveBeenCalled();
    },
  );

  it('propagates failure to launch or a timeout', () => {
    const error = new Error('spawn failed');
    spawn.mockReturnValue({ error, status: null } as ReturnType<typeof spawnSync>);
    expect(() => writeWindowsFilePaths(['C:\\file.txt'])).toThrow(error);
  });

  it.each([1, null])('rejects unsuccessful process status %s', (status) => {
    spawn.mockReturnValue({ status } as ReturnType<typeof spawnSync>);
    expect(() => writeWindowsFilePaths(['C:\\file.txt'])).toThrow('failed to copy');
  });
});
