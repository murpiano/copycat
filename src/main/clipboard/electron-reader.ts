import { clipboard, nativeImage } from 'electron';
import type { NativeImage } from 'electron';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { ClipboardReader } from './types';
import { parseFileDropBuffer } from './file-drop';
import { decodeFilenamesPboardBuffer, parseFileUrlBuffer } from './mac-pasteboard';

// Electron 22 remains the runtime for Windows 7. Electron 45 replaced these
// synchronous methods with ClipboardItem; keep this boundary explicit.
interface LegacyClipboard {
  has(format: string): boolean;
  availableFormats(): string[];
  readText(): string;
  readImage(): NativeImage;
  readBuffer(format: string): Buffer;
}

export class ElectronClipboardReader implements ClipboardReader {
  private paths: string[] = [];
  private image: Buffer = Buffer.alloc(0);
  private imagePresent = false;
  private text = '';

  async refresh(): Promise<void> {
    let paths: string[] = [];
    let image: Buffer = Buffer.alloc(0);
    let imagePresent = false;
    let text = '';
    if (Number(process.versions.electron?.split('.')[0]) >= 45) {
      const items = await clipboard.read();
      const read = async (
        type: 'text/uri-list' | 'text/plain' | 'image/png' | 'image/jpeg',
      ): Promise<Buffer> => {
        const item = items.find((entry) => entry.types.includes(type));
        if (!item) return Buffer.alloc(0);
        const blob = await item.getType(type);
        return Buffer.from(await blob.arrayBuffer());
      };
      const urls = (await read('text/uri-list')).toString('utf8');
      for (const line of urls.split(/\r?\n/)) {
        if (!line.trim() || line.startsWith('#')) continue;
        try {
          paths.push(fileURLToPath(line.trim()));
        } catch {
          /* Ignore non-file URLs. */
        }
      }
      imagePresent = items.some((item) => item.types.some((type) => type.startsWith('image/')));
      if (paths.length === 0 && imagePresent) {
        const png = await read('image/png');
        image = nativeImage.createFromBuffer(png.length ? png : await read('image/jpeg')).toPNG();
      }
      if (paths.length === 0 && !imagePresent) text = (await read('text/plain')).toString('utf8');
    } else {
      const legacy = clipboard as unknown as LegacyClipboard;
      if (process.platform === 'darwin') {
        if (legacy.has('NSFilenamesPboardType')) {
          paths = decodeFilenamesPboardBuffer(legacy.readBuffer('NSFilenamesPboardType'));
        } else if (legacy.has('public.file-url')) {
          paths = parseFileUrlBuffer(legacy.readBuffer('public.file-url'));
        }
      } else if (legacy.has('FileNameW')) {
        paths = parseFileDropBuffer(legacy.readBuffer('FileNameW'));
      }
      if (paths.length === 0) {
        const value = legacy.readImage();
        imagePresent =
          !value.isEmpty() ||
          legacy.availableFormats().some((format) => format.startsWith('image/'));
        image = value.toPNG();
        if (!imagePresent) text = legacy.readText();
      }
    }
    // Publish a completed read together; failed asynchronous reads retain no
    // partially updated state for the watcher to capture.
    this.paths = paths;
    this.image = image;
    this.imagePresent = imagePresent;
    this.text = text;
  }

  hasFileDrop(): boolean {
    return this.paths.length > 0;
  }
  hasImage(): boolean {
    return this.imagePresent;
  }
  readText(): string {
    return this.text;
  }
  readImagePNG(): Buffer {
    return this.image;
  }
  readFileDropPaths(): string[] {
    return this.paths;
  }

  readFileAsImagePNG(filePath: string): Buffer | null {
    try {
      const img = nativeImage.createFromPath(filePath);
      if (img.isEmpty()) return null;
      return img.toPNG();
    } catch {
      return null;
    }
  }

  readFileAsSVG(filePath: string): Buffer | null {
    try {
      return readFileSync(filePath);
    } catch {
      return null;
    }
  }
}
