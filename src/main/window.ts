import { BrowserWindow, screen } from 'electron';
import path from 'node:path';
import type { WindowBounds } from '../shared/types';
import { IPC } from '../shared/ipc-channels';

const ICON_PATH = path.join(
  __dirname,
  process.platform === 'win32'
    ? '../../resources/logo/copycat-logo.ico'
    : '../../resources/logo/copycat-logo.png',
);

// Escape hatch for compositors that never focus a new window (WSLg): the
// blur-hide below would fire immediately and the overlay could never be seen.
// Unset in real builds, where the overlay hides on blur as designed.
export const DEV_WINDOW = process.env.COPYCAT_DEV_WINDOW === '1';

// Set from the app's 'before-quit' handler so the close guard below lets a
// real quit through instead of trapping the window in a hide loop forever.
let isQuitting = false;
let nativeDialogOpen = false;

export function setNativeDialogOpen(value: boolean): void {
  nativeDialogOpen = value;
}

export function setQuitting(value: boolean): void {
  isQuitting = value;
}

export interface MainWindowOptions {
  /** Where the window sat last time, or null for a first run. */
  bounds: WindowBounds | null;
  onBoundsChange: (bounds: WindowBounds) => void;
}

/** A saved position is useless if that monitor is gone; centre it instead. */
function isOnScreen(bounds: WindowBounds): boolean {
  return screen.getAllDisplays().some(({ workArea }) => {
    const right = workArea.x + workArea.width;
    const bottom = workArea.y + workArea.height;
    // The title area has to land on a display, not just any pixel of the window.
    return (
      bounds.x + bounds.width > workArea.x &&
      bounds.x < right &&
      bounds.y + 40 > workArea.y &&
      bounds.y < bottom
    );
  });
}

export function createMainWindow({ bounds, onBoundsChange }: MainWindowOptions): BrowserWindow {
  const restored = bounds && isOnScreen(bounds) ? bounds : null;
  const win = new BrowserWindow({
    ...(restored ? { x: restored.x, y: restored.y } : {}),
    width: restored?.width ?? 1000,
    height: restored?.height ?? 619,
    minWidth: 600,
    minHeight: 400,
    // The overlay is frameless by design, but a frameless window under WSLg has
    // no decoration the compositor can move or resize, so dev gets a real frame.
    frame: DEV_WINDOW,
    resizable: true,
    show: false,
    // Prevents a black flash before the renderer paints. Matches --bg-core.
    backgroundColor: '#0e1930',
    icon: ICON_PATH,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      backgroundThrottling: false,
    },
  });
  win.loadURL(process.env.ELECTRON_RENDERER_URL ?? 'app://local/index.html');

  // Queue show requests that arrive before the first paint so the user never
  // sees a black frame. After the first paint the flag stays true and show()
  // is instant on every subsequent call.
  let ready = false;
  let queued = false;
  win.once('ready-to-show', () => {
    ready = true;
    if (queued) {
      queued = false;
      win.show();
      win.focus();
    }
  });
  const originalShow = win.show.bind(win);
  win.show = (): void => {
    if (!ready) {
      queued = true;
      return;
    }
    originalShow();
  };

  // Remembering the spot the user dragged the window to, so it opens there
  // again after a restart. 'moved' and 'resized' fire once the drag is over.
  const remember = (): void => {
    if (win.isDestroyed() || win.isMinimized()) return;
    onBoundsChange(win.getBounds());
  };
  win.on('moved', remember);
  win.on('resized', remember);
  win.on('show', () => {
    if (win.webContents.isDestroyed()) return;
    // Force a GPU repaint on show: without this, Windows compositor can leave
    // a black frame visible for a full paint cycle after the window is shown.
    win.webContents.invalidate();
    win.webContents.send(IPC.WINDOW_SHOWN);
  });

  if (!DEV_WINDOW)
    win.on('blur', () => {
      if (!nativeDialogOpen) win.hide();
    });
  win.on('close', (event) => {
    if (isQuitting) return;
    event.preventDefault();
    win.hide();
  });
  return win;
}

export function showWindow(win: BrowserWindow): void {
  win.show();
  win.focus();
}

export function hideWindow(win: BrowserWindow): void {
  win.hide();
}

export function toggleWindow(win: BrowserWindow): void {
  if (win.isVisible()) hideWindow(win);
  else showWindow(win);
}
