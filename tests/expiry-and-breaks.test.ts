import { describe, expect, it } from 'vitest';
import { createBreakRepository } from '../src/main/database/breaks';
import { createBreakEngine } from '../src/main/services/break-engine';
import { createFocusEngine } from '../src/main/services/focus-engine';
import type { BreakCompletedEvent, FocusExpiredEvent } from '../src/shared/ipc';
import { createTestContext } from './helpers';

const ONE_MINUTE = 60_000;

describe('task expiry, time extension, overtime, and break management', () => {
  it('1-2. 10-minute task reaches zero, remains in progress, and completes only on explicit action', () => {
    const ctx = createTestContext();
    const expiredEvents: FocusExpiredEvent[] = [];
    const focus = createFocusEngine({
      repo: ctx.focusRepo,
      tasks: ctx.tasks,
      projects: ctx.projects,
      now: ctx.clock,
      onExpired: (ev) => expiredEvents.push(ev),
    });
    try {
      const task = ctx.tasks.create({
        title: 'Build dashboard',
        status: 'today',
        estimatedDuration: 10,
      });
      focus.start({ taskId: task.id, targetDurationMs: 10 * ONE_MINUTE });

      ctx.advance(10 * ONE_MINUTE);
      focus.tick();
      // Subsequent ticks must not fire duplicate expiry notifications.
      focus.tick();

      expect(expiredEvents).toHaveLength(1);
      expect(focus.getState().status).toBe('expired');
      expect(ctx.tasks.get(task.id)?.status).toBe('today');
      expect(ctx.tasks.get(task.id)?.work_status).toBe('in_progress');

      // Explicit Complete Task
      ctx.tasks.toggle(task.id, true);
      focus.complete();
      expect(ctx.tasks.get(task.id)?.status).toBe('done');
      expect(ctx.tasks.get(task.id)?.actual_duration).toBe(10);
    } finally {
      ctx.close();
    }
  });

  it('3-4. adds 10m or custom time after expiry, preserves original estimate & history, and resumes', () => {
    const ctx = createTestContext();
    try {
      const task = ctx.tasks.create({
        title: 'Deep work',
        estimatedDuration: 60,
      });
      ctx.focus.start({ taskId: task.id, targetDurationMs: 60 * ONE_MINUTE });
      ctx.advance(60 * ONE_MINUTE);
      ctx.focus.tick();
      expect(ctx.focus.getState().status).toBe('expired');

      // Wait 30s at the prompt, then add +20 minutes
      ctx.advance(30_000);
      const extended = ctx.focus.extend(20);
      expect(extended.status).toBe('active');
      expect(extended.targetDuration).toBe(80 * ONE_MINUTE);
      expect(extended.elapsedTime).toBe(60 * ONE_MINUTE);
      expect(extended.remainingTime).toBe(20 * ONE_MINUTE);

      const updatedTask = ctx.tasks.get(task.id);
      expect(updatedTask?.estimated_duration).toBe(80);
      expect(updatedTask?.original_estimated_duration).toBe(60);

      // Custom extension (+90m = 1h 30m) before expiry
      ctx.advance(5 * ONE_MINUTE);
      const customExtended = ctx.focus.extend(90);
      expect(customExtended.targetDuration).toBe(170 * ONE_MINUTE);
      expect(ctx.tasks.get(task.id)?.estimated_duration).toBe(170);
      expect(ctx.tasks.get(task.id)?.original_estimated_duration).toBe(60);

      const changes = ctx.tasks.listEstimateChanges(task.id);
      expect(changes).toHaveLength(2);
      expect(changes[0]?.added_minutes).toBe(20);
      expect(changes[0]?.previous_estimate).toBe(60);
      expect(changes[0]?.new_estimate).toBe(80);
      expect(changes[1]?.added_minutes).toBe(90);
      expect(changes[1]?.new_estimate).toBe(170);
    } finally {
      ctx.close();
    }
  });

  it('5. Continue Without Estimate enters overtime and records all overtime minutes', () => {
    const ctx = createTestContext();
    try {
      const task = ctx.tasks.create({
        title: 'Open-ended work',
        estimatedDuration: 10,
      });
      ctx.focus.start({ taskId: task.id, targetDurationMs: 10 * ONE_MINUTE });
      ctx.advance(10 * ONE_MINUTE);
      ctx.focus.tick();
      expect(ctx.focus.getState().status).toBe('expired');

      const overtime = ctx.focus.continueOvertime();
      expect(overtime.status).toBe('active');
      expect(overtime.mode).toBe('overtime');
      expect(overtime.overtimeDuration).toBe(0);

      ctx.advance(7 * ONE_MINUTE);
      ctx.focus.tick();
      const ticking = ctx.focus.getState();
      expect(ticking.status).toBe('active');
      expect(ticking.mode).toBe('overtime');
      expect(ticking.elapsedTime).toBe(17 * ONE_MINUTE);
      expect(ticking.overtimeDuration).toBe(7 * ONE_MINUTE);

      ctx.focus.complete();
      expect(ctx.tasks.get(task.id)?.actual_duration).toBe(17);
    } finally {
      ctx.close();
    }
  });

  it('6-10. Break workflow: preserves task time, never counts break toward task, extends, and recovers on restart', () => {
    const ctx = createTestContext();
    const breakRepo = createBreakRepository(ctx.handle.db);
    const breakEvents: BreakCompletedEvent[] = [];
    const breaks = createBreakEngine({
      repo: breakRepo,
      tasks: ctx.tasks,
      now: ctx.clock,
      onCompleted: (ev) => breakEvents.push(ev),
    });

    try {
      const task = ctx.tasks.create({
        title: 'API refactor',
        estimatedDuration: 30,
      });
      ctx.focus.start({ taskId: task.id, targetDurationMs: 30 * ONE_MINUTE });
      ctx.advance(15 * ONE_MINUTE);

      // Start a 10-minute break: saves & closes task focus session, marks paused
      ctx.focus.complete();
      const b = breaks.start({
        durationMs: 10 * ONE_MINUTE,
        label: '10m Break',
        taskId: task.id,
      });
      expect(b.status).toBe('active');
      expect(b.previousTaskId).toBe(task.id);
      expect(ctx.tasks.get(task.id)?.actual_duration).toBe(15);
      expect(ctx.tasks.get(task.id)?.work_status).toBe('paused');

      // Extend break by 5 minutes
      ctx.advance(4 * ONE_MINUTE);
      const extendedBreak = breaks.extend(5);
      expect(extendedBreak.targetDuration).toBe(15 * ONE_MINUTE);
      expect(extendedBreak.remainingTime).toBe(11 * ONE_MINUTE);

      // Recover break after app restart
      const restartedBreaks = createBreakEngine({
        repo: breakRepo,
        tasks: ctx.tasks,
        now: ctx.clock,
      });
      const recovered = restartedBreaks.recover();
      expect(recovered.status).toBe('active');
      expect(recovered.remainingTime).toBe(11 * ONE_MINUTE);

      // End break early & resume previous task (15m remaining of 30m)
      restartedBreaks.end();
      const resumed = ctx.focus.start({
        taskId: task.id,
        targetDurationMs: 15 * ONE_MINUTE,
      });
      expect(resumed.taskId).toBe(task.id);
      expect(resumed.targetDuration).toBe(15 * ONE_MINUTE);
      // Break duration was NEVER counted toward task actual_duration
      expect(ctx.tasks.get(task.id)?.actual_duration).toBe(15);
    } finally {
      ctx.close();
    }
  });

  it('11. switches tasks cleanly after an expired estimate without losing recorded time', () => {
    const ctx = createTestContext();
    try {
      const a = ctx.tasks.create({ title: 'Task A', estimatedDuration: 10 });
      const b = ctx.tasks.create({ title: 'Task B', estimatedDuration: 20 });

      ctx.focus.start({ taskId: a.id, targetDurationMs: 10 * ONE_MINUTE });
      ctx.advance(10 * ONE_MINUTE);
      ctx.focus.tick();
      expect(ctx.focus.getState().status).toBe('expired');

      const switched = ctx.focus.start({
        taskId: b.id,
        targetDurationMs: 20 * ONE_MINUTE,
      });
      expect(switched.taskId).toBe(b.id);
      expect(switched.status).toBe('active');
      expect(ctx.tasks.get(a.id)?.actual_duration).toBe(10);
      expect(ctx.tasks.get(a.id)?.work_status).toBe('paused');
    } finally {
      ctx.close();
    }
  });
});
