import { asc, eq, inArray, max } from 'drizzle-orm';
import {
  subtasks,
  taskTemplates,
  tasks,
  templateTasks,
  type Task,
  type TaskTemplate,
  type TemplateTask,
} from '../../shared/schemas/task-schema';
import type {
  ApplyTemplateInput,
  CreateTemplateInput,
  CreateTemplateTaskInput,
  UpdateTemplateInput,
  UpdateTemplateTaskInput,
} from '../../shared/ipc';
import type { TaskStatus } from '../../shared/constants';
import type { AppDatabase } from './client';
import { AppError } from '../errors';

export type TemplateWithTasks = TaskTemplate & { tasks: TemplateTask[] };

export interface TemplateRepository {
  list(): TemplateWithTasks[];
  get(id: string): TemplateWithTasks | null;
  create(input: CreateTemplateInput): TaskTemplate;
  update(id: string, updates: UpdateTemplateInput): TaskTemplate;
  remove(id: string): void;
  duplicate(id: string): TemplateWithTasks;
  reorder(orderedIds: string[]): void;
  createTask(input: CreateTemplateTaskInput): TemplateTask;
  updateTask(id: string, updates: UpdateTemplateTaskInput): TemplateTask;
  removeTask(id: string): void;
  reorderTasks(templateId: string, orderedIds: string[]): TemplateTask[];
  apply(input: ApplyTemplateInput): { created: Task[]; alreadyApplied: boolean };
}

const nowIso = (): string => new Date().toISOString();

const todayLocalDate = (): string => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

