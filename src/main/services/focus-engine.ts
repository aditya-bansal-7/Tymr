import type { FocusSession, Task } from '../../shared/schemas/task-schema';
import type {
  FocusCompletedEvent,
  FocusContextInfo,
  FocusContextRef,
  FocusExpiredEvent,
  FocusTaskRef,
  FocusTimerState,
  StartFocusInput,
  StartFocusListInput,
} from '../../shared/ipc';
import {
  DEFAULT_FOCUS_DURATION_MS,
  MAX_FOCUS_DURATION_MS,
  MIN_FOCUS_DURATION_MS,
  STATUS_LABELS,
  isTaskStatus,
} from '../../shared/constants';
import type { FocusRepository } from '../database/focus';
import type { ProjectRepository } from '../database/projects';
import type { TaskRepository } from '../database/tasks';
import { AppError } from '../errors';
import { clamp, parseEpoch, systemClock, type Clock } from './time';

/**
 * The single timestamp-based focus timer engine.
 *
 * All elapsed/remaining values are derived from persisted timestamps
 * (start_time, paused_at, paused_duration, target_duration). Nothing is
 * computed by decrementing a counter on every interval tick, so the timer
 * stays accurate when the app is minimised, throttled or restarted.
 *
 * Elapsed formula:
 *   active : now - start_time - paused_duration
 *   paused : paused_at - start_time - paused_duration
 *   ended  : elapsed_time (snapshot written when the session ended)
 */

export interface FocusEngineDeps {
  repo: FocusRepository;
  tasks: Pick<
    TaskRepository,
    'get' | 'addActualMinutes' | 'listOpenByStatus' | 'listOpenByProject'
  > &
    Partial<Pick<TaskRepository, 'setWorkStatus' | 'extendEstimate'>>;
  projects: Pick<ProjectRepository, 'get'>;
  now?: Clock;
  onState?: (state: FocusTimerState) => void;
  onCompleted?: (event: FocusCompletedEvent) => void;
  onExpired?: (event: FocusExpiredEvent) => void;
  onTaskChanged?: () => void;
}

export interface FocusEngine {
  getState(): FocusTimerState;
  start(input: StartFocusInput): FocusTimerState;
  /** Starts focusing the first open task in a status list or project. */
  startList(input: StartFocusListInput): FocusTimerState;
  /** Moves the current list session to the next open task in the list. */
  next(): FocusTimerState;
  pause(): FocusTimerState;
  resume(): FocusTimerState;
  complete(): FocusTimerState;
  skip(): FocusTimerState;
  interrupt(): FocusTimerState;
  extend(addedMinutes: number): FocusTimerState;
  continueOvertime(): FocusTimerState;
  /** Called by the main-process ticker. Expires timed sessions at target. */
  tick(): void;
  /** Restores persisted sessions after an application restart. */
  recover(): FocusTimerState;
  isOpen(): boolean;
}

export const idleFocusState = (): FocusTimerState => ({
  sessionId: null,
  taskId: null,
  taskTitle: null,
  status: 'idle',
  mode: 'timed',
  targetDuration: 0,
  elapsedTime: 0,
  remainingTime: 0,
  overtimeDuration: 0,
  startedAt: null,
  pausedAt: null,
  expiredAt: null,
  pausedDuration: 0,
  taskActualDuration: null,
  context: null,
  nextTask: null,
});

function rawElapsed(row: FocusSession, now: number): number {
  const start = parseEpoch(row.start_time);
  if (start === null) return row.elapsed_time ?? 0;
  const pausedDuration = row.paused_duration ?? 0;

  if (row.status === 'active') {
    return Math.max(0, now - start - pausedDuration);
  }
  if (row.status === 'paused' || row.status === 'expired') {
    const pausedAt = parseEpoch(row.paused_at ?? row.expired_at);
    if (pausedAt === null) return row.elapsed_time ?? 0;
    return Math.max(0, pausedAt - start - pausedDuration);
  }
  return row.elapsed_time ?? 0;
}

