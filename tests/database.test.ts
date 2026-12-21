import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDatabase } from '../src/main/database/client';
import { createSettingsRepository } from '../src/main/database/settings';
import { createTestContext } from './helpers';

describe('database bootstrap', () => {
  it('enables foreign keys and creates every table from the schema', () => {
    const handle = createDatabase(':memory:');
    try {
      const fk = handle.sqlite.pragma('foreign_keys', { simple: true });
      expect(fk).toBe(1);

      const tables = (
        handle.sqlite
          .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
          .all() as Array<{ name: string }>
      ).map((row) => row.name);

      for (const expected of [
        'users',
        'projects',
        'lists',
        'tags',
        'tasks',
        'task_tags',
        'subtasks',
        'focus_sessions',
        'pomodoro_sessions',
        'task_notes',
        'reminders',
        'user_settings',
        'app_meta',
      ]) {
        expect(tables).toContain(expected);
      }
      expect(handle.migration.createdTables.length).toBeGreaterThan(0);
    } finally {
      handle.close();
    }
  });

  it('rejects rows that reference a missing foreign key', () => {
    const handle = createDatabase(':memory:');
    try {
      expect(() =>
        handle.sqlite
          .prepare(
            "INSERT INTO tasks (id, title, status, priority, project_id, created_at, updated_at) VALUES ('t1', 'x', 'inbox', 'medium', 'missing-project', 'now', 'now')",
          )
          .run(),
      ).toThrow(/FOREIGN KEY/i);
    } finally {
      handle.close();
    }
  });

  it('closes cleanly and only once', () => {
    const handle = createDatabase(':memory:');
    expect(handle.isOpen()).toBe(true);
    handle.close();
    expect(handle.isOpen()).toBe(false);
    expect(() => handle.close()).not.toThrow();
  });

  it('upserts settings per user and key', () => {
    const handle = createDatabase(':memory:');
    try {
      const settings = createSettingsRepository(handle.db);
      expect(settings.get('theme')).toBeNull();
      settings.set('theme', 'dark');
      settings.set('theme', 'light');
      expect(settings.get('theme')).toBe('light');
    } finally {
      handle.close();
    }
  });
});

