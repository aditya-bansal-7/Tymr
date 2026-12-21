import type { FocusSession } from '../../shared/schemas/task-schema';
import type {
  FocusCompletedEvent,
  FocusTimerState,
  StartFocusInput,
} from '../../shared/ipc';
import type { FocusRepository } from '../database/focus';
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
  tasks: Pick<TaskRepository, 'get' | 'addActualMinutes'>;
  now?: Clock;
  onState?: (state: FocusTimerState) => void;
  onCompleted?: (event: FocusCompletedEvent) => void;
}

export interface FocusEngine {
  getState(): FocusTimerState;
  start(input: StartFocusInput): FocusTimerState;
  pause(): FocusTimerState;
  resume(): FocusTimerState;
  complete(): FocusTimerState;
  skip(): FocusTimerState;
  /** Called by the main-process ticker. Completes the session at target. */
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
  targetDuration: 0,
  elapsedTime: 0,
  remainingTime: 0,
  startedAt: null,
  pausedAt: null,
  pausedDuration: 0,
  taskActualDuration: null,
});

function rawElapsed(row: FocusSession, now: number): number {
  const start = parseEpoch(row.start_time);
  if (start === null) return row.elapsed_time ?? 0;
  const pausedDuration = row.paused_duration ?? 0;

  if (row.status === 'active') {
    return Math.max(0, now - start - pausedDuration);
  }
  if (row.status === 'paused') {
    const pausedAt = parseEpoch(row.paused_at);
    if (pausedAt === null) return row.elapsed_time ?? 0;
    return Math.max(0, pausedAt - start - pausedDuration);
  }
  return row.elapsed_time ?? 0;
}

export function createFocusEngine(deps: FocusEngineDeps): FocusEngine {
  const now = deps.now ?? systemClock;
  const { repo, tasks } = deps;

  const buildState = (row: FocusSession | null): FocusTimerState => {
    const at = now();
    if (!row) return idleFocusState();

    const target = row.target_duration;
    const elapsed = clamp(rawElapsed(row, at), 0, target);
    const task = tasks.get(row.task_id);
    const isLive = row.status === 'active' || row.status === 'paused';

    return {
      sessionId: row.id,
      taskId: row.task_id,
      taskTitle: task?.title ?? null,
      status: isLive ? row.status : 'idle',
      targetDuration: target,
      elapsedTime: elapsed,
      remainingTime: Math.max(0, target - elapsed),
      startedAt: parseEpoch(row.start_time),
      pausedAt: parseEpoch(row.paused_at),
      pausedDuration: row.paused_duration ?? 0,
      taskActualDuration: task?.actual_duration ?? null,
    };
  };

  const emitState = (state: FocusTimerState): void => {
    deps.onState?.(state);
  };

  const finalize = (
    row: FocusSession,
    status: 'completed' | 'skipped',
  ): { updated: FocusSession; elapsed: number; event: FocusCompletedEvent } => {
    const at = now();
    const elapsed = clamp(rawElapsed(row, at), 0, row.target_duration);

    const updated = repo.update(row.id, {
      status,
      end_time: String(at),
      paused_at: null,
      elapsed_time: elapsed,
    });

    if (status === 'completed') {
      const minutes = Math.round(elapsed / 60_000);
      if (minutes > 0) {
        tasks.addActualMinutes(row.task_id, minutes);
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

  const engine: FocusEngine = {
    getState(): FocusTimerState {
      return buildState(repo.getOpen());
    },

    start(input: StartFocusInput): FocusTimerState {
      const task = tasks.get(input.taskId);
      if (!task) {
        throw new AppError('TASK_NOT_FOUND', `Task ${input.taskId} was not found`);
      }

      // A single focus session can be open at a time. Finalise any previous
      // open session before starting a new one.
      const openSessions = repo.getOpenAll();
      for (const open of openSessions) {
        const at = now();
        const reachedTarget =
          open.status === 'active' &&
          rawElapsed(open, at) >= open.target_duration;
        const { event } = finalize(open, reachedTarget ? 'completed' : 'skipped');
        deps.onCompleted?.(event);
      }

      const at = now();
      const created = repo.create({
        taskId: input.taskId,
        targetDuration: input.targetDurationMs,
        startTime: at,
        plannedEndTime: at + input.targetDurationMs,
      });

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

    tick(): void {
      const row = repo.getOpen();
      if (!row || row.status !== 'active') return;

      const at = now();
      if (rawElapsed(row, at) >= row.target_duration) {
        engine.complete();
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

      if (rawElapsed(row, now()) >= row.target_duration) {
        // The target elapsed while the app was closed (whether the session was
        // active or paused right at the target): finalise it.
        engine.complete();
        return idleFocusState();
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
