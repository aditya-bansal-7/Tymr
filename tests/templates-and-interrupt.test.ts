import { describe, expect, it } from 'vitest';
import { createTemplateRepository } from '../src/main/database/templates';
import { createTestContext } from './helpers';

const ONE_MINUTE = 60_000;

describe('focus interrupt and saved list templates', () => {
  it('saves elapsed time on interrupt when switching tasks and accumulates on resume', () => {
    const ctx = createTestContext();
    try {
      const taskA = ctx.tasks.create({
        title: 'Build TYMR dashboard',
        estimatedDuration: 120,
      });
      const taskB = ctx.tasks.create({
        title: 'Fix auth bug',
        estimatedDuration: 30,
      });

      ctx.focus.start({ taskId: taskA.id, targetDurationMs: 120 * ONE_MINUTE });
      ctx.advance(35 * ONE_MINUTE);

      const afterInterrupt = ctx.focus.interrupt();
      expect(afterInterrupt.status).toBe('idle');
      expect(ctx.tasks.get(taskA.id)?.actual_duration).toBe(35);
      expect(ctx.tasks.get(taskA.id)?.work_status).toBe('paused');

      // Start Task B and work for 10 minutes
      ctx.focus.start({ taskId: taskB.id, targetDurationMs: 30 * ONE_MINUTE });
      ctx.advance(10 * ONE_MINUTE);
      ctx.focus.complete();
      expect(ctx.tasks.get(taskB.id)?.actual_duration).toBe(10);

      // Return to Task A and work another 25 minutes -> 35 + 25 = 60
      ctx.focus.start({ taskId: taskA.id, targetDurationMs: 85 * ONE_MINUTE });
      ctx.advance(25 * ONE_MINUTE);
      ctx.focus.complete();
      expect(ctx.tasks.get(taskA.id)?.actual_duration).toBe(60);

      const history = ctx.focusRepo.list(taskA.id);
      expect(history).toHaveLength(2);
      expect(history.map((s) => s.status).sort()).toEqual([
        'completed',
        'interrupted',
      ]);
    } finally {
      ctx.close();
    }
  });

  it('creates, duplicates, and applies saved list templates without mutating the template', () => {
    const ctx = createTestContext();
    try {
      const templates = createTemplateRepository(ctx.handle.db);
      const tpl = templates.create({ name: 'Daily Developer Routine' });
      templates.createTask({
        templateId: tpl.id,
        title: 'LeetCode',
        estimatedDuration: 60,
        priority: 'high',
        subtasks: ['Warmup', 'Medium problem'],
      });

      const applied1 = templates.apply({
        templateId: tpl.id,
        targetStatus: 'today',
        scheduledDate: '2026-12-21',
      });
      expect(applied1.alreadyApplied).toBe(false);
      expect(applied1.created).toHaveLength(1);
      expect(applied1.created[0]?.title).toBe('LeetCode');
      expect(applied1.created[0]?.estimated_duration).toBe(60);
      expect(applied1.created[0]?.template_id).toBe(tpl.id);

      // Accidental duplicate apply on same date is guarded
      const appliedDup = templates.apply({
        templateId: tpl.id,
        targetStatus: 'today',
        scheduledDate: '2026-12-21',
      });
      expect(appliedDup.alreadyApplied).toBe(true);
      expect(appliedDup.created).toHaveLength(0);

      // Intentional re-apply works with force: true
      const appliedForced = templates.apply({
        templateId: tpl.id,
        targetStatus: 'today',
        scheduledDate: '2026-12-21',
        force: true,
      });
      expect(appliedForced.alreadyApplied).toBe(false);
      expect(appliedForced.created).toHaveLength(1);

      // Duplicating template copies tasks independently
      const copy = templates.duplicate(tpl.id);
      expect(copy.name).toContain('Copy');
      expect(copy.tasks).toHaveLength(1);
    } finally {
      ctx.close();
    }
  });
});
