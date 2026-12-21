import { asc, eq, max } from 'drizzle-orm';
import {
  subtasks,
  tasks,
  type Subtask,
} from '../../shared/schemas/task-schema';
import type { AppDatabase } from './client';
import { AppError } from '../errors';

export interface SubtaskRepository {
  list(taskId: string): Subtask[];
  get(id: string): Subtask | null;
  create(taskId: string, title: string): Subtask;
  toggle(id: string, completed: boolean): Subtask;
  remove(id: string): void;
}

export function createSubtaskRepository(db: AppDatabase): SubtaskRepository {
  const requireSubtask = (id: string): Subtask => {
    const row = db.select().from(subtasks).where(eq(subtasks.id, id)).get();
    if (!row) {
      throw new AppError('SUBTASK_NOT_FOUND', `Subtask ${id} was not found`);
    }
    return row;
  };

  return {
    list(taskId: string): Subtask[] {
      return db
        .select()
        .from(subtasks)
        .where(eq(subtasks.task_id, taskId))
        .orderBy(asc(subtasks.order_index), asc(subtasks.created_at))
        .all();
    },

    get(id: string): Subtask | null {
      return db.select().from(subtasks).where(eq(subtasks.id, id)).get() ?? null;
    },

    create(taskId: string, title: string): Subtask {
      const task = db
        .select({ id: tasks.id })
        .from(tasks)
        .where(eq(tasks.id, taskId))
        .get();
      if (!task) {
        throw new AppError('TASK_NOT_FOUND', `Task ${taskId} was not found`);
      }
      const row = db
        .select({ maxOrder: max(subtasks.order_index) })
        .from(subtasks)
        .where(eq(subtasks.task_id, taskId))
        .get();
      return db
        .insert(subtasks)
        .values({
          task_id: taskId,
          title,
          completed: false,
          order_index: (row?.maxOrder ?? -1) + 1,
        })
        .returning()
        .get();
    },

    toggle(id: string, completed: boolean): Subtask {
      requireSubtask(id);
      return db
        .update(subtasks)
        .set({ completed })
        .where(eq(subtasks.id, id))
        .returning()
        .get();
    },

    remove(id: string): void {
      requireSubtask(id);
      db.delete(subtasks).where(eq(subtasks.id, id)).run();
    },
  };
}
