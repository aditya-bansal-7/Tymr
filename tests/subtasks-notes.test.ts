import { describe, expect, it } from 'vitest';
import { createNoteRepository } from '../src/main/database/notes';
import { createSubtaskRepository } from '../src/main/database/subtasks';
import { createTestContext } from './helpers';

describe('subtask and note repositories', () => {
  it('creates, orders, toggles and deletes subtasks', () => {
    const ctx = createTestContext();
    try {
      const repo = createSubtaskRepository(ctx.handle.db);
      const task = ctx.tasks.create({ title: 'Parent' });
      const first = repo.create(task.id, 'First');
      const second = repo.create(task.id, 'Second');

      expect(first.order_index).toBe(0);
      expect(second.order_index).toBe(1);
      expect(repo.list(task.id).map((s) => s.title)).toEqual(['First', 'Second']);

      const toggled = repo.toggle(first.id, true);
      expect(toggled.completed).toBe(true);
      expect(repo.list(task.id)[0]?.completed).toBe(true);

      repo.remove(second.id);
      expect(repo.list(task.id)).toHaveLength(1);
      expect(() => repo.remove('missing')).toThrow(/not found/);
      expect(() => repo.create('missing', 'Orphan')).toThrow(/not found/);
    } finally {
      ctx.close();
    }
  });

  it('creates, updates and deletes notes', () => {
    const ctx = createTestContext();
    try {
      const repo = createNoteRepository(ctx.handle.db);
      const task = ctx.tasks.create({ title: 'Parent' });
      const note = repo.create(task.id, 'Initial thought');
      expect(repo.list(task.id)).toHaveLength(1);

      const updated = repo.update(note.id, 'Refined thought');
      expect(updated.content).toBe('Refined thought');

      const removed = repo.remove(note.id);
      expect(removed.id).toBe(note.id);
      expect(repo.list(task.id)).toHaveLength(0);
      expect(() => repo.update('missing', 'x')).toThrow(/not found/);
      expect(() => repo.create('missing', 'x')).toThrow(/not found/);
    } finally {
      ctx.close();
    }
  });

  it('migrates the new focus context columns additively', () => {
    const ctx = createTestContext();
    try {
      const columns = ctx.handle.sqlite
        .prepare('PRAGMA table_info(focus_sessions)')
        .all() as Array<{ name: string }>;
      const names = columns.map((c) => c.name);
      expect(names).toContain('context_type');
      expect(names).toContain('context_id');
      const version = ctx.handle.sqlite
        .prepare("SELECT value FROM app_meta WHERE key = 'schema_version'")
        .get() as { value: string };
      expect(version.value).toBe('3');
    } finally {
      ctx.close();
    }
  });
});
