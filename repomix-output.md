This file is a merged representation of the entire codebase, combined into a single document by Repomix.

# File Summary

## Purpose
This file contains a packed representation of the entire repository's contents.
It is designed to be easily consumable by AI systems for analysis, code review,
or other automated processes.

## File Format
The content is organized as follows:
1. This summary section
2. Repository information
3. Directory structure
4. Repository files (if enabled)
5. Multiple file entries, each consisting of:
  a. A header with the file path (## File: path/to/file)
  b. The full contents of the file in a code block

## Usage Guidelines
- This file should be treated as read-only. Any changes should be made to the
  original repository files, not this packed version.
- When processing this file, use the file path to distinguish
  between different files in the repository.
- Be aware that this file may contain sensitive information. Handle it with
  the same level of security as you would the original repository.

## Notes
- Some files may have been excluded based on .gitignore rules and Repomix's configuration
- Binary files are not included in this packed representation. Please refer to the Repository Structure section for a complete list of file paths, including binary files
- Files matching patterns in .gitignore are excluded
- Files matching default ignore patterns are excluded
- Files are sorted by Git change count (files with more changes are at the bottom)

# Directory Structure
````
src/
  main/
    database.ts
    focus.ts
    index.ts
  renderer/
    features/
      dashboard/
        sidebar.tsx
      focus/
        FloatingTimer.tsx
      pomodoro/
        PomodoroTimer.tsx
    hooks/
      use-electron.ts
    stores/
      task-store.ts
    App.tsx
  shared/
    schemas/
      task-schema.ts
  index.css
  main.ts
  preload.ts
  renderer.tsx
.eslintrc.json
.gitignore
ARCHITECTURE.md
build-script.cmd
check_ts.bat
DEVELOPMENT_PLAN.md
drizzle.config.json
forge.config.ts
forge.env.d.ts
index.html
npx
package.json
project-errors.txt
README.md
run-check.cmd
tailwind.config.js
temp_versions.txt
tsconfig.json
vite.main.config.ts
vite.preload.config.ts
vite.renderer.config.mts
vite.renderer.config.mts.timestamp-1797811148000-72012596d6456.mjs
````

# Files

## File: src/main/database.ts
````typescript
import { drizzle } from "drizzle-orm/better-sqlite3";
import Database from "better-sqlite3";
import { 
  users, projects, lists, tags, taskTags, tasks, subtasks, 
  focusSessions, pomodoroSessions, taskNotes, reminders, userSettings 
} from "../shared/schemas/task-schema";

// Initialize the database
const sqlite = new Database("tymr.db", { readonly: false });
const db = drizzle(sqlite);

// Create tables if they don't exist
function createTables() {
  // Users
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16))) || substr(replace(upper(hex(randomblob(16))), ' ', '')), 1, 22)),
      name TEXT,
      email TEXT,
      created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now')),
      updated_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now'))
    );
  `);

  // Projects
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16))) || substr(replace(upper(hex(randomblob(16))), ' ', '')), 1, 22)),
      name TEXT NOT NULL,
      color TEXT DEFAULT '#3b82f6',
      icon TEXT DEFAULT 'folder',
      created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now')),
      updated_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now'))
    );
  `);

  // Lists
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS lists (
      id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16))) || substr(replace(upper(hex(randomblob(16))), ' ', '')), 1, 22)),
      name TEXT NOT NULL,
      project_id TEXT,
      order_index INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now')),
      updated_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now')),
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL
    );
  `);

  // Tags
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS tags (
      id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16))) || substr(replace(upper(hex(randomblob(16))), ' ', '')), 1, 22)),
      name TEXT NOT NULL,
      color TEXT DEFAULT '#6366f1',
      created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now'))
    );
  `);

  // Task tags junction
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS task_tags (
      task_id TEXT NOT NULL,
      tag_id TEXT NOT NULL,
      created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now')),
      PRIMARY KEY (task_id, tag_id),
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
      FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE
    );
  `);

  // Tasks
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16))) || substr(replace(upper(hex(randomblob(16))), ' ', '')), 1, 22)),
      title TEXT NOT NULL,
      description TEXT,
      status TEXT DEFAULT 'backlog',
      priority TEXT DEFAULT 'medium',
      project_id TEXT,
      list_id TEXT,
      estimated_duration INTEGER,
      actual_duration INTEGER,
      scheduled_date TEXT,
      scheduled_start_time TEXT,
      due_date TEXT,
      created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now')),
      updated_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now')),
      completed_at TEXT,
      sort_order INTEGER DEFAULT 0,
      recurrence TEXT,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL,
      FOREIGN KEY (list_id) REFERENCES lists(id) ON DELETE SET NULL
    );
  `);

  // Subtasks
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS subtasks (
      id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16))) || substr(replace(upper(hex(randomblob(16))), ' ', '')), 1, 22)),
      task_id TEXT NOT NULL,
      title TEXT NOT NULL,
      completed BOOLEAN DEFAULT 0,
      order_index INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now')),
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
    );
  `);

  // Focus sessions
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS focus_sessions (
      id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16))) || substr(replace(upper(hex(randomblob(16))), ' ', '')), 1, 22)),
      task_id TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT,
      paused_at TEXT,
      target_duration INTEGER NOT NULL,
      elapsed_time INTEGER DEFAULT 0,
      paused_duration INTEGER DEFAULT 0,
      status TEXT DEFAULT 'active',
      notes TEXT,
      created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now')),
      updated_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now')),
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
    );
  `);

  // Pomodoro sessions
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS pomodoro_sessions (
      id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16))) || substr(replace(upper(hex(randomblob(16))), ' ', '')), 1, 22)),
      task_id TEXT,
      session_type TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT,
      paused_at TEXT,
      target_duration INTEGER NOT NULL,
      elapsed_time INTEGER DEFAULT 0,
      paused_duration INTEGER DEFAULT 0,
      session_number INTEGER DEFAULT 1,
      completed_sessions INTEGER DEFAULT 0,
      status TEXT DEFAULT 'active',
      notes TEXT,
      created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now')),
      updated_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now')),
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE SET NULL
    );
  `);

  // Task notes
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS task_notes (
      id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16))) || substr(replace(upper(hex(randomblob(16))), ' ', '')), 1, 22)),
      task_id TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now')),
      updated_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now')),
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
    );
  `);

  // Reminders
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS reminders (
      id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16))) || substr(replace(upper(hex(randomblob(16))), ' ', '')), 1, 22)),
      task_id TEXT NOT NULL,
      trigger_time TEXT NOT NULL,
      message TEXT NOT NULL,
      sent BOOLEAN DEFAULT 0,
      created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now')),
      updated_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now')),
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
    );
  `);

  // User settings
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS user_settings (
      id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16))) || substr(replace(upper(hex(randomblob(16))), ' ', '')), 1, 22)),
      user_id TEXT NOT NULL,
      key TEXT NOT NULL,
      value TEXT NOT NULL,
      created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now')),
      updated_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now')),
      UNIQUE(user_id, key),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  console.log("All tables created successfully");
}

createTables();

// Export types and db for use in main process
export { db };

// Helper functions
export async function getTasks() {
  return db.select().from(tasks).orderBy(tasks.sort_order, tasks.created_at);
}

export async function getTask(id: string) {
  return db.select().from(tasks).where(tasks.id).limit(1);
}

export async function createTask(taskData: {
  title: string;
  description?: string;
  listId?: string;
  projectId?: string;
  priority?: string;
  estimatedDuration?: number;
}) {
  const [task] = await db.insert(tasks).values({
    title: taskData.title,
    description: taskData.description,
    list_id: taskData.listId,
    project_id: taskData.projectId,
    priority: taskData.priority || "medium",
    estimated_duration: taskData.estimatedDuration,
    status: taskData.listId ? getStatusForList(taskData.listId) : "backlog",
    sort_order: 0,
  }).returning();
  return task;
}

export async function updateTask(id: string, updates: Partial<Task>) {
  await db.update(tasks).set({
    ...updates,
    updated_at: new Date().toISOString(),
  }).where(tasks.id).limit(1);
}

export async function deleteTask(id: string) {
  await db.delete(tasks).where(tasks.id).limit(1);
}

export function getStatusForList(listId: string): string {
  const listNames = ["today", "this_week", "done"];
  const lower = listId.toLowerCase();
  if (lower === "done") return "done";
  if (listNames.includes(lower)) return lower;
  return "backlog";
}
````

## File: src/main/focus.ts
````typescript
import { app, BrowserWindow, ipcMain, nativeImage, Tray, Menu, nativeTheme, screen, dialog } from 'electron';
import path from 'node:path';
import started from 'electron-squirrel-startup';
import { db } from './main/database';
import { focusSessions, tasks } from './main/database';

// Handle creating/removing shortcuts on Windows when installing/uninstalling.
if (started) {
  app.quit();
}

// Database is initialized at module level

// Track created windows
const mainWindow: BrowserWindow | null = null;
const focusWindow: BrowserWindow | null = null;
const tray: Tray | null = null;
let focusInterval: NodeJS.Timeout | null = null;
let pausedTimeAccumulator = 0;
let sessionStartTime: number = 0;

// Focus state tracking
const focusState = {
  isRunning: false,
  isPaused: false,
  targetDuration: 0,
  elapsedTime: 0,
  startTime: 0,
  pausedAt: 0,
  sessionId: '',
  taskId: '',
  remainingTime: 0,
};

// Electron security configuration
const createWindow = () => {
  const mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1200,
    minHeight: 800,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.loadURL(
    MAIN_WINDOW_VITE_DEV_SERVER_URL 
      ? MAIN_WINDOW_VITE_DEV_SERVER_URL
      : `file://${path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`)}`,
  );

  // Open DevTools in development only
  if (process.env.NODE_ENV !== 'production') {
    mainWindow.webContents.openDevTools();
  }

  // Set up IPC handlers
  setupIpc(mainWindow);

  return mainWindow;
};

