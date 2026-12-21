import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import {
  pomodoroSessions,
  type PomodoroSession,
} from '../../shared/schemas/task-schema';
import type { PomodoroType } from '../../shared/constants';
import type { AppDatabase } from './client';

export type PomodoroSessionStatus = PomodoroSession['status'];

export interface PomodoroSessionPatch {
  status?: PomodoroSessionStatus;
  end_time?: string | null;
  paused_at?: string | null;
  elapsed_time?: number;
  paused_duration?: number;
  completed_sessions?: number;
  session_number?: number;
  auto_started?: boolean;
  updated_at?: string;
}

export interface PomodoroRepository {
  getOpen(): PomodoroSession | null;
  getOpenAll(): PomodoroSession[];
  get(id: string): PomodoroSession | null;
  create(input: {
    taskId: string | null;
    sessionType: PomodoroType;
    targetDuration: number;
    startTime: number;
    plannedEndTime: number;
    sessionNumber: number;
    completedSessions: number;
    autoStarted?: boolean;
  }): PomodoroSession;
  update(id: string, patch: PomodoroSessionPatch): PomodoroSession;
  getLatest(): PomodoroSession | null;
  /** Number of work sessions that ran their full target duration. */
  countCompletedWorkSessions(): number;
}

export function createPomodoroRepository(
  db: AppDatabase,
): PomodoroRepository {
  return {
    getOpen(): PomodoroSession | null {
      return (
        db
          .select()
          .from(pomodoroSessions)
          .where(inArray(pomodoroSessions.status, ['active', 'paused']))
          .orderBy(desc(pomodoroSessions.created_at))
          .limit(1)
          .get() ?? null
      );
    },

    getOpenAll(): PomodoroSession[] {
      return db
        .select()
        .from(pomodoroSessions)
        .where(inArray(pomodoroSessions.status, ['active', 'paused']))
        .orderBy(desc(pomodoroSessions.created_at))
        .all();
    },

    get(id: string): PomodoroSession | null {
      return db
        .select()
        .from(pomodoroSessions)
        .where(eq(pomodoroSessions.id, id))
        .get() ?? null;
    },

    create(input): PomodoroSession {
      return db
        .insert(pomodoroSessions)
        .values({
          task_id: input.taskId,
          session_type: input.sessionType,
          start_time: String(input.startTime),
          end_time: String(input.plannedEndTime),
          target_duration: input.targetDuration,
          elapsed_time: 0,
          paused_duration: 0,
          paused_at: null,
          session_number: input.sessionNumber,
          completed_sessions: input.completedSessions,
          auto_started: input.autoStarted ?? false,
          status: 'active',
        })
        .returning()
        .get();
    },

    update(id: string, patch: PomodoroSessionPatch): PomodoroSession {
      return db
        .update(pomodoroSessions)
        .set({ ...patch, updated_at: new Date().toISOString() })
        .where(eq(pomodoroSessions.id, id))
        .returning()
        .get();
    },

    getLatest(): PomodoroSession | null {
      return (
        db
          .select()
          .from(pomodoroSessions)
          .orderBy(desc(pomodoroSessions.created_at))
          .limit(1)
          .get() ?? null
      );
    },

    countCompletedWorkSessions(): number {
      const row = db
        .select({ count: sql<number>`count(*)` })
        .from(pomodoroSessions)
        .where(
          and(
            eq(pomodoroSessions.session_type, 'work'),
            eq(pomodoroSessions.status, 'completed'),
            // Only sessions that reached (almost) their full target count.
            sql`${pomodoroSessions.elapsed_time} >= ${pomodoroSessions.target_duration} - 1000`,
          ),
        )
        .get();
      return row?.count ?? 0;
    },
  };
}
