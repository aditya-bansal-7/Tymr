import { describe, expect, it } from 'vitest';
import {
  FOCUS_WINDOW_MARGIN,
  FOCUS_WINDOW_SIZES,
  computeFocusBounds,
  focusWindowSize,
  type Rect,
} from '../src/shared/focus-window';
import {
  createNoteSchema,
  createSubtaskSchema,
  focusWindowSetAlwaysOnTopSchema,
  focusWindowShowSchema,
  showMainWindowSchema,
  startFocusListSchema,
  startFocusSchema,
  updateNoteSchema,
} from '../src/shared/validation';

const WORK_AREA: Rect = { x: 0, y: 0, width: 1920, height: 1040 };

describe('focus window geometry', () => {
  it('keeps compact and expanded sizes inside the required ranges', () => {
    expect(FOCUS_WINDOW_SIZES.compact.width).toBeGreaterThanOrEqual(300);
    expect(FOCUS_WINDOW_SIZES.compact.width).toBeLessThanOrEqual(360);
    expect(FOCUS_WINDOW_SIZES.compact.height).toBeGreaterThanOrEqual(100);
    expect(FOCUS_WINDOW_SIZES.compact.height).toBeLessThanOrEqual(130);
    expect(FOCUS_WINDOW_SIZES.expanded.width).toBeGreaterThanOrEqual(360);
    expect(FOCUS_WINDOW_SIZES.expanded.width).toBeLessThanOrEqual(420);
    expect(FOCUS_WINDOW_SIZES.expanded.height).toBeGreaterThanOrEqual(520);
    expect(FOCUS_WINDOW_SIZES.expanded.height).toBeLessThanOrEqual(680);
  });

  it('places a new compact window in the bottom-right corner of the work area', () => {
    const bounds = computeFocusBounds({ mode: 'compact', workArea: WORK_AREA });
    expect(bounds.width).toBe(FOCUS_WINDOW_SIZES.compact.width);
    expect(bounds.height).toBe(FOCUS_WINDOW_SIZES.compact.height);
    expect(bounds.x + bounds.width).toBe(WORK_AREA.width - FOCUS_WINDOW_MARGIN);
    expect(bounds.y + bounds.height).toBe(WORK_AREA.height - FOCUS_WINDOW_MARGIN);
  });

  it('anchors the bottom-right corner when expanding and collapsing', () => {
    const compact = computeFocusBounds({ mode: 'compact', workArea: WORK_AREA });
    const expanded = computeFocusBounds({
      mode: 'expanded',
      workArea: WORK_AREA,
      current: compact,
    });
    expect(expanded.width).toBe(FOCUS_WINDOW_SIZES.expanded.width);
    expect(expanded.height).toBe(FOCUS_WINDOW_SIZES.expanded.height);
    expect(expanded.x + expanded.width).toBe(compact.x + compact.width);
    expect(expanded.y + expanded.height).toBe(compact.y + compact.height);

    const back = computeFocusBounds({
      mode: 'compact',
      workArea: WORK_AREA,
      current: expanded,
    });
    expect(back.x + back.width).toBe(compact.x + compact.width);
    expect(back.y + back.height).toBe(compact.y + compact.height);
  });

  it('clamps sizes and positions to small work areas', () => {
    const small: Rect = { x: 100, y: 50, width: 360, height: 300 };
    const size = focusWindowSize('expanded', small);
    expect(size.width).toBeLessThanOrEqual(small.width - FOCUS_WINDOW_MARGIN * 2);
    expect(size.height).toBeLessThanOrEqual(small.height - FOCUS_WINDOW_MARGIN * 2);

    const bounds = computeFocusBounds({
      mode: 'expanded',
      workArea: small,
      current: { x: 0, y: 0, width: 348, height: 116 },
    });
    expect(bounds.x).toBeGreaterThanOrEqual(small.x);
    expect(bounds.y).toBeGreaterThanOrEqual(small.y);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(small.x + small.width);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(small.y + small.height);
  });
});

describe('focus window & task detail IPC validation', () => {
  it('validates list focus payloads', () => {
    expect(
      startFocusListSchema.safeParse({
        contextType: 'status',
        contextId: 'today',
      }).success,
    ).toBe(true);
    expect(
      startFocusListSchema.safeParse({
        contextType: 'project',
        contextId: 'p1',
        targetDurationMs: 25 * 60_000,
      }).success,
    ).toBe(true);
    expect(
      startFocusListSchema.safeParse({ contextType: 'tag', contextId: 'x' })
        .success,
    ).toBe(false);
    expect(
      startFocusListSchema.safeParse({ contextType: 'status', contextId: '' })
        .success,
    ).toBe(false);
    expect(
      startFocusListSchema.safeParse({
        contextType: 'status',
        contextId: 'today',
        targetDurationMs: 5,
      }).success,
    ).toBe(false);
  });

  it('validates optional focus context and focus window payloads', () => {
    expect(
      startFocusSchema.safeParse({
        taskId: 't1',
        targetDurationMs: 60_000,
        context: { type: 'project', id: 'p1' },
      }).success,
    ).toBe(true);
    expect(
      startFocusSchema.safeParse({
        taskId: 't1',
        targetDurationMs: 60_000,
        context: { type: 'bogus', id: 'p1' },
      }).success,
    ).toBe(false);

    expect(focusWindowShowSchema.safeParse({ expanded: true }).success).toBe(true);
    expect(focusWindowShowSchema.safeParse({ expanded: 'yes' }).success).toBe(false);
    expect(
      focusWindowSetAlwaysOnTopSchema.safeParse({ alwaysOnTop: false }).success,
    ).toBe(true);
    expect(
      focusWindowSetAlwaysOnTopSchema.safeParse({ alwaysOnTop: null }).success,
    ).toBe(false);
    expect(
      showMainWindowSchema.safeParse({ taskId: null, edit: true }).success,
    ).toBe(true);
    expect(showMainWindowSchema.safeParse({ taskId: 42 }).success).toBe(false);
  });

  it('validates subtask and note payloads', () => {
    expect(
      createSubtaskSchema.parse({ taskId: 't1', title: '  Step one  ' }).title,
    ).toBe('Step one');
    expect(
      createSubtaskSchema.safeParse({ taskId: 't1', title: '   ' }).success,
    ).toBe(false);
    expect(
      createNoteSchema.parse({ taskId: 't1', content: '  remember  ' }).content,
    ).toBe('remember');
    expect(
      createNoteSchema.safeParse({ taskId: 't1', content: '' }).success,
    ).toBe(false);
    expect(
      updateNoteSchema.safeParse({ id: 'n1', content: 'updated' }).success,
    ).toBe(true);
    expect(
      updateNoteSchema.safeParse({ id: '', content: 'updated' }).success,
    ).toBe(false);
  });
});
