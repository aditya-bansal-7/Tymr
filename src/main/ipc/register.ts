import { app, ipcMain } from 'electron';
import type { z } from 'zod';
import {
  IPC,
  type DataChangedEvent,
  type IpcResult,
} from '../../shared/ipc';
import * as schemas from '../../shared/validation';
import { broadcast } from '../broadcast';
import { errorCode, errorMessage } from '../errors';
import type { FocusRepository } from '../database/focus';
import type { NoteRepository } from '../database/notes';
import type { ProjectRepository } from '../database/projects';
import type { SettingsRepository } from '../database/settings';
import type { SubtaskRepository } from '../database/subtasks';
import type { TaskRepository } from '../database/tasks';
import type { TemplateRepository } from '../database/templates';
import {
  getFocusWindowState,
  hideFocusWindow,
  setFocusWindowAlwaysOnTop,
  setFocusWindowExpanded,
  showFocusWindow,
} from '../focus-window';
import type { BreakEngine } from '../services/break-engine';
import type { FocusEngine } from '../services/focus-engine';
import type { PomodoroEngine } from '../services/pomodoro-engine';
import { getThemeState, toggleTheme } from '../theme';
import {
  consumePendingNavigation,
  getMainWindowState,
  hideMainWindow,
  minimizeMainWindow,
  showMainWindowForTask,
  toggleMaximizeMainWindow,
} from '../window';

export interface IpcContext {
  tasks: TaskRepository;
  subtasks: SubtaskRepository;
  notes: NoteRepository;
  projects: ProjectRepository;
  templates: TemplateRepository;
  focusRepo: FocusRepository;
  focus: FocusEngine;
  breaks: BreakEngine;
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

  const notifyDataChanged = (event: DataChangedEvent): void => {
    broadcast(IPC.dataChanged, event);
  };

  /** Brings the compact focus window up if it is not already visible. */
  const ensureFocusWindowVisible = (): void => {
    const state = getFocusWindowState();
    if (!state.open || !state.visible) {
      showFocusWindow({ expanded: false });
    }
  };

  // -------------------------------------------------------------------------
  // Tasks
  // -------------------------------------------------------------------------
  handle(IPC.taskList, schemas.emptyPayloadSchema, () => ctx.tasks.list());

  handle(IPC.taskGet, schemas.taskIdSchema, (input) =>
    ctx.tasks.get(input.id),
  );

  handle(IPC.taskCreate, schemas.createTaskSchema, (input) => {
    const task = ctx.tasks.create(input);
    notifyDataChanged({ entity: 'tasks' });
    return task;
  });

  handle(IPC.taskUpdate, schemas.updateTaskSchema, (input) => {
    const task = ctx.tasks.update(input.id, input.updates);
    notifyDataChanged({ entity: 'tasks' });
    return task;
  });

  handle(IPC.taskDelete, schemas.taskIdSchema, (input) => {
    ctx.tasks.remove(input.id);
    notifyDataChanged({ entity: 'tasks' });
    return null;
  });

  handle(IPC.taskToggle, schemas.toggleTaskSchema, (input) => {
    const task = ctx.tasks.toggle(input.id, input.completed);
    notifyDataChanged({ entity: 'tasks' });
    return task;
  });

  handle(IPC.taskReorder, schemas.reorderTasksSchema, (input) => {
    const tasks = ctx.tasks.reorder(input.status, input.orderedIds);
    notifyDataChanged({ entity: 'tasks' });
    return tasks;
  });

  handle(IPC.taskEstimateChanges, schemas.subtaskListSchema, (input) =>
    ctx.tasks.listEstimateChanges(input.taskId),
  );

  // -------------------------------------------------------------------------
  // Subtasks & notes
  // -------------------------------------------------------------------------
  handle(IPC.subtaskList, schemas.subtaskListSchema, (input) =>
    ctx.subtasks.list(input.taskId),
  );

  handle(IPC.subtaskCreate, schemas.createSubtaskSchema, (input) => {
    const subtask = ctx.subtasks.create(input.taskId, input.title);
    notifyDataChanged({ entity: 'subtasks', taskId: input.taskId });
    return subtask;
  });

  handle(IPC.subtaskToggle, schemas.toggleSubtaskSchema, (input) => {
    const subtask = ctx.subtasks.toggle(input.id, input.completed);
    notifyDataChanged({ entity: 'subtasks', taskId: subtask.task_id });
    return subtask;
  });

