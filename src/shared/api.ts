import type { Project, Subtask, Task, TaskNote } from './schemas/task-schema';
import type { TaskStatus } from './constants';
import type {
  AppInfo,
  CreateNoteInput,
  CreateProjectInput,
  CreateSubtaskInput,
  CreateTaskInput,
  DataChangedEvent,
  FocusCompletedEvent,
  FocusTimerState,
  FocusWindowState,
  NavigateToTaskEvent,
  PomodoroCompletedEvent,
  PomodoroState,
  ShowMainWindowInput,
  StartFocusInput,
  StartFocusListInput,
  StartPomodoroInput,
  ThemeState,
  ToggleSubtaskInput,
  Unsubscribe,
  UpdateNoteInput,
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
  subtasks: {
    list(taskId: string): Promise<Subtask[]>;
    create(input: CreateSubtaskInput): Promise<Subtask>;
    toggle(input: ToggleSubtaskInput): Promise<Subtask>;
    remove(id: string): Promise<void>;
  };
  notes: {
    list(taskId: string): Promise<TaskNote[]>;
    create(input: CreateNoteInput): Promise<TaskNote>;
    update(input: UpdateNoteInput): Promise<TaskNote>;
    remove(id: string): Promise<void>;
  };
  projects: {
    list(): Promise<Project[]>;
    create(input: CreateProjectInput): Promise<Project>;
  };
  focus: {
    start(input: StartFocusInput): Promise<FocusTimerState>;
    startList(input: StartFocusListInput): Promise<FocusTimerState>;
    next(): Promise<FocusTimerState>;
    pause(): Promise<FocusTimerState>;
    resume(): Promise<FocusTimerState>;
    complete(): Promise<FocusTimerState>;
    skip(): Promise<FocusTimerState>;
    getState(): Promise<FocusTimerState>;
    onState(callback: (state: FocusTimerState) => void): Unsubscribe;
    onCompleted(callback: (event: FocusCompletedEvent) => void): Unsubscribe;
  };
  focusWindow: {
    show(input?: { expanded?: boolean }): Promise<FocusWindowState>;
    hide(): Promise<FocusWindowState>;
    setExpanded(expanded: boolean): Promise<FocusWindowState>;
    setAlwaysOnTop(alwaysOnTop: boolean): Promise<FocusWindowState>;
    getState(): Promise<FocusWindowState>;
    onState(callback: (state: FocusWindowState) => void): Unsubscribe;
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
    showMain(input: ShowMainWindowInput): Promise<void>;
    onNavigateToTask(callback: (event: NavigateToTaskEvent) => void): Unsubscribe;
    consumeNavigation(): Promise<NavigateToTaskEvent>;
  };
  data: {
    onChanged(callback: (event: DataChangedEvent) => void): Unsubscribe;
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