export function createTemplateRepository(db: AppDatabase): TemplateRepository {
  const requireTemplate = (id: string): TaskTemplate => {
    const row = db
      .select()
      .from(taskTemplates)
      .where(eq(taskTemplates.id, id))
      .get();
    if (!row) {
      throw new AppError('TEMPLATE_NOT_FOUND', `Saved list ${id} was not found`);
    }
    return row;
  };

  const requireTemplateTask = (id: string): TemplateTask => {
    const row = db
      .select()
      .from(templateTasks)
      .where(eq(templateTasks.id, id))
      .get();
    if (!row) {
      throw new AppError('TEMPLATE_TASK_NOT_FOUND', `Template task ${id} was not found`);
    }
    return row;
  };

  const listTasksForTemplate = (templateId: string): TemplateTask[] =>
    db
      .select()
      .from(templateTasks)
      .where(eq(templateTasks.template_id, templateId))
      .orderBy(asc(templateTasks.sort_order), asc(templateTasks.created_at))
      .all();

  return {
    list(): TemplateWithTasks[] {
      const templates = db
        .select()
        .from(taskTemplates)
        .orderBy(asc(taskTemplates.sort_order), asc(taskTemplates.created_at))
        .all();
      const allItems = db
        .select()
        .from(templateTasks)
        .orderBy(asc(templateTasks.sort_order), asc(templateTasks.created_at))
        .all();
      const byTemplate = new Map<string, TemplateTask[]>();
      for (const item of allItems) {
        const list = byTemplate.get(item.template_id) ?? [];
        list.push(item);
        byTemplate.set(item.template_id, list);
      }
      return templates.map((tpl) => ({
        ...tpl,
        tasks: byTemplate.get(tpl.id) ?? [],
      }));
    },

    get(id: string): TemplateWithTasks | null {
      const tpl = db
        .select()
        .from(taskTemplates)
        .where(eq(taskTemplates.id, id))
        .get();
      if (!tpl) return null;
      return { ...tpl, tasks: listTasksForTemplate(id) };
    },

    create(input: CreateTemplateInput): TaskTemplate {
      const row = db
        .select({ maxOrder: max(taskTemplates.sort_order) })
        .from(taskTemplates)
        .get();
      const now = nowIso();
      return db
        .insert(taskTemplates)
        .values({
          name: input.name,
          description: input.description ?? null,
          color: input.color ?? '#B8F36B',
          sort_order: (row?.maxOrder ?? 0) + 1,
          created_at: now,
          updated_at: now,
        })
        .returning()
        .get();
    },

    update(id: string, updates: UpdateTemplateInput): TaskTemplate {
      requireTemplate(id);
      const patch: Partial<typeof taskTemplates.$inferInsert> = {
        updated_at: nowIso(),
      };
      if (updates.name !== undefined) patch.name = updates.name;
      if (updates.description !== undefined) patch.description = updates.description;
      if (updates.color !== undefined) patch.color = updates.color;
      return db
        .update(taskTemplates)
        .set(patch)
        .where(eq(taskTemplates.id, id))
        .returning()
        .get();
    },

    remove(id: string): void {
      requireTemplate(id);
      db.transaction((tx) => {
        tx.delete(templateTasks).where(eq(templateTasks.template_id, id)).run();
        tx.delete(taskTemplates).where(eq(taskTemplates.id, id)).run();
      });
    },

    duplicate(id: string): TemplateWithTasks {
      const original = requireTemplate(id);
      const items = listTasksForTemplate(id);
      return db.transaction((tx) => {
        const row = tx
          .select({ maxOrder: max(taskTemplates.sort_order) })
          .from(taskTemplates)
          .get();
        const now = nowIso();
        const created = tx
          .insert(taskTemplates)
          .values({
            name: `${original.name} (Copy)`,
            description: original.description,
            color: original.color,
            sort_order: (row?.maxOrder ?? 0) + 1,
            created_at: now,
            updated_at: now,
          })
          .returning()
          .get();

        const copiedItems: TemplateTask[] = [];
        for (let i = 0; i < items.length; i += 1) {
          const item = items[i];
          const copy = tx
            .insert(templateTasks)
            .values({
              template_id: created.id,
              title: item.title,
              description: item.description,
              estimated_duration: item.estimated_duration,
              priority: item.priority,
              tags: item.tags,
              subtasks_json: item.subtasks_json,
              sort_order: i,
              created_at: now,
            })
            .returning()
            .get();
          copiedItems.push(copy);
        }
        return { ...created, tasks: copiedItems };
      });
    },

    reorder(orderedIds: string[]): void {
      const now = nowIso();
      db.transaction((tx) => {
        orderedIds.forEach((id, index) => {
          tx.update(taskTemplates)
            .set({ sort_order: index, updated_at: now })
            .where(eq(taskTemplates.id, id))
            .run();
        });
      });
    },

    createTask(input: CreateTemplateTaskInput): TemplateTask {
      requireTemplate(input.templateId);
      const row = db
        .select({ maxOrder: max(templateTasks.sort_order) })
        .from(templateTasks)
        .where(eq(templateTasks.template_id, input.templateId))
        .get();
      const now = nowIso();
      return db
        .insert(templateTasks)
        .values({
          template_id: input.templateId,
          title: input.title,
          description: input.description ?? null,
          estimated_duration: input.estimatedDuration ?? null,
          priority: input.priority ?? 'medium',
          tags: input.tags ? JSON.stringify(input.tags) : null,
          subtasks_json: input.subtasks ? JSON.stringify(input.subtasks) : null,
          sort_order: (row?.maxOrder ?? 0) + 1,
          created_at: now,
        })
        .returning()
        .get();
    },

    updateTask(id: string, updates: UpdateTemplateTaskInput): TemplateTask {
      requireTemplateTask(id);
      const patch: Partial<typeof templateTasks.$inferInsert> = {};
      if (updates.title !== undefined) patch.title = updates.title;
      if (updates.description !== undefined) patch.description = updates.description;
      if (updates.estimatedDuration !== undefined) {
        patch.estimated_duration = updates.estimatedDuration;
      }
      if (updates.priority !== undefined) patch.priority = updates.priority;
      if (updates.tags !== undefined) {
        patch.tags = updates.tags ? JSON.stringify(updates.tags) : null;
      }
      if (updates.subtasks !== undefined) {
        patch.subtasks_json = updates.subtasks
          ? JSON.stringify(updates.subtasks)
          : null;
      }
      return db
        .update(templateTasks)
        .set(patch)
        .where(eq(templateTasks.id, id))
        .returning()
        .get();
    },

    removeTask(id: string): void {
      requireTemplateTask(id);
      db.delete(templateTasks).where(eq(templateTasks.id, id)).run();
    },

    reorderTasks(templateId: string, orderedIds: string[]): TemplateTask[] {
      requireTemplate(templateId);
      db.transaction((tx) => {
        orderedIds.forEach((id, index) => {
          tx.update(templateTasks)
            .set({ sort_order: index })
            .where(eq(templateTasks.id, id))
            .run();
        });
      });
      return listTasksForTemplate(templateId);
    },

    apply(input: ApplyTemplateInput): { created: Task[]; alreadyApplied: boolean } {
      const template = requireTemplate(input.templateId);
      const targetStatus: TaskStatus = input.targetStatus ?? 'today';
      const scheduledDate = input.scheduledDate ?? todayLocalDate();

      if (!input.force && template.last_applied_date === scheduledDate) {
        return { created: [], alreadyApplied: true };
      }

      let items = listTasksForTemplate(input.templateId);
      if (input.templateTaskIds && input.templateTaskIds.length > 0) {
        const selected = new Set(input.templateTaskIds);
        items = items.filter((item) => selected.has(item.id));
      }

      const createdTasks = db.transaction((tx) => {
        const maxRow = tx
          .select({ maxOrder: max(tasks.sort_order) })
          .from(tasks)
          .where(eq(tasks.status, targetStatus))
          .get();
        let nextOrder = (maxRow?.maxOrder ?? 0) + 1;
        const now = nowIso();
        const inserted: Task[] = [];

        for (const item of items) {
          const newTask = tx
            .insert(tasks)
            .values({
              title: item.title,
              description: item.description,
              status: targetStatus,
              work_status: 'not_started',
              priority: item.priority,
              estimated_duration: item.estimated_duration,
              actual_duration: 0,
              scheduled_date: scheduledDate,
              tags: item.tags,
              template_id: template.id,
              sort_order: nextOrder,
              created_at: now,
              updated_at: now,
            })
            .returning()
            .get();
          nextOrder += 1;

          if (item.subtasks_json) {
            try {
              const subList = JSON.parse(item.subtasks_json) as unknown;
              if (Array.isArray(subList)) {
                subList.forEach((subTitle, idx) => {
                  if (typeof subTitle === 'string' && subTitle.trim()) {
                    tx.insert(subtasks)
                      .values({
                        task_id: newTask.id,
                        title: subTitle.trim(),
                        completed: false,
                        order_index: idx,
                        created_at: now,
                      })
                      .run();
                  }
                });
              }
            } catch {
              // Ignore malformed subtask JSON in template.
            }
          }

          inserted.push(newTask);
        }

        tx.update(taskTemplates)
          .set({ last_applied_date: scheduledDate, updated_at: now })
          .where(eq(taskTemplates.id, template.id))
          .run();

        return inserted;
      });

      return { created: createdTasks, alreadyApplied: false };
    },
  };
}

export function deleteUnusedUnused(ids: string[], db: AppDatabase): void {
  if (ids.length === 0) return;
  db.delete(templateTasks).where(inArray(templateTasks.id, ids)).run();
}
