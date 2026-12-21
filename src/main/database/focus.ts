import { and, desc, eq, inArray } from 'drizzle-orm';
import {
  focusSessions,
  type FocusSession,
} from '../../shared/schemas/task-schema';
import type { AppDatabase } from './client';

export type FocusSessionStatus = FocusSession['status'];

export interface FocusSessionPatch {
  status?: FocusSessionStatus;
  mode?: FocusSession['mode'];
  end_time?: string | null;
  paused_at?: string | null;
  expired_at?: string | null;
  target_duration?: number;
  elapsed_time?: number;
  paused_duration?: number;
  updated_at?: string;
}

export interface FocusRepository {
  getOpen(): FocusSession | null;
  getOpenAll(): FocusSession[];
  list(taskId?: string): FocusSession[];
  get(id: string): FocusSession | null;
  getLatest(): FocusSession | null;
  create(input: {
    taskId: string;
    targetDuration: number;
    startTime: number;
    plannedEndTime: number;
    contextType?: 'status' | 'project' | null;
    contextId?: string | null;
  }): FocusSession;
  update(id: string, patch: FocusSessionPatch): FocusSession;
}

export function createFocusRepository(db: AppDatabase): FocusRepository {
  return {
    getOpen(): FocusSession | null {
      return (
        db
          .select()
          .from(focusSessions)
          .where(inArray(focusSessions.status, ['active', 'paused', 'expired']))
          .orderBy(desc(focusSessions.created_at))
          .limit(1)
          .get() ?? null
      );
    },

    getOpenAll(): FocusSession[] {
      return db
        .select()
        .from(focusSessions)
        .where(inArray(focusSessions.status, ['active', 'paused', 'expired']))
        .orderBy(desc(focusSessions.created_at))
        .all();
    },

    list(taskId?: string): FocusSession[] {
      if (taskId) {
        return db
          .select()
          .from(focusSessions)
          .where(eq(focusSessions.task_id, taskId))
          .orderBy(desc(focusSessions.created_at))
          .all();
      }
      return db
        .select()
        .from(focusSessions)
        .orderBy(desc(focusSessions.created_at))
        .all();
    },

    get(id: string): FocusSession | null {
      return db
        .select()
        .from(focusSessions)
        .where(eq(focusSessions.id, id))
        .get() ?? null;
    },

    getLatest(): FocusSession | null {
      return (
        db
          .select()
          .from(focusSessions)
          .orderBy(desc(focusSessions.created_at))
          .limit(1)
          .get() ?? null
      );
    },

    create(input): FocusSession {
      return db
        .insert(focusSessions)
        .values({
          task_id: input.taskId,
          context_type: input.contextType ?? null,
          context_id: input.contextType ? (input.contextId ?? null) : null,
          start_time: String(input.startTime),
          end_time: String(input.plannedEndTime),
          target_duration: input.targetDuration,
          elapsed_time: 0,
          paused_duration: 0,
          paused_at: null,
          status: 'active',
        })
        .returning()
        .get();
    },

    update(id: string, patch: FocusSessionPatch): FocusSession {
      return db
        .update(focusSessions)
        .set({ ...patch, updated_at: new Date().toISOString() })
        .where(eq(focusSessions.id, id))
        .returning()
        .get();
    },
  };
}

export const isOpenFocusStatus = (status: FocusSessionStatus): boolean =>
  status === 'active' || status === 'paused' || status === 'expired';

export const focusSessionId = (session: FocusSession): string => session.id;

/** Used by delete flows to clean up sessions when foreign keys are absent. */
export const deleteFocusSessionsForTask = (
  db: AppDatabase,
  taskId: string,
): void => {
  db.delete(focusSessions)
    .where(and(eq(focusSessions.task_id, taskId)))
    .run();
};
