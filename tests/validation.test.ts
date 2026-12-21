import { describe, expect, it } from 'vitest';
import {
  MAX_FOCUS_DURATION_MS,
  MIN_FOCUS_DURATION_MS,
} from '../src/shared/constants';
import {
  createProjectSchema,
  createTaskSchema,
  emptyPayloadSchema,
  formatZodError,
  reorderTasksSchema,
  startFocusSchema,
  startPomodoroSchema,
  taskStatusSchema,
  toggleTaskSchema,
  updateTaskSchema,
} from '../src/shared/validation';

describe('IPC validation schemas', () => {
  it('accepts valid task input and rejects invalid fields', () => {
    const valid = createTaskSchema.parse({
      title: '  Write report  ',
      status: 'today',
      priority: 'high',
      estimatedDuration: 30,
    });
    expect(valid.title).toBe('Write report');

    expect(createTaskSchema.safeParse({ title: '' }).success).toBe(false);
    expect(createTaskSchema.safeParse({ title: 'x', status: 'completed' }).success).toBe(false);
    expect(createTaskSchema.safeParse({ title: 'x', priority: 'critical' }).success).toBe(false);
    expect(createTaskSchema.safeParse({ title: 'x', estimatedDuration: -1 }).success).toBe(false);
    expect(createTaskSchema.safeParse({ title: 'x', estimatedDuration: 1.5 }).success).toBe(false);
    expect(createTaskSchema.safeParse({ title: 'x', dueDate: '01/02/2026' }).success).toBe(false);
    expect(createTaskSchema.safeParse({ title: 'x', scheduledStartTime: '9:00' }).success).toBe(false);
    expect(createTaskSchema.safeParse({ title: 'x', recurrence: 'yearly' }).success).toBe(false);
  });

  it('only accepts the five canonical task statuses', () => {
    for (const status of ['inbox', 'backlog', 'this_week', 'today', 'done']) {
      expect(taskStatusSchema.safeParse(status).success).toBe(true);
    }
    for (const status of ['this-week', 'completed', 'Backlog', '', null]) {
      expect(taskStatusSchema.safeParse(status).success).toBe(false);
    }
  });

  it('validates update, toggle and reorder payloads', () => {
    expect(
      updateTaskSchema.safeParse({ id: 't1', updates: { title: 'New' } }).success,
    ).toBe(true);
    expect(
      updateTaskSchema.safeParse({ id: '', updates: { title: 'New' } }).success,
    ).toBe(false);
    expect(
      updateTaskSchema.safeParse({ id: 't1', updates: { status: 'nope' } }).success,
    ).toBe(false);

    expect(toggleTaskSchema.safeParse({ id: 't1', completed: true }).success).toBe(true);
    expect(toggleTaskSchema.safeParse({ id: 't1', completed: 'yes' }).success).toBe(false);

    expect(
      reorderTasksSchema.safeParse({ status: 'today', orderedIds: ['a', 'b'] }).success,
    ).toBe(true);
    expect(
      reorderTasksSchema.safeParse({ status: 'today', orderedIds: [] }).success,
    ).toBe(false);
    expect(
      reorderTasksSchema.safeParse({ status: 'bogus', orderedIds: ['a'] }).success,
    ).toBe(false);
  });

  it('validates focus and pomodoro start payloads', () => {
    expect(
      startFocusSchema.safeParse({
        taskId: 't1',
        targetDurationMs: MIN_FOCUS_DURATION_MS,
      }).success,
    ).toBe(true);
    expect(
      startFocusSchema.safeParse({
        taskId: 't1',
        targetDurationMs: MAX_FOCUS_DURATION_MS,
      }).success,
    ).toBe(true);
    expect(
      startFocusSchema.safeParse({
        taskId: 't1',
        targetDurationMs: MIN_FOCUS_DURATION_MS - 1,
      }).success,
    ).toBe(false);
    expect(
      startFocusSchema.safeParse({
        taskId: 't1',
        targetDurationMs: MAX_FOCUS_DURATION_MS + 1,
      }).success,
    ).toBe(false);
    expect(
      startFocusSchema.safeParse({ taskId: 't1', targetDurationMs: 60_000.5 })
        .success,
    ).toBe(false);

    expect(
      startPomodoroSchema.safeParse({ sessionType: 'work' }).success,
    ).toBe(true);
    expect(
      startPomodoroSchema.safeParse({ sessionType: 'short_break', taskId: null })
        .success,
    ).toBe(true);
    expect(
      startPomodoroSchema.safeParse({ sessionType: 'break' }).success,
    ).toBe(false);
  });

  it('validates project creation and empty payloads', () => {
    expect(createProjectSchema.safeParse({ name: 'Work' }).success).toBe(true);
    expect(createProjectSchema.safeParse({ name: '' }).success).toBe(false);
    expect(
      createProjectSchema.safeParse({ name: 'Work', color: 'blue' }).success,
    ).toBe(false);
    expect(
      createProjectSchema.safeParse({ name: 'Work', color: '#3b82f6' }).success,
    ).toBe(true);

    expect(emptyPayloadSchema.safeParse(undefined).success).toBe(true);
    expect(emptyPayloadSchema.safeParse(null).success).toBe(true);
    expect(emptyPayloadSchema.safeParse({ evil: true }).success).toBe(false);
    expect(emptyPayloadSchema.safeParse('text').success).toBe(false);
  });

  it('formats Zod errors with their field paths', () => {
    const parsed = createTaskSchema.safeParse({ title: '', priority: 'bad' });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const message = formatZodError(parsed.error);
      expect(message).toContain('title');
      expect(message).toContain('priority');
    }
  });
});
