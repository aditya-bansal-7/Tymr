import {
  LONG_BREAK_INTERVAL,
  POMODORO_DURATIONS,
  type PomodoroType,
} from '../../shared/constants';
import type {
  PomodoroCompletedEvent,
  PomodoroState,
  StartPomodoroInput,
} from '../../shared/ipc';
import type { PomodoroSession } from '../../shared/schemas/task-schema';
import type { PomodoroRepository } from '../database/pomodoro';
import type { TaskRepository } from '../database/tasks';
import { AppError } from '../errors';
import { clamp, parseEpoch, systemClock, type Clock } from './time';

/**
 * Timestamp-based Pomodoro engine. Uses the same elapsed formula as the focus
 * engine and persists every phase in `pomodoro_sessions`.
 *
 * Rules:
 *  - Only one session can be open (active/paused) at a time.
 *  - A work session counts toward the counter only when it ran its full
 *    target duration. Skipped or early-finished sessions never count.
 *  - After every 4 counted work sessions the next break is a long break.
 *  - When a work session completes, the following break starts automatically.
 *    The next work session is never auto-started (the user starts it).
 */

export interface PomodoroEngineDeps {
  repo: PomodoroRepository;
  tasks: Pick<TaskRepository, 'get'>;
  now?: Clock;
  onState?: (state: PomodoroState) => void;
  onCompleted?: (event: PomodoroCompletedEvent) => void;
}

export interface PomodoroEngine {
  getState(): PomodoroState;
  start(input: StartPomodoroInput): PomodoroState;
  pause(): PomodoroState;
  resume(): PomodoroState;
  complete(): PomodoroState;
  skip(): PomodoroState;
  tick(): void;
  recover(): PomodoroState;
  isOpen(): boolean;
}

