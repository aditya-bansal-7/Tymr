import type {
  BreakCompletedEvent,
  BreakState,
  StartBreakInput,
} from '../../shared/ipc';
import type { BreakSession } from '../../shared/schemas/task-schema';
import type { BreakRepository } from '../database/breaks';
import type { TaskRepository } from '../database/tasks';
import { AppError } from '../errors';
import { clamp, parseEpoch, systemClock, type Clock } from './time';

export interface BreakEngineDeps {
  repo: BreakRepository;
  tasks: Pick<TaskRepository, 'get'>;
  now?: Clock;
  onState?: (state: BreakState) => void;
  onCompleted?: (event: BreakCompletedEvent) => void;
}

export interface BreakEngine {
  getState(): BreakState;
  start(input: StartBreakInput): BreakState;
  pause(): BreakState;
  resume(): BreakState;
  extend(addedMinutes: number): BreakState;
  end(): BreakState;
  tick(): void;
  recover(): BreakState;
  isOpen(): boolean;
}

export const idleBreakState = (): BreakState => ({
  sessionId: null,
  previousTaskId: null,
  previousTaskTitle: null,
  label: 'Break',
  status: 'idle',
  targetDuration: 0,
  elapsedTime: 0,
  remainingTime: 0,
  startedAt: null,
  pausedAt: null,
});

function rawElapsed(row: BreakSession, now: number): number {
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

/**
 * Timestamp-based dedicated break timer engine.
 * Break time is stored in `break_sessions` and never counted toward any task's
 * `actual_duration`.
 */
export function createBreakEngine(deps: BreakEngineDeps): BreakEngine {
  const now = deps.now ?? systemClock;
  const { repo, tasks } = deps;

  const buildState = (row: BreakSession | null): BreakState => {
    const at = now();
    if (!row || (row.status !== 'active' && row.status !== 'paused')) {
      return idleBreakState();
    }
    const target = row.target_duration;
    const elapsed = clamp(rawElapsed(row, at), 0, target);
    const prevTask = row.previous_task_id ? tasks.get(row.previous_task_id) : null;

    return {
      sessionId: row.id,
      previousTaskId: row.previous_task_id ?? null,
      previousTaskTitle: prevTask?.title ?? null,
      label: row.label,
      status: row.status,
      targetDuration: target,
      elapsedTime: elapsed,
      remainingTime: Math.max(0, target - elapsed),
      startedAt: parseEpoch(row.start_time),
      pausedAt: parseEpoch(row.paused_at),
    };
  };

  const emitState = (state: BreakState): void => {
    deps.onState?.(state);
  };

  const finalize = (
    row: BreakSession,
    status: 'completed' | 'ended_early',
  ): BreakCompletedEvent => {
    const at = now();
    const elapsed = clamp(rawElapsed(row, at), 0, row.target_duration);
    repo.update(row.id, {
      status,
      end_time: String(at),
      paused_at: null,
      elapsed_time: elapsed,
    });
    const prevTask = row.previous_task_id ? tasks.get(row.previous_task_id) : null;
    return {
      sessionId: row.id,
      previousTaskId: row.previous_task_id ?? null,
      previousTaskTitle: prevTask?.title ?? null,
      label: row.label,
      status,
      elapsedTime: elapsed,
      targetDuration: row.target_duration,
    };
  };

  const engine: BreakEngine = {
    getState(): BreakState {
      return buildState(repo.getOpen());
    },

    start(input: StartBreakInput): BreakState {
      const openRows = repo.getOpenAll();
      const events: BreakCompletedEvent[] = [];
      for (const open of openRows) {
        events.push(finalize(open, 'ended_early'));
      }

      const at = now();
      const created = repo.create({
        previousTaskId: input.taskId ?? null,
        label: input.label?.trim() || 'Break',
        targetDuration: input.durationMs,
        startTime: at,
        plannedEndTime: at + input.durationMs,
      });

      for (const ev of events) {
        deps.onCompleted?.(ev);
      }
      const state = buildState(created);
      emitState(state);
      return state;
    },

    pause(): BreakState {
      const row = repo.getOpen();
      if (!row) return idleBreakState();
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

    resume(): BreakState {
      const row = repo.getOpen();
      if (!row) return idleBreakState();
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

    extend(addedMinutes: number): BreakState {
      const row = repo.getOpen();
      if (!row) {
        throw new AppError('NO_ACTIVE_BREAK', 'No active break to extend');
      }
      const nextTarget = row.target_duration + addedMinutes * 60_000;
      const updated = repo.update(row.id, { target_duration: nextTarget });
      const state = buildState(updated);
      emitState(state);
      return state;
    },

    end(): BreakState {
      const row = repo.getOpen();
      if (!row) return idleBreakState();

      const event = finalize(row, 'ended_early');
      deps.onCompleted?.(event);
      const idle = idleBreakState();
      emitState(idle);
      return idle;
    },

    tick(): void {
      const row = repo.getOpen();
      if (!row || row.status !== 'active') return;

      const at = now();
      if (rawElapsed(row, at) >= row.target_duration) {
        const event = finalize(row, 'completed');
        deps.onCompleted?.(event);
        const idle = idleBreakState();
        emitState(idle);
        return;
      }
      emitState(buildState(row));
    },

    recover(): BreakState {
      const openRows = repo.getOpenAll();
      for (const stale of openRows.slice(1)) {
        const ev = finalize(stale, 'ended_early');
        deps.onCompleted?.(ev);
      }
      const row = openRows[0];
      if (!row) {
        const idle = idleBreakState();
        emitState(idle);
        return idle;
      }
      if (rawElapsed(row, now()) >= row.target_duration) {
        const ev = finalize(row, 'completed');
        deps.onCompleted?.(ev);
        const idle = idleBreakState();
        emitState(idle);
        return idle;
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
