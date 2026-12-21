import { desc, eq, inArray } from 'drizzle-orm';
import {
  breakSessions,
  type BreakSession,
} from '../../shared/schemas/task-schema';
import type { AppDatabase } from './client';

export type BreakSessionStatus = BreakSession['status'];

export interface BreakSessionPatch {
  status?: BreakSessionStatus;
  end_time?: string | null;
  paused_at?: string | null;
  target_duration?: number;
  elapsed_time?: number;
  paused_duration?: number;
  updated_at?: string;
}

export interface BreakRepository {
  getOpen(): BreakSession | null;
  getOpenAll(): BreakSession[];
  get(id: string): BreakSession | null;
  list(): BreakSession[];
  create(input: {
    previousTaskId: string | null;
    label: string;
    targetDuration: number;
    startTime: number;
    plannedEndTime: number;
  }): BreakSession;
  update(id: string, patch: BreakSessionPatch): BreakSession;
}

export function createBreakRepository(db: AppDatabase): BreakRepository {
  return {
    getOpen(): BreakSession | null {
      return (
        db
          .select()
          .from(breakSessions)
          .where(inArray(breakSessions.status, ['active', 'paused']))
          .orderBy(desc(breakSessions.created_at))
          .limit(1)
          .get() ?? null
      );
    },

    getOpenAll(): BreakSession[] {
      return db
        .select()
        .from(breakSessions)
        .where(inArray(breakSessions.status, ['active', 'paused']))
        .orderBy(desc(breakSessions.created_at))
        .all();
    },

    get(id: string): BreakSession | null {
      return (
        db
          .select()
          .from(breakSessions)
          .where(eq(breakSessions.id, id))
          .get() ?? null
      );
    },

    list(): BreakSession[] {
      return db
        .select()
        .from(breakSessions)
        .orderBy(desc(breakSessions.created_at))
        .all();
    },

    create(input): BreakSession {
      return db
        .insert(breakSessions)
        .values({
          previous_task_id: input.previousTaskId,
          label: input.label,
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

    update(id: string, patch: BreakSessionPatch): BreakSession {
      return db
        .update(breakSessions)
        .set({ ...patch, updated_at: new Date().toISOString() })
        .where(eq(breakSessions.id, id))
        .returning()
        .get();
    },
  };
}
