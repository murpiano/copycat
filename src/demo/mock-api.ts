import type {
  AppSettings,
  ClearHistoryInput,
  ClipboardItem,
  CopycatAPI,
  CreateItemInput,
  GetItemsQuery,
  HotkeyResult,
  PickedObject,
  UpdateItemInput,
  UpdateSettingsInput,
} from '../shared/types';
import { DEFAULT_HOTKEY, DEFAULT_NAV_ORDER } from '../shared/config';
import { DEFAULT_FILE_SECTION_ORDER } from '../shared/file-kind';
import { matchesClearHistory } from '../shared/clear-history';
import { seedItems } from './mock-data';
import { DEMO_SEED_VERSION } from './seed-version';

const STORAGE_KEY = 'copycat-demo-state';

interface DemoState {
  version: number;
  items: ClipboardItem[];
  settings: AppSettings;
  nextId: number;
}

function defaultSettings(): AppSettings {
  return {
    language: 'en',
    theme: 'dark',
    hotkey: DEFAULT_HOTKEY,
    categoriesExpanded: true,
    filesExpanded: true,
    navOrder: [...DEFAULT_NAV_ORDER],
    hiddenNavEntries: [],
    fileSectionOrder: [...DEFAULT_FILE_SECTION_ORDER],
    hiddenFileSections: [],
    hiddenCategories: [],
    windowBounds: null,
    telemetryEnabled: false,
    launchAtStartup: false,
    launchAtStartupAvailable: true,
  };
}

function loadState(): DemoState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoState;
      if (parsed.version === DEMO_SEED_VERSION) return parsed;
    }
  } catch {
    /* corrupt or unavailable storage falls back to a fresh seed below */
  }
  const items = seedItems(Date.now());
  return {
    version: DEMO_SEED_VERSION,
    items,
    settings: defaultSettings(),
    nextId: items.length + 1,
  };
}

function normalizeTag(name: string): string {
  return name.trim().toLowerCase();
}

/** A self-contained, in-browser stand-in for the real Electron IPC bridge —
 * backs the UI with seeded data persisted to localStorage, since no OS
 * clipboard, filesystem, or window ever exists in this build. */
