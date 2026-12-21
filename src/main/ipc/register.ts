import { app, ipcMain } from 'electron';
import type { z } from 'zod';
import { IPC, type IpcResult } from '../../shared/ipc';
import * as schemas from '../../shared/validation';
import { errorCode, errorMessage } from '../errors';
import type { ProjectRepository } from '../database/projects';
import type { SettingsRepository } from '../database/settings';
import type { TaskRepository } from '../database/tasks';
import type { FocusEngine } from '../services/focus-engine';
import type { PomodoroEngine } from '../services/pomodoro-engine';
import { getThemeState, toggleTheme } from '../theme';
import {
  getMainWindowState,
  hideMainWindow,
  minimizeMainWindow,
  toggleMaximizeMainWindow,
} from '../window';

export interface IpcContext {
  tasks: TaskRepository;
  projects: ProjectRepository;
  focus: FocusEngine;
  pomodoro: PomodoroEngine;
  settings: SettingsRepository;
  databasePath: string;
}

type Handler<TInput, TOutput> = (
  input: TInput,
) => TOutput | Promise<TOutput>;

function handle<TSchema extends z.ZodTypeAny, TOutput>(
  channel: string,
  schema: TSchema,
  handler: Handler<z.infer<TSchema>, TOutput>,
): void {
  ipcMain.handle(
    channel,
    async (_event, raw: unknown): Promise<IpcResult<TOutput>> => {
      const parsed = schema.safeParse(raw);
      if (!parsed.success) {
        return {
          ok: false,
          error: {
            code: 'INVALID_INPUT',
            message: schemas.formatZodError(parsed.error),
          },
        };
      }
      try {
        const data = await handler(parsed.data as z.infer<TSchema>);
        return { ok: true, data };
      } catch (error) {
        console.error(`[ipc] ${channel} failed:`, error);
        return {
          ok: false,
          error: { code: errorCode(error), message: errorMessage(error) },
        };
      }
    },
  );
}

let registered = false;

/**
 * Registers every IPC handler exactly once. All inputs are validated with Zod
 * before they reach the repositories or timer engines, and failures are
 * returned as `{ ok: false, error }` envelopes so the renderer never crashes.
 */
export function registerIpcHandlers(ctx: IpcContext): void {
  if (registered) return;
  registered = true;

  // -------------------------------------------------------------------------
  // Tasks
  // -------------------------------------------------------------------------
  handle(IPC.taskList, schemas.emptyPayloadSchema, () => ctx.tasks.list());

  handle(IPC.taskGet, schemas.taskIdSchema, (input) =>
    ctx.tasks.get(input.id),
  );

  handle(IPC.taskCreate, schemas.createTaskSchema, (input) =>
    ctx.tasks.create(input),
  );

  handle(IPC.taskUpdate, schemas.updateTaskSchema, (input) =>
    ctx.tasks.update(input.id, input.updates),
  );

  handle(IPC.taskDelete, schemas.taskIdSchema, (input) => {
    ctx.tasks.remove(input.id);
    return null;
  });

  handle(IPC.taskToggle, schemas.toggleTaskSchema, (input) =>
    ctx.tasks.toggle(input.id, input.completed),
  );

  handle(IPC.taskReorder, schemas.reorderTasksSchema, (input) =>
    ctx.tasks.reorder(input.status, input.orderedIds),
  );

  // -------------------------------------------------------------------------
  // Projects
  // -------------------------------------------------------------------------
  handle(IPC.projectList, schemas.emptyPayloadSchema, () =>
    ctx.projects.list(),
  );

  handle(IPC.projectCreate, schemas.createProjectSchema, (input) =>
    ctx.projects.create(input),
  );

  // -------------------------------------------------------------------------
  // Focus timer
  // -------------------------------------------------------------------------
  handle(IPC.focusStart, schemas.startFocusSchema, (input) =>
    ctx.focus.start(input),
  );

  handle(IPC.focusPause, schemas.emptyPayloadSchema, () => ctx.focus.pause());
  handle(IPC.focusResume, schemas.emptyPayloadSchema, () => ctx.focus.resume());
  handle(IPC.focusComplete, schemas.emptyPayloadSchema, () =>
    ctx.focus.complete(),
  );
  handle(IPC.focusSkip, schemas.emptyPayloadSchema, () => ctx.focus.skip());
  handle(IPC.focusGetState, schemas.emptyPayloadSchema, () =>
    ctx.focus.getState(),
  );

  // -------------------------------------------------------------------------
  // Pomodoro timer
  // -------------------------------------------------------------------------
  handle(IPC.pomodoroStart, schemas.startPomodoroSchema, (input) =>
    ctx.pomodoro.start(input),
  );
  handle(IPC.pomodoroPause, schemas.emptyPayloadSchema, () =>
    ctx.pomodoro.pause(),
  );
  handle(IPC.pomodoroResume, schemas.emptyPayloadSchema, () =>
    ctx.pomodoro.resume(),
  );
  handle(IPC.pomodoroComplete, schemas.emptyPayloadSchema, () =>
    ctx.pomodoro.complete(),
  );
  handle(IPC.pomodoroSkip, schemas.emptyPayloadSchema, () =>
    ctx.pomodoro.skip(),
  );
  handle(IPC.pomodoroGetState, schemas.emptyPayloadSchema, () =>
    ctx.pomodoro.getState(),
  );

  // -------------------------------------------------------------------------
  // Window
  // -------------------------------------------------------------------------
  handle(IPC.windowMinimize, schemas.emptyPayloadSchema, () => {
    minimizeMainWindow();
    return null;
  });
  handle(IPC.windowMaximize, schemas.emptyPayloadSchema, () =>
    toggleMaximizeMainWindow(),
  );
  handle(IPC.windowClose, schemas.emptyPayloadSchema, () => hideMainWindow());
  handle(IPC.windowIsMaximized, schemas.emptyPayloadSchema, () =>
    getMainWindowState(),
  );

  // -------------------------------------------------------------------------
  // Theme & app info
  // -------------------------------------------------------------------------
  handle(IPC.themeGet, schemas.emptyPayloadSchema, () => getThemeState());
  handle(IPC.themeToggle, schemas.emptyPayloadSchema, () =>
    toggleTheme(ctx.settings),
  );

  handle(IPC.appInfo, schemas.emptyPayloadSchema, () => ({
    name: app.getName(),
    version: app.getVersion(),
    platform: process.platform,
    databasePath: ctx.databasePath,
    isPackaged: app.isPackaged,
  }));
}
