import { and, asc, eq, max, sql } from 'drizzle-orm';
import {
  breakSessions,
  estimateChanges,
  focusSessions,
  lists,
  pomodoroSessions,
  projects,
  reminders,
  subtasks,
  taskNotes,
  taskTags,
  tasks,
  type EstimateChange,
  type NewTask,
  type Task,
} from '../../shared/schemas/task-schema';
import type {
  CreateTaskInput,
  UpdateTaskInput,
} from '../../shared/ipc';
import {
  TASK_STATUSES,
  type TaskStatus,
  type TaskWorkStatus,
} from '../../shared/constants';
import type { AppDatabase } from './client';
import { AppError } from '../errors';

export interface TaskRepository {
  list(): Task[];
  listByStatus(status: TaskStatus): Task[];
  /** Open tasks in a status list, ordered the same way the UI shows them. */
  listOpenByStatus(status: TaskStatus): Task[];
  /** Open tasks assigned to a project, ordered by status then sort order. */
  listOpenByProject(projectId: string): Task[];
  get(id: string): Task | null;
  create(input: CreateTaskInput): Task;
  update(id: string, updates: UpdateTaskInput): Task;
  remove(id: string): void;
  toggle(id: string, completed: boolean): Task;
  reorder(status: TaskStatus, orderedIds: string[]): Task[];
  addActualMinutes(id: string, minutes: number): Task | null;
  extendEstimate(id: string, addedMinutes: number, sessionId?: string | null): Task;
  listEstimateChanges(taskId: string): EstimateChange[];
  setWorkStatus(id: string, workStatus: TaskWorkStatus, touchLastWorked?: boolean): Task | null;
}

const nowIso = (): string => new Date().toISOString();