  handle(IPC.subtaskDelete, schemas.deleteSubtaskSchema, (input) => {
    const existing = ctx.subtasks.get(input.id);
    ctx.subtasks.remove(input.id);
    if (existing) {
      notifyDataChanged({ entity: 'subtasks', taskId: existing.task_id });
    }
    return null;
  });

  handle(IPC.noteList, schemas.noteListSchema, (input) =>
    ctx.notes.list(input.taskId),
  );

  handle(IPC.noteCreate, schemas.createNoteSchema, (input) => {
    const note = ctx.notes.create(input.taskId, input.content);
    notifyDataChanged({ entity: 'notes', taskId: input.taskId });
    return note;
  });

  handle(IPC.noteUpdate, schemas.updateNoteSchema, (input) => {
    const note = ctx.notes.update(input.id, input.content);
    notifyDataChanged({ entity: 'notes', taskId: note.task_id });
    return note;
  });

  handle(IPC.noteDelete, schemas.deleteNoteSchema, (input) => {
    const note = ctx.notes.remove(input.id);
    notifyDataChanged({ entity: 'notes', taskId: note.task_id });
    return null;
  });

  // -------------------------------------------------------------------------
  // Projects
  // -------------------------------------------------------------------------
  handle(IPC.projectList, schemas.emptyPayloadSchema, () =>
    ctx.projects.list(),
  );

  handle(IPC.projectCreate, schemas.createProjectSchema, (input) => {
    const project = ctx.projects.create(input);
    notifyDataChanged({ entity: 'projects' });
    return project;
  });

  // -------------------------------------------------------------------------
  // Focus timer
  // -------------------------------------------------------------------------
  handle(IPC.focusStart, schemas.startFocusSchema, (input) => {
    if (ctx.breaks.isOpen()) ctx.breaks.end();
    const state = ctx.focus.start(input);
    ensureFocusWindowVisible();
    return state;
  });

  handle(IPC.focusStartList, schemas.startFocusListSchema, (input) => {
    if (ctx.breaks.isOpen()) ctx.breaks.end();
    const state = ctx.focus.startList(input);
    ensureFocusWindowVisible();
    return state;
  });

  handle(IPC.focusNext, schemas.emptyPayloadSchema, () => {
    if (ctx.breaks.isOpen()) ctx.breaks.end();
    return ctx.focus.next();
  });

  handle(IPC.focusPause, schemas.emptyPayloadSchema, () => ctx.focus.pause());
  handle(IPC.focusResume, schemas.emptyPayloadSchema, () => {
    if (ctx.breaks.isOpen()) ctx.breaks.end();
    return ctx.focus.resume();
  });
  handle(IPC.focusComplete, schemas.emptyPayloadSchema, () =>
    ctx.focus.complete(),
  );
  handle(IPC.focusSkip, schemas.emptyPayloadSchema, () => ctx.focus.skip());
  handle(IPC.focusInterrupt, schemas.emptyPayloadSchema, () =>
    ctx.focus.interrupt(),
  );
  handle(IPC.focusExtend, schemas.extendFocusSchema, (input) =>
    ctx.focus.extend(input.addedMinutes),
  );
  handle(IPC.focusContinueOvertime, schemas.emptyPayloadSchema, () =>
    ctx.focus.continueOvertime(),
  );
  handle(IPC.focusListSessions, schemas.listFocusSessionsSchema, (input) =>
    ctx.focusRepo.list(input.taskId),
  );
  handle(IPC.focusGetState, schemas.emptyPayloadSchema, () =>
    ctx.focus.getState(),
  );

  // -------------------------------------------------------------------------
  // Break timer
  // -------------------------------------------------------------------------
  handle(IPC.breakStart, schemas.startBreakSchema, (input) => {
    const openFocus = ctx.focus.getState();
    const previousTaskId =
      input.taskId !== undefined ? input.taskId : openFocus.taskId;
    if (ctx.focus.isOpen()) {
      ctx.focus.complete();
    }
    return ctx.breaks.start({
      durationMs: input.durationMs,
      label: input.label,
      taskId: previousTaskId,
    });
  });