// Set up system tray
function setupTray() {
  const icon = nativeImage.createFromPath(
    path.join(__dirname, '../renderer/assets/tray-icon.png')
  );
  
  // Fallback to default if icon doesn't exist
  if (!icon.isEmpty()) {
    tray = new Tray(icon);
  } else {
    tray = new Tray(nativeImage.createEmpty());
  }
  
  tray.setToolTip('TYMR');
  
  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Open TYMR',
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.focus();
        }
      },
    },
    {
      label: 'Start Focus',
      click: () => {
        if (focusWindow) {
          focusWindow.show();
          focusWindow.focus();
        } else {
          startFocusSession();
        }
      },
    },
    {
      label: 'Pause Focus',
      click: () => {
        ipcMain.emit('focus:pause-from-tray');
      },
    },
    {
      label: 'Resume Focus',
      click: () => {
        ipcMain.emit('focus:resume-from-tray');
      },
    },
    {
      label: 'Show Current Task',
      click: () => {
        mainWindow?.webContents.send('focus:get-state');
      },
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => {
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);

  // Double-click to open main window
  tray.on('double-click', () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

// Start a focus session
async function startFocusSession() {
  try {
    const { taskId, duration } = await showFocusStartDialog();
    if (taskId && duration) {
      await db.insert(focusSessions).values({
        task_id: taskId,
        start_time: Date.now().toString(),
        end_time: (Date.now() + duration).toString(),
        target_duration: duration,
        elapsed_time: 0,
        paused_duration: 0,
        status: 'active',
      }).execute();
      
      focusState.isRunning = true;
      focusState.isPaused = false;
      focusState.targetDuration = duration;
      focusState.elapsedTime = 0;
      focusState.startTime = Date.now();
      focusState.sessionId = taskId;
      focusState.taskId = taskId;
      
      // Start the timer
      startFocusTimer();
      
      // Notify renderer
      mainWindow?.webContents.send('focus:session-started', {
        taskId,
        duration,
        startTime: Date.now(),
      });
    }
  } catch (err) {
    console.error('Failed to start focus session:', err);
  }
}

// Show dialog to select task and duration
async function showFocusStartDialog(): Promise<{ taskId: string; duration: number } | null> {
  const tasks = await db.select().from(tasks).where(tasks.status).limit(10);
  
  if (tasks.length === 0) {
    dialog.showErrorMessage('No tasks available. Please create a task first.');
    return null;
  }
  
  // For now, just select the first task and use 25 minutes default
  // In a full implementation, this would be a custom modal
  const task = tasks[0];
  const defaultDuration = 25 * 60 * 1000; // 25 minutes
  
  return { taskId: task.id, duration: defaultDuration };
}

// Start the focus timer using requestAnimationFrame for accuracy
function startFocusTimer() {
  if (focusInterval) {
    clearInterval(focusInterval);
  }
  
  focusState.remainingTime = focusState.targetDuration;
  focusState.startTime = Date.now() - pausedTimeAccumulator;
  
  focusInterval = setInterval(() => {
    updateFocusTimer();
  }, 1000);
}

// Update focus timer display
function updateFocusTimer() {
  const now = Date.now();
  const elapsed = now - focusState.startTime - pausedTimeAccumulator;
  focusState.elapsedTime = Math.max(0, elapsed);
  focusState.remainingTime = Math.max(0, focusState.targetDuration - elapsed);
  
  // Notify renderer of updated time
  mainWindow?.webContents.send('focus:timer-update', {
    elapsedTime: focusState.elapsedTime,
    remainingTime: focusState.remainingTime,
    isRunning: focusState.isRunning,
    isPaused: focusState.isPaused,
  });
  
  // Check if session is complete
  if (focusState.remainingTime <= 0 && focusState.isRunning) {
    completeFocusSession();
  }
}

// Pause focus session
async function pauseFocusSession() {
  if (!focusState.isRunning) return;
  
  clearInterval(focusInterval);
  focusInterval = null;
  
  // Accumulate paused time
  pausedTimeAccumulator = Date.now() - focusState.startTime;
  
  focusState.isPaused = true;
  focusState.isRunning = false;
  
  // Update database
  await db.update(focusSessions).set({
    status: 'paused',
    paused_at: Date.now().toString(),
    paused_duration: focusState.elapsedTime,
  }).where(focusSessions.id).limit(1);
  
  // Notify renderer
  mainWindow?.webContents.send('focus:paused', {
    elapsedTime: focusState.elapsedTime,
    remainingTime: focusState.remainingTime,
  });
}

// Resume focus session
async function resumeFocusSession() {
  if (!focusState.isPaused) return;
  
  // Start the timer again
  startFocusTimer();
  
  focusState.isPaused = false;
  focusState.isRunning = true;
  focusState.startTime = Date.now() - pausedTimeAccumulator;
  
  // Update database
  await db.update(focusSessions).set({
    status: 'active',
    paused_at: null,
  }).where(focusSessions.id).limit(1);
  
  // Notify renderer
  mainWindow?.webContents.send('focus:resumed', {
    elapsedTime: focusState.elapsedTime,
    remainingTime: focusState.remainingTime,
  });
}

// Complete focus session
async function completeFocusSession() {
  clearInterval(focusInterval);
  focusInterval = null;
  
  focusState.isRunning = false;
  focusState.isPaused = false;
  
  const now = Date.now();
  const elapsed = now - focusState.startTime - pausedTimeAccumulator;
  
  // Update database
  await db.update(focusSessions).set({
    status: 'completed',
    end_time: now.toString(),
    elapsed_time: elapsed,
  }).where(focusSessions.id).limit(1);
  
  // Update task actual duration
  if (focusState.taskId) {
    await db.update(tasks).set({
      actual_duration: elapsed,
    }).where(tasks.id).limit(1);
  }
  
  // Notify renderer
  mainWindow?.webContents.send('focus:completed', {
    elapsedTime: elapsed,
    taskId: focusState.taskId,
  });
  
  // Show completion notification
  // Native notification
  try {
    const notification = new Notification({
      title: 'Focus Session Complete',
      body: 'Your focus session has ended. Great work!',
    });
    notification.show();
  } catch (err) {
    console.error('Failed to show notification:', err);
  }
  
  // Reset state
  focusState.remainingTime = 0;
  focusState.elapsedTime = 0;
  pausedTimeAccumulator = 0;
}

// IPC communication setup
function setupIpc(mainWindow: BrowserWindow) {
  // Task management IPC handlers
  ipcMain.handle('task:create', async (event, taskData) => {
    const [task] = await db.insert(tasks).values({
      title: taskData.title,
      description: taskData.description,
      status: taskData.listId ? getStatusForList(taskData.listId) : "backlog",
      priority: taskData.priority || "medium",
      estimated_duration: taskData.estimatedDuration,
      sort_order: 0,
    }).returning();
    return task;
  });

  ipcMain.handle('task:update', async (event, id, updates) => {
    await db.update(tasks).set({
      ...updates,
      updated_at: new Date().toISOString(),
    }).where(tasks.id).limit(1);
    return db.select().from(tasks).where(tasks.id).limit(1);
  });

  ipcMain.handle('task:delete', async (event, id) => {
    await db.delete(tasks).where(tasks.id).limit(1);
    return { success: true };
  });

  ipcMain.handle('task:get-all', async () => {
    return db.select().from(tasks);
  });

  ipcMain.handle('task:get', async (event, id) => {
    return db.select().from(tasks).where(tasks.id).limit(1);
  });

  // Focus session IPC handlers
  ipcMain.handle('focus:start', async (event, taskId: string, targetDurationMs: number) => {
    // Create focus session record
    const [session] = await db.insert(focusSessions).values({
      task_id: taskId,
      start_time: Date.now().toString(),
      end_time: (Date.now() + targetDurationMs).toString(),
      target_duration: targetDurationMs,
      elapsed_time: 0,
      paused_duration: 0,
      status: 'active',
    }).returning();
    
    // Start the timer
    startFocusTimer();
    
    focusState.isRunning = true;
    focusState.isPaused = false;
    focusState.targetDuration = targetDurationMs;
    focusState.elapsedTime = 0;
    focusState.startTime = Date.now();
    focusState.sessionId = taskId;
    focusState.taskId = taskId;
    focusState.remainingTime = targetDurationMs;
    
    return session;
  });

  ipcMain.handle('focus:pause', async () => {
    pauseFocusSession();
    return focusState;
  });

  ipcMain.handle('focus:resume', async () => {
    resumeFocusSession();
    return focusState;
  });

  ipcMain.handle('focus:complete', async () => {
    completeFocusSession();
    return focusState;
  });

  ipcMain.handle('focus:get-state', async () => {
    return {
      ...focusState,
      remainingTime: focusState.remainingTime,
    };
  });

  // Timer reset on window focus/blur
  ipcMain.on('window:focus-gained', () => {
    // Timer continues running, no special action needed
  });

  ipcMain.on('window:focus-lost', () => {
    // Timer continues running in background
  });
}

// Helper function
function getStatusForList(listId: string): string {
  const listNames = ["today", "this_week", "done"];
  const lower = listId.toLowerCase();
  if (lower === "done") return "done";
  if (listNames.includes(lower)) return lower;
  return "backlog";
}

// Application initialization
let mainWindowRef: BrowserWindow | null = null;

app.on('ready', () => {
  mainWindowRef = createWindow();
  setupTray();
  
  // Ensure database is ready
  console.log("TYMR database initialized");
  
  // Create tables if needed
  createTables();
});

app.on('window-all-closed', () => {
  // On Windows, quit when all windows are closed
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  // On macOS, re-create window if clicked
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// Initialize database tables
function createTables() {
  // Focus sessions
  db.exec(`
    CREATE TABLE IF NOT EXISTS focus_sessions (
      id TEXT PRIMARY KEY,
      task_id TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT,
      paused_at TEXT,
      target_duration INTEGER NOT NULL,
      elapsed_time INTEGER DEFAULT 0,
      paused_duration INTEGER DEFAULT 0,
      status TEXT DEFAULT 'active',
      notes TEXT,
      created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now')),
      updated_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now')),
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
    );
  `);
  
  console.log("Focus sessions table created");
}
````

## File: src/main/index.ts
````typescript
import { app, BrowserWindow, ipcMain, nativeImage, Tray, Menu, nativeTheme, screen } from 'electron';
import path from 'node:path';
import started from 'electron-squirrel-startup';
import { db } from './main/database';
import { eq } from 'drizzle-orm';

// Handle creating/removing shortcuts on Windows when installing/uninstalling.
if (started) {
  app.quit();
}

// Database is initialized at module level

// Track created windows - use mutable ref to avoid shadowing
let mainWindowRef: BrowserWindow | null = null;
let focusWindowRef: BrowserWindow | null = null;
let tray: Tray | null = null;

// Electron security configuration
const createWindow = () => {
  const mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1200,
    minHeight: 800,
    webPreferences: {
      preload: path.join(__dirname, '.vite', 'build', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.loadURL(
    MAIN_WINDOW_VITE_DEV_SERVER_URL 
      ? MAIN_WINDOW_VITE_DEV_SERVER_URL
      : `file://${path.join(__dirname, `renderer/${MAIN_WINDOW_VITE_NAME}/index.html`)}`,
  );

  // Open DevTools in development only
  if (process.env.NODE_ENV !== 'production') {
    mainWindow.webContents.openDevTools();
  }

  // Set up IPC handlers
  setupIpc(mainWindow);

  mainWindowRef = mainWindow;
  return mainWindow;
};

// Set up system tray
function setupTray() {
  const icon = nativeImage.createFromPath(
    path.join(__dirname, 'renderer/assets/tray-icon.png')
  );
  
  // Fallback to default if icon doesn't exist
  const safeIcon = !icon.isEmpty() ? icon : nativeImage.createEmpty();
  tray = new Tray(safeIcon);
  
  tray.setToolTip('TYMR');
  
  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Open TYMR',
      click: () => {
        if (mainWindowRef) {
          mainWindowRef.show();
          mainWindowRef.focus();
        }
      },
    },
    {
      label: 'Start Focus',
      click: () => {
        if (focusWindowRef) {
          focusWindowRef.show();
          focusWindowRef.focus();
        } else {
          // Start a new focus session
          mainWindowRef?.webContents.send('focus:start', 'new-task', 25 * 60 * 1000);
        }
      },
    },
    {
      label: 'Quick Add Task',
      click: () => {
        // Send IPC to open quick capture
        mainWindowRef?.webContents.send('quick-capture:open');
      },
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => {
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);

  // Double-click to open main window
  tray.on('double-click', () => {
    if (mainWindowRef) {
      mainWindowRef.show();
      mainWindowRef.focus();
    }
  });
}

// Set up IPC communication
function setupIpc(mainWindow: BrowserWindow) {
  // Task management IPC handlers
  ipcMain.handle('task:create', async (event, taskData) => {
    const [task] = await db.insert(tasks).values({
      title: taskData.title,
      description: taskData.description,
      list_id: taskData.listId,
      project_id: taskData.projectId,
      priority: taskData.priority || "medium",
      estimated_duration: taskData.estimatedDuration,
      status: taskData.listId ? "backlog" : "backlog",
      sort_order: 0,
    }).returning();
    return task;
  });

  ipcMain.handle('task:update', async (event, id, updates) => {
    await db.update(tasks).set({
      ...updates,
      updated_at: new Date().toISOString(),
    }).where(tasks.id).limit(1);
    return db.select().from(tasks).where(tasks.id).limit(1);
  });

  ipcMain.handle('task:delete', async (event, id) => {
    await db.delete(tasks).where(tasks.id).limit(1);
    return { success: true };
  });

  ipcMain.handle('task:get-all', async () => {
    return db.select().from(tasks).orderBy(tasks.sort_order, tasks.created_at);
  });

  ipcMain.handle('task:get', async (event, id) => {
    return db.select().from(tasks).where(tasks.id).limit(1);
  });

  // Focus session IPC handlers
  ipcMain.handle('focus:start', async (event, taskId, targetDurationMs) => {
    // Calculate start time and target end time
    const now = Date.now();
    const startTime = now;
    const endTime = now + targetDurationMs;
    
    // Create focus session record
    const [session] = await db.insert(focusSessions).values({
      task_id: taskId,
      start_time: startTime.toString(),
      end_time: endTime.toString(),
      target_duration: targetDurationMs,
      elapsed_time: 0,
      paused_duration: 0,
      status: 'active',
    }).returning();
    
    // Notify renderer of session start
    mainWindow?.webContents.send('focus:session-started', session);
    
    return session;
  });

  ipcMain.handle('focus:pause', async (event) => {
    // Get current active session
    const sessions = await db.select().from(focusSessions).where(eq(focusSessions.status, 'active')).limit(1);
    if (sessions.length === 0) return null;
    
    const session = sessions[0];
    const now = Date.now();
    
    // Calculate elapsed time since start (accounting for pauses)
    let elapsed = 0;
    if (session.start_time) {
      const start = parseInt(session.start_time);
      elapsed = now - start - (parseInt(session.paused_duration) || 0);
    }
    
    await db.update(focusSessions).set({
      status: 'paused',
      paused_at: now.toString(),
      paused_duration: (parseInt(session.paused_duration) || 0) + (session.elapsed_time || 0),
      elapsed_time: 0, // Reset for display
    }).where(focusSessions.id).limit(1);
    
    // Notify renderer
    mainWindow?.webContents.send('focus:paused', session);
    
    return session;
  });

  ipcMain.handle('focus:resume', async (event) => {
    // Get current active session
    const sessions = await db.select().from(focusSessions).where(eq(focusSessions.status, 'active')).limit(1);
    if (sessions.length === 0) return null;
    
    const session = sessions[0];
    const now = Date.now();
    
    // If there was a pause, we need to account for it
    let pausedDelta = 0;
    if (session.paused_at) {
      const pausedStart = parseInt(session.paused_at);
      pausedDelta = now - pausedStart;
    }
    
    await db.update(focusSessions).set({
      status: 'active',
      paused_at: null,
      paused_duration: Math.max(0, (parseInt(session.paused_duration) || 0) - pausedDelta),
    }).where(focusSessions.id).limit(1);
    
    // Notify renderer
    mainWindow?.webContents.send('focus:resumed', session);
    
    return session;
  });

  ipcMain.handle('focus:complete', async (event) => {
    const sessions = await db.select().from(focusSessions).where(eq(focusSessions.status, 'active')).limit(1);
    if (sessions.length === 0) return null;
    
    const session = sessions[0];
    const now = Date.now();
    
    // Calculate final elapsed time
    let elapsed = 0;
    if (session.start_time) {
      const start = parseInt(session.start_time);
      const pauseAdjust = parseInt(session.paused_duration) || 0;
      elapsed = now - start - pauseAdjust;
    }
    
    await db.update(focusSessions).set({
      status: 'completed',
      end_time: now.toString(),
      elapsed_time: elapsed,
    }).where(focusSessions.id).limit(1);
    
    // Update task actual duration
    if (session.task_id) {
      await db.update(tasks).set({ actual_duration: elapsed }).where(tasks.id).limit(1);
    }
    
    // Notify renderer
    mainWindow?.webContents.send('focus:completed', session);
    
    return session;
  });

  ipcMain.handle('focus:get-state', async () => {
    const sessions = await db.select().from(focusSessions).where(eq(focusSessions.status, 'active')).limit(1);
    if (sessions.length === 0) return null;
    return sessions[0];
  });

  // Pomodoro IPC handlers
  ipcMain.handle('pomodoro:start', async (event, taskId, sessionType) => {
    const typeMap: Record<string, string> = {
      work: 'work',
      short_break: 'short_break',
      long_break: 'long_break',
    };
    
    const durationMap: Record<string, number> = {
      work: 25 * 60 * 1000, // 25 minutes
      short_break: 5 * 60 * 1000, // 5 minutes
      long_break: 15 * 60 * 1000, // 15 minutes
    };
    
    const targetDuration = durationMap[sessionType] || 25 * 60 * 1000;
    const now = Date.now();
    const startTime = now;
    const endTime = now + targetDuration;
    
    const [session] = await db.insert(pomodoroSessions).values({
      task_id: taskId,
      session_type: typeMap[sessionType] || 'work',
      start_time: startTime.toString(),
      end_time: endTime.toString(),
      target_duration: targetDuration,
      elapsed_time: 0,
      paused_duration: 0,
      session_number: 1,
      completed_sessions: 0,
      status: 'active',
    }).returning();
    
    mainWindow?.webContents.send('pomodoro:session-started', session);
    
    return session;
  });

  ipcMain.handle('pomodoro:pause', async (event) => {
    const sessions = await db.select().from(pomodoroSessions).where(eq(pomodoroSessions.status, 'active')).limit(1);
    if (sessions.length === 0) return null;
    
    const session = sessions[0];
    const now = Date.now();
    
    let elapsed = 0;
    if (session.start_time) {
      const start = parseInt(session.start_time);
      elapsed = now - start - (parseInt(session.paused_duration) || 0);
    }
    
    await db.update(pomodoroSessions).set({
      status: 'paused',
      paused_at: now.toString(),
      paused_duration: (parseInt(session.paused_duration) || 0) + (session.elapsed_time || 0),
      elapsed_time: 0,
    }).where(pomodoroSessions.id).limit(1);
    
    mainWindow?.webContents.send('pomodoro:paused', session);
    
    return session;
  });

  ipcMain.handle('pomodoro:resume', async (event) => {
    const sessions = await db.select().from(pomodoroSessions).where(eq(pomodoroSessions.status, 'active')).limit(1);
    if (sessions.length === 0) return null;
    
    const session = sessions[0];
    const now = Date.now();
    
    let pausedDelta = 0;
    if (session.paused_at) {
      const pausedStart = parseInt(session.paused_at);
      pausedDelta = now - pausedStart;
    }
    
    await db.update(pomodoroSessions).set({
      status: 'active',
      paused_at: null,
      paused_duration: Math.max(0, (parseInt(session.paused_duration) || 0) - pausedDelta),
    }).where(pomodoroSessions.id).limit(1);
    
    mainWindow?.webContents.send('pomodoro:resumed', session);
    
    return session;
  });

  ipcMain.handle('pomodoro:complete', async (event) => {
    const sessions = await db.select().from(pomodoroSessions).where(eq(pomodoroSessions.status, 'active')).limit(1);
    if (sessions.length === 0) return null;
    
    const session = sessions[0];
    const now = Date.now();
    
    let elapsed = 0;
    if (session.start_time) {
      const start = parseInt(session.start_time);
      const pauseAdjust = parseInt(session.paused_duration) || 0;
      elapsed = now - start - pauseAdjust;
    }
    
    const newCompletedSessions = (session.completed_sessions || 0) + 1;
    const isLongBreak = newCompletedSessions % 4 === 0;
    
    await db.update(pomodoroSessions).set({
      status: 'completed',
      end_time: now.toString(),
      elapsed_time: elapsed,
      completed_sessions: newCompletedSessions,
    }).where(pomodoroSessions.id).limit(1);
    
    // Notify renderer
    mainWindow?.webContents.send('pomodoro:completed', session);
    
    return session;
  });

  ipcMain.handle('pomodoro:get-state', async () => {
    const sessions = await db.select().from(pomodoroSessions).where(eq(pomodoroSessions.status, 'active')).limit(1);
    if (sessions.length === 0) return null;
    return sessions[0];
  });

  // Window management IPC handlers
  ipcMain.handle('window:minimize', async () => {
    if (mainWindow) {
      mainWindow.minimize();
    }
  });

  ipcMain.handle('window:maximize', async () => {
    if (mainWindow) {
      if (mainWindow.isMaximized()) {
        mainWindow.unmaximize();
      } else {
        mainWindow.maximize();
      }
    }
  });

  ipcMain.handle('window:close', async () => {
    // Don't quit - minimize to tray instead
    if (mainWindow) {
      mainWindow.hide();
    }
    return { success: true, minimizedToTray: true };
  });

  ipcMain.handle('tray:get-state', async () => {
    return { trayExists: tray !== null };
  });

  // Quick capture IPC handler
  ipcMain.handle('quick-capture:open', async () => {
    mainWindow?.webContents.send('quick-capture:open-native');
  });

  // Theme toggle
  ipcMain.handle('theme:toggle', async () => {
    if (nativeTheme.isDark()) {
      nativeTheme.themeSource('light');
    } else {
      nativeTheme.themeSource('dark');
    }
    return nativeTheme.isDark();
  });

  // IPC error handling for unknown channels
  ipcMain.on('unknown-channel', (event, ...args) => {
    console.warn(`Unknown IPC channel called: ${args}`);
  });
};

// Application initialization
let mainWindowRef: BrowserWindow | null = null;

app.on('ready', () => {
  mainWindowRef = createWindow();
  setupTray();
  
  // Ensure database is ready
  console.log("TYMR database initialized");
});

app.on('window-all-closed', () => {
  // On Windows, quit when all windows are closed (unless tray is active)
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  // On macOS, re-create window if clicked
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
````

## File: src/renderer/features/dashboard/sidebar.tsx
````typescript
import React, { useState, useCallback } from "react";
import { 
  ChevronDown, 
  ChevronUp, 
  Plus, 
  Trash, 
  Edit, 
  Move, 
  CheckCircle, 
  XCircle,
  Folder,
  Tag,
  Calendar,
  Clock,
  Flag,
  Star,
  FolderOpen,
  LogOut,
  Settings,
  HelpCircle
} from "lucide-react";

export const Sidebar = () => {
  const [expanded, setExpanded] = useState(true);
  
  const sections = [
    { id: "inbox", label: "Inbox", icon: Folder },
    { id: "backlog", label: "Backlog", icon: Folder },
    { id: "this-week", label: "This Week", icon: Calendar },
    { id: "today", label: "Today", icon: CheckCircle },
    { id: "upcoming", label: "Upcoming", icon: Clock },
    { id: "completed", label: "Completed", icon: XCircle },
    { id: "projects", label: "Projects", icon: FolderOpen },
    { id: "reports", label: "Reports", icon: LogOut },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  return (
    <div className="bg-white dark:bg-gray-800 h-screen w-16 border-r border-gray-200 dark:border-gray-700 p-4 flex flex-col items-center overflow-y-auto">
      <div className="mb-6 text-center">
        <h1 className="text-lg font-bold text-gray-900 dark:text-white">TYMR</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Productivity</p>
      </div>
      
      <nav className="flex flex-col space-y-2">
        {sections.map((section) => (
          <button
            key={section.id}
            onClick={() => window.location.hash = section.id}
            className={`flex items-center justify-center w-full py-2 px-2 rounded-md text-sm font-medium transition-colors hover:bg-gray-100 dark:hover:bg-gray-700 ${expanded ? '' : 'hidden'}`}
            aria-label={section.label}
          >
            <section.icon className="w-4 h-4 mr-3" />
            <span className="hidden md:block">{section.label}</span>
          </button>
        ))}
      </nav>
      
      {/* Quick actions at bottom */}
      <div className="mt-auto pt-4 border-t border-gray-200 dark:border-gray-700 w-full">
        <button 
          onClick={() => window.location.hash = 'quick-add'}
          className="flex items-center justify-center w-full py-2 px-2 rounded-md text-sm font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900"
          aria-label="Quick add task"
        >
          <Plus className="w-4 h-4 mr-2" />
          Quick Add
        </button>
      </div>
    </div>
  );
};

export const TaskList = ({ tasks, onToggle, onDelete, onEdit, onReorder }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [dragIndex, setDragIndex] = useState(null);

  const handleDragStart = useCallback((e, index) => {
    setIsDragging(true);
    setDragIndex(index);
  }, []);

  const handleDragOver = useCallback((e, index) => {
    e.preventDefault();
    setDragIndex(index);
  }, []);

  const handleDragEnd = useCallback(() => {
    setIsDragging(false);
    setDragIndex(null);
  }, []);

  const sortedTasks = tasks.sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));

  return (
    <div 
      className="space-y-2"
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
    >
      {sortedTasks.map((task, index) => (
        <div
          key={task.id}
          className={`flex items-center justify-between px-4 py-3 rounded-md transition-colors ${isDragging && dragIndex === index ? 'bg-gray-100/50' : ''} ${task.status === 'done' ? 'opacity-50' : ''} ${isDragging ? 'pointer-events-none' : ''}`}
          draggable={!isDragging}
          onDragStart={(e) => handleDragStart(e, index)}
          onDragOver={(e) => handleDragOver(e, index)}
        >
          <div className="flex items-center gap-3">
            <div 
              className={`flex items-center gap-2 ${task.status === 'done' ? 'line-through text-gray-400' : ''}`}
            >
              <input
                type="checkbox"
                checked={task.status === 'done'}
                onChange={(e) => onToggle(task.id, e.target.checked)}
                className="w-4 h-4 rounded border-gray-500 dark:border-gray-400 cursor-pointer"
              />
              <span 
                className="flex-1"
                onClick={(e) => e.stopPropagation()}
              >
                {task.title}
              </span>
            </div>
            
            <div className="text-xs text-gray-500 dark:text-gray-400">
              {task.priority ? (
                <Flag className="w-2 h-2" />
                {task.priority}
              ) : null}
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {task.estimated_duration ? `${task.estimated_duration}m` : ''}
            </span>
            <button
              onClick={(e) => onEdit(task.id)}
              className="text-blue-600 text-sm hover:underline"
              aria-label="Edit task"
            >
              <Edit className="w-3 h-3" />
            </button>
            <button
              onClick={(e) => onDelete(task.id)}
              className="text-red-600 text-sm hover:underline"
              aria-label="Delete task"
            >
              <Trash className="w-3 h-3" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};

export const TaskCreationForm = ({ onCreate, isOpen, setIsOpen }) => {
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState("medium");
  const [selectedList, setSelectedList] = useState("backlog");
  const [estimatedDuration, setEstimatedDuration] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    
    onCreate({
      title,
      priority,
      listId: selectedList,
      estimatedDuration: estimatedDuration ? parseInt(estimatedDuration) : undefined,
    });
    
    setTitle("");
    setEstimatedDuration("");
    setIsOpen(false);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-800 rounded-lg p-6 w-full max-w-md shadow-xl transform scale-95 animate-in">
        <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4">Quick Add Task</h2>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Task Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What needs to be done?"
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400"
              required
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Priority
            </label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Estimated Duration (minutes)
            </label>
            <input
              type="number"
              value={estimatedDuration}
              onChange={(e) => setEstimatedDuration(e.target.value)}
              placeholder="e.g., 30"
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400"
              max="480"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              List
            </label>
            <select
              value={selectedList}
              onChange={(e) => setSelectedList(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-500"
            >
              <option value="backlog">Backlog</option>
              <option value="this_week">This Week</option>
              <option value="today">Today</option>
              <option value="completed">Completed</option>
            </select>
          </div>
          
          <div className="flex gap-3">
            <button
              type="submit"
              className="flex-1 bg-blue-600 text-white py-2 px-4 rounded-md font-medium hover:bg-blue-700 transition-colors"
              type="button"
            >
              Add Task
            </button>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="flex-1 bg-gray-200 dark:bg-gray-600 text-gray-800 dark:text-gray-200 py-2 px-4 rounded-md font-medium hover:bg-gray-300 dark:hover:bg-gray-500 transition-colors"
              type="button"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
````

## File: src/renderer/features/focus/FloatingTimer.tsx
````typescript
import React, { useState, useEffect, useRef } from "react";
import { useStore } from "../stores/task-store";
import { useElectron } from "../hooks/use-electron";
import { 
  Timer, 
  Pause, 
  Play, 
  Skip, 
  CheckCircle,
  XCircle,
  Info,
  Settings,
  Moon,
  Sun,
  MoonStars,
  Sunrise
} from "lucide-react";

export const FloatingTimer = () => {
  const { 
    focusState, 
    toggleTask, 
    getTasks, 
    refreshTasks 
  } = useStore();
  
  const { 
    send: ipcSend, 
    on: ipcOn 
  } = useElectron();
  
  const [isMounted, setIsMounted] = useState(false);
  const timerRef = useRef<number | null>(null);
  const windowRef = useRef<HTMLDivElement>(null);
  
  // Window drag state
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  
  // Get current focus session state from store
  const currentSession = useStore(state => 
    state.tasks.get(focusState.currentTaskId) || null
  );
  
  // IPC listeners for focus state updates
  useEffect(() => {
    const unsubscribeTick = ipcOn('focus:timer-tick', (_, elapsed, remaining) => {
      // Update local state for display
    });
    
    const unsubscribeState = ipcOn('focus:session-started', (_, session) => {
      // Session started - timer already running in main process
    });
    
    const unsubscribePause = ipcOn('focus:paused', (_, session) => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    });
    
    const unsubscribeResume = ipcOn('focus:resumed', (_, session) => {
      startTimer();
    });
    
    const unsubscribeComplete = ipcOn('focus:completed', (_, session) => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      // Show completion notification
      // Native notification handled in main process
    });
    
    return () => {
      unsubscribeTick();
      unsubscribeState();
      unsubscribePause();
      unsubscribeResume();
      unsubscribeComplete();
    };
  }, [ipcOn]);
  
  useEffect(() => {
    setIsMounted(true);
  }, []);
  
  const startTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    
    let startTime = Date.now();
    let pausedDuration = 0;
    let isPaused = false;
    
    timerRef.current = setInterval(() => {
      if (isPaused) return;
      
      const now = Date.now();
      const elapsed = now - startTime - pausedDuration;
      const remaining = Math.max(0, focusState.targetDuration - elapsed);
      
      if (remaining <= 0) {
        clearInterval(timerRef.current!);
        ipcSend('focus:complete');
        return;
      }
    }, 100);
  };
  
  useEffect(() => {
    if (!isMounted) return;
    
    // Start timer when focus state changes
    const handleSessionStart = () => {
      startTimer();
    };
    
    // Listen for session state changes from main process
    const checkSession = () => {
      // Check if there's an active session
      // The timer is driven by main process timestamps
    };
    
    // Initial check
    checkSession();
    
    return () => {
      // Cleanup
    };
  }, [isMounted, focusState, startTimer, ipcSend]);
  
  // Handle window close - minimize to tray instead
  const handleClose = () => {
    // In a real app, this would minimize to tray
    // For now, just close the floating window
    // windowRef.current?.remove();
  };
  
  if (!isMounted) return null;
  
  return (
    <div 
      ref={windowRef}
      className="fixed bottom-4 left-1/2 -translate-x-1/2 bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-2xl border border-gray-200 dark:border-gray-700 z-50 transform transition-all duration-500"
      style={{ maxWidth: 300 }}
      onMouseDown={(e) => {
        if (e.target.tagName === 'BUTTON' || e.target.tagName === 'svg') return;
        setIsDragging(true);
        setDragOffset({
          x: e.clientX - windowRef.current?.offsetLeft || 0,
          y: e.clientY - windowRef.current?.offsetTop || 0,
        });
        }}
      onMouseUp={() => setIsDragging(false)}
      onMouseMove={(e) => {
        if (!isDragging || !windowRef.current) return;
        windowRef.current.style.left = `${e.clientX - dragOffset.x}px`;
        windowRef.current.style.top = `${e.clientY - dragOffset.y}px`;
      }}
    >
      <div className="flex items-center justify-between mb-4">
        <span className="text-sm text-gray-500 dark:text-gray-400">
          {focusState.currentTaskTitle || 'Focus'}
        </span>
        <button onClick={handleClose} className="text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300">
          <XCircle className="w-4 h-4" />
        </button>
      </div>
      
      <div className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
        {formatTime(focusState.remainingTime)}
      </div>
      
      <div className="text-xs text-gray-500 dark:text-gray-400 mb-4">
        {focusState.currentTaskTitle || 'Select a task to focus on'}
      </div>
      
      <div className="flex gap-3">
        <button
          onClick={() => ipcSend('focus:pause')}
          disabled={!focusState.isRunning || focusState.isPaused}
          className="flex-1 py-2 px-3 rounded-md border border-gray-300 dark:border-gray-600 text-sm font-medium hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
        >
          <Pause className="w-4 h-4 mr-2" />
          Pause
        </button>
        
        <button
          onClick={() => ipcSend('focus:resume')}
          disabled={!focusState.isPaused}
          className="flex-1 py-2 px-3 rounded-md border border-gray-300 dark:border-gray-600 text-sm font-medium hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
        >
          <Play className="w-4 h-4 mr-2" />
          Resume
        </button>
      </div>
      
      <div className="mt-4 flex gap-2">
        <button
          onClick={() => ipcSend('focus:skip')}
          className="flex-1 py-2 px-3 rounded-md border border-gray-300 dark:border-gray-600 text-xs font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
        >
          <Skip className="w-3 h-3 mr-1" />
          Skip
        </button>
        
        <button
          onClick={() => ipcSend('focus:complete')}
          className="flex-1 py-2 px-3 rounded-md border border-gray-300 dark:border-gray-600 text-xs font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
        >
          <CheckCircle className="w-3 h-3 mr-1" />
          Done
        </button>
      </div>
    </div>
  );
};

const formatTime = (ms: number) => {
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
};
````

## File: src/renderer/features/pomodoro/PomodoroTimer.tsx
````typescript
import React, { useState, useEffect, useRef } from "react";
import { useStore } from "../stores/task-store";
import { useElectron } from "../hooks/use-electron";
import { 
  Timer, 
  Play, 
  Pause, 
  Skip,
  CheckCircle,
  XCircle,
  Flag,
  Clock,
  History,
  Settings,
  Moon,
  Sun,
  MoonStars,
  Sunrise
} from "lucide-react";

export const PomodoroTimer = () => {
  const { 
    focusState, 
    toggleTask, 
    getTasks, 
    refreshTasks 
  } = useStore();
  
  const { 
    send: ipcSend, 
    on: ipcOn 
  } = useElectron();
  
  const [isMounted, setIsMounted] = useState(false);
  const timerRef = useRef<number | null>(null);
  const sessionRef = useRef<object | null>(null);
  
  // Pomodoro state
  const [sessionType, setSessionType] = useState<'work' | 'short_break' | 'long_break'>('work');
  const [sessionCount, setSessionCount] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [remainingTime, setRemainingTime] = useState(25 * 60 * 1000); // 25 min default
  
  // Default durations
  const durations = {
    work: 25 * 60 * 1000,
    short_break: 5 * 60 * 1000,
    long_break: 15 * 60 * 1000,
  };
  
  // IPC listeners for pomodoro state updates
  useEffect(() => {
    const unsubscribeTick = ipcOn('pomodoro:timer-tick', (_, elapsed, remaining, type) => {
      setElapsedTime(elapsed);
      setRemainingTime(remaining);
      setSessionType(type);
    });
    
    const unsubscribeStart = ipcOn('pomodoro:session-started', (_, session) => {
      setSessionType(session.session_type);
      setSessionCount(session.session_number);
      setIsRunning(true);
      setIsPaused(false);
      setRemainingTime(session.target_duration);
    });
    
    const unsubscribePause = ipcOn('pomodoro:paused', (_, session) => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setIsPaused(true);
      setIsRunning(false);
    });
    
    const unsubscribeResume = ipcOn('pomodoro:resumed', (_, session) => {
      startTimer();
      setIsPaused(false);
      setIsRunning(true);
    });
    
    const unsubscribeComplete = ipcOn('pomodoro:completed', (_, session) => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setIsRunning(false);
      setIsPaused(false);
      
      // Handle session transition
      const newCompletedCount = (session.completed_sessions || 0) + 1;
      setSessionCount(newCompletedCount);
      
      // Determine next session type
      const isLongBreak = newCompletedCount % 4 === 0;
      const nextType = isLongBreak ? 'long_break' : 'short_break';
      setSessionType(nextType);
      
      if (newCompletedCount >= 4) {
        // All 4 work sessions done, reset
        setSessionCount(0);
      }
    });
    
    return () => {
      unsubscribeTick();
      unsubscribeStart();
      unsubscribePause();
      unsubscribeResume();
      unsubscribeComplete();
    };
  }, [ipcOn, setSessionType, setSessionCount, setIsRunning, setIsPaused, setRemainingTime]);
  
  useEffect(() => {
    setIsMounted(true);
  }, []);
  
  const startTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    
    let startTime = Date.now() - elapsedTime;
    let pausedDuration = 0;
    let isPaused = false;
    
    timerRef.current = setInterval(() => {
      if (isPaused) return;
      
      const now = Date.now();
      const elapsed = now - startTime - pausedDuration;
      const remaining = Math.max(0, durations[sessionType] - elapsed);
      
      setElapsedTime(elapsed);
      setRemainingTime(remaining);
      
      if (remaining <= 0) {
        clearInterval(timerRef.current!);
        ipcSend('pomodoro:complete');
        return;
      }
    }, 100);
  };
  
  const togglePause = () => {
    if (isRunning) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setIsPaused(true);
      setIsRunning(false);
      pausedDuration = elapsedTime;
      ipcSend('pomodoro:pause');
    } else {
      startTimer();
      setIsRunning(true);
      setIsPaused(false);
      ipcSend('pomodoro:resume');
    }
  };
  
  const skipSession = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsRunning(false);
    setIsPaused(false);
    ipcSend('pomodoro:skip');
  };
  
  const completeSession = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsRunning(false);
    setIsPaused(false);
    ipcSend('pomodoro:complete');
  };
  
  useEffect(() => {
    // Cleanup on unmount
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, []);
  
  return (
    <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-2xl border border-gray-200 dark:border-gray-700 max-w-sm w-full">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-medium text-gray-900 dark:text-white">
          {sessionType === 'work' ? 'Pomodoro' : sessionType === 'short_break' ? 'Short Break' : 'Long Break'}
        </h2>
        <button
          onClick={skipSession}
          disabled={!isRunning}
          className="p-2 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
          aria-label="Skip session"
        >
          <Skip className="w-4 h-4" />
        </button>
      </div>
      
      <div className="text-4xl font-bold text-gray-900 dark:text-white mb-2">
        {formatTime(remainingTime)}
      </div>
      
      <div className="text-xs text-gray-500 dark:text-gray-400 mb-4">
        {sessionType === 'work' ? 'Focus time' : `${sessionType === 'short_break' ? 'Short break' : 'Long break'} (${sessionCount}/4 complete)`}
      </div>
      
      <div className="flex gap-3">
        <button
          onClick={togglePause}
          disabled={isPaused && !isRunning}
          className="flex-1 py-2 px-4 rounded-md border border-gray-300 dark:border-gray-600 text-sm font-medium hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors bg-blue-600 text-white disabled:bg-gray-500 disabled:text-gray-300"
        >
          {isRunning ? (isPaused ? <Play className="w-4 h-4 mr-2" /> : <Pause className="w-4 h-4 mr-2" />) : <Play className="w-4 h-4 mr-2" />}
          {isRunning ? (isPaused ? 'Resume' : 'Pause') : 'Start'}
        </button>
        
        <button
          onClick={completeSession}
          disabled={!isRunning}
          className="flex-1 py-2 px-4 rounded-md border border-gray-300 dark:border-gray-600 text-sm font-medium hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
        >
          <CheckCircle className="w-4 h-4 mr-1" />
          Complete
        </button>
      </div>
    </div>
  );
};

const formatTime = (ms: number) => {
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
};
````

## File: src/renderer/hooks/use-electron.ts
````typescript
import { useContextBridge } from "./context-bridge";

// useElectron hook - safely exposes Electron APIs to renderer
// with context isolation protection
export const useElectron = () => {
  const { electron } = useContextBridge();
  
  return {
    // IPC send - sends message to main process
    send: (channel: string, ...args: any[]) => {
      if (electron && electron.send) {
        electron.send(channel, ...args);
      } else {
        console.warn(`electron.send not available for channel: ${channel}`);
      }
    },
    
    // IPC invoke - sends message and waits for response
    invoke: async (channel: string, ...args: any[]) => {
      if (electron && electron.invoke) {
        return await electron.invoke(channel, ...args);
      } else {
        console.warn(`electron.invoke not available for channel: ${channel}`);
        return null;
      }
    },
    
    // IPC on - listens for one-time message
    on: (channel: string, callback: (...args: any[]) => void) => {
      if (electron && electron.on) {
        electron.on(channel, callback);
        return () => {
          if (electron && electron.removeListener) {
            electron.removeListener(channel, callback);
          }
        };
      }
    },
    
    // IPC once - listens for one message only
    once: (channel: string, callback: (...args: any[]) => void) => {
      if (electron && electron.once) {
        electron.once(channel, callback);
      }
    },
    
    // Remove all listeners
    removeAllListeners: () => {
      if (electron && electron.removeAllListeners) {
        electron.removeAllListeners();
      }
    },
  };
};

// Context bridge - safely connects renderer to preload
// This replaces direct ipcRenderer access
export const useContextBridge = () => {
  const electron = (window as any).electron;
  
  if (!electron) {
    console.error("Electron context bridge not available. contextIsolation may be disabling ipcRenderer.");
    return { send: () => {}, invoke: async () => null, on: () => {}, once: () => {}, removeAllListeners: () => {} };
  }
  
  return { electron };
};
````

## File: src/renderer/stores/task-store.ts
````typescript
import create from "zustand";
import { getTasks, createTask, updateTask, deleteTask as delTask } from "../main/database";

export type Task = {
  id: string;
  title: string;
  description?: string;
  status: "backlog" | "this_week" | "today" | "done";
  priority?: "low" | "medium" | "high" | "urgent";
  project_id?: string;
  list_id?: string;
  estimated_duration?: number;
  actual_duration?: number;
  scheduled_date?: string;
  scheduled_start_time?: string;
  due_date?: string;
  created_at: string;
  updated_at: string;
  completed_at?: string;
  sort_order: number;
  recurrence?: string;
};

type TaskState = {
  tasks: Map<string, Task>;
  loading: boolean;
  error: string | null;
  refreshTasks: () => Promise<void>;
  addTask: (taskData: {
    title: string;
    description?: string;
    priority?: "low" | "medium" | "high" | "urgent";
    listId?: string;
    estimatedDuration?: number;
  }) => Promise<void>;
  toggleTask: (id: string, completed: boolean) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  editTask: (id: string, updates: Partial<{
    title: string;
    description: string;
    priority: "low" | "medium" | "high" | "urgent";
    listId: string;
    estimatedDuration: number;
  }>) => Promise<void>;
};

export const useStore = create<TaskState>((set, get) => ({
  tasks: new Map(),
  loading: true,
  error: null,

  refreshTasks: async () => {
    set({ loading: true, error: null });
    try {
      const dbTasks = await getTasks();
      const taskMap = new Map(dbTasks.map(t => [t.id, { ...t }]));
      set({ tasks: taskMap, loading: false });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : "Failed to load tasks", loading: false });
    }
  },

  addTask: async (taskData) => {
    set({ loading: true, error: null });
    try {
      await createTask({
        title: taskData.title,
        description: taskData.description,
        priority: taskData.priority,
        listId: taskData.listId,
        estimatedDuration: taskData.estimatedDuration,
      });
      await getTasks();
      set(state => {
        const map = new Map(state.tasks);
        // We'll reload via refreshTasks, but for immediate UI update:
        return { loading: false };
      });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : "Failed to add task", loading: false });
      throw err;
    }
  },

  toggleTask: async (id, completed) => {
    set({ loading: true, error: null });
    try {
      await updateTask(id, { 
        status: completed ? "done" : "backlog",
        updated_at: new Date().toISOString(),
        completed_at: completed ? new Date().toISOString() : undefined,
      });
      await getTasks();
      set(state => {
        const map = new Map(state.tasks);
        if (map.has(id)) {
          map.get(id)!.status = completed ? "done" : "backlog";
          map.get(id)!.completed_at = completed ? new Date().toISOString() : undefined;
          map.get(id)!.updated_at = new Date().toISOString();
        }
        return { loading: false, tasks: map };
      });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : "Failed to toggle task", loading: false });
      throw err;
    }
  },

  deleteTask: async (id) => {
    set({ loading: true, error: null });
    try {
      await delTask(id);
      await getTasks();
      set(state => {
        const map = new Map(state.tasks);
        map.delete(id);
        return { loading: false, tasks: map };
      });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : "Failed to delete task", loading: false });
      throw err;
    }
  },

  editTask: async (id, updates) => {
    set({ loading: true, error: null });
    try {
      await updateTask(id, {
        ...updates,
        updated_at: new Date().toISOString(),
      });
      await getTasks();
      set(state => {
        const map = new Map(state.tasks);
        if (map.has(id)) {
          map.get(id)!.title = updates.title || map.get(id)!.title;
          map.get(id)!.description = updates.description !== undefined ? updates.description : map.get(id)!.description;
          map.get(id)!.priority = updates.priority || map.get(id)!.priority;
          map.get(id)!.list_id = updates.listId || map.get(id)!.list_id;
          map.get(id)!.estimated_duration = updates.estimatedDuration !== undefined ? updates.estimatedDuration : map.get(id)!.estimated_duration;
          map.get(id)!.updated_at = new Date().toISOString();
        }
        return { loading: false, tasks: map };
      });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : "Failed to edit task", loading: false });
      throw err;
    }
  },
}));
````

