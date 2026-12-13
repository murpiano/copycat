import path from 'node:path';
import { app, dialog, globalShortcut, ipcMain, Tray } from 'electron';

// The legacy package has a distinct npm name to keep its dependency lock
// separate, but both installers must use the same settings and history path.
if (Number(process.versions.electron.split('.')[0]) < 23) app.setName('copycat');

// Prevent Chromium from suspending the renderer GPU process when the window is
// hidden. Without this, re-showing after hide can produce a solid black frame
// on Windows until the next paint cycle completes.
app.commandLine.appendSwitch('disable-renderer-backgrounding');
import { registerAppProtocol, registerLocalFileProtocol } from './app-protocol';
import { initSentry } from './sentry';
import { createSingleInstanceGuard } from './single-instance';
import {
  createMainWindow,
  showWindow,
  hideWindow,
  toggleWindow,
  setQuitting,
  DEV_WINDOW,
} from './window';
import { createTray, updateTrayMenu } from './tray';
import { registerContextMenu } from './context-menu';
import { refreshUpdateTooltip, startAutoUpdates } from './updater';
import { registerHotkey, rebindHotkey } from './hotkey';
import { createSettingsStore } from './settings-store';
import { createDb } from './storage/db';
import { createTagsRepo } from './storage/tags-repo';
import { createItemsRepo } from './storage/items-repo';
import { ClipboardWatcher } from './clipboard/watcher';
import { ElectronClipboardReader } from './clipboard/electron-reader';
import { createCapturePipeline } from './clipboard/capture-pipeline';
import { createLocationTracker, type LocationTracker } from './files/location-tracker';
import { registerIpcHandlers } from './ipc/register';
import { IPC } from '../shared/ipc-channels';
import { DEFAULT_RETENTION_LIMIT } from '../shared/config';

const singleInstance = createSingleInstanceGuard();

