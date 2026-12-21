import type {
  PomodoroType,
  TaskPriority,
  TaskStatus,
  TaskWorkStatus,
} from './constants';

/**
 * Single source of truth for IPC channel names and payload/response types.
 * Main, preload and renderer all import from this module so a channel name can
 * never drift between sender and receiver.
 */

export const IPC = {
  // Tasks
  taskList: 'task:list',
  taskGet: 'task:get',
  taskCreate: 'task:create',
  taskUpdate: 'task:update',
  taskDelete: 'task:delete',
  taskToggle: 'task:toggle',
  taskReorder: 'task:reorder',
  taskEstimateChanges: 'task:estimate-changes',

  // Projects
  projectList: 'project:list',
  projectCreate: 'project:create',

  // Focus timer
  focusStart: 'focus:start',
  focusStartList: 'focus:start-list',
  focusNext: 'focus:next',
  focusPause: 'focus:pause',
  focusResume: 'focus:resume',
  focusComplete: 'focus:complete',
  focusSkip: 'focus:skip',
  focusInterrupt: 'focus:interrupt',
  focusExtend: 'focus:extend',
  focusContinueOvertime: 'focus:continue-overtime',
  focusListSessions: 'focus:list-sessions',
  focusGetState: 'focus:get-state',
  focusState: 'focus:state', // main -> renderer event
  focusCompleted: 'focus:completed', // main -> renderer event
  focusExpired: 'focus:expired', // main -> renderer event

  // Break timer
  breakStart: 'break:start',
  breakPause: 'break:pause',
  breakResume: 'break:resume',
  breakExtend: 'break:extend',
  breakEnd: 'break:end',
  breakGetState: 'break:get-state',
  breakState: 'break:state', // main -> renderer event
  breakCompleted: 'break:completed', // main -> renderer event

  // Compact / expanded focus window
  focusWindowShow: 'focus-window:show',
  focusWindowHide: 'focus-window:hide',
  focusWindowSetExpanded: 'focus-window:set-expanded',
  focusWindowSetAlwaysOnTop: 'focus-window:set-always-on-top',
  focusWindowGetState: 'focus-window:get-state',
  focusWindowState: 'focus-window:state', // main -> renderer event

  // Pomodoro timer
  pomodoroStart: 'pomodoro:start',
  pomodoroPause: 'pomodoro:pause',
  pomodoroResume: 'pomodoro:resume',
  pomodoroComplete: 'pomodoro:complete',
  pomodoroSkip: 'pomodoro:skip',
  pomodoroGetState: 'pomodoro:get-state',
  pomodoroState: 'pomodoro:state', // main -> renderer event
  pomodoroCompleted: 'pomodoro:completed', // main -> renderer event

  // Window
  windowMinimize: 'window:minimize',
  windowMaximize: 'window:maximize',
  windowClose: 'window:close',
  windowIsMaximized: 'window:is-maximized',
  windowMaximizedChanged: 'window:maximized-changed', // main -> renderer event
  windowShowMain: 'window:show-main',
  windowNavigateToTask: 'window:navigate-to-task', // main -> main-window event
  windowConsumeNavigation: 'window:consume-navigation',

  // Subtasks & notes
  subtaskList: 'subtask:list',
  subtaskCreate: 'subtask:create',
  subtaskToggle: 'subtask:toggle',
  subtaskDelete: 'subtask:delete',
  noteList: 'note:list',
  noteCreate: 'note:create',
  noteUpdate: 'note:update',
  noteDelete: 'note:delete',

  // Saved list templates
  templateList: 'template:list',
  templateCreate: 'template:create',
  templateUpdate: 'template:update',
  templateDelete: 'template:delete',
  templateDuplicate: 'template:duplicate',
  templateReorder: 'template:reorder',
  templateTaskCreate: 'template-task:create',
  templateTaskUpdate: 'template-task:update',
  templateTaskDelete: 'template-task:delete',
  templateTaskReorder: 'template-task:reorder',
  templateApply: 'template:apply',

  // Cross-window data invalidation
  dataChanged: 'data:changed', // main -> renderer event

  // Theme & app info
  themeGet: 'theme:get',
  themeToggle: 'theme:toggle',
  themeChanged: 'theme:changed', // main -> renderer event
  appInfo: 'app:info',
} as const;

