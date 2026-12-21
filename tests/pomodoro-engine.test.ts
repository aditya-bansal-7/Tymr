import { describe, expect, it } from 'vitest';
import { POMODORO_DURATIONS } from '../src/shared/constants';
import { createPomodoroEngine } from '../src/main/services/pomodoro-engine';
import { createTestContext } from './helpers';

const WORK = POMODORO_DURATIONS.work;
const SHORT = POMODORO_DURATIONS.short_break;
const LONG = POMODORO_DURATIONS.long_break;

describe('pomodoro engine', () => {
  it('auto-starts a short break after a completed work session', () => {
    const ctx = createTestContext();
    try {
      const started = ctx.pomodoro.start({ sessionType: 'work' });
      expect(started.status).toBe('active');
      expect(started.sessionType).toBe('work');
      expect(started.remainingTime).toBe(WORK);

      ctx.advance(WORK);
      ctx.pomodoro.tick();

      const breakState = ctx.pomodoro.getState();
      expect(breakState.status).toBe('active');
      expect(breakState.sessionType).toBe('short_break');
      expect(breakState.autoStarted).toBe(true);
      expect(breakState.completedWorkSessions).toBe(1);
      expect(breakState.remainingTime).toBe(SHORT);

      expect(ctx.pomodoroEvents).toHaveLength(1);
      expect(ctx.pomodoroEvents[0]).toMatchObject({
        sessionType: 'work',
        status: 'completed',
        counted: true,
        nextSessionType: 'short_break',
      });

      // Completing the break returns to idle work and does not auto-start work.
      ctx.advance(SHORT);
      ctx.pomodoro.tick();
      const idle = ctx.pomodoro.getState();
      expect(idle.status).toBe('idle');
      expect(idle.sessionType).toBe('work');
      expect(idle.nextSessionType).toBe('work');
      expect(idle.completedWorkSessions).toBe(1);
    } finally {
      ctx.close();
    }
  });

  it('supports pause/resume with accurate elapsed time', () => {
    const ctx = createTestContext();
    try {
      ctx.pomodoro.start({ sessionType: 'work' });
      ctx.advance(60_000);
      const paused = ctx.pomodoro.pause();
      expect(paused.status).toBe('paused');
      expect(paused.elapsedTime).toBe(60_000);

      ctx.advance(120_000);
      expect(ctx.pomodoro.getState().elapsedTime).toBe(60_000);

      ctx.pomodoro.resume();
      ctx.advance(30_000);
      expect(ctx.pomodoro.getState().elapsedTime).toBe(90_000);
    } finally {
      ctx.close();
    }
  });

  it('never counts skipped or early-finished work sessions', () => {
    const ctx = createTestContext();
    try {
      ctx.pomodoro.start({ sessionType: 'work' });
      ctx.advance(5 * 60_000);
      const skipped = ctx.pomodoro.skip();
      expect(skipped.status).toBe('idle');
      expect(skipped.completedWorkSessions).toBe(0);
      expect(skipped.nextSessionType).toBe('short_break');
      expect(ctx.pomodoroEvents.at(-1)).toMatchObject({
        status: 'skipped',
        counted: false,
      });
      // Skipping does not auto-start the next phase.
      expect(ctx.pomodoroRepo.getOpen()).toBeNull();

      // Start and finish the break manually.
      ctx.pomodoro.start({ sessionType: skipped.nextSessionType });
      ctx.advance(SHORT);
      ctx.pomodoro.tick();
      expect(ctx.pomodoro.getState().completedWorkSessions).toBe(0);

      // Early finish of a work session also does not count.
      ctx.pomodoro.start({ sessionType: 'work' });
      ctx.advance(5 * 60_000);
      ctx.pomodoro.complete();
      expect(ctx.pomodoro.getState().completedWorkSessions).toBe(0);
      expect(ctx.pomodoroEvents.at(-1)).toMatchObject({
        sessionType: 'work',
        status: 'completed',
        counted: false,
      });
    } finally {
      ctx.close();
    }
  });

  it('schedules a long break after every 4 completed work sessions', () => {
    const ctx = createTestContext();
    try {
      for (let index = 1; index <= 4; index += 1) {
        if (ctx.pomodoro.getState().status === 'idle') {
          ctx.pomodoro.start({ sessionType: 'work' });
        }
        expect(ctx.pomodoro.getState().sessionType).toBe('work');
        ctx.advance(WORK);
        ctx.pomodoro.tick();

        const afterWork = ctx.pomodoro.getState();
        expect(afterWork.completedWorkSessions).toBe(index);
        expect(afterWork.status).toBe('active');
        expect(afterWork.autoStarted).toBe(true);
        const expectedBreak = index === 4 ? 'long_break' : 'short_break';
        expect(afterWork.sessionType).toBe(expectedBreak);
        expect(afterWork.remainingTime).toBe(
          expectedBreak === 'long_break' ? LONG : SHORT,
        );

        ctx.advance(expectedBreak === 'long_break' ? LONG : SHORT);
        ctx.pomodoro.tick();
        expect(ctx.pomodoro.getState().status).toBe('idle');
        expect(ctx.pomodoro.getState().nextSessionType).toBe('work');
      }

      const idle = ctx.pomodoro.getState();
      expect(idle.completedWorkSessions).toBe(4);
      expect(idle.cycleCount).toBe(0);

      const sessions = ctx.pomodoroRepo.getOpenAll();
      expect(sessions).toHaveLength(0);
      const workSessions = ctx.handle.sqlite
        .prepare(
          "SELECT COUNT(*) AS count FROM pomodoro_sessions WHERE session_type = 'work' AND status = 'completed'",
        )
        .get() as { count: number };
      expect(workSessions.count).toBe(4);
    } finally {
      ctx.close();
    }
  });

  it('never creates duplicate sessions when start is called twice', () => {
    const ctx = createTestContext();
    try {
      const first = ctx.pomodoro.start({ sessionType: 'work' });
      const second = ctx.pomodoro.start({ sessionType: 'work' });
      expect(second.sessionId).toBe(first.sessionId);
      expect(ctx.pomodoroRepo.getOpenAll()).toHaveLength(1);
      const total = ctx.handle.sqlite
        .prepare('SELECT COUNT(*) AS count FROM pomodoro_sessions')
        .get() as { count: number };
      expect(total.count).toBe(1);
    } finally {
      ctx.close();
    }
  });

  it('persists state and recovers after a restart', () => {
    const ctx = createTestContext();
    try {
      ctx.pomodoro.start({ sessionType: 'work' });
      ctx.advance(10 * 60_000);

      const restarted = createPomodoroEngine({
        repo: ctx.pomodoroRepo,
        tasks: ctx.tasks,
        now: ctx.clock,
      });
      const recovered = restarted.recover();
      expect(recovered.status).toBe('active');
      expect(recovered.sessionType).toBe('work');
      expect(recovered.elapsedTime).toBe(10 * 60_000);
      expect(recovered.remainingTime).toBe(WORK - 10 * 60_000);

      // The work phase finishes while the app is closed: it counts and the
      // break is auto-started on recovery.
      ctx.advance(WORK);
      const after = restarted.recover();
      expect(after.status).toBe('active');
      expect(after.sessionType).toBe('short_break');
      expect(after.autoStarted).toBe(true);
      expect(after.completedWorkSessions).toBe(1);
    } finally {
      ctx.close();
    }
  });

  it('recovers a paused pomodoro session without losing state', () => {
    const ctx = createTestContext();
    try {
      ctx.pomodoro.start({ sessionType: 'work' });
      ctx.advance(3 * 60_000);
      ctx.pomodoro.pause();
      ctx.advance(60 * 60_000);

      const restarted = createPomodoroEngine({
        repo: ctx.pomodoroRepo,
        tasks: ctx.tasks,
        now: ctx.clock,
      });
      const recovered = restarted.recover();
      expect(recovered.status).toBe('paused');
      expect(recovered.elapsedTime).toBe(3 * 60_000);
      expect(recovered.remainingTime).toBe(WORK - 3 * 60_000);
    } finally {
      ctx.close();
    }
  });

  it('links a task when provided and rejects unknown task ids', () => {
    const ctx = createTestContext();
    try {
      const task = ctx.tasks.create({ title: 'Pomodoro task' });
      const state = ctx.pomodoro.start({ sessionType: 'work', taskId: task.id });
      expect(state.taskId).toBe(task.id);
      ctx.pomodoro.skip();
      expect(() =>
        ctx.pomodoro.start({ sessionType: 'work', taskId: 'missing' }),
      ).toThrow(/not found/);
    } finally {
      ctx.close();
    }
  });
});