if (singleInstance) {
  // Kept at module scope so it is never garbage-collected (Electron Tray
  // instances are destroyed if no reference is held).
  let tray: Tray | null = null;
  let paused = false;
  let hotkeyCaptureActive = false;
  let locationTrackerRef: LocationTracker | null = null;

  // Sentry must be initialised before the app 'ready' event. userData path is
  // only reliable after ready, so we pass a mutable consent getter and wire it
  // up once settingsStore exists inside whenReady.
  let getConsent: () => boolean = () => false;
  initSentry(() => getConsent());

  app
    .whenReady()
    .then(() => {
      // Tray-only app: without this, macOS would also show a Dock icon and a
      // Cmd+Tab entry for a window that otherwise only ever opens from the tray.
      if (process.platform === 'darwin') app.dock?.hide();

      registerAppProtocol();
      registerLocalFileProtocol();

      const userDataDir = app.getPath('userData');
      const settingsStore = createSettingsStore(path.join(userDataDir, 'settings.json'));
      const launchAtStartupAvailable =
        app.isPackaged && (process.platform === 'win32' || process.platform === 'darwin');
      const readSettings = () => {
        const loginItem = launchAtStartupAvailable ? app.getLoginItemSettings() : null;
        return {
          ...settingsStore.get(),
          launchAtStartup: loginItem
            ? process.platform === 'win32'
              ? (loginItem.executableWillLaunchAtLogin ?? loginItem.openAtLogin)
              : loginItem.openAtLogin
            : false,
          launchAtStartupAvailable,
        };
      };
      getConsent = () => settingsStore.get().telemetryEnabled ?? false;
      const db = createDb(path.join(userDataDir, 'db.sqlite'));
      const tagsRepo = createTagsRepo(db);
      const itemsRepo = createItemsRepo(db, tagsRepo);

      const win = createMainWindow({
        bounds: settingsStore.get().windowBounds,
        onBoundsChange: (windowBounds) => settingsStore.update({ windowBounds }),
      });
      singleInstance.setWindow(win);
      if (DEV_WINDOW) showWindow(win);
      registerContextMenu(win, () => (settingsStore.get().language === 'en' ? 'en' : 'ru'));

      const locationTracker = createLocationTracker({
        itemsRepo,
        previewsDir: path.join(userDataDir, 'previews'),
        onChanged: () => {
          if (!win.isDestroyed()) win.webContents.send(IPC.ITEMS_CHANGED);
        },
      });
      locationTrackerRef = locationTracker;

      const pipeline = createCapturePipeline({
        itemsRepo,
        previewsDir: path.join(userDataDir, 'previews'),
        retentionLimit: DEFAULT_RETENTION_LIMIT,
        onItemAdded: (item) => {
          if (!win.isDestroyed()) win.webContents.send(IPC.ITEM_ADDED, item);
          locationTracker.refresh();
        },
      });
      const watcher = new ClipboardWatcher(new ElectronClipboardReader(), pipeline);
      watcher.start();

      const toggle = (): void => {
        if (hotkeyCaptureActive) {
          hotkeyCaptureActive = false;
          if (!win.isDestroyed()) win.webContents.send(IPC.HOTKEY_CAPTURE_CANCELED);
          hideWindow(win);
          return;
        }
        toggleWindow(win);
      };

      const trayCallbacks = {
        onOpen: () => showWindow(win),
        onPauseToggle: () => {
          paused = !paused;
          if (paused) watcher.stop();
          else watcher.start();
        },
        onQuit: () => app.quit(),
      };

      registerIpcHandlers(ipcMain, {
        itemsRepo,
        tagsRepo,
        previewsDir: path.join(userDataDir, 'previews'),
        refreshLocations: () => locationTracker.refresh(),
        markSelfWrite: (hash) => watcher.markSelfWrite(hash),
        readSettings,
        setHotkeyCapture: (capturing) => {
          hotkeyCaptureActive = capturing;
        },
        writeSettings: (input) => {
          if (input.launchAtStartup !== undefined) {
            if (!launchAtStartupAvailable) throw new Error('Login item settings are unavailable');
            app.setLoginItemSettings({ openAtLogin: input.launchAtStartup });
          }
          const next = settingsStore.update(input);
          if (tray && input.language !== undefined) {
            const language = next.language === 'en' ? 'en' : 'ru';
            updateTrayMenu(tray, trayCallbacks, language, paused);
            refreshUpdateTooltip(tray, language);
          }
          return { ...next, ...readSettings() };
        },
        hideWindow: () => hideWindow(win),
        applyHotkey: (accelerator) => {
          const result = rebindHotkey(settingsStore.get().hotkey, accelerator, toggle);
          if (result.ok) {
            settingsStore.setHotkey(accelerator);
            hotkeyCaptureActive = false;
          }
          return result;
        },
      });

      tray = createTray(
        // Tray-only variant: same artwork with a white outline, so the dark-blue
        // badge still reads against a dark taskbar. Every other surface (window,
        // taskbar button, Start menu, installer) keeps the plain logo.
        path.join(
          __dirname,
          process.platform === 'win32'
            ? '../../resources/logo/copycat-tray.ico'
            : '../../resources/logo/copycat-tray.png',
        ),
        trayCallbacks,
        settingsStore.get().language === 'en' ? 'en' : 'ru',
      );

      registerHotkey(settingsStore.get().hotkey, toggle);

      startAutoUpdates(
        () => tray,
        () => (settingsStore.get().language === 'en' ? 'en' : 'ru'),
      );
    })
    .catch((err: unknown) => {
      dialog.showErrorBox('Copycat – startup error', String(err));
      app.exit(1);
    });

  app.on('before-quit', () => {
    setQuitting(true);
  });

  app.on('will-quit', () => {
    globalShortcut.unregisterAll();
    locationTrackerRef?.stop();
  });

  app.on('window-all-closed', () => {
    // keep running in the tray; do not quit on window close
  });
}
