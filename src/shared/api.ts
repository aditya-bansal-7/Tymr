import type { Project, Task } from './schemas/task-schema';
import type { TaskStatus } from './constants';
import type {
  AppInfo,
  CreateProjectInput,
  CreateTaskInput,
  FocusCompletedEvent,
  FocusTimerState,
  PomodoroCompletedEvent,
  PomodoroState,
  StartFocusInput,
  StartPomodoroInput,
  ThemeState,
  Unsubscribe,
  UpdateTaskInput,
  WindowState,
} from './ipc';

/**
 * The complete surface exposed to the renderer through `contextBridge` as
 * `window.tymr`. No raw `ipcRenderer` is ever exposed.
 */
export interface TymrApi {
  tasks: {
    list(): Promise<Task[]>;
    get(id: string): Promise<Task | null>;
    create(input: CreateTaskInput): Promise<Task>;
    update(id: string, updates: UpdateTaskInput): Promise<Task>;
    toggle(id: string, completed: boolean): Promise<Task>;
    remove(id: string): Promise<void>;
    reorder(status: TaskStatus, orderedIds: string[]): Promise<Task[]>;
  };
  projects: {
    list(): Promise<Project[]>;
    create(input: CreateProjectInput): Promise<Project>;
  };
  focus: {
    start(input: StartFocusInput): Promise<FocusTimerState>;
    pause(): Promise<FocusTimerState>;
    resume(): Promise<FocusTimerState>;
    complete(): Promise<FocusTimerState>;
    skip(): Promise<FocusTimerState>;
    getState(): Promise<FocusTimerState>;
    onState(callback: (state: FocusTimerState) => void): Unsubscribe;
    onCompleted(callback: (event: FocusCompletedEvent) => void): Unsubscribe;
  };
  pomodoro: {
    start(input: StartPomodoroInput): Promise<PomodoroState>;
    pause(): Promise<PomodoroState>;
    resume(): Promise<PomodoroState>;
    complete(): Promise<PomodoroState>;
    skip(): Promise<PomodoroState>;
    getState(): Promise<PomodoroState>;
    onState(callback: (state: PomodoroState) => void): Unsubscribe;
    onCompleted(callback: (event: PomodoroCompletedEvent) => void): Unsubscribe;
  };
  window: {
    minimize(): Promise<void>;
    maximize(): Promise<WindowState>;
    close(): Promise<WindowState>;
    isMaximized(): Promise<WindowState>;
    onMaximizedChange(callback: (state: WindowState) => void): Unsubscribe;
  };
  theme: {
    get(): Promise<ThemeState>;
    toggle(): Promise<ThemeState>;
    onChange(callback: (state: ThemeState) => void): Unsubscribe;
  };
  app: {
    info(): Promise<AppInfo>;
  };
}

/** Errors thrown by the preload bridge carry a machine-readable code. */
export class IpcCallError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'IpcCallError';
    this.code = code;
  }
}
