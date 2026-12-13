import { clipboard } from 'electron';
import { ElectronClipboardReader } from '../../../src/main/clipboard/electron-reader';

jest.mock('electron', () => ({
  clipboard: {
    read: jest.fn(),
    has: jest.fn(),
    readBuffer: jest.fn(),
    readImage: jest.fn(),
    availableFormats: jest.fn(),
    readText: jest.fn(),
  },
  nativeImage: { createFromBuffer: (buffer: Buffer) => ({ toPNG: () => buffer }) },
}));

const originalVersion = process.versions.electron;
const mockClipboard = clipboard as unknown as Record<string, jest.Mock>;
const setVersion = (value: string) =>
  Object.defineProperty(process.versions, 'electron', { configurable: true, value });
const item = (values: Record<string, string | Buffer>) => ({
  types: Object.keys(values),
  getType: async (type: string) => ({
    arrayBuffer: async () => Uint8Array.from(Buffer.from(values[type])).buffer,
  }),
});

afterEach(() => {
  Object.defineProperty(process.versions, 'electron', {
    configurable: true,
    value: originalVersion,
  });
  jest.resetAllMocks();
});

it('reads modern file references ahead of text, preserving Unicode paths', async () => {
  setVersion('45.7.0');
  const fileUrl = process.platform === 'win32' ? 'file:///C:/tmp/' : 'file:///tmp/';
  const filePath = process.platform === 'win32' ? 'C:\\tmp\\файл.txt' : '/tmp/файл.txt';
  mockClipboard.read.mockResolvedValue([
    item({
      'text/uri-list':
        `# files\r\n${fileUrl}%D1%84%D0%B0%D0%B9%D0%BB.txt\r\nhttps://example.com/ignored`,
      'text/plain': 'old text',
    }),
  ]);
  const reader = new ElectronClipboardReader();
  await reader.refresh();
  expect(reader.hasFileDrop()).toBe(true);
  expect(reader.readFileDropPaths()).toEqual([filePath]);
  expect(reader.readText()).toBe('');
});

it('replaces the full modern snapshot when clipboard changes from image to text', async () => {
  setVersion('45.7.0');
  mockClipboard.read
    .mockResolvedValueOnce([item({ 'image/png': Buffer.from('png') })])
    .mockResolvedValueOnce([item({ 'text/plain': 'next' })]);
  const reader = new ElectronClipboardReader();
  await reader.refresh();
  expect(reader.hasImage()).toBe(true);
  expect(reader.readImagePNG()).toEqual(Buffer.from('png'));
  await reader.refresh();
  expect(reader.hasImage()).toBe(false);
  expect(reader.readImagePNG()).toHaveLength(0);
  expect(reader.readText()).toBe('next');
});

it('uses the synchronous clipboard API on Electron 22', async () => {
  setVersion('22.3.27');
  mockClipboard.has.mockReturnValue(false);
  mockClipboard.readImage.mockReturnValue({ isEmpty: () => true, toPNG: () => Buffer.alloc(0) });
  mockClipboard.availableFormats.mockReturnValue([]);
  mockClipboard.readText.mockReturnValue('legacy');
  const reader = new ElectronClipboardReader();
  await reader.refresh();
  expect(reader.readText()).toBe('legacy');
  expect(mockClipboard.read).not.toHaveBeenCalled();
});