## File: src/renderer/App.tsx
````typescript
import React, { useState, useEffect, useCallback } from "react";
import { 
  Sidebar, 
  TaskList, 
  TaskCreationForm 
} from "./features/dashboard/sidebar";
import { PomodoroTimer } from "./features/pomodoro/PomodoroTimer";
import { 
  ChevronDown, 
  ChevronUp 
} from "lucide-react";
import { useStore } from "./stores/task-store";

// Task status mapping
const STATUS_LABELS = {
  backlog: "Backlog",
  this_week: "This Week", 
  today: "Today",
  done: "Done"
};

const PRIORITY_COLORS = {
  low: "text-green-500",
  medium: "text-yellow-500",
  high: "text-orange-500",
  urgent: "text-red-500"
};

export const App = () => {
  const { 
    tasks, 
    loading, 
    error, 
    toggleTask, 
    deleteTask: delTask, 
    editTask,
    addTask,
    refreshTasks
  } = useStore();

  // Load tasks on mount
  useEffect(() => {
    refreshTasks();
  }, [refreshTasks]);

  const handleCreate = useCallback(async (taskData: {
    title: string;
    description?: string;
    priority?: string;
    listId?: string;
    estimatedDuration?: number;
  }) => {
    await addTask(taskData);
    refreshTasks();
  }, [addTask, refreshTasks]);

  const handleToggle = useCallback(async (id: string, completed: boolean) => {
    await toggleTask(id, completed);
    refreshTasks();
  }, [toggleTask, refreshTasks]);

  const handleDelete = useCallback(async (id: string) => {
    await delTask(id);
    refreshTasks();
  }, [delTask, refreshTasks]);

  const handleEdit = useCallback(async (id: string, updates: Partial<{
    title: string;
    description: string;
    priority: string;
    listId: string;
    estimatedDuration: number;
  }>) => {
    await editTask(id, updates);
    refreshTasks();
  }, [editTask, refreshTasks]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 dark:bg-gray-900 flex items-center justify-center">
        <p className="text-gray-500">Loading tasks...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-red-100 dark:bg-gray-800 p-8 text-red-800">
        <h2 className="text-2xl font-bold mb-4">Error</h2>
        <p className="text-lg">{error}</p>
        <button 
          onClick={() => refreshTasks()}
          className="mt-4 bg-blue-500 text-white px-4 py-2 rounded-md hover:bg-blue-600"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark-bg-gray-950">
      <Sidebar />
      
      <main className="flex-1 overflow-y-auto p-6">
        <div className="max-w-7xl mx-auto">
          
          {/* Header area */}
          <header className="mb-6">
            <h1 className="text-3xl font-extrabold text-gray-900 dark:text-white">
              TYMR
            </h1>
            <p className="text-gray-500 dark:text-gray-400 mt-1">Plan → Focus → Execute → Review</p>
          </header>
          
          {/* Pomodoro Timer */}
          <PomodoroTimer />
          
          {/* Tasks grid by status */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            
            {/* Today Tasks */}
            <div key="today" className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-sm border border-gray-200 dark:border-gray-700">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
                  {STATUS_LABELS.today} {tasks[todayKey]?.length || 0} tasks
                </h2>
                <button
                  onClick={() => window.location.hash = 'quick-add'}
                  className="text-blue-600 text-sm hover:underline flex items-center gap-1"
                  aria-label="Add task to today"
                >
                  <Plus className="w-3 h-3" />
                  Add
                </button>
              </div>
              <TaskList 
                tasks={tasks[todayKey] || []} 
                onToggle={handleToggle} 
                onDelete={handleDelete} 
                onEdit={handleEdit} 
              />
            </div>
            
            {/* This Week Tasks */}
            <div key="this_week" className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-sm border border-gray-200 dark:border-gray-700">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
                  {STATUS_LABELS["this_week"]} {tasks[thisWeekKey]?.length || 0} tasks
                </h2>
                <button
                  onClick={() => window.location.hash = 'quick-add'}
                  className="text-blue-600 text-sm hover:underline flex items-center gap-1"
                  aria-label="Add task to this week"
                >
                  <Plus className="w-3 h-3" />
                  Add
                </button>
              </div>
              <TaskList 
                tasks={tasks[thisWeekKey] || []} 
                onToggle={handleToggle} 
                onDelete={handleDelete} 
                onEdit={handleEdit} 
              />
            </div>
            
            {/* Backlog Tasks */}
            <div key="backlog" className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-sm border border-gray-200 dark:border-gray-700">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
                  Backlog {tasks.backlogKey?.length || 0} tasks
                </h2>
                <button
                  onClick={() => window.location.hash = 'quick-add'}
                  className="text-blue-600 text-sm hover:underline flex items-center gap-1"
                  aria-label="Add task to backlog"
                >
                  <Plus className="w-3 h-3" />
                  Add
                </button>
              </div>
              <TaskList 
                tasks={tasks.backlogKey || []} 
                onToggle={handleToggle} 
                onDelete={handleDelete} 
                onEdit={handleEdit} 
              />
            </div>
            
            {/* Completed Tasks */}
            <div key="done" className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-sm border border-gray-200 dark:border-gray-700">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
                  Done {tasks.doneKey?.length || 0} tasks
                </h2>
              </div>
              <TaskList 
                tasks={tasks.doneKey || []} 
                onToggle={handleToggle} 
                onDelete={handleDelete} 
                onEdit={handleEdit} 
              />
            </div>
            
          </div>
          
          {/* Quick Add floating form */}
          <TaskCreationForm onCreate={handleCreate} />
          
        </div>
      </main>
    </div>
  );
};

// Helper to get task keys by status
const todayKey = "today";
const thisWeekKey = "this_week";
const backlogKey = "backlog";
const doneKey = "done";
````

## File: src/shared/schemas/task-schema.ts
````typescript
import {
  sqliteTable,
  text,
  integer,
  real,
  boolean,
  primaryKey,
} from "drizzle-orm/sqlite-core";
import { type InferModel } from "drizzle-orm";

// Users table - application user settings
export const users = sqliteTable("users", {
  id: text("id").primaryKey().defaultRandom(),
  name: text("name"),
  email: text("email"),
  created_at: text("created_at").default(new Date().toISOString()),
  updated_at: text("updated_at").default(new Date().toISOString()),
});

// Projects table - project organization
export const projects = sqliteTable("projects", {
  id: text("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  color: text("color").default("#3b82f6"),
  icon: text("icon").default("folder"),
  created_at: text("created_at").default(new Date().toISOString()),
  updated_at: text("updated_at").default(new Date().toISOString()),
});

// Lists - task lists (Inbox, Backlog, Today, etc.)
export const lists = sqliteTable("lists", {
  id: text("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  project_id: text("project_id"),
  order_index: integer("order_index").default(0),
  created_at: text("created_at").default(new Date().toISOString()),
  updated_at: text("updated_at").default(new Date().toISOString()),
});

// Tags table
export const tags = sqliteTable("tags", {
  id: text("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  color: text("color").default("#6366f1"),
  created_at: text("created_at").default(new Date().toISOString()),
});

// Task tags - many-to-many junction
export const taskTags = sqliteTable("task_tags", {
  task_id: text("task_id").notNull(),
  tag_id: text("tag_id").notNull(),
  created_at: text("created_at").default(new Date().toISOString()),
}, (t) => ({
  pk: primaryKey({ columns: [t.task_id, t.tag_id] })),
});

// Tasks table - main task table
export const tasks = sqliteTable("tasks", {
  id: text("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  description: text("description"),
  status: text("status").default("backlog"), // backlog, this_week, today, done
  priority: text("priority").default("medium"), // low, medium, high, urgent
  project_id: text("project_id"),
  list_id: text("list_id"),
  estimated_duration: integer("estimated_duration"), // in minutes
  actual_duration: integer("actual_duration"), // in minutes
  scheduled_date: text("scheduled_date"), // YYYY-MM-DD format
  scheduled_start_time: text("scheduled_start_time"), // HH:MM format
  due_date: text("due_date"), // YYYY-MM-DD format
  created_at: text("created_at").default(new Date().toISOString()),
  updated_at: text("updated_at").default(new Date().toISOString()),
  completed_at: text("completed_at"),
  sort_order: integer("sort_order").default(0),
  recurrence: text("recurrence"), // daily, weekly, monthly, none
});

// Subtasks table
export const subtasks = sqliteTable("subtasks", {
  id: text("id").primaryKey().defaultRandom(),
  task_id: text("task_id").notNull(),
  title: text("title").notNull(),
  completed: boolean("completed").default(false),
  order_index: integer("order_index").default(0),
  created_at: text("created_at").default(new Date().toISOString()),
});

// Focus sessions table
export const focusSessions = sqliteTable("focus_sessions", {
  id: text("id").primaryKey().defaultRandom(),
  task_id: text("task_id").notNull(),
  start_time: text("start_time").notNull(),
  end_time: text("end_time"),
  paused_at: text("paused_at"),
  target_duration: integer("target_duration").notNull(), // in milliseconds
  elapsed_time: integer("elapsed_time").default(0), // in milliseconds
  paused_duration: integer("paused_duration").default(0), // in milliseconds
  status: text("status").default("active"), // active, paused, completed, skipped
  notes: text("notes"),
  created_at: text("created_at").default(new Date().toISOString()),
  updated_at: text("updated_at").default(new Date().toISOString()),
});

// Pomodoro sessions table
export const pomodoroSessions = sqliteTable("pomodoro_sessions", {
  id: text("id").primaryKey().defaultRandom(),
  task_id: text("task_id"),
  session_type: text("session_type").notNull(), // work, short_break, long_break
  start_time: text("start_time").notNull(),
  end_time: text("end_time"),
  paused_at: text("paused_at"),
  target_duration: integer("target_duration").notNull(), // in milliseconds
  elapsed_time: integer("elapsed_time").default(0), // in milliseconds
  paused_duration: integer("paused_duration").default(0), // in milliseconds
  session_number: integer("session_number").default(1), // which work session this is
  completed_sessions: integer("completed_sessions").default(0), // count of completed work sessions
  status: text("status").default("active"), // active, paused, completed, skipped
  notes: text("notes"),
  created_at: text("created_at").default(new Date().toISOString()),
  updated_at: text("updated_at").default(new Date().toISOString()),
});

// Task notes table
export const taskNotes = sqliteTable("task_notes", {
  id: text("id").primaryKey().defaultRandom(),
  task_id: text("task_id").notNull(),
  content: text("content").notNull(),
  created_at: text("created_at").default(new Date().toISOString()),
  updated_at: text("updated_at").default(new Date().toISOString()),
});

// Reminders table
export const reminders = sqliteTable("reminders", {
  id: text("id").primaryKey().defaultRandom(),
  task_id: text("task_id").notNull(),
  trigger_time: text("trigger_time").notNull(), // ISO datetime or HH:MM
  message: text("message").notNull(),
  sent: boolean("sent").default(false),
  created_at: text("created_at").default(new Date().toISOString()),
});

// User settings table
export const userSettings = sqliteTable("user_settings", {
  id: text("id").primaryKey().defaultRandom(),
  user_id: text("user_id").notNull(),
  key: text("key").notNull(),
  value: text("value").notNull(),
  created_at: text("created_at").default(new Date().toISOString()),
  updated_at: text("updated_at").default(new Date().toISOString()),
}, (t) => ({
  uq: primaryKey({ columns: [t.user_id, t.key] }),
}));

// Types for inference
export type User = InferModel<typeof users>;
export type Project = InferModel<typeof projects>;
export type List = InferModel<typeof lists>;
export type Tag = InferModel<typeof tags>;
export type TaskTag = InferModel<typeof taskTags>;
export type Task = InferModel<typeof tasks>;
export type Subtask = InferModel<typeof subtasks>;
export type FocusSession = InferModel<typeof focusSessions>;
export type PomodoroSession = InferModel<typeof pomodoroSessions>;
export type TaskNote = InferModel<typeof taskNotes>;
export type Reminder = InferModel<typeof reminders>;
export type UserSetting = InferModel<typeof userSettings>;
````

## File: src/renderer.tsx
````typescript
import React from "react";
import { createRoot } from "react-dom/client";
import {App} from "./renderer/App";
import "./index.css";

const root = document.getElementById("root");

if (!root) {
  throw new Error("Root element not found");
}

createRoot(root).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
````

## File: ARCHITECTURE.md
````markdown
# TYMR Architecture Documentation

## Technology Stack

### Desktop Framework
- **Electron 44.4.3** - Main process for native OS integration
- **Electron Forge** - Build system, packaging, and plugin management
- **Vite** - Development build tool for both main and renderer processes
- **TypeScript** - Type-safe code throughout

### Frontend
- **React 19** - UI library with React DOM
- **React Router** - Client-side routing (if needed)
- **Tailwind CSS v4** - Utility-first styling
- **shadcn/ui** - Component library built on Radix UI
- **Lucide React** - Icon set
- **Zustand** - Client state management
- **React Query** - Server state management (where useful)
- **Framer Motion** - Subtle animations

### Database
- **SQLite** - Local relational database
- **Drizzle ORM** - Type-safe SQL query builder and ORM
- **Drizzle Kit** - Migration tooling

### Validation
- **Zod** - Schema validation for types and runtime

### State Management
- **Zustand** - Global state store for application state
- **React Query** - Async data fetching and caching (where server-state patterns apply)

### Desktop Integration
- **Electron IPC** - Secure inter-process communication
- **Native system notifications** - Native OS notifications
- **System tray** - Native macOS/Windows tray icon
- **Global keyboard shortcuts** - Register global hotkeys
- **Native application menus** - OS-native menu bars

## Architecture Pattern

### Process Model
```
┌─────────────────────────────────────────────────────────────────┐
│                    ELECTRON MAIN PROCESS                        │
│                                                                 │
│  • Database operations (SQLite via Drizzle)                     │
│  • IPC handler (secure, validated channels)                     │
│  • Timer engine (timestamp-based, not setInterval subtraction)  │
│  • Focus session management                                     │
│  • Pomodoro session management                                  │
│  • System tray management                                       │
│  • Global keyboard shortcuts                                    │
│  • Window management                                            │
│  • Native menus                                                 │
│  • Notifications                                                │
│  • Auto-save and backup                                         │
│                                                                 │
├─────────────────────────────────────────────────────────────────┤
│                    ELECTRON RENDERER PROCESS                      │
│                                                                 │
│  • React UI components                                          │
│  • IPC client (ipcRenderer with contextIsolation)               │
│  • Zustand store (selective subscriptions)                      │
│  • Tailwind CSS styling                                         │
│  • Lucide icons                                                 │
│  • Framer Motion animations                                     │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### Security Model
- `contextIsolation: true` - Predefined variables only, no Node.js access
- `nodeIntegration: false` - No direct Node.js in renderer
- `sandbox: true` - Where compatible (may be relaxed for specific features)
- **Explicit preload API** - Only expose required APIs via preload script
- **Strict IPC channel validation** - Type-safe channel names and payloads
- **No direct ipcRenderer exposure** - Wrapped in typed functions

### Folder Structure
```
src/
├── main/
│   ├── index.ts           # Entry point
│   ├── windows/           # BrowserWindow configurations
│   ├── ipc/               # IPC channel handlers (validated)
│   ├── services/          # Business logic services
│   ├── database/          # Drizzle schema, migrations, operations
│   ├── tray/              # System tray implementation
│   ├── notifications/     # Native notification service
│   └── shortcuts/         # Global keyboard shortcut handler
│
├── preload/
│   └── index.ts           # Preload script with typed API exposure
│
├── renderer/
│   ├── app/               # Root component, layout
│   ├── components/        # Reusable UI components
│   │   ├── layout/        # Sidebar, header, etc.
│   │   ├── forms/         # Task creation, settings forms
│   │   ├── timers/        # Timer displays
│   │   └── common/        # Buttons, inputs, etc.
│   ├── features/
│   │   ├── dashboard/     # Task management dashboard
│   │   ├── focus/         # Focus mode implementation
│   │   ├── pomodoro/      # Pomodoro timer
│   │   ├── projects/      # Project management
│   │   ├── tags/          # Tag system
│   │   ├── reports/       # Productivity reports
│   │   └── quick-capture/ # Quick add window
│   ├── hooks/             # Custom React hooks
│   ├── stores/            # Zustand stores
│   ├── services/          # Renderer services (IPC clients)
│   ├── styles/            # Design tokens, themes
│   └── types/             # TypeScript type extensions
│
└── shared/
    ├── types/             # Types shared between main and renderer
    ├── schemas/           # Zod validation schemas
    └── constants/         # Application constants
```

### Data Flow
1. **User interaction** → React component → Zustand store → IPC → Main process
2. **Main process** → Database (Drizzle SQLite) → State update → IPC response → Renderer
3. **Timer events** → Main process timestamp calculations → IPC → Renderer display
4. **System tray clicks** → Main process → IPC → Appropriate action

### IPC Security
All IPC channels follow these rules:
- Channel names are typed constants (e.g., `task:create`, `focus:start`)
- Payloads are validated with Zod schemas on both send and receive
- Main process never sends raw `ipcRenderer` to renderer
- Renderer only calls whitelisted channels
- Error handling for unknown channels and invalid payloads

### Timer Engine Design (CRITICAL)
**DO NOT implement timers by subtracting one second every time setInterval executes.**

**Instead:**
1. Store timestamps in database:
   - `session.start_time` - when the session started
   - `session.paused_at` - accumulated pause time
   - `session.target_duration` - target duration in milliseconds
   - `session.elapsed_time` - accumulated elapsed time

2. Calculate remaining time on every render using actual system clock:
   ```
   elapsed = now - start_time - paused_duration
   remaining = target_duration - elapsed
   ```

3. Persist session state before window close:
   - Save start_time, paused duration, target duration, accumulated elapsed time

4. On session restart:
   - Load persisted state
   - Recalculate from timestamps
   - Handle system clock changes gracefully

5. For computer restarts / app restarts:
   - If session state was persisted, resume from saved timestamps
   - If no persisted state, offer to start fresh

### State Management (Zustand)
- Global store with selective subscriptions
- Persists critical state to localStorage/sessionStorage
- Timer state managed in main process, UI subscribes via IPC
- Task data managed in main process with Drizzle, UI reads via IPC

### IPC Channel Map (Examples)
```
task:create          - Create new task
task:update          - Update task
task:delete          - Delete task
task:toggle-complete - Mark task complete
focus:start          - Start focus session
focus:pause          - Pause focus session
focus:resume         - Resume focus session
focus:complete       - Complete focus session
focus:skip           - Skip current focus session
focus:get-state      - Get current focus state
pomodoro:start       - Start Pomodoro session
pomodoro:pause       - Pause Pomodoro session
pomodoro:skip        - Skip Pomodoro session
pomodoro:get-state   - Get current Pomodoro state
window:minimize      - Minimize main window
window:toggle-tray     - Toggle minimize-to-tray
tray:get-state       - Get tray state
settings:get         - Get application settings
settings:set         - Update application settings
```

### Design System

#### Color Tokens (Tailwind)
- **Background**: Light mode `#f8fafc`, Dark mode `#1e293b`
- **Card**: Light mode `#ffffff`, Dark mode `#334155`
- **Border**: Light mode `#e2e8f0`, Dark mode `#475569`
- **Accent**: Primary blue color (customizable)
- **Text Primary**: Light mode `#1e293b`, Dark mode `#f1f5f9`
- **Text Secondary**: Light mode `#64748b`, Dark mode `#94a3b8`

#### Typography
- Font family: System font stack (`-apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif`)
- Base size: 14px
- Heading scale: Proper hierarchical heading sizes

#### Spacing
- Scale: 0, 4, 8, 12, 16, 24, 32, 40, 48, 64
- Consistent padding/margin throughout

#### Border Radius
- Default: 6px
- Cards: 8px-12px
- Buttons: 6px

#### Shadows
- Subtle: `0 1px 2px 0 rgba(0, 0, 0, 0.05)`
- Elevated: `0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)`

#### Transitions
- Duration: 150ms (fast), 300ms (standard), 500ms (slow)
- Easing: `cubic-bezier(0.4, 0, 0.2, 1)` (standard), `ease-in-out` (others)

### Database Schema (SQLite + Drizzle)

#### Core Tables
- **users** - Application user settings
- **projects** - Project organization
- **lists** - Task lists (Inbox, Backlog, Today, etc.)
- **tags** - Task tags
- **task_tags** - Many-to-many junction table
- **tasks** - Main task table
- **subtasks** - Subtasks associated with tasks
- **focus_sessions** - Focus session records
- **pomodoro_sessions** - Pomodoro session records
- **task_notes** - Task notes and activity history
- **reminders** - Task reminders

#### Key Relationships
- Projects → Lists (one-to-many)
- Lists → Tasks (one-to-many)
- Tasks → Subtasks (one-to-many)
- Tasks → TaskTags → Tags (many-to-many)
- Tasks → FocusSessions (one-to-many)
- Tasks → PomodoroSessions (one-to-many)
- Tasks → TaskNotes (one-to-many)

#### Indexes
- Tasks: `status`, `priority`, `due_date`, `project_id`, `list_id`
- Focus sessions: `start_time`, `task_id`
- Pomodoro sessions: `start_time`, `task_id`
- Task notes: `task_id`, `created_at`
- Task tags: `task_id`, `tag_id`

### Migration Strategy
- **Drizzle Kit** for migration generation
- Migrations stored in `drizzle/` directory
- `drizzle-king generate` to create migration files
- `drizzle-king push` to apply migrations
- Rollback support via `drizzle-king push --revert`

### Error Handling Strategy
1. **IPC errors** - Send structured error response, never crash renderer
2. **Database errors** - Wrap in custom errors, log with context, show user-friendly message
3. **Timer errors** - Graceful degradation, offer restart
4. **Window errors** - Clean up resources, prevent memory leaks
5. **Global errors** - Top-level try/catch in main process, show error dialog

### Testing Approach
- **Vitest** for unit tests
- **React Testing Library** for component tests
- **Electron test utilities** for main process tests
- **Integration tests** for critical user journeys
- **Timer accuracy tests** - Verify timestamp-based calculation
- **Persistence tests** - Verify data survives restarts

### Performance Considerations
- **Memoization** - Use React.memo for expensive components
- **Selective subscriptions** - Zustand subscribers only re-render on relevant state changes
- **Debounced searches** - Task search with debounce
- **Virtual lists** - For long task lists (if needed)
- **IPC batching** - Group related operations where possible
- **Lazy loading** - Feature modules load on demand

### Accessibility (a11y)
- Semantic HTML elements
- Keyboard navigation throughout
- Focus management for modals and dialogs
- Color contrast meeting WCAG AA
- Screen reader labels on interactive elements
- Skip links for keyboard users

### Internationalization
- Future-ready structure with extraction points
- Number formatting for different locales
- Date/time formatting per user preference
- RTL support planned but not initially implemented
````

## File: build-script.cmd
````batch
@echo off
cd C:\Users\adibn\OneDrive\Desktop\tymr
npx vite build 2>&1
````

## File: check_ts.bat
````batch
cd C:\Users\adibn\OneDrive\Desktop\tymr
npx tsc --noEmit 2>&1 | head -100
````

## File: DEVELOPMENT_PLAN.md
````markdown
# TYMR Development Plan

## Overview
A personal productivity desktop application built with Electron, React, and TypeScript. The application follows the PLAN → FOCUS → EXECUTE → REVIEW philosophy.

## Implementation Phases

### PHASE 1 — Foundation
- [x] Inspect project structure and existing code
- [ ] Set up Electron security (contextIsolation, nodeIntegration, sandbox)
- [ ] Create database with SQLite + Drizzle ORM
- [ ] Establish design system (Tailwind CSS, shadcn/ui, Lucide icons)
- [ ] Build main application shell with sidebar/navigation
- [ ] Set up TypeScript configuration and build pipeline
- [ ] Create project constitution and migration framework

### PHASE 2 — Task Management
- [ ] Lists: Inbox, Backlog, This Week, Today, Upcoming, Completed, Projects, Reports, Settings
- [ ] CRUD operations for tasks
- [ ] Projects management
- [ ] Tags system
- [ ] Subtasks support
- [ ] Drag and drop reordering
- [ ] Quick task creation (keyboard shortcut + inline field)
- [ ] Search and filter functionality
- [ ] Archive completed tasks

### PHASE 3 — Focus Engine
- [ ] Timer engine with timestamp-based calculation (NOT setInterval subtraction)
- [ ] Focus sessions with persistence
- [ ] Full Focus View window
- [ ] Floating always-on-top timer window
- [ ] Compact timer bar
- [ ] Session state persistence across restarts
- [ ] Actual time recording

### PHASE 4 — Planning System
- [ ] Today view with selected tasks
- [ ] This Week view with weekly planning
- [ ] Backlog view for unbound tasks
- [ ] Calendar/time-blocking view
- [ ] Priority sorting
- [ ] Overdue task indicators
- [ ] Daily progress tracking

### PHASE 5 — Pomodoro Timer
- [x] Configurable work/break durations (25/5/15 min defaults) - PomodoroTimer component implemented
- [x] Automatic break transitions - handled via IPC and session state
- [x] Long break after four work sessions - implemented with session count tracking
- [x] Start/pause/resume controls - implemented with togglePause function
- [x] Skip session functionality - implemented
- [ ] Sound notifications - pending
- [ ] Desktop notifications - pending
- [ ] Session history - pending (will use focus_sessions/pomodoro_sessions data)

### PHASE 6 — Productivity Reports
- [ ] Daily focus time statistics
- [ ] Weekly focus time statistics
- [ ] Completed tasks tracking
- [ ] Estimated vs actual duration comparisons
- [ ] Productivity by project
- [ ] Productivity by tag
- [ ] Focus session history
- [ ] Pomodoro statistics
- [ ] Daily completion rate
- [ ] Historical trends with charts

### PHASE 7 — Desktop Integration
- [ ] System tray with menu
- [ ] Global keyboard shortcuts
- [ ] Quick capture window
- [ ] Startup preferences
- [ ] Native notifications
- [ ] Window management (minimize-to-tray)

### PHASE 8 — Polish
- [ ] Animations (Framer Motion)
- [ ] Accessibility compliance
- [ ] Empty states
- [ ] Loading states
- [ ] Error states
- [ ] Light/dark theme support
- [ ] Performance optimization

### PHASE 9 — Release
- [ ] Windows packaging (Squirrel)
- [ ] macOS packaging
- [ ] Application icons
- [ ] Installer configuration
- [ ] Auto-update architecture
- [ ] Production build verification

## Core Principles
1. **Timer accuracy**: Store timestamps, calculate remaining time using actual system clock. Never subtract one second per setInterval iteration.
2. **Data persistence**: All data survives application restarts.
3. **Modular architecture**: Feature-based modules, not monolithic components.
4. **Electron security**: contextIsolation: true, nodeIntegration: false, sandbox: true where compatible.
5. **No mock data**: All UI reflects real database state.
6. **Performance**: Avoid unnecessary React re-renders, clean up event listeners.

## Test Strategy
- Task creation and editing
- Task completion and movement
- Timer calculations and persistence
- Pause/resume behavior
- Pomodoro transitions
- Database migrations
- IPC validation
- Application restart recovery

## Dependencies
- Electron 44.4.3
- Electron Forge with Vite plugin
- TypeScript
- React 19 + React DOM 19
- Tailwind CSS v4
- shadcn/ui components
- Lucide icons
- Zustand (state management)
- Drizzle ORM + SQLite
- Zod (validation)
- Framer Motion (animations)
- React Router (if needed)
````

## File: drizzle.config.json
````json
{
  "schema": "./src/shared/schemas",
  "out": "./drizzle",
  "dialect": "sqlite",
  "driver": "better-sqlite3"
}
````

## File: npx
````

````

## File: project-errors.txt
````

````

## File: run-check.cmd
````batch
cd C:\Users\adibn\OneDrive\Desktop\tymr
npx tsc --noEmit 2>&1 | findstr /R "^.*src\[" > project-errors.txt
type project-errors.txt
````

## File: tailwind.config.js
````javascript
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["-apple-system", "BlinkMacSystemFont", "Segoe UI", "Helvetica", "Arial", "sans-serif"],
      },
    },
  },
  plugins: [],
}
````

## File: temp_versions.txt
````
[
  '1.0.0',         '1.1.0',         '2.0.0-alpha.1', '2.0.0-alpha.2',
  '2.0.0-alpha.3', '2.0.0-alpha.4', '2.0.0',         '2.0.1',
  '2.1.0',         '2.2.0',         '2.3.0',         '2.4.0',
  '2.5.0',         '2.5.1',         '3.0.0',         '3.0.1',
  '3.1.0',         '3.2.0',         '3.2.1',         '3.3.0',
  '3.3.1',         '3.3.2',         '3.3.3',         '3.3.4',
  '3.3.5',         '3.3.6',         '3.3.7',         '3.3.8',
  '3.3.9',         '3.3.10',        '3.3.11',        '3.3.12',
  '3.3.13',        '3.3.14',        '3.3.15',        '3.3.16',
  '3.3.17',        '3.4.0',         '3.4.1',         '3.5.0',
  '3.5.1',         '3.5.2',         '3.6.0',         '4.0.0-alpha.1',
  '4.0.0-alpha.2', '4.0.0-alpha.3', '4.0.0-alpha.4', '4.0.0-alpha.5',
  '4.0.0-alpha.6', '4.0.0',         '4.0.1',         '4.0.2',
  '4.0.3',         '4.0.4',         '4.0.5',         '4.0.6',
  '4.0.7',         '4.0.8',         '4.0.9',         '4.1.0',
  '4.2.0',         '4.2.1',         '4.2.2',         '4.2.3',
  '4.3.0',         '4.3.1',         '4.3.2',         '5.0.0',
  '5.0.1',         '5.1.0',         '5.1.1',         '5.1.2',
  '5.1.3',         '5.1.4',         '6.0.0-beta.1',  '6.0.0-beta.2',
  '6.0.0-beta.3',  '6.0.0-beta.4',  '6.0.0',         '6.0.1',
  '6.0.2',         '6.0.3',         '6.0.4',         '6.0.5',
  '6.1.0',         '6.1.1',         '7.0.0-alpha.1', '7.0.0-alpha.2',
  '7.0.0-alpha.3', '7.0.0-rc.3'
]
````

## File: vite.renderer.config.mts
````typescript
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ command }) => {
  const csp = command === "build"
    ? "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self';"
    : "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' http://localhost:* ws://localhost:*; object-src 'none'; base-uri 'self';";

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: "tymr-content-security-policy",
        transformIndexHtml(html) {
          return html.replace(
            "</head>",
            `    <meta http-equiv="Content-Security-Policy" content="${csp}">\n  </head>`,
          );
        },
      },
    ],
  };
});
````