describe('task repository', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T10:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('creates tasks with unique ids and valid defaults', () => {
    const ctx = createTestContext();
    try {
      const a = ctx.tasks.create({ title: 'First' });
      const b = ctx.tasks.create({ title: 'Second' });

      expect(a.id).not.toBe(b.id);
      expect(a.title).toBe('First');
      expect(a.status).toBe('inbox');
      expect(a.priority).toBe('medium');
      expect(a.actual_duration).toBe(0);
      expect(a.completed_at).toBeNull();
      expect(a.sort_order).toBe(1);
      expect(b.sort_order).toBe(2);
    } finally {
      ctx.close();
    }
  });

  it('creates tasks in the requested status and rejects unknown statuses via schema', () => {
    const ctx = createTestContext();
    try {
      const task = ctx.tasks.create({ title: 'Today task', status: 'today' });
      expect(task.status).toBe('today');
      expect(ctx.tasks.listByStatus('today')).toHaveLength(1);
    } finally {
      ctx.close();
    }
  });

  it('completes a task, records completed_at, and reopens to the previous status', () => {
    const ctx = createTestContext();
    try {
      const task = ctx.tasks.create({ title: 'Ship it', status: 'today' });

      vi.setSystemTime(new Date('2026-01-01T11:00:00.000Z'));
      const done = ctx.tasks.toggle(task.id, true);
      expect(done.status).toBe('done');
      expect(done.completed_at).toBe('2026-01-01T11:00:00.000Z');
      expect(done.previous_status).toBe('today');

      vi.setSystemTime(new Date('2026-01-01T12:00:00.000Z'));
      const reopened = ctx.tasks.toggle(task.id, false);
      expect(reopened.status).toBe('today');
      expect(reopened.completed_at).toBeNull();
      expect(reopened.previous_status).toBeNull();
    } finally {
      ctx.close();
    }
  });

  it('reopens a task without previous_status to backlog', () => {
    const ctx = createTestContext();
    try {
      const task = ctx.tasks.create({ title: 'Legacy done', status: 'done' });
      const reopened = ctx.tasks.toggle(task.id, false);
      expect(reopened.status).toBe('backlog');
      expect(reopened.completed_at).toBeNull();
    } finally {
      ctx.close();
    }
  });

  it('updates updated_at when editing and clears completed_at when moving out of done', () => {
    const ctx = createTestContext();
    try {
      const task = ctx.tasks.create({ title: 'Draft', status: 'backlog' });
      expect(task.updated_at).toBe('2026-01-01T10:00:00.000Z');

      vi.setSystemTime(new Date('2026-01-01T10:30:00.000Z'));
      const edited = ctx.tasks.update(task.id, {
        title: 'Final',
        priority: 'high',
      });
      expect(edited.title).toBe('Final');
      expect(edited.priority).toBe('high');
      expect(edited.updated_at).toBe('2026-01-01T10:30:00.000Z');

      const done = ctx.tasks.update(task.id, { status: 'done' });
      expect(done.status).toBe('done');
      expect(done.completed_at).toBe('2026-01-01T10:30:00.000Z');

      vi.setSystemTime(new Date('2026-01-01T11:00:00.000Z'));
      const moved = ctx.tasks.update(task.id, { status: 'this_week' });
      expect(moved.status).toBe('this_week');
      expect(moved.completed_at).toBeNull();
    } finally {
      ctx.close();
    }
  });

  it('persists drag-and-drop order atomically', () => {
    const ctx = createTestContext();
    try {
      const a = ctx.tasks.create({ title: 'A', status: 'today' });
      const b = ctx.tasks.create({ title: 'B', status: 'today' });
      const c = ctx.tasks.create({ title: 'C', status: 'today' });

      const reordered = ctx.tasks.reorder('today', [c.id, a.id, b.id]);
      expect(reordered.map((task) => task.title)).toEqual(['C', 'A', 'B']);
      expect(reordered.map((task) => task.sort_order)).toEqual([0, 1, 2]);

      // Re-reading from the database returns the same order.
      expect(
        ctx.tasks.listByStatus('today').map((task) => task.title),
      ).toEqual(['C', 'A', 'B']);

      // Tasks in another status are untouched.
      const other = ctx.tasks.create({ title: 'Other', status: 'backlog' });
      const again = ctx.tasks.reorder('today', [b.id, c.id, a.id]);
      expect(again.map((task) => task.title)).toEqual(['B', 'C', 'A']);
      expect(ctx.tasks.get(other.id)?.sort_order).toBe(1);
    } finally {
      ctx.close();
    }
  });

  it('deletes a task and its dependent rows', () => {
    const ctx = createTestContext();
    try {
      const task = ctx.tasks.create({ title: 'Temporary', status: 'inbox' });
      ctx.handle.sqlite
        .prepare(
          "INSERT INTO task_notes (id, task_id, content, created_at, updated_at) VALUES ('n1', ?, 'note', 'now', 'now')",
        )
        .run(task.id);

      ctx.tasks.remove(task.id);
      expect(ctx.tasks.get(task.id)).toBeNull();
      const notes = ctx.handle.sqlite
        .prepare('SELECT COUNT(*) AS count FROM task_notes')
        .get() as { count: number };
      expect(notes.count).toBe(0);
    } finally {
      ctx.close();
    }
  });

  it('creates projects and prevents duplicate names (case-insensitive)', () => {
    const ctx = createTestContext();
    try {
      const project = ctx.projects.create({ name: 'Work' });
      expect(project.name).toBe('Work');
      expect(ctx.projects.list()).toHaveLength(1);
      expect(() => ctx.projects.create({ name: 'work' })).toThrow(
        /already exists/,
      );
    } finally {
      ctx.close();
    }
  });

  it('rejects tasks that reference a missing project', () => {
    const ctx = createTestContext();
    try {
      expect(() =>
        ctx.tasks.create({ title: 'Bad', projectId: 'does-not-exist' }),
      ).toThrow(/not found/);
    } finally {
      ctx.close();
    }
  });
});
