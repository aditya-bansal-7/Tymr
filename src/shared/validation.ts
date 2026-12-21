import { z } from 'zod';
import {
  MAX_FOCUS_DURATION_MS,
  MIN_FOCUS_DURATION_MS,
  POMODORO_TYPES,
  TASK_PRIORITIES,
  TASK_STATUSES,
} from './constants';

/**
 * Zod schemas used by the main process to validate every IPC payload before it
 * reaches the database. The renderer never talks to SQLite directly.
 */

export const emptyPayloadSchema = z
  .union([z.undefined(), z.null()])
  .transform(() => undefined);

export const idSchema = z.string().trim().min(1).max(200);

const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD')
  .nullable();

const timeOfDaySchema = z
  .string()
  .regex(/^\d{2}:\d{2}$/, 'Expected HH:MM')
  .nullable();

export const taskStatusSchema = z.enum(TASK_STATUSES);
export const taskPrioritySchema = z.enum(TASK_PRIORITIES);
export const pomodoroTypeSchema = z.enum(POMODORO_TYPES);

const taskFields = {
  title: z.string().trim().min(1, 'Title is required').max(500),
  description: z.string().max(10_000).nullable(),
  status: taskStatusSchema,
  priority: taskPrioritySchema,
  listId: idSchema.nullable(),
  projectId: idSchema.nullable(),
  estimatedDuration: z.number().int().min(0).max(60 * 24 * 30).nullable(),
  scheduledDate: isoDateSchema,
  scheduledStartTime: timeOfDaySchema,
  dueDate: isoDateSchema,
  recurrence: z.enum(['none', 'daily', 'weekly', 'monthly']).nullable(),
};

export const createTaskSchema = z.object({
  title: taskFields.title,
  description: taskFields.description.optional(),
  status: taskFields.status.optional(),
  priority: taskFields.priority.optional(),
  listId: taskFields.listId.optional(),
  projectId: taskFields.projectId.optional(),
  estimatedDuration: taskFields.estimatedDuration.optional(),
  scheduledDate: taskFields.scheduledDate.optional(),
  scheduledStartTime: taskFields.scheduledStartTime.optional(),
  dueDate: taskFields.dueDate.optional(),
  recurrence: taskFields.recurrence.optional(),
});

export const updateTaskSchema = z.object({
  id: idSchema,
  updates: z.object({
    title: taskFields.title.optional(),
    description: taskFields.description.optional(),
    status: taskFields.status.optional(),
    priority: taskFields.priority.optional(),
    listId: taskFields.listId.optional(),
    projectId: taskFields.projectId.optional(),
    estimatedDuration: taskFields.estimatedDuration.optional(),
    scheduledDate: taskFields.scheduledDate.optional(),
    scheduledStartTime: taskFields.scheduledStartTime.optional(),
    dueDate: taskFields.dueDate.optional(),
    recurrence: taskFields.recurrence.optional(),
  }),
});

export const taskIdSchema = z.object({ id: idSchema });

export const toggleTaskSchema = z.object({
  id: idSchema,
  completed: z.boolean(),
});

export const reorderTasksSchema = z.object({
  status: taskStatusSchema,
  orderedIds: z.array(idSchema).min(1).max(2000),
});

export const createProjectSchema = z.object({
  name: z.string().trim().min(1, 'Project name is required').max(200),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Expected a hex colour')
    .optional(),
  icon: z.string().max(100).optional(),
});

const focusDurationSchema = z
  .number()
  .int()
  .min(MIN_FOCUS_DURATION_MS)
  .max(MAX_FOCUS_DURATION_MS);

const focusContextSchema = z.object({
  type: z.enum(['status', 'project']),
  id: idSchema,
});

export const startFocusSchema = z.object({
  taskId: idSchema,
  targetDurationMs: focusDurationSchema,
  context: focusContextSchema.nullable().optional(),
});

export const startFocusListSchema = z.object({
  contextType: z.enum(['status', 'project']),
  contextId: idSchema,
  targetDurationMs: focusDurationSchema.optional(),
});

export const focusWindowShowSchema = z.object({
  expanded: z.boolean(),
});

export const focusWindowSetExpandedSchema = z.object({
  expanded: z.boolean(),
});

export const focusWindowSetAlwaysOnTopSchema = z.object({
  alwaysOnTop: z.boolean(),
});

export const showMainWindowSchema = z.object({
  taskId: idSchema.nullable(),
  edit: z.boolean().optional(),
});

export const subtaskListSchema = z.object({ taskId: idSchema });

export const createSubtaskSchema = z.object({
  taskId: idSchema,
  title: z.string().trim().min(1, 'Subtask title is required').max(500),
});

export const toggleSubtaskSchema = z.object({
  id: idSchema,
  completed: z.boolean(),
});

export const deleteSubtaskSchema = z.object({ id: idSchema });

export const noteListSchema = z.object({ taskId: idSchema });

export const createNoteSchema = z.object({
  taskId: idSchema,
  content: z.string().trim().min(1, 'Note cannot be empty').max(20_000),
});

export const updateNoteSchema = z.object({
  id: idSchema,
  content: z.string().trim().min(1, 'Note cannot be empty').max(20_000),
});

export const deleteNoteSchema = z.object({ id: idSchema });

export const startPomodoroSchema = z.object({
  sessionType: pomodoroTypeSchema,
  taskId: idSchema.nullable().optional(),
});

export type CreateTaskPayload = z.infer<typeof createTaskSchema>;
export type UpdateTaskPayload = z.infer<typeof updateTaskSchema>;
export type ToggleTaskPayload = z.infer<typeof toggleTaskSchema>;
export type ReorderTasksPayload = z.infer<typeof reorderTasksSchema>;
export type CreateProjectPayload = z.infer<typeof createProjectSchema>;
export type StartFocusPayload = z.infer<typeof startFocusSchema>;
export type StartPomodoroPayload = z.infer<typeof startPomodoroSchema>;

/** Human-readable validation error used in IPC failure envelopes. */
export function formatZodError(error: z.ZodError): string {
  return error.issues
    .map((issue) => {
      const path = issue.path.length > 0 ? `${issue.path.join('.')}: ` : '';
      return `${path}${issue.message}`;
    })
    .join('; ');
}