export type IpcChannel = (typeof IPC)[keyof typeof IPC];

/** Envelope returned by every `ipcMain.handle` channel. */
export type IpcOk<T> = { ok: true; data: T };
export type IpcFailure = {
  ok: false;
  error: { code: string; message: string };
};
export type IpcResult<T> = IpcOk<T> | IpcFailure;

export type Unsubscribe = () => void;

// ---------------------------------------------------------------------------
// Task payloads
// ---------------------------------------------------------------------------

export interface CreateTaskInput {
  title: string;
  description?: string | null;
  status?: TaskStatus;
  workStatus?: TaskWorkStatus;
  priority?: TaskPriority;
  listId?: string | null;
  projectId?: string | null;
  estimatedDuration?: number | null;
  scheduledDate?: string | null;
  scheduledStartTime?: string | null;
  dueDate?: string | null;
  recurrence?: string | null;
  tags?: string[] | null;
  templateId?: string | null;
}

export interface UpdateTaskInput {
  title?: string;
  description?: string | null;
  status?: TaskStatus;
  workStatus?: TaskWorkStatus;
  priority?: TaskPriority;
  listId?: string | null;
  projectId?: string | null;
  estimatedDuration?: number | null;
  scheduledDate?: string | null;
  scheduledStartTime?: string | null;
  dueDate?: string | null;
  recurrence?: string | null;
  tags?: string[] | null;
}

export interface ToggleTaskInput {
  id: string;
  completed: boolean;
}

export interface ReorderTasksInput {
  status: TaskStatus;
  orderedIds: string[];
}

export interface CreateProjectInput {
  name: string;
  color?: string;
  icon?: string;
}

// ---------------------------------------------------------------------------
// Focus timer payloads
// ---------------------------------------------------------------------------

export interface StartFocusInput {
  taskId: string;
  targetDurationMs: number;
  /** Optional list/project context so "next task" works after starting from a list. */
  context?: FocusContextRef | null;
}

export type FocusContextType = 'status' | 'project';

export interface FocusContextRef {
  type: FocusContextType;
  id: string;
}

export interface FocusContextInfo extends FocusContextRef {
  /** Human-readable list name ("Today" or the project name). */
  label: string;
  /** Number of open tasks currently in the list. */
  totalTasks: number;
  /** 1-based position of the focused task in the list (0 if it is no longer open). */
  position: number;
}

export interface FocusTaskRef {
  id: string;
  title: string;
}

export interface StartFocusListInput {
  contextType: FocusContextType;
  contextId: string;
  targetDurationMs?: number;
}

export type FocusTimerMode = 'timed' | 'overtime';

export type FocusSessionStatus =
  | 'idle'
  | 'active'
  | 'paused'
  | 'expired'
  | 'completed'
  | 'skipped'
  | 'interrupted';

export interface FocusTimerState {
  sessionId: string | null;
  taskId: string | null;
  taskTitle: string | null;
  status: FocusSessionStatus;
  mode: FocusTimerMode;
  targetDuration: number;
  elapsedTime: number;
  remainingTime: number;
  overtimeDuration: number;
  startedAt: number | null;
  pausedAt: number | null;
  expiredAt: number | null;
  pausedDuration: number;
  /** Total focus time recorded on the task, in minutes. */
  taskActualDuration: number | null;
  /** List/project context when started from a task list, otherwise null. */
  context: FocusContextInfo | null;
  /** Next open task in the context list, if any. */
  nextTask: FocusTaskRef | null;
}

export interface ExtendFocusInput {
  addedMinutes: number;
}

export interface FocusExpiredEvent {
  sessionId: string;
  taskId: string;
  taskTitle: string | null;
  elapsedTime: number;
  targetDuration: number;
}

export interface StartBreakInput {
  durationMs: number;
  label?: string;
  taskId?: string | null;
}

export interface ExtendBreakInput {
  addedMinutes: number;
}

export type BreakStatus = 'idle' | 'active' | 'paused';

export interface BreakState {
  sessionId: string | null;
  previousTaskId: string | null;
  previousTaskTitle: string | null;
  label: string;
  status: BreakStatus;
  targetDuration: number;
  elapsedTime: number;
  remainingTime: number;
  startedAt: number | null;
  pausedAt: number | null;
}

