export type ClipboardSnapshot =
  | { type: 'text'; content: string; hash: string }
  | { type: 'file'; paths: string[]; hash: string }
  | { type: 'image-file'; path: string; hash: string }
  | { type: 'image'; pngBuffer: Buffer; hash: string }
  | { type: 'svg'; svgBuffer: Buffer; hash: string };

export interface ClipboardReader {
  refresh?(): Promise<void>;
  hasFileDrop(): boolean;
  hasImage(): boolean;
  readText(): string;
  readImagePNG(): Buffer;
  readFileDropPaths(): string[];
  /** Read a local image file as a PNG buffer; returns null when the file is not a supported image. */
  readFileAsImagePNG?(filePath: string): Buffer | null;
  /** Read a local SVG file without rasterizing it. */
  readFileAsSVG?(filePath: string): Buffer | null;
}
