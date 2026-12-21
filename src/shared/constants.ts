/**
 * Application-wide constants shared by the main process, preload script and
 * renderer. This module must stay dependency-free so it can be bundled for
 * every process without pulling in Node or Electron APIs.
 */

export const TASK_STATUSES = [
  'inbox',
  'backlog',
  'this_week',
  'today',
  'done',
] as const;

export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const;

export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const TASK_WORK_STATUSES = [
  'not_started',
  'in_progress',
  'paused',
  'completed',
  'cancelled',
] as const;

export type TaskWorkStatus = (typeof TASK_WORK_STATUSES)[number];

export const WORK_STATUS_LABELS: Record<TaskWorkStatus, string> = {
  not_started: 'Not Started',
  in_progress: 'In Progress',
  paused: 'Paused',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const STATUS_LABELS: Record<TaskStatus, string> = {
  inbox: 'Inbox',
  backlog: 'Backlog',
  this_week: 'This Week',
  today: 'Today',
  done: 'Done',
};

/** Statuses that represent active (not yet completed) work. */
export const OPEN_TASK_STATUSES: readonly TaskStatus[] = TASK_STATUSES.filter(
  (status) => status !== 'done',
);

export const POMODORO_TYPES = ['work', 'short_break', 'long_break'] as const;

export type PomodoroType = (typeof POMODORO_TYPES)[number];

export const POMODORO_DURATIONS: Record<PomodoroType, number> = {
  work: 25 * 60 * 1000,
  short_break: 5 * 60 * 1000,
  long_break: 15 * 60 * 1000,
};

/** A long break happens after every N completed work sessions. */
export const LONG_BREAK_INTERVAL = 4;

export const DEFAULT_FOCUS_DURATION_MS = 25 * 60 * 1000;
export const MIN_FOCUS_DURATION_MS = 60 * 1000;
export const MAX_FOCUS_DURATION_MS = 8 * 60 * 60 * 1000;

/** Interval used by the main-process timers to push state to the renderer. */
export const TIMER_TICK_INTERVAL_MS = 500;

export const DEFAULT_WINDOW_WIDTH = 1400;
export const DEFAULT_WINDOW_HEIGHT = 900;

export const isTaskStatus = (value: unknown): value is TaskStatus =>
  typeof value === 'string' &&
  (TASK_STATUSES as readonly string[]).includes(value);

export const isPomodoroType = (value: unknown): value is PomodoroType =>
  typeof value === 'string' &&
  (POMODORO_TYPES as readonly string[]).includes(value);