/**
 * Effective focus duration for a task: remaining estimated minutes when an
 * estimate is present and not yet exceeded, otherwise the 25 min default.
 */
export function focusDurationForTask(
  task: Pick<Task, 'estimated_duration' | 'actual_duration'>,
): number {
  const estimate = task.estimated_duration;
  const actual = task.actual_duration ?? 0;
  if (estimate && estimate > 0) {
    const remaining = estimate > actual ? estimate - actual : estimate;
    return clamp(remaining * 60_000, MIN_FOCUS_DURATION_MS, MAX_FOCUS_DURATION_MS);
  }
  return DEFAULT_FOCUS_DURATION_MS;
}

export function createFocusEngine(deps: FocusEngineDeps): FocusEngine {
  const now = deps.now ?? systemClock;
  const { repo, tasks, projects } = deps;

  interface ResolvedContext {
    label: string;
    list: Task[];
  }

  const resolveContext = (
    type: 'status' | 'project',
    id: string,
  ): ResolvedContext | null => {
    if (type === 'status') {
      if (!isTaskStatus(id) || id === 'done') return null;
      return {
        label: STATUS_LABELS[id],
        list: tasks.listOpenByStatus(id),
      };
    }
    if (type === 'project') {
      const project = projects.get(id);
      if (!project) return null;
      return {
        label: project.name,
        list: tasks.listOpenByProject(id),
      };
    }
    return null;
  };

  const assertContext = (ref: FocusContextRef): void => {
    if (ref.type === 'status') {
      if (!isTaskStatus(ref.id) || ref.id === 'done') {
        throw new AppError(
          'INVALID_CONTEXT',
          `"${ref.id}" is not an open task list`,
        );
      }
      return;
    }
    if (!projects.get(ref.id)) {
      throw new AppError('PROJECT_NOT_FOUND', `Project ${ref.id} was not found`);
    }
  };

  const buildState = (row: FocusSession | null): FocusTimerState => {
    const at = now();
    if (!row) return idleFocusState();

    const target = row.target_duration;
    const mode = row.mode === 'overtime' ? 'overtime' : 'timed';
    const raw = rawElapsed(row, at);
    const elapsed = mode === 'overtime' ? Math.max(0, raw) : clamp(raw, 0, target);
    const task = tasks.get(row.task_id);
    const isLive =
      row.status === 'active' ||
      row.status === 'paused' ||
      row.status === 'expired';

    let context: FocusContextInfo | null = null;
    let nextTask: FocusTaskRef | null = null;
    if (row.context_type && row.context_id) {
      const resolved = resolveContext(row.context_type, row.context_id);
      if (resolved) {
        const currentIndex = resolved.list.findIndex((t) => t.id === row.task_id);
        const next =
          currentIndex >= 0
            ? resolved.list[currentIndex + 1]
            : resolved.list.find((t) => t.id !== row.task_id);
        context = {
          type: row.context_type,
          id: row.context_id,
          label: resolved.label,
          totalTasks: resolved.list.length,
          position: currentIndex >= 0 ? currentIndex + 1 : 0,
        };
        nextTask = next ? { id: next.id, title: next.title } : null;
      }
    }

    return {
      sessionId: row.id,
      taskId: row.task_id,
      taskTitle: task?.title ?? null,
      status: isLive ? row.status : 'idle',
      mode,
      targetDuration: target,
      elapsedTime: elapsed,
      remainingTime: mode === 'overtime' ? 0 : Math.max(0, target - elapsed),
      overtimeDuration: mode === 'overtime' ? Math.max(0, elapsed - target) : 0,
      startedAt: parseEpoch(row.start_time),
      pausedAt: parseEpoch(row.paused_at),
      expiredAt: parseEpoch(row.expired_at),
      pausedDuration: row.paused_duration ?? 0,
      taskActualDuration: task?.actual_duration ?? null,
      context,
      nextTask,
    };
  };

  const emitState = (state: FocusTimerState): void => {
    deps.onState?.(state);
  };

  const finalize = (
    row: FocusSession,
    status: 'completed' | 'skipped' | 'interrupted',
  ): { updated: FocusSession; elapsed: number; event: FocusCompletedEvent } => {
    const at = now();
    const raw = rawElapsed(row, at);
    const elapsed =
      row.mode === 'overtime'
        ? Math.max(0, raw)
        : clamp(raw, 0, row.target_duration);

    const updated = repo.update(row.id, {
      status,
      end_time: String(at),
      paused_at: null,
      expired_at: null,
      elapsed_time: elapsed,
    });

    if (status === 'completed' || status === 'interrupted') {
      const minutes = Math.round(elapsed / 60_000);
      if (minutes > 0) {
        tasks.addActualMinutes(row.task_id, minutes);
      }
      const existing = tasks.get(row.task_id);
      if (existing && existing.status !== 'done') {
        tasks.setWorkStatus?.(row.task_id, 'paused', minutes > 0);
      }
    }

    const task = tasks.get(row.task_id);
    const event: FocusCompletedEvent = {
      sessionId: row.id,
      taskId: row.task_id,
      taskTitle: task?.title ?? null,
      status,
      elapsedTime: elapsed,
      targetDuration: row.target_duration,
    };

    return { updated, elapsed, event };
  };

  /** Finalises any previous open session before a new one starts, preserving tracked time. */
  const finalizeOpenSessions = (): FocusCompletedEvent[] => {
    const events: FocusCompletedEvent[] = [];
    const openSessions = repo.getOpenAll();
    for (const open of openSessions) {
      const { event } = finalize(open, 'completed');
      events.push(event);
    }
    return events;
  };

  const engine: FocusEngine = {
    getState(): FocusTimerState {
      return buildState(repo.getOpen());
    },

    start(input: StartFocusInput): FocusTimerState {
      const task = tasks.get(input.taskId);
      if (!task) {
        throw new AppError('TASK_NOT_FOUND', `Task ${input.taskId} was not found`);
      }

      let contextType: 'status' | 'project' | null = null;
      let contextId: string | null = null;
      if (input.context) {
        assertContext(input.context);
        contextType = input.context.type;
        contextId = input.context.id;
      }

      // A single focus session can be open at a time. Finalise any previous
      // open session before starting a new one.
      const completedEvents = finalizeOpenSessions();

      const at = now();
      const created = repo.create({
        taskId: input.taskId,
        targetDuration: input.targetDurationMs,
        startTime: at,
        plannedEndTime: at + input.targetDurationMs,
        contextType,
        contextId,
      });
      tasks.setWorkStatus?.(input.taskId, 'in_progress', true);

      for (const event of completedEvents) {
        deps.onCompleted?.(event);
      }
      const state = buildState(created);
      emitState(state);
      return state;
    },

    startList(input: StartFocusListInput): FocusTimerState {
      const resolved = resolveContext(input.contextType, input.contextId);
      if (!resolved) {
        if (input.contextType === 'project') {
          throw new AppError(
            'PROJECT_NOT_FOUND',
            `Project ${input.contextId} was not found`,
          );
        }
        throw new AppError(
          'INVALID_CONTEXT',
          `"${input.contextId}" is not an open task list`,
        );
      }

      const first = resolved.list[0];
      if (!first) {
        throw new AppError(
          'NO_TASKS_IN_LIST',
          `No open tasks in ${resolved.label}`,
        );
      }

      const completedEvents = finalizeOpenSessions();

      const at = now();
      const target = input.targetDurationMs ?? focusDurationForTask(first);
      const created = repo.create({
        taskId: first.id,
        targetDuration: target,
        startTime: at,
        plannedEndTime: at + target,
        contextType: input.contextType,
        contextId: input.contextId,
      });
      tasks.setWorkStatus?.(first.id, 'in_progress', true);

      for (const event of completedEvents) {
        deps.onCompleted?.(event);
      }
      const state = buildState(created);
      emitState(state);
      return state;
    },

    next(): FocusTimerState {
      const row = repo.getOpen();
      if (!row) return buildState(null);
      if (!row.context_type || !row.context_id) {
        throw new AppError(
          'NO_LIST_CONTEXT',
          'The current focus session is not part of a task list',
        );
      }

      const resolved = resolveContext(row.context_type, row.context_id);
      if (!resolved) {
        throw new AppError(
          'NO_LIST_CONTEXT',
          'The task list for this focus session no longer exists',
        );
      }

      const currentIndex = resolved.list.findIndex((t) => t.id === row.task_id);
      const nextTask =
        currentIndex >= 0
          ? resolved.list[currentIndex + 1]
          : resolved.list.find((t) => t.id !== row.task_id);
      if (!nextTask) {
        throw new AppError('NO_NEXT_TASK', 'No next task in this list');
      }

      // Switching to the next task preserves the time spent on the previous
      // one by finalising its session as completed (the task itself is never
      // marked complete automatically).
      const { event } = finalize(row, 'completed');
      deps.onCompleted?.(event);

      const at = now();
      const target =
        nextTask.estimated_duration && nextTask.estimated_duration > 0
          ? focusDurationForTask(nextTask)
          : row.target_duration;
      const created = repo.create({
        taskId: nextTask.id,
        targetDuration: target,
        startTime: at,
        plannedEndTime: at + target,
        contextType: row.context_type,
        contextId: row.context_id,
      });
      tasks.setWorkStatus?.(nextTask.id, 'in_progress', true);

      const state = buildState(created);
      emitState(state);
      return state;
    },

    pause(): FocusTimerState {
      const row = repo.getOpen();
      if (!row) return buildState(null);
      if (row.status !== 'active') return buildState(row);

      const at = now();
      const elapsed = clamp(rawElapsed(row, at), 0, row.target_duration);
      const updated = repo.update(row.id, {
        status: 'paused',
        paused_at: String(at),
        elapsed_time: elapsed,
      });
      tasks.setWorkStatus?.(row.task_id, 'paused');
      const state = buildState(updated);
      emitState(state);
      return state;
    },

    resume(): FocusTimerState {
      const row = repo.getOpen();
      if (!row) return buildState(null);
      if (row.status !== 'paused') return buildState(row);

      const at = now();
      const pausedAt = parseEpoch(row.paused_at) ?? at;
      const pausedDelta = Math.max(0, at - pausedAt);
      const updated = repo.update(row.id, {
        status: 'active',
        paused_at: null,
        paused_duration: (row.paused_duration ?? 0) + pausedDelta,
      });
      tasks.setWorkStatus?.(row.task_id, 'in_progress', true);
      const state = buildState(updated);
      emitState(state);
      return state;
    },

    complete(): FocusTimerState {
      const row = repo.getOpen();
      if (!row) return buildState(null);

      const { event } = finalize(row, 'completed');
      deps.onCompleted?.(event);
      const idle = idleFocusState();
      emitState(idle);
      return idle;
    },

    skip(): FocusTimerState {
      const row = repo.getOpen();
      if (!row) return buildState(null);

      const { event } = finalize(row, 'skipped');
      deps.onCompleted?.(event);
      const idle = idleFocusState();
      emitState(idle);
      return idle;
    },

    interrupt(): FocusTimerState {
      const row = repo.getOpen();
      if (!row) return buildState(null);

      const { event } = finalize(row, 'interrupted');
      deps.onCompleted?.(event);
      const idle = idleFocusState();
      emitState(idle);
      return idle;
    },

    extend(addedMinutes: number): FocusTimerState {
      const row = repo.getOpen();
      if (!row) {
        throw new AppError('NO_ACTIVE_SESSION', 'No active focus session to extend');
      }

      const at = now();
      const addedMs = addedMinutes * 60_000;
      const nextTarget = row.target_duration + addedMs;

      tasks.extendEstimate?.(row.task_id, addedMinutes, row.id);

      let nextStatus = row.status;
      let nextPausedAt = row.paused_at;
      let nextPausedDuration = row.paused_duration ?? 0;

      if (row.status === 'expired') {
        const expiredAt = parseEpoch(row.expired_at ?? row.paused_at) ?? at;
        nextPausedDuration += Math.max(0, at - expiredAt);
        nextStatus = 'active';
        nextPausedAt = null;
      }

      const updated = repo.update(row.id, {
        status: nextStatus,
        mode: 'timed',
        target_duration: nextTarget,
        paused_at: nextPausedAt,
        expired_at: null,
        paused_duration: nextPausedDuration,
      });
      if (nextStatus === 'active') {
        tasks.setWorkStatus?.(row.task_id, 'in_progress', true);
      }

      deps.onTaskChanged?.();
      const state = buildState(updated);
      emitState(state);
      return state;
    },

    continueOvertime(): FocusTimerState {
      const row = repo.getOpen();
      if (!row) {
        throw new AppError('NO_ACTIVE_SESSION', 'No active focus session to continue');
      }

      const at = now();
      let nextPausedDuration = row.paused_duration ?? 0;
      if (row.status === 'paused' || row.status === 'expired') {
        const pausedAt = parseEpoch(row.paused_at ?? row.expired_at) ?? at;
        nextPausedDuration += Math.max(0, at - pausedAt);
      }

      const updated = repo.update(row.id, {
        status: 'active',
        mode: 'overtime',
        paused_at: null,
        expired_at: null,
        paused_duration: nextPausedDuration,
      });
      tasks.setWorkStatus?.(row.task_id, 'in_progress', true);
      deps.onTaskChanged?.();

      const state = buildState(updated);
      emitState(state);
      return state;
    },

    tick(): void {
      const row = repo.getOpen();
      if (!row || row.status !== 'active') return;

      const at = now();
      if (row.mode !== 'overtime' && rawElapsed(row, at) >= row.target_duration) {
        const updated = repo.update(row.id, {
          status: 'expired',
          paused_at: String(at),
          expired_at: String(at),
          elapsed_time: row.target_duration,
        });
        const task = tasks.get(row.task_id);
        deps.onExpired?.({
          sessionId: row.id,
          taskId: row.task_id,
          taskTitle: task?.title ?? null,
          elapsedTime: row.target_duration,
          targetDuration: row.target_duration,
        });
        emitState(buildState(updated));
        return;
      }
      emitState(buildState(row));
    },

    recover(): FocusTimerState {
      const openSessions = repo.getOpenAll();

      // Defensive: if multiple open rows exist (e.g. from the old broken
      // implementation), keep the newest and close the rest.
      for (const stale of openSessions.slice(1)) {
        const { event } = finalize(stale, 'skipped');
        deps.onCompleted?.(event);
      }

      const row = openSessions[0];
      if (!row) {
        const idle = idleFocusState();
        emitState(idle);
        return idle;
      }

      const at = now();
      if (
        row.status === 'active' &&
        row.mode !== 'overtime' &&
        rawElapsed(row, at) >= row.target_duration
      ) {
        // The target elapsed while the app was closed: mark expired (never
        // auto-complete the task) and notify the user.
        const start = parseEpoch(row.start_time) ?? at;
        const expiryEpoch = start + (row.paused_duration ?? 0) + row.target_duration;
        const updated = repo.update(row.id, {
          status: 'expired',
          paused_at: String(expiryEpoch),
          expired_at: String(expiryEpoch),
          elapsed_time: row.target_duration,
        });
        const task = tasks.get(row.task_id);
        deps.onExpired?.({
          sessionId: row.id,
          taskId: row.task_id,
          taskTitle: task?.title ?? null,
          elapsedTime: row.target_duration,
          targetDuration: row.target_duration,
        });
        const state = buildState(updated);
        emitState(state);
        return state;
      }

      const state = buildState(row);
      emitState(state);
      return state;
    },

    isOpen(): boolean {
      return repo.getOpen() !== null;
    },
  };

  return engine;
}