  handle(IPC.breakPause, schemas.emptyPayloadSchema, () => ctx.breaks.pause());
  handle(IPC.breakResume, schemas.emptyPayloadSchema, () => ctx.breaks.resume());
  handle(IPC.breakExtend, schemas.extendBreakSchema, (input) =>
    ctx.breaks.extend(input.addedMinutes),
  );
  handle(IPC.breakEnd, schemas.emptyPayloadSchema, () => ctx.breaks.end());
  handle(IPC.breakGetState, schemas.emptyPayloadSchema, () =>
    ctx.breaks.getState(),
  );

  // -------------------------------------------------------------------------
  // Saved list templates
  // -------------------------------------------------------------------------
  handle(IPC.templateList, schemas.emptyPayloadSchema, () =>
    ctx.templates.list(),
  );

  handle(IPC.templateCreate, schemas.createTemplateSchema, (input) => {
    const created = ctx.templates.create(input);
    notifyDataChanged({ entity: 'templates' });
    return created;
  });

  handle(IPC.templateUpdate, schemas.updateTemplateSchema, (input) => {
    const updated = ctx.templates.update(input.id, input.updates);
    notifyDataChanged({ entity: 'templates' });
    return updated;
  });

  handle(IPC.templateDelete, schemas.taskIdSchema, (input) => {
    ctx.templates.remove(input.id);
    notifyDataChanged({ entity: 'templates' });
    return null;
  });

  handle(IPC.templateDuplicate, schemas.taskIdSchema, (input) => {
    const copy = ctx.templates.duplicate(input.id);
    notifyDataChanged({ entity: 'templates' });
    return copy;
  });

  handle(IPC.templateReorder, schemas.reorderTemplatesSchema, (input) => {
    ctx.templates.reorder(input.orderedIds);
    notifyDataChanged({ entity: 'templates' });
    return null;
  });

  handle(IPC.templateTaskCreate, schemas.createTemplateTaskSchema, (input) => {
    const created = ctx.templates.createTask(input);
    notifyDataChanged({ entity: 'templates' });
    return created;
  });

  handle(IPC.templateTaskUpdate, schemas.updateTemplateTaskSchema, (input) => {
    const updated = ctx.templates.updateTask(input.id, input.updates);
    notifyDataChanged({ entity: 'templates' });
    return updated;
  });

  handle(IPC.templateTaskDelete, schemas.taskIdSchema, (input) => {
    ctx.templates.removeTask(input.id);
    notifyDataChanged({ entity: 'templates' });
    return null;
  });

  handle(IPC.templateTaskReorder, schemas.reorderTemplateTasksSchema, (input) => {
    const items = ctx.templates.reorderTasks(input.templateId, input.orderedIds);
    notifyDataChanged({ entity: 'templates' });
    return items;
  });

  handle(IPC.templateApply, schemas.applyTemplateSchema, (input) => {
    const result = ctx.templates.apply(input);
    if (result.created.length > 0) {
      notifyDataChanged({ entity: 'tasks' });
      notifyDataChanged({ entity: 'templates' });
    }
    return result;
  });

  // -------------------------------------------------------------------------
  // Focus window
  // -------------------------------------------------------------------------
  handle(IPC.focusWindowShow, schemas.focusWindowShowSchema, (input) =>
    showFocusWindow({ expanded: input.expanded }),
  );
  handle(IPC.focusWindowHide, schemas.emptyPayloadSchema, () =>
    hideFocusWindow(),
  );
  handle(IPC.focusWindowSetExpanded, schemas.focusWindowSetExpandedSchema, (input) =>
    setFocusWindowExpanded(input.expanded),
  );
  handle(
    IPC.focusWindowSetAlwaysOnTop,
    schemas.focusWindowSetAlwaysOnTopSchema,
    (input) => {
      ctx.settings.set(
        'focusWindowAlwaysOnTop',
        input.alwaysOnTop ? 'true' : 'false',
      );
      return setFocusWindowAlwaysOnTop(input.alwaysOnTop);
    },
  );
  handle(IPC.focusWindowGetState, schemas.emptyPayloadSchema, () =>
    getFocusWindowState(),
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
  handle(IPC.windowShowMain, schemas.showMainWindowSchema, (input) => {
    showMainWindowForTask(input.taskId, input.edit ?? false);
    return null;
  });
  handle(IPC.windowConsumeNavigation, schemas.emptyPayloadSchema, () =>
    consumePendingNavigation(),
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
