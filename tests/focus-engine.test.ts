import { describe, expect, it } from 'vitest';
import { createFocusEngine } from '../src/main/services/focus-engine';
import { createTestContext } from './helpers';

const ONE_MINUTE = 60_000;

describe('focus engine', () => {
  it('derives elapsed time from timestamps instead of counting intervals', () => {
    const ctx = createTestContext();
    try {
      const task = ctx.tasks.create({ title: 'Deep work' });
      const started = ctx.focus.start({ taskId: task.id, targetDurationMs: ONE_MINUTE });

      expect(started.status).toBe('active');
      expect(started.sessionId).not.toBeNull();
      // The session id must never be replaced by the task id.
      expect(started.sessionId).not.toBe(task.id);
      expect(started.taskId).toBe(task.id);
      expect(started.remainingTime).toBe(ONE_MINUTE);

      // Ticking repeatedly without time passing must not decrement anything.
      for (let i = 0; i < 10; i += 1) {
        ctx.focus.tick();
      }
      expect(ctx.focus.getState().elapsedTime).toBe(0);
      expect(ctx.focus.getState().remainingTime).toBe(ONE_MINUTE);

      ctx.advance(10_000);
      ctx.focus.tick();
      expect(ctx.focus.getState().elapsedTime).toBe(10_000);
      expect(ctx.focus.getState().remainingTime).toBe(50_000);

      // A large jump (e.g. app was throttled/minimised) is reflected exactly.
      ctx.advance(20_000);
      expect(ctx.focus.getState().elapsedTime).toBe(30_000);
    } finally {
      ctx.close();
    }
  });

  it('excludes paused time from elapsed time across pause/resume cycles', () => {
    const ctx = createTestContext();
    try {
      const task = ctx.tasks.create({ title: 'Paused work' });
      ctx.focus.start({ taskId: task.id, targetDurationMs: ONE_MINUTE });

      ctx.advance(10_000);
      const paused = ctx.focus.pause();
      expect(paused.status).toBe('paused');
      expect(paused.elapsedTime).toBe(10_000);
      expect(paused.pausedAt).toBe(ctx.clock());

      // Time passing while paused does not advance elapsed time.
      ctx.advance(30_000);
      expect(ctx.focus.getState().elapsedTime).toBe(10_000);
      expect(ctx.focus.getState().remainingTime).toBe(50_000);

      const resumed = ctx.focus.resume();
      expect(resumed.status).toBe('active');
      expect(resumed.elapsedTime).toBe(10_000);
      expect(resumed.pausedAt).toBeNull();

      ctx.advance(5_000);
      expect(ctx.focus.getState().elapsedTime).toBe(15_000);

      // A second pause accumulates paused_duration.
      ctx.focus.pause();
      ctx.advance(20_000);
      ctx.focus.resume();
      ctx.advance(5_000);
      expect(ctx.focus.getState().elapsedTime).toBe(20_000);

      const row = ctx.focusRepo.getOpen();
      expect(row?.paused_duration).toBe(50_000);
    } finally {
      ctx.close();
    }
  });

  it('expires at the target without auto-completing, and completes when user confirms', () => {
    const ctx = createTestContext();
    try {
      const task = ctx.tasks.create({ title: 'Finish me' });
      ctx.focus.start({ taskId: task.id, targetDurationMs: ONE_MINUTE });

      ctx.advance(ONE_MINUTE);
      ctx.focus.tick();

      // Timer reaches zero -> status is 'expired', task remains 'in_progress'
      expect(ctx.focus.getState().status).toBe('expired');
      expect(ctx.focus.getState().remainingTime).toBe(0);
      expect(ctx.focus.getState().elapsedTime).toBe(ONE_MINUTE);
      expect(ctx.tasks.get(task.id)?.work_status).toBe('in_progress');
      expect(ctx.tasks.get(task.id)?.status).not.toBe('done');

      // Explicit completion finalizes the session and records duration.
      ctx.focus.complete();
      expect(ctx.focusEvents).toHaveLength(1);
      expect(ctx.focusEvents[0]?.status).toBe('completed');
      expect(ctx.focusEvents[0]?.taskId).toBe(task.id);
      expect(ctx.focusEvents[0]?.elapsedTime).toBe(ONE_MINUTE);

      expect(ctx.focus.getState().status).toBe('idle');
      expect(ctx.focus.isOpen()).toBe(false);
      expect(ctx.tasks.get(task.id)?.actual_duration).toBe(1);
    } finally {
      ctx.close();
    }
  });

  it('finishing early records elapsed minutes; skipping never updates task duration', () => {
    const ctx = createTestContext();
    try {
      const task = ctx.tasks.create({ title: 'Early finish' });
      ctx.focus.start({ taskId: task.id, targetDurationMs: 10 * ONE_MINUTE });
      ctx.advance(2 * ONE_MINUTE);
      ctx.focus.complete();
      expect(ctx.tasks.get(task.id)?.actual_duration).toBe(2);
      expect(ctx.focusEvents.at(-1)?.status).toBe('completed');

      const skippedTask = ctx.tasks.create({ title: 'Skip me' });
      ctx.focus.start({ taskId: skippedTask.id, targetDurationMs: 10 * ONE_MINUTE });
      ctx.advance(3 * ONE_MINUTE);
      ctx.focus.skip();
      expect(ctx.tasks.get(skippedTask.id)?.actual_duration).toBe(0);
      expect(ctx.focusEvents.at(-1)?.status).toBe('skipped');
      expect(ctx.focus.getState().status).toBe('idle');
    } finally {
      ctx.close();
    }
  });

  it('prevents multiple open sessions by finalising the previous one and preserving its time', () => {
    const ctx = createTestContext();
    try {
      const first = ctx.tasks.create({ title: 'First', estimatedDuration: 30 });
      const second = ctx.tasks.create({ title: 'Second' });

      ctx.focus.start({ taskId: first.id, targetDurationMs: 30 * ONE_MINUTE });
      ctx.advance(20 * ONE_MINUTE);
      const state = ctx.focus.start({ taskId: second.id, targetDurationMs: ONE_MINUTE });

      expect(ctx.focusRepo.getOpenAll()).toHaveLength(1);
      expect(state.taskId).toBe(second.id);
      expect(ctx.focusEvents[0]?.taskId).toBe(first.id);
      expect(ctx.focusEvents[0]?.status).toBe('completed');
      expect(ctx.focusEvents[0]?.elapsedTime).toBe(20 * ONE_MINUTE);
      expect(ctx.tasks.get(first.id)?.actual_duration).toBe(20);
      expect(ctx.tasks.get(first.id)?.work_status).toBe('paused');

      // Resuming the first task via list/next uses the remaining 10 minutes.
      const resumedList = ctx.focus.startList({
        contextType: 'status',
        contextId: 'inbox',
      });
      expect(resumedList.taskId).toBe(first.id);
      expect(resumedList.targetDuration).toBe(10 * ONE_MINUTE);
      expect(resumedList.remainingTime).toBe(10 * ONE_MINUTE);
    } finally {
      ctx.close();
    }
  });

  it('recovers an active session after a restart and keeps counting real time', () => {
    const ctx = createTestContext();
    try {
      const task = ctx.tasks.create({ title: 'Restart' });
      ctx.focus.start({ taskId: task.id, targetDurationMs: ONE_MINUTE });
      ctx.advance(20_000);

      // Simulate a new process: fresh engine, same persisted database.
      const restarted = createFocusEngine({
        repo: ctx.focusRepo,
        tasks: ctx.tasks,
        projects: ctx.projects,
        now: ctx.clock,
      });
      const recovered = restarted.recover();
      expect(recovered.status).toBe('active');
      expect(recovered.taskId).toBe(task.id);
      expect(recovered.elapsedTime).toBe(20_000);
      expect(recovered.remainingTime).toBe(40_000);

      // The target elapses while the app is closed -> recovers as 'expired'.
      ctx.advance(60_000);
      const after = restarted.recover();
      expect(after.status).toBe('expired');
      expect(after.elapsedTime).toBe(ONE_MINUTE);
      expect(ctx.tasks.get(task.id)?.work_status).toBe('in_progress');
    } finally {
      ctx.close();
    }
  });

  it('recovers a paused session without counting paused time', () => {
    const ctx = createTestContext();
    try {
      const task = ctx.tasks.create({ title: 'Paused restart' });
      ctx.focus.start({ taskId: task.id, targetDurationMs: ONE_MINUTE });
      ctx.advance(15_000);
      ctx.focus.pause();
      ctx.advance(10 * ONE_MINUTE);

      const restarted = createFocusEngine({
        repo: ctx.focusRepo,
        tasks: ctx.tasks,
        projects: ctx.projects,
        now: ctx.clock,
      });
      const recovered = restarted.recover();
      expect(recovered.status).toBe('paused');
      expect(recovered.elapsedTime).toBe(15_000);
      expect(recovered.remainingTime).toBe(45_000);
    } finally {
      ctx.close();
    }
  });

  it('closes stale duplicate open sessions on recovery', () => {
    const ctx = createTestContext();
    try {
      const a = ctx.tasks.create({ title: 'A' });
      const b = ctx.tasks.create({ title: 'B' });
      // Insert two open sessions directly, mimicking a broken legacy state.
      const insert = ctx.handle.sqlite.prepare(
        "INSERT INTO focus_sessions (id, task_id, start_time, target_duration, elapsed_time, paused_duration, status, created_at, updated_at) VALUES (?, ?, ?, 60000, 0, 0, 'active', ?, ?)",
      );
      insert.run('old', a.id, String(ctx.clock()), '2025-01-01T00:00:00.000Z', '2025-01-01T00:00:00.000Z');
      insert.run('new', b.id, String(ctx.clock()), '2025-01-02T00:00:00.000Z', '2025-01-02T00:00:00.000Z');

      const restarted = createFocusEngine({
        repo: ctx.focusRepo,
        tasks: ctx.tasks,
        projects: ctx.projects,
        now: ctx.clock,
      });
      const recovered = restarted.recover();
      expect(recovered.sessionId).toBe('new');
      expect(ctx.focusRepo.getOpenAll()).toHaveLength(1);
      expect(ctx.focusRepo.get('old')?.status).toBe('skipped');
    } finally {
      ctx.close();
    }
  });

  it('rejects starting focus for a missing task', () => {
    const ctx = createTestContext();
    try {
      expect(() =>
        ctx.focus.start({ taskId: 'missing', targetDurationMs: ONE_MINUTE }),
      ).toThrow(/not found/);
    } finally {
      ctx.close();
    }
  });

  it('preserves elapsed time on pause -> switch and resume -> switch without counting paused time', () => {
    const ctx = createTestContext();
    try {
      const a = ctx.tasks.create({ title: 'Task A', estimatedDuration: 30 });
      const b = ctx.tasks.create({ title: 'Task B', estimatedDuration: 20 });
      const c = ctx.tasks.create({ title: 'Task C', estimatedDuration: 15 });

      // Pause -> switch
      ctx.focus.start({ taskId: a.id, targetDurationMs: 30 * ONE_MINUTE });
      ctx.advance(3 * ONE_MINUTE);
      ctx.focus.pause();
      ctx.advance(10 * ONE_MINUTE); // paused time must not count
      ctx.focus.start({ taskId: b.id, targetDurationMs: 20 * ONE_MINUTE });

      expect(ctx.tasks.get(a.id)?.actual_duration).toBe(3);
      expect(ctx.tasks.get(a.id)?.work_status).toBe('paused');

      // Resume -> switch
      ctx.advance(2 * ONE_MINUTE);
      ctx.focus.pause();
      ctx.advance(5 * ONE_MINUTE);
      ctx.focus.resume();
      ctx.advance(2 * ONE_MINUTE);
      ctx.focus.start({ taskId: c.id, targetDurationMs: 15 * ONE_MINUTE });

      expect(ctx.tasks.get(b.id)?.actual_duration).toBe(4);
      expect(ctx.tasks.get(b.id)?.work_status).toBe('paused');
    } finally {
      ctx.close();
    }
  });

  it('handles switching repeatedly between three tasks and stop -> switch without double-counting', () => {
    const ctx = createTestContext();
    try {
      const a = ctx.tasks.create({ title: 'Task A', estimatedDuration: 30 });
      const b = ctx.tasks.create({ title: 'Task B', estimatedDuration: 25 });
      const c = ctx.tasks.create({ title: 'Task C', estimatedDuration: 25 });

      // A (2m) -> B (3m) -> C (1m) -> A (4m) -> stop -> B
      ctx.focus.start({ taskId: a.id, targetDurationMs: 30 * ONE_MINUTE });
      ctx.advance(2 * ONE_MINUTE);
      ctx.focus.start({ taskId: b.id, targetDurationMs: 25 * ONE_MINUTE });
      ctx.advance(3 * ONE_MINUTE);
      ctx.focus.start({ taskId: c.id, targetDurationMs: 25 * ONE_MINUTE });
      ctx.advance(1 * ONE_MINUTE);
      const backToA = ctx.focus.start({ taskId: a.id, targetDurationMs: 28 * ONE_MINUTE });
      expect(backToA.taskActualDuration).toBe(2);

      ctx.advance(4 * ONE_MINUTE);
      ctx.focus.complete();

      expect(ctx.tasks.get(a.id)?.actual_duration).toBe(6);
      expect(ctx.tasks.get(b.id)?.actual_duration).toBe(3);
      expect(ctx.tasks.get(c.id)?.actual_duration).toBe(1);
      expect(ctx.focusRepo.list(a.id)).toHaveLength(2);
      expect(ctx.focusRepo.list(b.id)).toHaveLength(1);
      expect(ctx.focusRepo.list(c.id)).toHaveLength(1);

      // Stop -> switch to B
      const bAgain = ctx.focus.start({ taskId: b.id, targetDurationMs: 22 * ONE_MINUTE });
      expect(bAgain.taskId).toBe(b.id);
      expect(bAgain.status).toBe('active');
      expect(ctx.focusRepo.getOpenAll()).toHaveLength(1);
    } finally {
      ctx.close();
    }
  });

  it('does not start the next task if finalizing the previous session fails', () => {
    const ctx = createTestContext();
    try {
      const a = ctx.tasks.create({ title: 'Task A' });
      const b = ctx.tasks.create({ title: 'Task B' });
      const failingEngine = createFocusEngine({
        repo: {
          ...ctx.focusRepo,
          update() {
            throw new Error('disk full');
          },
        },
        tasks: ctx.tasks,
        projects: ctx.projects,
        now: ctx.clock,
      });

      failingEngine.start({ taskId: a.id, targetDurationMs: 10 * ONE_MINUTE });
      ctx.advance(ONE_MINUTE);

      expect(() =>
        failingEngine.start({ taskId: b.id, targetDurationMs: 10 * ONE_MINUTE }),
      ).toThrow(/disk full/);

      // Task A's open session is still the only open session; Task B was not started.
      const open = ctx.focusRepo.getOpenAll();
      expect(open).toHaveLength(1);
      expect(open[0]?.task_id).toBe(a.id);
    } finally {
      ctx.close();
    }
  });
});
