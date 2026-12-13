import { app, type BrowserWindow } from 'electron';
import { showWindow } from './window';

/** Acquire the process lock before starting storage, clipboard capture or the tray. */
export function createSingleInstanceGuard(): {
  setWindow: (window: BrowserWindow) => void;
} | null {
  if (!app.requestSingleInstanceLock()) {
    app.quit();
    return null;
  }

  let window: BrowserWindow | null = null;
  let pendingOpen = false;
  const open = (): void => {
    if (!window) {
      pendingOpen = true;
      return;
    }
    if (window.isDestroyed()) return;
    if (window.isMinimized()) window.restore();
    showWindow(window);
  };

  app.on('second-instance', open);
  app.on('activate', open);

  return {
    setWindow(value) {
      window = value;
      if (pendingOpen) {
        pendingOpen = false;
        open();
      }
    },
  };
}
