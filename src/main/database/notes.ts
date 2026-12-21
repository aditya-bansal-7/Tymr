import { asc, eq } from 'drizzle-orm';
import {
  taskNotes,
  tasks,
  type TaskNote,
} from '../../shared/schemas/task-schema';
import type { AppDatabase } from './client';
import { AppError } from '../errors';

export interface NoteRepository {
  list(taskId: string): TaskNote[];
  create(taskId: string, content: string): TaskNote;
  update(id: string, content: string): TaskNote;
  remove(id: string): TaskNote;
}

export function createNoteRepository(db: AppDatabase): NoteRepository {
  const requireNote = (id: string): TaskNote => {
    const row = db.select().from(taskNotes).where(eq(taskNotes.id, id)).get();
    if (!row) {
      throw new AppError('NOTE_NOT_FOUND', `Note ${id} was not found`);
    }
    return row;
  };

  return {
    list(taskId: string): TaskNote[] {
      return db
        .select()
        .from(taskNotes)
        .where(eq(taskNotes.task_id, taskId))
        .orderBy(asc(taskNotes.created_at))
        .all();
    },

    create(taskId: string, content: string): TaskNote {
      const task = db
        .select({ id: tasks.id })
        .from(tasks)
        .where(eq(tasks.id, taskId))
        .get();
      if (!task) {
        throw new AppError('TASK_NOT_FOUND', `Task ${taskId} was not found`);
      }
      const now = new Date().toISOString();
      return db
        .insert(taskNotes)
        .values({
          task_id: taskId,
          content,
          created_at: now,
          updated_at: now,
        })
        .returning()
        .get();
    },

    update(id: string, content: string): TaskNote {
      requireNote(id);
      return db
        .update(taskNotes)
        .set({ content, updated_at: new Date().toISOString() })
        .where(eq(taskNotes.id, id))
        .returning()
        .get();
    },

    remove(id: string): TaskNote {
      const existing = requireNote(id);
      db.delete(taskNotes).where(eq(taskNotes.id, id)).run();
      return existing;
    },
  };
}