export interface BreakCompletedEvent {
  sessionId: string;
  previousTaskId: string | null;
  previousTaskTitle: string | null;
  label: string;
  status: 'completed' | 'ended_early';
  elapsedTime: number;
  targetDuration: number;
}

export interface FocusWindowState {
  /** True when the focus window exists (even if hidden). */
  open: boolean;
  visible: boolean;
  expanded: boolean;
  alwaysOnTop: boolean;
}

export interface DataChangedEvent {
  entity: 'tasks' | 'projects' | 'subtasks' | 'notes' | 'templates' | 'focus_sessions';
  /** Set for task-scoped entities (subtasks / notes). */
  taskId?: string;
}

export interface NavigateToTaskEvent {
  taskId: string | null;
  edit?: boolean;
}

export interface ShowMainWindowInput {
  taskId: string | null;
  edit?: boolean;
}

export interface CreateSubtaskInput {
  taskId: string;
  title: string;
}

export interface ToggleSubtaskInput {
  id: string;
  completed: boolean;
}

export interface CreateNoteInput {
  taskId: string;
  content: string;
}

export interface UpdateNoteInput {
  id: string;
  content: string;
}

export interface FocusCompletedEvent {
  sessionId: string;
  taskId: string;
  taskTitle: string | null;
  status: 'completed' | 'skipped' | 'interrupted';
  elapsedTime: number;
  targetDuration: number;
}

// ---------------------------------------------------------------------------
// Saved list templates payloads
// ---------------------------------------------------------------------------

export interface CreateTemplateInput {
  name: string;
  description?: string | null;
  color?: string;
}

export interface UpdateTemplateInput {
  name?: string;
  description?: string | null;
  color?: string;
}

export interface CreateTemplateTaskInput {
  templateId: string;
  title: string;
  description?: string | null;
  estimatedDuration?: number | null;
  priority?: TaskPriority;
  tags?: string[] | null;
  subtasks?: string[] | null;
}

export interface UpdateTemplateTaskInput {
  title?: string;
  description?: string | null;
  estimatedDuration?: number | null;
  priority?: TaskPriority;
  tags?: string[] | null;
  subtasks?: string[] | null;
}

export interface ApplyTemplateInput {
  templateId: string;
  /** Target status ('today', 'this_week', 'backlog', 'inbox'). Defaults to 'today'. */
  targetStatus?: TaskStatus;
  /** Target scheduled date (YYYY-MM-DD). */
  scheduledDate?: string | null;
  /** Optional subset of templateTask ids to apply; omits to apply all. */
  templateTaskIds?: string[];
  /** Allow applying even if already applied on this date. */
  force?: boolean;
}

// ---------------------------------------------------------------------------
// Pomodoro payloads
// ---------------------------------------------------------------------------

export interface StartPomodoroInput {
  sessionType: PomodoroType;
  taskId?: string | null;
}

export type PomodoroStatus = 'idle' | 'active' | 'paused';

export interface PomodoroState {
  sessionId: string | null;
  sessionType: PomodoroType;
  status: PomodoroStatus;
  targetDuration: number;
  elapsedTime: number;
  remainingTime: number;
  /** Total fully-completed work sessions (all time). */
  completedWorkSessions: number;
  /** Completed work sessions in the current 4-session cycle (0-3). */
  cycleCount: number;
  /** The phase that will run next. */
  nextSessionType: PomodoroType;
  /** True when the current phase was started automatically by a transition. */
  autoStarted: boolean;
  startedAt: number | null;
  pausedAt: number | null;
  taskId: string | null;
}

export interface PomodoroCompletedEvent {
  sessionId: string;
  sessionType: PomodoroType;
  status: 'completed' | 'skipped';
  elapsedTime: number;
  targetDuration: number;
  /** Whether this session counted toward the completed work counter. */
  counted: boolean;
  nextSessionType: PomodoroType;
}

// ---------------------------------------------------------------------------
// Misc payloads
// ---------------------------------------------------------------------------

export interface WindowState {
  isMaximized: boolean;
  isVisible: boolean;
}

export interface AppInfo {
  name: string;
  version: string;
  platform: NodeJS.Platform;
  databasePath: string;
  isPackaged: boolean;
}

export type ThemeMode = 'light' | 'dark' | 'system';

export interface ThemeState {
  mode: ThemeMode;
  isDark: boolean;
}
