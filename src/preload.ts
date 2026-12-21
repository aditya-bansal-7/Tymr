import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import { IpcCallError, type TymrApi } from './shared/api';
import {
  IPC,
  type IpcResult,
  type Unsubscribe,
} from './shared/ipc';

/**
 * Preload bridge. Only the explicitly listed methods below are exposed to the
 * renderer through `window.tymr`. `ipcRenderer` itself is never exposed.
 *
 * Every handler in the main process returns an `IpcResult<T>` envelope; this
 * layer unwraps it and throws a normal Error on failure so renderer code can
 * use ordinary try/catch instead of crashing on malformed responses.
 */

async function invoke<T>(channel: string, payload?: unknown): Promise<T> {
  let result: IpcResult<T>;
  try {
    result = (await ipcRenderer.invoke(channel, payload)) as IpcResult<T>;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`IPC call failed on ${channel}: ${reason}`);
  }

  if (
    result === null ||
    typeof result !== 'object' ||
    typeof (result as { ok?: unknown }).ok !== 'boolean'
  ) {
    throw new Error(`Invalid IPC response from ${channel}`);
  }

  if (!result.ok) {
    throw new IpcCallError(result.error.code, result.error.message);
  }

  return result.data;
}

/** Registers a listener and returns a function that removes that exact listener. */
function subscribe<T>(
  channel: string,
  callback: (payload: T) => void,
): Unsubscribe {
  const listener = (_event: IpcRendererEvent, payload: T): void => {
    callback(payload);
  };
  ipcRenderer.on(channel, listener);
  return () => {
    ipcRenderer.removeListener(channel, listener);
  };
}

const api: TymrApi = {
  tasks: {
    list: () => invoke(IPC.taskList),
    get: (id) => invoke(IPC.taskGet, { id }),
    create: (input) => invoke(IPC.taskCreate, input),
    update: (id, updates) => invoke(IPC.taskUpdate, { id, updates }),
    toggle: (id, completed) => invoke(IPC.taskToggle, { id, completed }),
    remove: (id) => invoke(IPC.taskDelete, { id }),
    reorder: (status, orderedIds) =>
      invoke(IPC.taskReorder, { status, orderedIds }),
    listEstimateChanges: (taskId) =>
      invoke(IPC.taskEstimateChanges, { taskId }),
  },

  subtasks: {
    list: (taskId) => invoke(IPC.subtaskList, { taskId }),
    create: (input) => invoke(IPC.subtaskCreate, input),
    toggle: (input) => invoke(IPC.subtaskToggle, input),
    remove: (id) => invoke(IPC.subtaskDelete, { id }),
  },

  notes: {
    list: (taskId) => invoke(IPC.noteList, { taskId }),
    create: (input) => invoke(IPC.noteCreate, input),
    update: (input) => invoke(IPC.noteUpdate, input),
    remove: (id) => invoke(IPC.noteDelete, { id }),
  },

  projects: {
    list: () => invoke(IPC.projectList),
    create: (input) => invoke(IPC.projectCreate, input),
  },

  focus: {
    start: (input) => invoke(IPC.focusStart, input),
    startList: (input) => invoke(IPC.focusStartList, input),
    next: () => invoke(IPC.focusNext),
    pause: () => invoke(IPC.focusPause),
    resume: () => invoke(IPC.focusResume),
    complete: () => invoke(IPC.focusComplete),
    skip: () => invoke(IPC.focusSkip),
    interrupt: () => invoke(IPC.focusInterrupt),
    extend: (input) => invoke(IPC.focusExtend, input),
    continueOvertime: () => invoke(IPC.focusContinueOvertime),
    listSessions: (taskId) => invoke(IPC.focusListSessions, { taskId }),
    getState: () => invoke(IPC.focusGetState),
    onState: (callback) => subscribe(IPC.focusState, callback),
    onCompleted: (callback) => subscribe(IPC.focusCompleted, callback),
    onExpired: (callback) => subscribe(IPC.focusExpired, callback),
  },

  breaks: {
    start: (input) => invoke(IPC.breakStart, input),
    pause: () => invoke(IPC.breakPause),
    resume: () => invoke(IPC.breakResume),
    extend: (input) => invoke(IPC.breakExtend, input),
    end: () => invoke(IPC.breakEnd),
    getState: () => invoke(IPC.breakGetState),
    onState: (callback) => subscribe(IPC.breakState, callback),
    onCompleted: (callback) => subscribe(IPC.breakCompleted, callback),
  },

  templates: {
    list: () => invoke(IPC.templateList),
    create: (input) => invoke(IPC.templateCreate, input),
    update: (id, updates) => invoke(IPC.templateUpdate, { id, updates }),
    remove: (id) => invoke(IPC.templateDelete, { id }),
    duplicate: (id) => invoke(IPC.templateDuplicate, { id }),
    reorder: (orderedIds) => invoke(IPC.templateReorder, { orderedIds }),
    createTask: (input) => invoke(IPC.templateTaskCreate, input),
    updateTask: (id, updates) => invoke(IPC.templateTaskUpdate, { id, updates }),
    removeTask: (id) => invoke(IPC.templateTaskDelete, { id }),
    reorderTasks: (templateId, orderedIds) =>
      invoke(IPC.templateTaskReorder, { templateId, orderedIds }),
    apply: (input) => invoke(IPC.templateApply, input),
  },

  focusWindow: {
    show: (input) =>
      invoke(IPC.focusWindowShow, { expanded: input?.expanded ?? false }),
    hide: () => invoke(IPC.focusWindowHide),
    setExpanded: (expanded) =>
      invoke(IPC.focusWindowSetExpanded, { expanded }),
    setAlwaysOnTop: (alwaysOnTop) =>
      invoke(IPC.focusWindowSetAlwaysOnTop, { alwaysOnTop }),
    getState: () => invoke(IPC.focusWindowGetState),
    onState: (callback) => subscribe(IPC.focusWindowState, callback),
  },

  pomodoro: {
    start: (input) => invoke(IPC.pomodoroStart, input),
    pause: () => invoke(IPC.pomodoroPause),
    resume: () => invoke(IPC.pomodoroResume),
    complete: () => invoke(IPC.pomodoroComplete),
    skip: () => invoke(IPC.pomodoroSkip),
    getState: () => invoke(IPC.pomodoroGetState),
    onState: (callback) => subscribe(IPC.pomodoroState, callback),
    onCompleted: (callback) => subscribe(IPC.pomodoroCompleted, callback),
  },

  window: {
    minimize: () => invoke(IPC.windowMinimize),
    maximize: () => invoke(IPC.windowMaximize),
    close: () => invoke(IPC.windowClose),
    isMaximized: () => invoke(IPC.windowIsMaximized),
    onMaximizedChange: (callback) =>
      subscribe(IPC.windowMaximizedChanged, callback),
    showMain: (input) => invoke(IPC.windowShowMain, input),
    onNavigateToTask: (callback) =>
      subscribe(IPC.windowNavigateToTask, callback),
    consumeNavigation: () => invoke(IPC.windowConsumeNavigation),
  },

  data: {
    onChanged: (callback) => subscribe(IPC.dataChanged, callback),
  },

  theme: {
    get: () => invoke(IPC.themeGet),
    toggle: () => invoke(IPC.themeToggle),
    onChange: (callback) => subscribe(IPC.themeChanged, callback),
  },

  app: {
    info: () => invoke(IPC.appInfo),
  },
};

contextBridge.exposeInMainWorld('tymr', api);