export function createTaskRepository(db: AppDatabase): TaskRepository {
  const nextSortOrder = (status: TaskStatus): number => {
    const row = db
      .select({ maxOrder: max(tasks.sort_order) })
      .from(tasks)
      .where(eq(tasks.status, status))
      .get();
    return (row?.maxOrder ?? 0) + 1;
  };

  const requireTask = (id: string): Task => {
    const task = db.select().from(tasks).where(eq(tasks.id, id)).get();
    if (!task) {
      throw new AppError('TASK_NOT_FOUND', `Task ${id} was not found`);
    }
    return task;
  };

  const assertProjectExists = (projectId: string): void => {
    const project = db
      .select({ id: projects.id })
      .from(projects)
      .where(eq(projects.id, projectId))
      .get();
    if (!project) {
      throw new AppError('PROJECT_NOT_FOUND', `Project ${projectId} was not found`);
    }
  };

  const assertListExists = (listId: string): void => {
    const list = db
      .select({ id: lists.id })
      .from(lists)
      .where(eq(lists.id, listId))
      .get();
    if (!list) {
      throw new AppError('LIST_NOT_FOUND', `List ${listId} was not found`);
    }
  };

  const listByStatus = (status: TaskStatus): Task[] =>
    db
      .select()
      .from(tasks)
      .where(eq(tasks.status, status))
      .orderBy(asc(tasks.sort_order), asc(tasks.created_at))
      .all();

  const statusRank = (status: TaskStatus): number =>
    TASK_STATUSES.indexOf(status);

  return {
    list(): Task[] {
      return db
        .select()
        .from(tasks)
        .orderBy(asc(tasks.status), asc(tasks.sort_order), asc(tasks.created_at))
        .all();
    },

    listByStatus,

    listOpenByStatus(status: TaskStatus): Task[] {
      if (status === 'done') return [];
      return listByStatus(status);
    },

    listOpenByProject(projectId: string): Task[] {
      return db
        .select()
        .from(tasks)
        .where(eq(tasks.project_id, projectId))
        .all()
        .filter((task) => task.status !== 'done')
        .sort(
          (a, b) =>
            statusRank(a.status) - statusRank(b.status) ||
            (a.sort_order ?? 0) - (b.sort_order ?? 0) ||
            a.created_at.localeCompare(b.created_at),
        );
    },

    get(id: string): Task | null {
      return db.select().from(tasks).where(eq(tasks.id, id)).get() ?? null;
    },

    create(input: CreateTaskInput): Task {
      const now = nowIso();
      const status: TaskStatus = input.status ?? 'inbox';
      const projectId = input.projectId ?? null;
      const listId = input.listId ?? null;
      if (projectId) assertProjectExists(projectId);
      if (listId) assertListExists(listId);

      const values: NewTask = {
        title: input.title,
        description: input.description ?? null,
        status,
        work_status:
          input.workStatus ?? (status === 'done' ? 'completed' : 'not_started'),
        priority: input.priority ?? 'medium',
        project_id: projectId,
        list_id: listId,
        estimated_duration: input.estimatedDuration ?? null,
        original_estimated_duration: input.estimatedDuration ?? null,
        actual_duration: 0,
        scheduled_date: input.scheduledDate ?? null,
        scheduled_start_time: input.scheduledStartTime ?? null,
        due_date: input.dueDate ?? null,
        recurrence: input.recurrence ?? null,
        tags: input.tags ? JSON.stringify(input.tags) : null,
        template_id: input.templateId ?? null,
        sort_order: nextSortOrder(status),
        created_at: now,
        updated_at: now,
        completed_at: status === 'done' ? now : null,
        previous_status: status === 'done' ? 'backlog' : null,
      };

      return db.insert(tasks).values(values).returning().get();
    },

    update(id: string, updates: UpdateTaskInput): Task {
      const current = requireTask(id);
      const now = nowIso();
      const patch: Partial<NewTask> = { updated_at: now };

      if (updates.title !== undefined) patch.title = updates.title;
      if (updates.description !== undefined) {
        patch.description = updates.description;
      }
      if (updates.priority !== undefined) patch.priority = updates.priority;
      if (updates.projectId !== undefined) {
        if (updates.projectId) assertProjectExists(updates.projectId);
        patch.project_id = updates.projectId;
      }
      if (updates.listId !== undefined) {
        if (updates.listId) assertListExists(updates.listId);
        patch.list_id = updates.listId;
      }
      if (updates.estimatedDuration !== undefined) {
        patch.estimated_duration = updates.estimatedDuration;
      }
      if (updates.scheduledDate !== undefined) {
        patch.scheduled_date = updates.scheduledDate;
      }
      if (updates.scheduledStartTime !== undefined) {
        patch.scheduled_start_time = updates.scheduledStartTime;
      }
      if (updates.dueDate !== undefined) patch.due_date = updates.dueDate;
      if (updates.recurrence !== undefined) patch.recurrence = updates.recurrence;
      if (updates.workStatus !== undefined) patch.work_status = updates.workStatus;
      if (updates.tags !== undefined) {
        patch.tags = updates.tags ? JSON.stringify(updates.tags) : null;
      }

      if (updates.status !== undefined && updates.status !== current.status) {
        patch.status = updates.status;
        if (updates.status === 'done') {
          patch.completed_at = current.completed_at ?? now;
          patch.previous_status =
            current.status === 'done' ? current.previous_status : current.status;
          if (updates.workStatus === undefined) patch.work_status = 'completed';
        } else {
          patch.completed_at = null;
          patch.previous_status = null;
          patch.sort_order = nextSortOrder(updates.status);
          if (current.status === 'done' && updates.workStatus === undefined) {
            patch.work_status = 'not_started';
          }
        }
      }

      return db
        .update(tasks)
        .set(patch)
        .where(eq(tasks.id, id))
        .returning()
        .get();
    },

    remove(id: string): void {
      db.transaction((tx) => {
        const existing = tx
          .select({ id: tasks.id })
          .from(tasks)
          .where(eq(tasks.id, id))
          .get();
        if (!existing) {
          throw new AppError('TASK_NOT_FOUND', `Task ${id} was not found`);
        }
        // Delete dependent rows explicitly so existing databases that were
        // created before foreign keys were added stay consistent too.
        tx.delete(taskNotes).where(eq(taskNotes.task_id, id)).run();
        tx.delete(reminders).where(eq(reminders.task_id, id)).run();
        tx.delete(subtasks).where(eq(subtasks.task_id, id)).run();
        tx.delete(taskTags).where(eq(taskTags.task_id, id)).run();
        tx.delete(estimateChanges).where(eq(estimateChanges.task_id, id)).run();
        tx.update(breakSessions)
          .set({ previous_task_id: null })
          .where(eq(breakSessions.previous_task_id, id))
          .run();
        tx.delete(focusSessions).where(eq(focusSessions.task_id, id)).run();
        tx.delete(pomodoroSessions).where(eq(pomodoroSessions.task_id, id)).run();
        tx.delete(tasks).where(eq(tasks.id, id)).run();
      });
    },

    toggle(id: string, completed: boolean): Task {
      const current = requireTask(id);
      const now = nowIso();

      if (completed) {
        if (current.status === 'done') return current;
        return db
          .update(tasks)
          .set({
            status: 'done',
            work_status: 'completed',
            previous_status: current.status,
            completed_at: now,
            updated_at: now,
          })
          .where(eq(tasks.id, id))
          .returning()
          .get();
      }

      if (current.status !== 'done') return current;
      const restored: TaskStatus =
        current.previous_status && current.previous_status !== 'done'
          ? current.previous_status
          : 'backlog';
      return db
        .update(tasks)
        .set({
          status: restored,
          work_status: current.actual_duration > 0 ? 'paused' : 'not_started',
          previous_status: null,
          completed_at: null,
          sort_order: nextSortOrder(restored),
          updated_at: now,
        })
        .where(eq(tasks.id, id))
        .returning()
        .get();
    },

    reorder(status: TaskStatus, orderedIds: string[]): Task[] {
      const now = nowIso();
      db.transaction((tx) => {
        orderedIds.forEach((id, index) => {
          tx.update(tasks)
            .set({ sort_order: index, updated_at: now })
            .where(and(eq(tasks.id, id), eq(tasks.status, status)))
            .run();
        });
      });
      return listByStatus(status);
    },

    addActualMinutes(id: string, minutes: number): Task | null {
      const now = nowIso();
      if (minutes <= 0) return this.get(id);
      return (
        db
          .update(tasks)
          .set({
            actual_duration: sql`COALESCE(${tasks.actual_duration}, 0) + ${minutes}`,
            last_worked_at: now,
            updated_at: now,
          })
          .where(eq(tasks.id, id))
          .returning()
          .get() ?? null
      );
    },

    extendEstimate(
      id: string,
      addedMinutes: number,
      sessionId: string | null = null,
    ): Task {
      return db.transaction((tx) => {
        const current = tx.select().from(tasks).where(eq(tasks.id, id)).get();
        if (!current) {
          throw new AppError('TASK_NOT_FOUND', `Task ${id} was not found`);
        }
        const now = nowIso();
        const previous = current.estimated_duration ?? null;
        const base = previous ?? current.actual_duration ?? 0;
        const nextEstimate = Math.max(1, base + addedMinutes);
        const original =
          current.original_estimated_duration ?? current.estimated_duration ?? null;

        tx.insert(estimateChanges)
          .values({
            task_id: id,
            session_id: sessionId,
            previous_estimate: previous,
            added_minutes: addedMinutes,
            new_estimate: nextEstimate,
            created_at: now,
          })
          .run();

        return tx
          .update(tasks)
          .set({
            estimated_duration: nextEstimate,
            original_estimated_duration: original,
            updated_at: now,
          })
          .where(eq(tasks.id, id))
          .returning()
          .get();
      });
    },

    listEstimateChanges(taskId: string): EstimateChange[] {
      return db
        .select()
        .from(estimateChanges)
        .where(eq(estimateChanges.task_id, taskId))
        .orderBy(asc(estimateChanges.created_at))
        .all();
    },

    setWorkStatus(
      id: string,
      workStatus: TaskWorkStatus,
      touchLastWorked = false,
    ): Task | null {
      const existing = this.get(id);
      if (!existing) return null;
      const now = nowIso();
      const patch: Partial<NewTask> = {
        work_status: workStatus,
        updated_at: now,
      };
      if (touchLastWorked) patch.last_worked_at = now;
      return (
        db
          .update(tasks)
          .set(patch)
          .where(eq(tasks.id, id))
          .returning()
          .get() ?? null
      );
    },
  };
}