function rawElapsed(row: PomodoroSession, now: number): number {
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

export function createPomodoroEngine(
  deps: PomodoroEngineDeps,
): PomodoroEngine {
  const now = deps.now ?? systemClock;
  const { repo, tasks } = deps;

  const breakAfter = (completedWork: number): PomodoroType =>
    completedWork > 0 && completedWork % LONG_BREAK_INTERVAL === 0
      ? 'long_break'
      : 'short_break';

  const idleState = (): PomodoroState => {
    const completed = repo.countCompletedWorkSessions();
    const latest = repo.getLatest();

    let nextType: PomodoroType = 'work';
    if (
      latest &&
      latest.status !== 'active' &&
      latest.status !== 'paused' &&
      latest.session_type === 'work'
    ) {
      nextType = breakAfter(completed);
    }

    return {
      sessionId: null,
      sessionType: nextType,
      status: 'idle',
      targetDuration: POMODORO_DURATIONS[nextType],
      elapsedTime: 0,
      remainingTime: POMODORO_DURATIONS[nextType],
      completedWorkSessions: completed,
      cycleCount: completed % LONG_BREAK_INTERVAL,
      nextSessionType: nextType,
      autoStarted: false,
      startedAt: null,
      pausedAt: null,
      taskId: null,
    };
  };

  const buildState = (row: PomodoroSession | null): PomodoroState => {
    const at = now();
    const completed = repo.countCompletedWorkSessions();

    if (!row || (row.status !== 'active' && row.status !== 'paused')) {
      return idleState();
    }

    const target = row.target_duration;
    const elapsed = clamp(rawElapsed(row, at), 0, target);
    const nextType: PomodoroType =
      row.session_type === 'work'
        ? (completed + 1) % LONG_BREAK_INTERVAL === 0
          ? 'long_break'
          : 'short_break'
        : 'work';

    return {
      sessionId: row.id,
      sessionType: row.session_type,
      status: row.status,
      targetDuration: target,
      elapsedTime: elapsed,
      remainingTime: Math.max(0, target - elapsed),
      completedWorkSessions: completed,
      cycleCount: completed % LONG_BREAK_INTERVAL,
      nextSessionType: nextType,
      autoStarted: row.auto_started,
      startedAt: parseEpoch(row.start_time),
      pausedAt: parseEpoch(row.paused_at),
      taskId: row.task_id,
    };
  };

  const emitState = (state: PomodoroState): void => {
    deps.onState?.(state);
  };

  const createSession = (
    sessionType: PomodoroType,
    taskId: string | null,
    autoStarted: boolean,
  ): PomodoroSession => {
    const at = now();
    const completed = repo.countCompletedWorkSessions();
    const target = POMODORO_DURATIONS[sessionType];
    return repo.create({
      taskId,
      sessionType,
      targetDuration: target,
      startTime: at,
      plannedEndTime: at + target,
      sessionNumber:
        sessionType === 'work' ? completed + 1 : Math.max(1, completed),
      completedSessions: completed,
      autoStarted,
    });
  };

  const finalize = (
    row: PomodoroSession,
    status: 'completed' | 'skipped',
  ): { updated: PomodoroSession; event: PomodoroCompletedEvent } => {
    const at = now();
    const elapsed = clamp(rawElapsed(row, at), 0, row.target_duration);
    const reachedTarget = elapsed >= row.target_duration - 1000;
    const counted =
      status === 'completed' && row.session_type === 'work' && reachedTarget;

    const updated = repo.update(row.id, {
      status,
      end_time: String(at),
      paused_at: null,
      elapsed_time: elapsed,
      completed_sessions: repo.countCompletedWorkSessions() + (counted ? 1 : 0),
    });

    const completedWork = repo.countCompletedWorkSessions();
    const nextSessionType: PomodoroType =
      row.session_type === 'work' ? breakAfter(completedWork) : 'work';

    const event: PomodoroCompletedEvent = {
      sessionId: row.id,
      sessionType: row.session_type,
      status,
      elapsedTime: elapsed,
      targetDuration: row.target_duration,
      counted,
      nextSessionType,
    };

    return { updated, event };
  };

  const engine: PomodoroEngine = {
    getState(): PomodoroState {
      return buildState(repo.getOpen());
    },

    start(input: StartPomodoroInput): PomodoroState {
      const open = repo.getOpen();
      // Never create a duplicate session while one is already open.
      if (open) return buildState(open);

      const taskId = input.taskId ?? null;
      if (taskId && !tasks.get(taskId)) {
        throw new AppError('TASK_NOT_FOUND', `Task ${taskId} was not found`);
      }

      const created = createSession(input.sessionType, taskId, false);
      const state = buildState(created);
      emitState(state);
      return state;
    },

    pause(): PomodoroState {
      const row = repo.getOpen();
      if (!row) return idleState();
      if (row.status !== 'paused' && row.status !== 'active') return idleState();

      const at = now();
      if (row.status === 'paused') return buildState(row);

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

    resume(): PomodoroState {
      const row = repo.getOpen();
      if (!row) return idleState();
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

    complete(): PomodoroState {
      const row = repo.getOpen();
      if (!row) return idleState();

      const { event } = finalize(row, 'completed');
      deps.onCompleted?.(event);

      // Automatic transition: breaks start on their own, work does not.
      if (event.nextSessionType !== 'work') {
        const next = createSession(
          event.nextSessionType,
          row.task_id,
          true,
        );
        const state = buildState(next);
        emitState(state);
        return state;
      }

      const state = idleState();
      emitState(state);
      return state;
    },

    skip(): PomodoroState {
      const row = repo.getOpen();
      if (!row) return idleState();

      const { event } = finalize(row, 'skipped');
      deps.onCompleted?.(event);

      // Skipping transitions to the next phase but never auto-starts it.
      const state = idleState();
      emitState(state);
      return state;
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

    recover(): PomodoroState {
      const openSessions = repo.getOpenAll();

      for (const stale of openSessions.slice(1)) {
        repo.update(stale.id, {
          status: 'skipped',
          end_time: String(now()),
          paused_at: null,
          elapsed_time: clamp(
            rawElapsed(stale, now()),
            0,
            stale.target_duration,
          ),
        });
      }

      const row = openSessions[0];
      if (!row) {
        const state = idleState();
        emitState(state);
        return state;
      }

      if (rawElapsed(row, now()) >= row.target_duration) {
        // The phase finished while the app was closed: complete it (which may
        // auto-start the following break).
        return engine.complete();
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
