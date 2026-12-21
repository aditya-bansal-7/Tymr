import { app, BrowserWindow, Notification, dialog, nativeTheme } from 'electron';
import started from 'electron-squirrel-startup';
import { IPC } from '../shared/ipc';
import { TIMER_TICK_INTERVAL_MS } from '../shared/constants';
import { broadcast } from './broadcast';
import { closeDatabase, initDatabase } from './database';
import { createBreakRepository } from './database/breaks';
import { createFocusRepository } from './database/focus';
import { createNoteRepository } from './database/notes';
import { createPomodoroRepository } from './database/pomodoro';
import { createProjectRepository } from './database/projects';
import { createSettingsRepository } from './database/settings';
import { createSubtaskRepository } from './database/subtasks';
import { createTaskRepository } from './database/tasks';
import { createTemplateRepository } from './database/templates';
import {
  configureFocusWindow,
  setAllowFocusWindowClose,
  showFocusWindow,
} from './focus-window';
import { registerIpcHandlers } from './ipc/register';
import { createBreakEngine } from './services/break-engine';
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
    // Allow the windows to really close during shutdown (otherwise they would
    // hide to the tray and block quitting).
    setAllowWindowClose(true);
    setAllowFocusWindowClose(true);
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
  const subtasks = createSubtaskRepository(db);
  const notes = createNoteRepository(db);
  const focusRepo = createFocusRepository(db);
  const breakRepo = createBreakRepository(db);
  const pomodoroRepo = createPomodoroRepository(db);
  const templates = createTemplateRepository(db);
  const settings = createSettingsRepository(db);

  initTheme(settings);
  configureFocusWindow({
    alwaysOnTop: settings.get('focusWindowAlwaysOnTop') !== 'false',
  });

  const showDesktopNotification = (title: string, body: string): void => {
    try {
      if (Notification.isSupported()) {
        new Notification({ title, body }).show();
      }
    } catch {
      // Desktop notifications are best-effort.
    }
  };

  const focusEngine = createFocusEngine({
    repo: focusRepo,
    tasks,
    projects,
    onState: (state) => broadcast(IPC.focusState, state),
    onCompleted: (event) => {
      broadcast(IPC.focusCompleted, event);
      // Completed focus sessions update the task's tracked time in SQLite, so
      // notify every window to reload task data.
      broadcast(IPC.dataChanged, { entity: 'tasks' });
    },
    onExpired: (event) => {
      broadcast(IPC.focusExpired, event);
      showDesktopNotification(
        'Estimated time is up',
        `${event.taskTitle ?? 'Your task'} is still in progress. Choose how to continue.`,
      );
    },
    onTaskChanged: () => broadcast(IPC.dataChanged, { entity: 'tasks' }),
  });

  const breakEngine = createBreakEngine({
    repo: breakRepo,
    tasks,
    onState: (state) => broadcast(IPC.breakState, state),
    onCompleted: (event) => {
      broadcast(IPC.breakCompleted, event);
      if (event.status === 'completed') {
        showDesktopNotification(
          'Break ended',
          event.previousTaskTitle
            ? `Ready to resume "${event.previousTaskTitle}"?`
            : 'Ready to get back to work?',
        );
      }
    },
  });

  const pomodoroEngine = createPomodoroEngine({
    repo: pomodoroRepo,
    tasks,
    onState: (state) => broadcast(IPC.pomodoroState, state),
    onCompleted: (event) => broadcast(IPC.pomodoroCompleted, event),
  });

  registerIpcHandlers({
    tasks,
    subtasks,
    notes,
    projects,
    templates,
    focusRepo,
    focus: focusEngine,
    breaks: breakEngine,
    pomodoro: pomodoroEngine,
    settings,
    databasePath: handle.filePath,
  });

  nativeTheme.on('updated', () => {
    broadcast(IPC.themeChanged, getThemeState());
  });

  // Recover persisted timer state before the renderer asks for it.
  const recoveredFocus = focusEngine.recover();
  breakEngine.recover();
  pomodoroEngine.recover();

  ticker = setInterval(() => {
    try {
      focusEngine.tick();
      breakEngine.tick();
      pomodoroEngine.tick();
    } catch (error) {
      console.error('[timer] tick failed:', error);
    }
  }, TIMER_TICK_INTERVAL_MS);

  createMainWindow();

  createTray({
    showWindow: () => showMainWindow(),
    showFocusWindow: () => showFocusWindow({ expanded: false }),
    pauseFocus: () => focusEngine.pause(),
    resumeFocus: () => focusEngine.resume(),
    skipFocus: () => focusEngine.skip(),
    quit: () => app.quit(),
  });

  // If a live focus session survived an app restart, bring the compact focus
  // widget back up so the user can keep controlling it.
  if (recoveredFocus.status === 'active' || recoveredFocus.status === 'paused') {
    showFocusWindow({ expanded: false });
  }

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
