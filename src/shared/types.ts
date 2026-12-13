export type ItemType = 'text' | 'image' | 'file';
export type ItemKind = 'text' | 'document' | 'image' | 'audio' | 'video' | 'file' | 'folder';

export interface ClipboardItem {
  id: number;
  type: ItemType;
  kind?: ItemKind;
  /** User-set card name; null means the card shows the type's default label. */
  title: string | null;
  content: string;
  sourceApp: string | null;
  createdAt: number;
  /** Manual position inside the ordered views; null means never reordered. */
  sortOrder: number | null;
  starred: boolean;
  pinned: boolean;
  tags: string[];
  /** The file/folder this card points to was moved or deleted and could not
   * be found again automatically; the user can point it at its new location. */
  missing?: boolean;
  /** A downscaled copy of an image item for the grid card; the full file at
   * `content` is still what gets copied, pasted or shown in the expanded view. */
  thumbPath?: string;
}

export interface GetItemsQuery {
  search?: string;
  type?: ItemType;
  tags?: string[];
  onlyStarred?: boolean;
  /** Starred and category views honour the manual order set by drag-and-drop. */
  ordered?: boolean;
}

export type ClearHistoryScope = 'all' | 'starred' | 'text' | 'file' | 'category';
export interface ClearHistoryInput {
  scope: ClearHistoryScope;
  category?: string;
  fileGroup?: import('./file-kind').FileGroup;
  since?: number;
  exclude: string[];
}

export interface UpdateItemInput {
  title?: string | null;
  content?: string;
}

/** A card the user types in by hand instead of copying from the clipboard. */
export interface CreateItemInput {
  title: string | null;
  content: string;
  tags: string[];
  type?: ItemType;
  starred?: boolean;
  expectedGroup?: import('./file-kind').FileGroup;
}

export interface PickedObject {
  path: string;
  kind: ItemKind;
}

export type NavKey = 'history' | 'starred' | 'text' | 'files' | 'images';

/** A sidebar row: the four nav tabs, plus the "Категории" entry itself,
 * which can be dragged anywhere among them like any other row. */
export type SidebarEntry = NavKey | 'categories';

export interface WindowBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type Language = 'ru' | 'en';
export type Theme = 'light' | 'dark';

export interface AppSettings {
  language?: Language;
  theme?: Theme;
  /** Electron accelerator that opens the window, e.g. "CommandOrControl+Shift+V". */
  hotkey: string;
  /** Opens the sidebar's category selector on start instead of collapsed. */
  categoriesExpanded: boolean;
  filesExpanded?: boolean;
  /** Sidebar entries in the order the user dragged them into. */
  navOrder: SidebarEntry[];
  hiddenNavEntries?: SidebarEntry[];
  fileSectionOrder?: import('./file-kind').FileSection[];
  hiddenFileSections?: import('./file-kind').FileSection[];
  hiddenCategories?: string[];
  /** Where the window was left, so it comes back there after a restart. */
  windowBounds: WindowBounds | null;
  /** Opt-in: sends crash/error reports to Sentry. Off until the user turns it on. */
  telemetryEnabled?: boolean;
  /** Current operating-system login item state (browser demo keeps its own value). */
  launchAtStartup?: boolean;
  /** False when the current build cannot manage operating-system login items. */
  launchAtStartupAvailable?: boolean;
}

/** Any subset of the settings; omitted keys keep their stored value. */
export type UpdateSettingsInput = Partial<Omit<AppSettings, 'hotkey' | 'launchAtStartupAvailable'>>;

export interface HotkeyResult {
  ok: boolean;
  /** Set when the accelerator was rejected, so the dialog can say why. */
  reason?: string;
}

export interface CopycatAPI {
  getItems(query: GetItemsQuery): Promise<ClipboardItem[]>;
  createItem(input: CreateItemInput): Promise<ClipboardItem>;
  pickObject(
    mode: 'file' | 'folder',
    group?: import('./file-kind').FileGroup,
  ): Promise<PickedObject | null>;
  openItem(id: number): Promise<void>;
  copyItem(id: number): Promise<void>;
  pasteItem(id: number): Promise<void>;
  toggleStar(id: number): Promise<void>;
  addTag(id: number, tag: string): Promise<void>;
  removeTag(id: number, tag: string): Promise<void>;
  deleteCategory(name: string): Promise<void>;
  setTags(id: number, tags: string[]): Promise<void>;
  updateItem(id: number, input: UpdateItemInput): Promise<void>;
  reorderItems(ids: number[]): Promise<void>;
  deleteItem(id: number): Promise<void>;
  clearHistory?: (input: ClearHistoryInput) => Promise<void>;
  /** Points a card whose source was moved/deleted at a new path the user picked. */
  relinkItem(id: number, newPath: string): Promise<void>;
  getSettings(): Promise<AppSettings>;
  setHotkey(accelerator: string): Promise<HotkeyResult>;
  setHotkeyCapture(capturing: boolean): Promise<void>;
  onHotkeyCaptureCanceled(cb: () => void): () => void;
  toFileUrl(filePath: string): string;
  updateSettings(input: UpdateSettingsInput): Promise<AppSettings>;
  hideWindow(): Promise<void>;
  onWindowShown(cb: () => void): () => void;
  onItemAdded(cb: (item: ClipboardItem) => void): () => void;
  /** Fires when background bookkeeping (e.g. a tracked file being found moved
   * or back in place) changed items without the renderer asking for it. */
  onItemsChanged(cb: () => void): () => void;
  openExternal(url: string): Promise<void>;
}

declare global {
  interface Window {
    copycat: CopycatAPI;
  }
}
