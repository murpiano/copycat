import { ClipboardWatcher } from '../../../src/main/clipboard/watcher';
import type { ClipboardReader } from '../../../src/main/clipboard/types';

class FakeReader implements ClipboardReader {
  filePaths: string[] = [];
  image: Buffer | null = null;
  text = '';

  hasFileDrop() {
    return this.filePaths.length > 0;
  }
  hasImage() {
    return this.image !== null && this.image.length > 0;
  }
  readText() {
    return this.text;
  }
  readImagePNG() {
    return this.image ?? Buffer.alloc(0);
  }
  readFileDropPaths() {
    return this.filePaths;
  }
}

describe('ClipboardWatcher', () => {
  it('captures text once per unique value', async () => {
    const reader = new FakeReader();
    reader.text = 'hello';
    const captured: unknown[] = [];
    const watcher = new ClipboardWatcher(reader, (s) => captured.push(s));

    await watcher.pollOnce();
    await watcher.pollOnce();
    expect(captured).toHaveLength(1);
    expect(captured[0]).toMatchObject({ type: 'text', content: 'hello' });
  });

  it('skips empty or whitespace-only text', async () => {
    const reader = new FakeReader();
    const captured: unknown[] = [];
    const watcher = new ClipboardWatcher(reader, (s) => captured.push(s));

    reader.text = '';
    await watcher.pollOnce();
    reader.text = '   \n\t';
    await watcher.pollOnce();
    expect(captured).toHaveLength(0);
  });

  it('captures a new value after a change', async () => {
    const reader = new FakeReader();
    const captured: unknown[] = [];
    const watcher = new ClipboardWatcher(reader, (s) => captured.push(s));

    reader.text = 'first';
    await watcher.pollOnce();
    reader.text = 'second';
    await watcher.pollOnce();
    expect(captured).toHaveLength(2);
  });

  it('captures file-drop paths and skips malformed empty buffers', async () => {
    const reader = new FakeReader();
    const captured: unknown[] = [];
    const watcher = new ClipboardWatcher(reader, (s) => captured.push(s));

    reader.filePaths = ['C:\\a.txt'];
    await watcher.pollOnce();
    expect(captured).toEqual([{ type: 'file', paths: ['C:\\a.txt'], hash: expect.any(String) }]);
  });

  it('captures image PNG buffers and ignores empty image buffers', async () => {
    const reader = new FakeReader();
    const captured: unknown[] = [];
    const watcher = new ClipboardWatcher(reader, (s) => captured.push(s));

    reader.image = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
    await watcher.pollOnce();
    expect(captured).toHaveLength(1);
    expect((captured[0] as { type: string }).type).toBe('image');
  });
});

it('does not overlap asynchronous reads or capture a stale read after a self write', async () => {
  const reader = new FakeReader();
  reader.text = 'old';
  let finish!: () => void;
  const refresh = jest.fn(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  );
  const captured: unknown[] = [];
  const watcher = new ClipboardWatcher(Object.assign(reader, { refresh }), (s) => captured.push(s));
  const first = watcher.pollOnce();
  await watcher.pollOnce();
  expect(refresh).toHaveBeenCalledTimes(1);
  watcher.markSelfWrite('new-write');
  finish();
  await first;
  expect(captured).toHaveLength(0);
});

it('recovers after a failed clipboard read', async () => {
  const reader = new FakeReader();
  reader.text = 'recovered';
  const refresh = jest.fn().mockRejectedValueOnce(new Error('busy')).mockResolvedValue(undefined);
  const captured: unknown[] = [];
  const watcher = new ClipboardWatcher(Object.assign(reader, { refresh }), (s) => captured.push(s));
  await expect(watcher.pollOnce()).rejects.toThrow('busy');
  await watcher.pollOnce();
  expect(captured).toEqual([expect.objectContaining({ content: 'recovered' })]);
});
