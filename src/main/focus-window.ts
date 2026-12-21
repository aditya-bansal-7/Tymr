import { BrowserWindow, nativeTheme, screen, shell } from 'electron';
import path from 'node:path';
import { IPC, type FocusWindowState } from '../shared/ipc';
import {
  computeFocusBounds,
  type FocusWindowMode,
} from '../shared/focus-window';
import { broadcast } from './broadcast';
import { hasTray } from './tray';

/**
 * Single owner of the compact / expanded focus BrowserWindow.
 *
 * The window is frameless and always-on-top (configurable), loads the shared
 * renderer bundle with `#focus` so it can use the same preload API, and is
 * created lazily and reused — there is never more than one focus window.
 *
 * Closing the window only hides it while a tray icon exists; the focus timer
 * itself lives in the main-process FocusEngine and keeps running.
 */

let focusWindow: BrowserWindow | null = null;
let allowClose = false;
let expanded = false;
let alwaysOnTop = true;

export function setAllowFocusWindowClose(value: boolean): void {
  allowClose = value;
}

export function getFocusWindow(): BrowserWindow | null {
  if (focusWindow && !focusWindow.isDestroyed()) return focusWindow;
  return null;
}

export function getFocusWindowState(): FocusWindowState {
  const win = getFocusWindow();
  return {
    open: win !== null,
    visible: win?.isVisible() ?? false,
    expanded,
    alwaysOnTop,
  };
}

function notifyFocusWindowState(): void {
  broadcast(IPC.focusWindowState, getFocusWindowState());
}

export function configureFocusWindow(options: { alwaysOnTop: boolean }): void {
  alwaysOnTop = options.alwaysOnTop;
  const win = getFocusWindow();
  if (win) win.setAlwaysOnTop(alwaysOnTop, 'floating');
}

const isExternalUrl = (url: string): boolean =>
  url.startsWith('https://') || url.startsWith('http://');

function getDevServerUrl(): string | null {
  if (
    typeof MAIN_WINDOW_VITE_DEV_SERVER_URL === 'string' &&
    MAIN_WINDOW_VITE_DEV_SERVER_URL.length > 0
  ) {
    return MAIN_WINDOW_VITE_DEV_SERVER_URL;
  }
  return null;
}

function applyBounds(win: BrowserWindow, mode: FocusWindowMode): void {
  if (win.isDestroyed()) return;
  const current = win.getBounds();
  const display = screen.getDisplayMatching(current);
  const bounds = computeFocusBounds({
    mode,
    workArea: display.workArea,
    current,
  });
  win.setBounds(bounds, true);
}

export function createFocusWindow(): BrowserWindow {
  const existing = getFocusWindow();
  if (existing) return existing;

  const mode: FocusWindowMode = expanded ? 'expanded' : 'compact';
  const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const bounds = computeFocusBounds({ mode, workArea: display.workArea });

  const win = new BrowserWindow({
    ...bounds,
    show: false,
    frame: false,
    resizable: false,
    movable: true,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop,
    hasShadow: true,
    roundedCorners: true,
    title: 'TYMR Focus',
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#141619' : '#ffffff',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  focusWindow = win;
  win.setAlwaysOnTop(alwaysOnTop, 'floating');

  win.once('ready-to-show', () => {
    if (win.isDestroyed()) return;
    if (!win.isVisible()) win.show();
    win.focus();
    notifyFocusWindowState();
  });

  win.on('show', () => notifyFocusWindowState());
  win.on('hide', () => notifyFocusWindowState());

  win.on('close', (event) => {
    if (!allowClose && hasTray()) {
      // Closing the compact widget must never stop the timer.
      event.preventDefault();
      win.hide();
    }
  });

  win.on('closed', () => {
    if (focusWindow === win) focusWindow = null;
    notifyFocusWindowState();
  });

  // Same security posture as the main window: no arbitrary navigation, no
  // child windows, external links go to the system browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isExternalUrl(url)) void shell.openExternal(url);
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
    void win.loadURL(`${devServerUrl}#focus`);
  } else {
    void win.loadFile(
      path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`),
      { hash: 'focus' },
    );
  }

  return win;
}

export function showFocusWindow(
  options: { expanded?: boolean } = {},
): FocusWindowState {
  const wantExpanded = options.expanded ?? expanded;
  const existing = getFocusWindow();

  if (!existing) {
    expanded = wantExpanded;
    createFocusWindow();
    notifyFocusWindowState();
    return getFocusWindowState();
  }

  if (expanded !== wantExpanded) {
    expanded = wantExpanded;
    applyBounds(existing, wantExpanded ? 'expanded' : 'compact');
  }
  if (existing.isMinimized()) existing.restore();
  if (!existing.isVisible()) existing.show();
  existing.focus();
  notifyFocusWindowState();
  return getFocusWindowState();
}

export function hideFocusWindow(): FocusWindowState {
  const win = getFocusWindow();
  if (win && !win.isDestroyed()) win.hide();
  notifyFocusWindowState();
  return getFocusWindowState();
}

export function setFocusWindowExpanded(value: boolean): FocusWindowState {
  expanded = value;
  const win = getFocusWindow();
  if (win) applyBounds(win, value ? 'expanded' : 'compact');
  notifyFocusWindowState();
  return getFocusWindowState();
}

export function setFocusWindowAlwaysOnTop(value: boolean): FocusWindowState {
  alwaysOnTop = value;
  const win = getFocusWindow();
  if (win) win.setAlwaysOnTop(value, 'floating');
  notifyFocusWindowState();
  return getFocusWindowState();
}
