import { BrowserWindow, shell } from 'electron';
import path from 'node:path';
import {
  DEFAULT_WINDOW_HEIGHT,
  DEFAULT_WINDOW_WIDTH,
} from '../shared/constants';
import { IPC, type WindowState } from '../shared/ipc';
import { broadcast } from './broadcast';
import { hasTray } from './tray';

/**
 * Single owner of the main BrowserWindow reference. The reference is mutable
 * and cleared on `closed`, so no stale/destroyed window object is ever reused.
 */

let mainWindow: BrowserWindow | null = null;
let allowClose = false;

/**
 * While a tray icon exists, closing the window hides it to the tray. The
 * application sets this flag during shutdown so the window can really close.
 */
export function setAllowWindowClose(value: boolean): void {
  allowClose = value;
}

export function getMainWindow(): BrowserWindow | null {
  if (mainWindow && !mainWindow.isDestroyed()) return mainWindow;
  return null;
}

function windowState(win: BrowserWindow): WindowState {
  return {
    isMaximized: win.isMaximized(),
    isVisible: win.isVisible(),
  };
}

function notifyWindowState(win: BrowserWindow): void {
  if (win.isDestroyed()) return;
  broadcast(IPC.windowMaximizedChanged, windowState(win));
}

const isExternalUrl = (url: string): boolean =>
  url.startsWith('https://') || url.startsWith('http://');

/**
 * The Vite plugin injects MAIN_WINDOW_VITE_DEV_SERVER_URL in dev and replaces
 * it with `undefined` in production builds. `typeof` keeps this safe even if
 * the identifier is not replaced at all.
 */
function getDevServerUrl(): string | null {
  if (
    typeof MAIN_WINDOW_VITE_DEV_SERVER_URL === 'string' &&
    MAIN_WINDOW_VITE_DEV_SERVER_URL.length > 0
  ) {
    return MAIN_WINDOW_VITE_DEV_SERVER_URL;
  }
  return null;
}

export function createMainWindow(): BrowserWindow {
  const existing = getMainWindow();
  if (existing) {
    if (!existing.isVisible()) existing.show();
    existing.focus();
    return existing;
  }

  const win = new BrowserWindow({
    width: DEFAULT_WINDOW_WIDTH,
    height: DEFAULT_WINDOW_HEIGHT,
    minWidth: 1000,
    minHeight: 700,
    show: false,
    title: 'TYMR',
    backgroundColor: '#101012',
    webPreferences: {
      // Vite bundles the preload entry to `.vite/build/preload.js`, which sits
      // next to the bundled main process file (`__dirname`).
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  mainWindow = win;

  win.once('ready-to-show', () => {
    if (!win.isDestroyed()) win.show();
  });

  win.on('closed', () => {
    if (mainWindow === win) mainWindow = null;
  });

  win.on('close', (event) => {
    if (!allowClose && hasTray()) {
      event.preventDefault();
      win.hide();
    }
  });

  win.on('maximize', () => notifyWindowState(win));
  win.on('unmaximize', () => notifyWindowState(win));
  win.on('show', () => notifyWindowState(win));
  win.on('hide', () => notifyWindowState(win));

  // Security: never allow in-app navigation to arbitrary origins and open
  // external links in the system browser instead of a new Electron window.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isExternalUrl(url)) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  win.webContents.on('will-navigate', (event, url) => {
    const current = win.webContents.getURL();
    const devServerUrl = getDevServerUrl();
    const allowed =
      url === current || (devServerUrl !== null && url.startsWith(devServerUrl));
    if (!allowed) {
      event.preventDefault();
      if (isExternalUrl(url)) void shell.openExternal(url);
    }
  });

  const devServerUrl = getDevServerUrl();
  if (devServerUrl) {
    void win.loadURL(devServerUrl);
    win.webContents.openDevTools({ mode: 'detach' });
  } else {
    // Forge Vite outputs the renderer to `.vite/renderer/<name>/index.html`
    // and the main bundle to `.vite/build/main.js`.
    void win.loadFile(
      path.join(
        __dirname,
        `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`,
      ),
    );
  }

  return win;
}

export function showMainWindow(): BrowserWindow {
  const win = createMainWindow();
  if (win.isMinimized()) win.restore();
  if (!win.isVisible()) win.show();
  win.focus();
  return win;
}

export function minimizeMainWindow(): void {
  getMainWindow()?.minimize();
}

export function toggleMaximizeMainWindow(): WindowState {
  const win = getMainWindow();
  if (!win) return { isMaximized: false, isVisible: false };
  if (win.isMaximized()) win.unmaximize();
  else win.maximize();
  return windowState(win);
}

/** Hides the window to the tray instead of destroying it. */
export function hideMainWindow(): WindowState {
  const win = getMainWindow();
  if (!win) return { isMaximized: false, isVisible: false };
  win.hide();
  return windowState(win);
}

export function getMainWindowState(): WindowState {
  const win = getMainWindow();
  if (!win) return { isMaximized: false, isVisible: false };
  return windowState(win);
}
