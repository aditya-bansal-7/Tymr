import { describe, expect, it } from 'vitest';
import { createFocusEngine } from '../src/main/services/focus-engine';
import { createTestContext } from './helpers';

const ONE_MINUTE = 60_000;

describe('focus engine list context', () => {
  it('starts a list session on the first open task and exposes context info', () => {
    const ctx = createTestContext();
    try {
      const a = ctx.tasks.create({ title: 'First', status: 'today' });
      const b = ctx.tasks.create({ title: 'Second', status: 'today' });
      const done = ctx.tasks.create({ title: 'Done', status: 'done' });

      const state = ctx.focus.startList({ contextType: 'status', contextId: 'today' });
      expect(state.taskId).toBe(a.id);
      expect(state.context).toEqual({
        type: 'status',
        id: 'today',
        label: 'Today',
        totalTasks: 2,
        position: 1,
      });
      expect(state.nextTask).toEqual({ id: b.id, title: 'Second' });
      expect(state.taskId).not.toBe(done.id);
      expect(state.targetDuration).toBe(25 * ONE_MINUTE);
    } finally {
      ctx.close();
    }
  });

  it('moves to the next task without completing tasks or opening parallel sessions', () => {
    const ctx = createTestContext();
    try {
      const a = ctx.tasks.create({ title: 'First', status: 'today' });
      const b = ctx.tasks.create({ title: 'Second', status: 'today' });
      ctx.focus.startList({ contextType: 'status', contextId: 'today' });
      ctx.advance(2 * ONE_MINUTE);

      const next = ctx.focus.next();
      expect(next.taskId).toBe(b.id);
      expect(next.context?.position).toBe(2);
      expect(next.nextTask).toBeNull();
      expect(next.status).toBe('active');
      expect(ctx.focusRepo.getOpenAll()).toHaveLength(1);
      expect(ctx.focusRepo.getOpenAll()[0]?.id).toBe(next.sessionId);

      // The previous session's time was preserved, but tasks were not
      // auto-completed.
      expect(ctx.tasks.get(a.id)?.actual_duration).toBe(2);
      expect(ctx.tasks.get(a.id)?.status).toBe('today');
      expect(ctx.tasks.get(b.id)?.status).toBe('today');
      expect(ctx.tasks.get(b.id)?.actual_duration).toBe(0);
      expect(ctx.focusEvents.at(-1)?.status).toBe('completed');
      expect(ctx.focusEvents.at(-1)?.taskId).toBe(a.id);
    } finally {
      ctx.close();
    }
  });

  it('rejects next when there is no next task or no list context', () => {
    const ctx = createTestContext();
    try {
      const a = ctx.tasks.create({ title: 'Only', status: 'today' });
      ctx.focus.startList({ contextType: 'status', contextId: 'today' });
      expect(() => ctx.focus.next()).toThrow(/No next task/);
      expect(ctx.focus.getState().taskId).toBe(a.id);

      const individual = ctx.tasks.create({ title: 'Solo', status: 'inbox' });
      ctx.focus.start({ taskId: individual.id, targetDurationMs: ONE_MINUTE });
      expect(ctx.focus.getState().context).toBeNull();
      expect(() => ctx.focus.next()).toThrow(/not part of a task list/);
    } finally {
      ctx.close();
    }
  });

  it('supports project context and excludes completed tasks', () => {
    const ctx = createTestContext();
    try {
      const project = ctx.projects.create({ name: 'Launch' });
      const open1 = ctx.tasks.create({
        title: 'Open one',
        status: 'backlog',
        projectId: project.id,
      });
      ctx.tasks.create({
        title: 'Done one',
        status: 'done',
        projectId: project.id,
      });
      const open2 = ctx.tasks.create({
        title: 'Open two',
        status: 'today',
        projectId: project.id,
      });

      const state = ctx.focus.startList({
        contextType: 'project',
        contextId: project.id,
        targetDurationMs: 10 * ONE_MINUTE,
      });
      // backlog ranks before today in the canonical status order
      expect(state.taskId).toBe(open1.id);
      expect(state.context).toMatchObject({
        type: 'project',
        id: project.id,
        label: 'Launch',
        totalTasks: 2,
        position: 1,
      });
      expect(state.nextTask?.id).toBe(open2.id);
      expect(state.targetDuration).toBe(10 * ONE_MINUTE);

      const next = ctx.focus.next();
      expect(next.taskId).toBe(open2.id);
      expect(next.context?.position).toBe(2);
      expect(next.nextTask).toBeNull();
    } finally {
      ctx.close();
    }
  });

  it('validates empty lists, done status and missing projects', () => {
    const ctx = createTestContext();
    try {
      expect(() =>
        ctx.focus.startList({ contextType: 'status', contextId: 'today' }),
      ).toThrow(/No open tasks/);
      expect(() =>
        ctx.focus.startList({ contextType: 'status', contextId: 'done' }),
      ).toThrow(/not an open task list/);
      expect(() =>
        ctx.focus.startList({ contextType: 'project', contextId: 'missing' }),
      ).toThrow(/not found/);
    } finally {
      ctx.close();
    }
  });

  it('keeps context when starting a specific task inside a list', () => {
    const ctx = createTestContext();
    try {
      ctx.tasks.create({ title: 'One', status: 'today' });
      const two = ctx.tasks.create({ title: 'Two', status: 'today' });
      const three = ctx.tasks.create({ title: 'Three', status: 'today' });

      const state = ctx.focus.start({
        taskId: two.id,
        targetDurationMs: ONE_MINUTE,
        context: { type: 'status', id: 'today' },
      });
      expect(state.context?.position).toBe(2);
      expect(state.nextTask?.id).toBe(three.id);
    } finally {
      ctx.close();
    }
  });

  it('recovers list context after a restart', () => {
    const ctx = createTestContext();
    try {
      const a = ctx.tasks.create({ title: 'First', status: 'today' });
      const b = ctx.tasks.create({ title: 'Second', status: 'today' });
      ctx.focus.startList({ contextType: 'status', contextId: 'today' });
      ctx.advance(10_000);

      const restarted = createFocusEngine({
        repo: ctx.focusRepo,
        tasks: ctx.tasks,
        projects: ctx.projects,
        now: ctx.clock,
      });
      const recovered = restarted.recover();
      expect(recovered.taskId).toBe(a.id);
      expect(recovered.context?.label).toBe('Today');
      expect(recovered.context?.position).toBe(1);
      expect(recovered.nextTask?.id).toBe(b.id);
      expect(recovered.elapsedTime).toBe(10_000);
    } finally {
      ctx.close();
    }
  });
});