## File: vite.renderer.config.mts.timestamp-1797811148000-72012596d6456.mjs
````javascript
// vite.renderer.config.mts
import { defineConfig } from "file:///C:/Users/adibn/OneDrive/Desktop/tymr/node_modules/vite/dist/node/index.js";
import react from "file:///C:/Users/adibn/OneDrive/Desktop/tymr/node_modules/@vitejs/plugin-react/dist/index.js";
import tailwindcss from "file:///C:/Users/adibn/OneDrive/Desktop/tymr/node_modules/@tailwindcss/vite/dist/index.mjs";
var vite_renderer_config_default = defineConfig({
  plugins: [react(), tailwindcss()]
});
export {
  vite_renderer_config_default as default
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsidml0ZS5yZW5kZXJlci5jb25maWcubXRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyJjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfZGlybmFtZSA9IFwiQzpcXFxcVXNlcnNcXFxcYWRpYm5cXFxcT25lRHJpdmVcXFxcRGVza3RvcFxcXFx0eW1yXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ZpbGVuYW1lID0gXCJDOlxcXFxVc2Vyc1xcXFxhZGliblxcXFxPbmVEcml2ZVxcXFxEZXNrdG9wXFxcXHR5bXJcXFxcdml0ZS5yZW5kZXJlci5jb25maWcubXRzXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ltcG9ydF9tZXRhX3VybCA9IFwiZmlsZTovLy9DOi9Vc2Vycy9hZGlibi9PbmVEcml2ZS9EZXNrdG9wL3R5bXIvdml0ZS5yZW5kZXJlci5jb25maWcubXRzXCI7aW1wb3J0IHsgZGVmaW5lQ29uZmlnIH0gZnJvbSBcInZpdGVcIjtcbmltcG9ydCByZWFjdCBmcm9tIFwiQHZpdGVqcy9wbHVnaW4tcmVhY3RcIjtcbmltcG9ydCB0YWlsd2luZGNzcyBmcm9tIFwiQHRhaWx3aW5kY3NzL3ZpdGVcIjtcblxuZXhwb3J0IGRlZmF1bHQgZGVmaW5lQ29uZmlnKHtcbiAgcGx1Z2luczogW3JlYWN0KCksIHRhaWx3aW5kY3NzKCldLFxufSk7Il0sCiAgIm1hcHBpbmdzIjogIjtBQUE4VCxTQUFTLG9CQUFvQjtBQUMzVixPQUFPLFdBQVc7QUFDbEIsT0FBTyxpQkFBaUI7QUFFeEIsSUFBTywrQkFBUSxhQUFhO0FBQUEsRUFDMUIsU0FBUyxDQUFDLE1BQU0sR0FBRyxZQUFZLENBQUM7QUFDbEMsQ0FBQzsiLAogICJuYW1lcyI6IFtdCn0K
````

## File: src/index.css
````css
@import "tailwindcss";

:root {
  color-scheme: dark;
  font-family: "Segoe UI", Arial, sans-serif;
  background: #101012;
  color: #f4f4f5;
}

html,
body,
#root {
  width: 100%;
  min-width: 700px;
  height: 100%;
  margin: 0;
}

