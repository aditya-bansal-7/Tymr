import { app, BrowserWindow, dialog, nativeTheme } from 'electron';
import started from 'electron-squirrel-startup';
import { IPC } from '../shared/ipc';
import { TIMER_TICK_INTERVAL_MS } from '../shared/constants';
import { broadcast } from './broadcast';
import { closeDatabase, initDatabase } from './database';
import { createFocusRepository } from './database/focus';
import { createPomodoroRepository } from './database/pomodoro';
import { createProjectRepository } from './database/projects';
import { createSettingsRepository } from './database/settings';
import { createTaskRepository } from './database/tasks';
import { registerIpcHandlers } from './ipc/register';
import { createFocusEngine } from './services/focus-engine';
import { createPomodoroEngine } from './services/pomodoro-engine';
import { getThemeState, initTheme } from './theme';
import { createTray, destroyTray } from './tray';
import {
  createMainWindow,
  setAllowWindowClose,
  showMainWindow,
} from './window';

/**
 * Authoritative Electron main-process bootstrap. This is the only place where
 * application lifecycle handlers, the database, the timer engines and IPC are
 * wired together.
 */

let ticker: NodeJS.Timeout | null = null;
let initialized = false;

function stopTimers(): void {
  if (ticker) {
    clearInterval(ticker);
    ticker = null;
  }
}

function registerLifecycle(): void {
  app.on('second-instance', () => {
    if (initialized) showMainWindow();
  });

  app.on('activate', () => {
    // macOS: re-create the window when the dock icon is clicked.
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    } else {
      showMainWindow();
    }
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });

  app.on('before-quit', () => {
    // Allow the window to really close during shutdown (otherwise it would
    // hide to the tray and block quitting).
    setAllowWindowClose(true);
  });

  app.on('will-quit', () => {
    stopTimers();
    destroyTray();
    closeDatabase();
  });

  app.on('render-process-gone', (_event, _contents, details) => {
    console.error('[app] renderer process gone:', details.reason);
  });
}

function startApplication(): void {
  const handle = initDatabase();
  const { db } = handle;

  const tasks = createTaskRepository(db);
  const projects = createProjectRepository(db);
  const focusRepo = createFocusRepository(db);
  const pomodoroRepo = createPomodoroRepository(db);
  const settings = createSettingsRepository(db);

  initTheme(settings);

  const focusEngine = createFocusEngine({
    repo: focusRepo,
    tasks,
    onState: (state) => broadcast(IPC.focusState, state),
    onCompleted: (event) => broadcast(IPC.focusCompleted, event),
  });

  const pomodoroEngine = createPomodoroEngine({
    repo: pomodoroRepo,
    tasks,
    onState: (state) => broadcast(IPC.pomodoroState, state),
    onCompleted: (event) => broadcast(IPC.pomodoroCompleted, event),
  });

  registerIpcHandlers({
    tasks,
    projects,
    focus: focusEngine,
    pomodoro: pomodoroEngine,
    settings,
    databasePath: handle.filePath,
  });

  nativeTheme.on('updated', () => {
    broadcast(IPC.themeChanged, getThemeState());
  });

  // Recover persisted timer state before the renderer asks for it.
  focusEngine.recover();
  pomodoroEngine.recover();

  ticker = setInterval(() => {
    try {
      focusEngine.tick();
      pomodoroEngine.tick();
    } catch (error) {
      console.error('[timer] tick failed:', error);
    }
  }, TIMER_TICK_INTERVAL_MS);

  createMainWindow();

  createTray({
    showWindow: () => showMainWindow(),
    pauseFocus: () => focusEngine.pause(),
    resumeFocus: () => focusEngine.resume(),
    skipFocus: () => focusEngine.skip(),
    quit: () => app.quit(),
  });

  initialized = true;
}

export function bootstrap(): void {
  if (started) {
    app.quit();
    return;
  }

  // Only one instance may own the SQLite connection and the timer engines.
  const gotLock = app.requestSingleInstanceLock();
  if (!gotLock) {
    app.quit();
    return;
  }

  registerLifecycle();

  void app.whenReady().then(() => {
    try {
      startApplication();
    } catch (error) {
      console.error('[app] failed to start:', error);
      const message =
        error instanceof Error ? error.message : 'Unknown startup error';
      dialog.showErrorBox('TYMR failed to start', message);
      app.quit();
    }
  });
}
