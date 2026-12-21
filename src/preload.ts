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
  },

  projects: {
    list: () => invoke(IPC.projectList),
    create: (input) => invoke(IPC.projectCreate, input),
  },

  focus: {
    start: (input) => invoke(IPC.focusStart, input),
    pause: () => invoke(IPC.focusPause),
    resume: () => invoke(IPC.focusResume),
    complete: () => invoke(IPC.focusComplete),
    skip: () => invoke(IPC.focusSkip),
    getState: () => invoke(IPC.focusGetState),
    onState: (callback) => subscribe(IPC.focusState, callback),
    onCompleted: (callback) => subscribe(IPC.focusCompleted, callback),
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