export function createMockApi(): CopycatAPI {
  const state = loadState();
  const itemAddedListeners = new Set<(item: ClipboardItem) => void>();
  const itemsChangedListeners = new Set<() => void>();

  function persist() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function notifyItemsChanged() {
    itemsChangedListeners.forEach((cb) => cb());
  }

  function findItem(id: number): ClipboardItem | undefined {
    return state.items.find((item) => item.id === id);
  }

  const api: CopycatAPI = {
    getItems(query: GetItemsQuery) {
      let result = state.items.slice();
      if (query.tags && query.tags.length > 0) {
        const wanted = query.tags.map(normalizeTag);
        result = result.filter((item) => wanted.every((tag) => item.tags.includes(tag)));
      }
      if (query.onlyStarred) result = result.filter((item) => item.starred);
      if (query.type) result = result.filter((item) => item.type === query.type);
      if (query.search) {
        const needle = query.search.toLowerCase();
        result = result.filter(
          (item) =>
            item.content.toLowerCase().includes(needle) ||
            (item.title ?? '').toLowerCase().includes(needle),
        );
      }
      result.sort((a, b) =>
        query.ordered
          ? (a.sortOrder ?? Number.MAX_SAFE_INTEGER) - (b.sortOrder ?? Number.MAX_SAFE_INTEGER) ||
            b.createdAt - a.createdAt
          : Number(b.pinned) - Number(a.pinned) || b.createdAt - a.createdAt,
      );
      return Promise.resolve(result);
    },

    createItem(input: CreateItemInput) {
      const item: ClipboardItem = {
        id: state.nextId++,
        type: input.type ?? 'text',
        kind: input.type === 'text' || input.type === undefined ? 'text' : undefined,
        title: input.title,
        content: input.content,
        sourceApp: null,
        createdAt: Date.now(),
        sortOrder: null,
        starred: input.starred ?? false,
        pinned: false,
        tags: input.tags.map(normalizeTag).filter(Boolean),
      };
      state.items.unshift(item);
      persist();
      notifyItemsChanged();
      return Promise.resolve(item);
    },

    pickObject(): Promise<PickedObject | null> {
      // No filesystem exists in a browser build — nothing to pick.
      return Promise.resolve(null);
    },

    openItem() {
      return Promise.resolve();
    },

    copyItem(id: number) {
      const item = findItem(id);
      if (item && item.type === 'text' && navigator.clipboard) {
        navigator.clipboard.writeText(item.content).catch(() => {});
      }
      return Promise.resolve();
    },

    pasteItem() {
      return Promise.resolve();
    },

    toggleStar(id: number) {
      const item = findItem(id);
      if (item) {
        item.starred = !item.starred;
        persist();
        notifyItemsChanged();
      }
      return Promise.resolve();
    },

    addTag(id: number, tag: string) {
      const item = findItem(id);
      const name = normalizeTag(tag);
      if (item && name && !item.tags.includes(name)) {
        item.tags.push(name);
        persist();
        notifyItemsChanged();
      }
      return Promise.resolve();
    },

    removeTag(id: number, tag: string) {
      const item = findItem(id);
      const name = normalizeTag(tag);
      if (item) {
        item.tags = item.tags.filter((t) => t !== name);
        persist();
        notifyItemsChanged();
      }
      return Promise.resolve();
    },

    deleteCategory(name: string) {
      const normalized = normalizeTag(name);
      state.items.forEach((item) => {
        item.tags = item.tags.filter((t) => t !== normalized);
      });
      persist();
      notifyItemsChanged();
      return Promise.resolve();
    },

    setTags(id: number, tags: string[]) {
      const item = findItem(id);
      if (item) {
        item.tags = tags.map(normalizeTag).filter(Boolean);
        persist();
        notifyItemsChanged();
      }
      return Promise.resolve();
    },

    updateItem(id: number, input: UpdateItemInput) {
      const item = findItem(id);
      if (item) {
        if (input.title !== undefined) item.title = input.title;
        if (input.content !== undefined) item.content = input.content;
        persist();
        notifyItemsChanged();
      }
      return Promise.resolve();
    },

    reorderItems(ids: number[]) {
      ids.forEach((id, index) => {
        const item = findItem(id);
        if (item) item.sortOrder = index;
      });
      persist();
      notifyItemsChanged();
      return Promise.resolve();
    },

    deleteItem(id: number) {
      state.items = state.items.filter((item) => item.id !== id);
      persist();
      notifyItemsChanged();
      return Promise.resolve();
    },

    clearHistory(input: ClearHistoryInput) {
      state.items = state.items.filter((item) => !matchesClearHistory(item, input));
      persist();
      notifyItemsChanged();
      return Promise.resolve();
    },

    relinkItem(id: number, newPath: string) {
      const item = findItem(id);
      if (item) {
        item.content = newPath;
        item.missing = false;
        persist();
        notifyItemsChanged();
      }
      return Promise.resolve();
    },

    getSettings() {
      return Promise.resolve(state.settings);
    },

    setHotkey(): Promise<HotkeyResult> {
      // No global shortcut exists outside Electron's own process.
      return Promise.resolve({ ok: false, reason: 'Недоступно в браузерной демо-версии' });
    },

    setHotkeyCapture() {
      return Promise.resolve();
    },

    onHotkeyCaptureCanceled() {
      return () => {};
    },

    toFileUrl(filePath: string) {
      // Demo content already points at bundled, web-servable asset paths.
      return filePath;
    },

    updateSettings(input: UpdateSettingsInput) {
      state.settings = { ...state.settings, ...input };
      persist();
      return Promise.resolve(state.settings);
    },

    hideWindow() {
      return Promise.resolve();
    },

    onWindowShown() {
      return () => {};
    },

    onItemAdded(cb: (item: ClipboardItem) => void) {
      itemAddedListeners.add(cb);
      return () => itemAddedListeners.delete(cb);
    },

    onItemsChanged(cb: () => void) {
      itemsChangedListeners.add(cb);
      return () => itemsChangedListeners.delete(cb);
    },

    openExternal(url: string) {
      // Same-tab navigation also works after the signature's click animation;
      // opening a popup at that point can be blocked by the browser.
      window.location.assign(url);
      return Promise.resolve();
    },
  };

  return api;
}