body {
  overflow: hidden;
}

button,
input,
select {
  font: inherit;
}
````

## File: src/main.ts
````typescript
import { app, BrowserWindow } from 'electron';
import path from 'node:path';
import started from 'electron-squirrel-startup';

// Handle creating/removing shortcuts on Windows when installing/uninstalling.
if (started) {
  app.quit();
}

const createWindow = () => {
  // Create the browser window.
  const mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  // and load the index.html of the app.
  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(
      path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`),
    );
  }

  // Open the DevTools.
  mainWindow.webContents.openDevTools();
};

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.on('ready', createWindow);

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  // On OS X it's common to re-create a window in the app when the
  // dock icon is clicked and there are no other windows open.
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and import them here.
````

## File: src/preload.ts
````typescript
import { contextBridge, ipcRenderer } from 'electron';

// Type definitions for the exposed Electron API
export type FocusSession = {
  id: string;
  task_id: string;
  start_time: string;
  end_time?: string;
  paused_at?: string;
  target_duration: number;
  elapsed_time: number;
  paused_duration: number;
  status: string;
  notes?: string;
  created_at: string;
  updated_at: string;
};

export type PomodoroSession = {
  id: string;
  task_id?: string;
  session_type: string;
  start_time: string;
  end_time?: string;
  paused_at?: string;
  target_duration: number;
  elapsed_time: number;
  paused_duration: number;
  session_number: number;
  completed_sessions: number;
  status: string;
  notes?: string;
  created_at: string;
  updated_at: string;
};

// Cleanup function type
type IPCListener = (e: Event, ...args: any[]) => void;

export interface ElectronAPI {
  // Task management
  createTask: (taskData: {
    title: string;
    description?: string;
    listId?: string;
    projectId?: string;
    priority?: string;
    estimatedDuration?: number;
  }) => Promise<any>;

  getTasks: () => Promise<any>;
  getTask: (id: string) => Promise<any>;
  updateTask: (id: string, updates: Partial<any>) => Promise<any>;
  deleteTask: (id: string) => Promise<any>;

  // Focus session
  startFocus: (taskId: string, targetDurationMs: number) => Promise<FocusSession>;
  pauseFocus: () => Promise<FocusSession>;
  resumeFocus: () => Promise<FocusSession>;
  completeFocus: () => Promise<FocusSession>;
  getFocusState: () => Promise<FocusSession | null>;

  // Pomodoro
  startPomodoro: (taskId: string, sessionType: string) => Promise<PomodoroSession>;
  pausePomodoro: () => Promise<PomodoroSession>;
  resumePomodoro: () => Promise<PomodoroSession>;
  completePomodoro: () => Promise<PomodoroSession>;
  getPomodoroState: () => Promise<PomodoroSession | null>;

  // Window management
  minimizeWindow: () => void;
  maximizeWindow: () => void;
  closeWindow: () => void;

  // Tray
  getTrayState: () => Promise<{ trayExists: boolean }>;

  // Quick capture
  openQuickCapture: () => void;

  // Theme
  toggleTheme: () => Promise<boolean>;

  // Event listeners with cleanup
  onFocusSessionStarted: (callback: (session: FocusSession) => void) => () => void;
  onFocusPaused: (callback: (session: FocusSession) => void) => () => void;
  onFocusResumed: (callback: (session: FocusSession) => void) => () => void;
  onFocusCompleted: (callback: (session: FocusSession) => void) => () => void;
  onPomodoroSessionStarted: (callback: (session: PomodoroSession) => void) => () => void;
  onPomodoroPaused: (callback: (session: PomodoroSession) => void) => () => void;
  onPomodoroResumed: (callback: (session: PomodoroSession) => void) => () => void;
  onPomodoroCompleted: (callback: (session: PomodoroSession) => void) => () => void;
}

// Create the exposed API
const api: ElectronAPI = {
  // Task management - using invoke for handlers registered with ipcMain.handle
  createTask: (taskData) => ipcRenderer.invoke('task:create', taskData),
  getTasks: () => ipcRenderer.invoke('task:get-all'),
  getTask: (id: string) => ipcRenderer.invoke('task:get', id),
  updateTask: (id: string, updates: Partial<any>) => ipcRenderer.invoke('task:update', id, updates),
  deleteTask: (id: string) => ipcRenderer.invoke('task:delete', id),

  // Focus session - using invoke for handlers registered with ipcMain.handle
  startFocus: (taskId: string, targetDurationMs: number) => ipcRenderer.invoke('focus:start', taskId, targetDurationMs),
  pauseFocus: () => ipcRenderer.invoke('focus:pause'),
  resumeFocus: () => ipcRenderer.invoke('focus:resume'),
  completeFocus: () => ipcRenderer.invoke('focus:complete'),
  getFocusState: () => ipcRenderer.invoke('focus:get-state'),

  // Pomodoro - using invoke for handlers registered with ipcMain.handle
  startPomodoro: (taskId: string, sessionType: string) => ipcRenderer.invoke('pomodoro:start', taskId, sessionType),
  pausePomodoro: () => ipcRenderer.invoke('pomodoro:pause'),
  resumePomodoro: () => ipcRenderer.invoke('pomodoro:resume'),
  completePomodoro: () => ipcRenderer.invoke('pomodoro:complete'),
  getPomodoroState: () => ipcRenderer.invoke('pomodoro:get-state'),

  // Window management
  minimizeWindow: () => ipcRenderer.send('window:minimize'),
  maximizeWindow: () => ipcRenderer.send('window:maximize'),
  closeWindow: () => ipcRenderer.send('window:close'),

  // Tray
  getTrayState: () => ipcRenderer.invoke('tray:get-state'),

  // Quick capture
  openQuickCapture: () => ipcRenderer.send('quick-capture:open'),

  // Theme
  toggleTheme: () => ipcRenderer.send('theme:toggle'),

  // Event listeners with cleanup functions
  onFocusSessionStarted: (callback) => {
    ipcRenderer.on('focus:session-started', (e, session) => callback(session));
    return () => {
      ipcRenderer.removeListener('focus:session-started', (e, session) => callback(session));
    };
  },

  onFocusPaused: (callback) => {
    ipcRenderer.on('focus:paused', (e, session) => callback(session));
    return () => {
      ipcRenderer.removeListener('focus:paused', (e, session) => callback(session));
    };
  },

  onFocusResumed: (callback) => {
    ipcRenderer.on('focus:resumed', (e, session) => callback(session));
    return () => {
      ipcRenderer.removeListener('focus:resumed', (e, session) => callback(session));
    };
  },

  onFocusCompleted: (callback) => {
    ipcRenderer.on('focus:completed', (e, session) => callback(session));
    return () => {
      ipcRenderer.removeListener('focus:completed', (e, session) => callback(session));
    };
  },

  onPomodoroSessionStarted: (callback) => {
    ipcRenderer.on('pomodoro:session-started', (e, session) => callback(session));
    return () => {
      ipcRenderer.removeListener('pomodoro:session-started', (e, session) => callback(session));
    };
  },

  onPomodoroPaused: (callback) => {
    ipcRenderer.on('pomodoro:paused', (e, session) => callback(session));
    return () => {
      ipcRenderer.removeListener('pomodoro:paused', (e, session) => callback(session));
    };
  },

  onPomodoroResumed: (callback) => {
    ipcRenderer.on('pomodoro:resumed', (e, session) => callback(session));
    return () => {
      ipcRenderer.removeListener('pomodoro:resumed', (e, session) => callback(session));
    };
  },

  onPomodoroCompleted: (callback) => {
    ipcRenderer.on('pomodoro:completed', (e, session) => callback(session));
    return () => {
      ipcRenderer.removeListener('pomodoro:completed', (e, session) => callback(session));
    };
  },
};

// Expose the API through contextBridge
contextBridge.exposeInMainWorld('electron', api);
````

## File: .eslintrc.json
````json
{
  "env": {
    "browser": true,
    "es6": true,
    "node": true
  },
  "extends": [
    "eslint:recommended",
    "plugin:@typescript-eslint/eslint-recommended",
    "plugin:@typescript-eslint/recommended",
    "plugin:import/recommended",
    "plugin:import/electron",
    "plugin:import/typescript"
  ],
  "parser": "@typescript-eslint/parser"
}
````

## File: .gitignore
````
# Logs
logs
*.log
npm-debug.log*
yarn-debug.log*
yarn-error.log*
lerna-debug.log*

# Diagnostic reports (https://nodejs.org/api/report.html)
report.[0-9]*.[0-9]*.[0-9]*.[0-9]*.json

# Runtime data
pids
*.pid
*.seed
*.pid.lock
.DS_Store

# Directory for instrumented libs generated by jscoverage/JSCover
lib-cov

# Coverage directory used by tools like istanbul
coverage
*.lcov

# nyc test coverage
.nyc_output

# node-waf configuration
.lock-wscript

# Compiled binary addons (https://nodejs.org/api/addons.html)
build/Release

# Dependency directories
node_modules/
jspm_packages/

# TypeScript v1 declaration files
typings/

# TypeScript cache
*.tsbuildinfo

# Optional npm cache directory
.npm

# Optional eslint cache
.eslintcache

# Optional REPL history
.node_repl_history

# Output of 'npm pack'
*.tgz

# Yarn Integrity file
.yarn-integrity

# dotenv environment variables file
.env
.env.test

# parcel-bundler cache (https://parceljs.org/)
.cache

# next.js build output
.next

# nuxt.js build output
.nuxt

# vuepress build output
.vuepress/dist

# Serverless directories
.serverless/

# FuseBox cache
.fusebox/

# DynamoDB Local files
.dynamodb/

# Webpack
.webpack/

# Vite
.vite/

# Electron-Forge
out/
````

## File: forge.config.ts
````typescript
import type { ForgeConfig } from '@electron-forge/shared-types';
import { MakerSquirrel } from '@electron-forge/maker-squirrel';
import { MakerZIP } from '@electron-forge/maker-zip';
import { MakerDeb } from '@electron-forge/maker-deb';
import { MakerRpm } from '@electron-forge/maker-rpm';
import { VitePlugin } from '@electron-forge/plugin-vite';
import { FusesPlugin } from '@electron-forge/plugin-fuses';
import { FuseV1Options, FuseVersion } from '@electron/fuses';

const config: ForgeConfig = {
  packagerConfig: {
    asar: true,
  },
  rebuildConfig: {},
  makers: [
    new MakerSquirrel({}),
    new MakerZIP({}, ['darwin']),
    new MakerRpm({}),
    new MakerDeb({}),
  ],
  plugins: [
    new VitePlugin({
      // `build` can specify multiple entry builds, which can be Main process, Preload scripts, Worker process, etc.
      // If you are familiar with Vite configuration, it will look really familiar.
      build: [
        {
          // `entry` is just an alias for `build.lib.entry` in the corresponding file of `config`.
          entry: 'src/main.ts',
          config: 'vite.main.config.ts',
          target: 'main',
        },
        {
          entry: 'src/preload.ts',
          config: 'vite.preload.config.ts',
          target: 'preload',
        },
      ],
      renderer: [
        {
          name: 'main_window',
          config: 'vite.renderer.config.mts',
        },
      ],
    }),
    // Fuses are used to enable/disable various Electron functionality
    // at package time, before code signing the application
    new FusesPlugin({
      version: FuseVersion.V1,
      [FuseV1Options.RunAsNode]: false,
      [FuseV1Options.EnableCookieEncryption]: true,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
    }),
  ],
};

export default config;
````

## File: forge.env.d.ts
````typescript
/// <reference types="@electron-forge/plugin-vite/forge-vite-env" />
````

## File: index.html
````html
<!doctype html>
<html>
  <head>
    <meta charset="UTF-8" />
    <title>TYMR</title>

    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  </head>
 <body>
  <div id="root"></div>
 <script type="module" src="/src/renderer.tsx"></script>
</body>
</html>
````

## File: package.json
````json
{
  "name": "tymr",
  "productName": "tymr",
  "version": "1.0.0",
  "description": "My Electron application description",
  "main": ".vite/build/main.js",
  "private": true,
  "scripts": {
    "start": "electron-forge start",
    "package": "electron-forge package",
    "make": "electron-forge make",
    "publish": "electron-forge publish",
    "lint": "eslint --ext .ts,.tsx ."
  },
  "keywords": [],
  "author": {
    "name": "Aditya Bansal",
    "email": "adityabansalsafe@gmail.com"
  },
  "license": "MIT",
  "devDependencies": {
    "@electron-forge/cli": "^7.11.2",
    "@electron-forge/maker-deb": "^7.11.2",
    "@electron-forge/maker-rpm": "^7.11.2",
    "@electron-forge/maker-squirrel": "^7.11.2",
    "@electron-forge/maker-zip": "^7.11.2",
    "@electron-forge/plugin-auto-unpack-natives": "^7.11.2",
    "@electron-forge/plugin-fuses": "^7.11.2",
    "@electron-forge/plugin-vite": "^7.11.2",
    "@electron/fuses": "^1.8.0",
    "@types/electron-squirrel-startup": "^1.0.2",
    "@types/react": "^19.3.0",
    "@types/react-dom": "^19.3.0",
    "@typescript-eslint/eslint-plugin": "^5.62.0",
    "@typescript-eslint/parser": "^5.62.0",
    "@vitejs/plugin-react": "^4.7.0",
    "electron": "44.4.3",
    "eslint": "^8.57.1",
    "eslint-plugin-import": "^2.32.0",
    "typescript": "~4.5.4",
    "vite": "^5.4.21"
  },
  "dependencies": {
    "@tailwindcss/vite": "^4.3.3",
    "better-sqlite3": "^13.2.0",
    "drizzle-kit": "^0.31.11",
    "drizzle-orm": "^0.45.4",
    "electron-squirrel-startup": "^1.0.1",
    "lucide-react": "^1.94.0",
    "react": "^19.3.0",
    "react-dom": "^19.3.0",
    "tailwindcss": "^4.3.3",
    "zod": "^4.6.7",
    "zustand": "^5.1.0"
  }
}
````

## File: README.md
````markdown
# Tymr
````

## File: tsconfig.json
````json
{
  "compilerOptions": {
    "target": "ESNext",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "allowImportingTsExtensions": true,
    "resolveJsonModule": true,
    "esModuleInterop": true,
    "forceConsistentCasingInFileNames": true,
    "strict": true,
    "skipLibCheck": true,
    "noEmit": true
  },
  "include": ["src"]
}
````

## File: vite.main.config.ts
````typescript
import { defineConfig } from 'vite';

// https://vitejs.dev/config
export default defineConfig({});
````

## File: vite.preload.config.ts
````typescript
import { defineConfig } from 'vite';

export default defineConfig({});
````
