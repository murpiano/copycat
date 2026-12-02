import { contextBridge, ipcRenderer } from 'electron';
import { IPC } from '../shared/ipc-channels';
import type {
  ClipboardItem,
  CopycatAPI,
  CreateItemInput,
  PickedObject,
  GetItemsQuery,
  UpdateItemInput,
  UpdateSettingsInput,
  ClearHistoryInput,
} from '../shared/types';

function toFileUrl(filePath: string): string {
  const normalized = filePath.replaceAll('\\', '/');
  const windowsDrive = normalized.match(/^[A-Za-z]:/);
  const pathPart = (windowsDrive ? normalized.slice(2) : normalized).replace(/^\/+/, '');
  const encodedPath = pathPart
    .split('/')
    .filter(Boolean)
    .map((part) => encodeURIComponent(part))
    .join('/');
  // Use local-file:// (custom privileged scheme) instead of file:// to avoid
  // Chromium's cross-scheme block when loading images from an app:// origin.
  // On Windows: local-file://c/Users/... (drive letter becomes the host).
  const host = windowsDrive ? normalized.slice(0, 1).toLowerCase() : '';
  return `local-file://${host}/${encodedPath}`;
}

const api: CopycatAPI = {
  getItems: (query: GetItemsQuery) => ipcRenderer.invoke(IPC.GET_ITEMS, query),
  createItem: (input: CreateItemInput) => ipcRenderer.invoke(IPC.CREATE_ITEM, input),
  pickObject: (
    mode: 'file' | 'folder',
    group?: import('../shared/file-kind').FileGroup,
  ): Promise<PickedObject | null> => ipcRenderer.invoke(IPC.PICK_OBJECT, mode, group),
  openItem: (id: number) => ipcRenderer.invoke(IPC.OPEN_ITEM, id),
  copyItem: (id: number) => ipcRenderer.invoke(IPC.COPY_ITEM, id),
  pasteItem: (id: number) => ipcRenderer.invoke(IPC.PASTE_ITEM, id),
  toggleStar: (id: number) => ipcRenderer.invoke(IPC.TOGGLE_STAR, id),
  addTag: (id: number, tag: string) => ipcRenderer.invoke(IPC.ADD_TAG, id, tag),
  removeTag: (id: number, tag: string) => ipcRenderer.invoke(IPC.REMOVE_TAG, id, tag),
  deleteCategory: (name: string) => ipcRenderer.invoke(IPC.DELETE_CATEGORY, name),
  setTags: (id: number, tags: string[]) => ipcRenderer.invoke(IPC.SET_TAGS, id, tags),
  updateItem: (id: number, input: UpdateItemInput) =>
    ipcRenderer.invoke(IPC.UPDATE_ITEM, id, input),
  reorderItems: (ids: number[]) => ipcRenderer.invoke(IPC.REORDER_ITEMS, ids),
  deleteItem: (id: number) => ipcRenderer.invoke(IPC.DELETE_ITEM, id),
  clearHistory: (input: ClearHistoryInput) => ipcRenderer.invoke(IPC.CLEAR_HISTORY, input),
  relinkItem: (id: number, newPath: string) => ipcRenderer.invoke(IPC.RELINK_ITEM, id, newPath),
  getSettings: () => ipcRenderer.invoke(IPC.GET_SETTINGS),
  setHotkey: (accelerator: string) => ipcRenderer.invoke(IPC.SET_HOTKEY, accelerator),
  setHotkeyCapture: (capturing: boolean) => ipcRenderer.invoke(IPC.SET_HOTKEY_CAPTURE, capturing),
  onHotkeyCaptureCanceled: (cb: () => void) => {
    const listener = () => cb();
    ipcRenderer.on(IPC.HOTKEY_CAPTURE_CANCELED, listener);
    return () => ipcRenderer.removeListener(IPC.HOTKEY_CAPTURE_CANCELED, listener);
  },
  toFileUrl,
  updateSettings: (input: UpdateSettingsInput) => ipcRenderer.invoke(IPC.UPDATE_SETTINGS, input),
  hideWindow: () => ipcRenderer.invoke(IPC.HIDE_WINDOW),
  onWindowShown: (cb: () => void) => {
    const listener = () => cb();
    ipcRenderer.on(IPC.WINDOW_SHOWN, listener);
    return () => ipcRenderer.removeListener(IPC.WINDOW_SHOWN, listener);
  },
  onItemAdded: (cb: (item: ClipboardItem) => void) => {
    const listener = (_e: unknown, item: ClipboardItem) => cb(item);
    ipcRenderer.on(IPC.ITEM_ADDED, listener);
    return () => ipcRenderer.removeListener(IPC.ITEM_ADDED, listener);
  },
  onItemsChanged: (cb: () => void) => {
    const listener = () => cb();
    ipcRenderer.on(IPC.ITEMS_CHANGED, listener);
    return () => ipcRenderer.removeListener(IPC.ITEMS_CHANGED, listener);
  },
  openExternal: (url: string) => ipcRenderer.invoke(IPC.OPEN_EXTERNAL, url),
};

contextBridge.exposeInMainWorld('copycat', api);
