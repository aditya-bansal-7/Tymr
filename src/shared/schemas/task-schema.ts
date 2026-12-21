import {
  sqliteTable,
  text,
  integer,
  index,
  primaryKey,
} from 'drizzle-orm/sqlite-core';
import type { InferInsertModel, InferSelectModel } from 'drizzle-orm';
import type {
  PomodoroType,
  TaskPriority,
  TaskStatus,
  TaskWorkStatus,
} from '../constants';

/**
 * Drizzle schema is the single source of truth for the SQLite database.
 *
 * The runtime bootstrap (src/main/database/migrate.ts) reads this schema
 * through `getTableConfig` and creates / upgrades tables from it, so there is
 * exactly one definition of the database structure.
 *
 * ID and timestamp columns use `$defaultFn` (evaluated in JS on insert) rather
 * than SQL `DEFAULT` expressions. That avoids the malformed SQL default
 * expressions that SQLite rejects (e.g. `DEFAULT new Date().toISOString()`),
 * keeps generated ids unique, and works identically in tests.
 */

const newId = (): string => globalThis.crypto.randomUUID();
const nowIso = (): string => new Date().toISOString();

// Users table - application user settings
export const users = sqliteTable('users', {
  id: text('id').primaryKey().$defaultFn(newId),
  name: text('name'),
  email: text('email'),
  created_at: text('created_at').notNull().$defaultFn(nowIso),
  updated_at: text('updated_at').notNull().$defaultFn(nowIso),
});

// Projects table - project organization
export const projects = sqliteTable('projects', {
  id: text('id').primaryKey().$defaultFn(newId),
  name: text('name').notNull(),
  color: text('color').notNull().default('#3b82f6'),
  icon: text('icon').notNull().default('folder'),
  created_at: text('created_at').notNull().$defaultFn(nowIso),
  updated_at: text('updated_at').notNull().$defaultFn(nowIso),
});

// Lists - task lists (Inbox, Backlog, Today, etc.)
export const lists = sqliteTable('lists', {
  id: text('id').primaryKey().$defaultFn(newId),
  name: text('name').notNull(),
  project_id: text('project_id').references(() => projects.id, {
    onDelete: 'set null',
  }),
  order_index: integer('order_index').notNull().default(0),
  created_at: text('created_at').notNull().$defaultFn(nowIso),
  updated_at: text('updated_at').notNull().$defaultFn(nowIso),
});

// Tags table
export const tags = sqliteTable('tags', {
  id: text('id').primaryKey().$defaultFn(newId),
  name: text('name').notNull(),
  color: text('color').notNull().default('#6366f1'),
  created_at: text('created_at').notNull().$defaultFn(nowIso),
});

// Task tags - many-to-many junction
export const taskTags = sqliteTable(
  'task_tags',
  {
    task_id: text('task_id')
      .notNull()
      .references(() => tasks.id, { onDelete: 'cascade' }),
    tag_id: text('tag_id')
      .notNull()
      .references(() => tags.id, { onDelete: 'cascade' }),
    created_at: text('created_at').notNull().$defaultFn(nowIso),
  },
  (t) => [primaryKey({ columns: [t.task_id, t.tag_id] })],
);

// Tasks table - main task table
export const tasks = sqliteTable(
  'tasks',
  {
    id: text('id').primaryKey().$defaultFn(newId),
    title: text('title').notNull(),
    description: text('description'),
    // Lifecycle status. This is NOT a list id.
    status: text('status').$type<TaskStatus>().notNull().default('inbox'),
    priority: text('priority')
      .$type<TaskPriority>()
      .notNull()
      .default('medium'),
    project_id: text('project_id').references(() => projects.id, {
      onDelete: 'set null',
    }),
    list_id: text('list_id').references(() => lists.id, {
      onDelete: 'set null',
    }),
    estimated_duration: integer('estimated_duration'), // in minutes
    original_estimated_duration: integer('original_estimated_duration'), // initial estimate before extensions
    actual_duration: integer('actual_duration').notNull().default(0), // in minutes
    scheduled_date: text('scheduled_date'), // YYYY-MM-DD
    scheduled_start_time: text('scheduled_start_time'), // HH:MM
    due_date: text('due_date'), // YYYY-MM-DD
    created_at: text('created_at').notNull().$defaultFn(nowIso),
    updated_at: text('updated_at').notNull().$defaultFn(nowIso).$onUpdateFn(nowIso),
    completed_at: text('completed_at'),
    /** Status the task had before it was completed, used when reopening. */
    previous_status: text('previous_status').$type<TaskStatus>(),
    sort_order: integer('sort_order').notNull().default(0),
    recurrence: text('recurrence'), // daily, weekly, monthly, none
    work_status: text('work_status')
      .$type<TaskWorkStatus>()
      .notNull()
      .default('not_started'),
    tags: text('tags'), // JSON array of tag strings
    template_id: text('template_id'), // provenance id if created from a saved list
    last_worked_at: text('last_worked_at'), // ISO timestamp of latest focus session
  },
  (t) => [
    index('tasks_status_sort_idx').on(t.status, t.sort_order),
    index('tasks_list_idx').on(t.list_id),
    index('tasks_project_idx').on(t.project_id),
  ],
);

// Subtasks table
export const subtasks = sqliteTable(
  'subtasks',
  {
    id: text('id').primaryKey().$defaultFn(newId),
    task_id: text('task_id')
      .notNull()
      .references(() => tasks.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    completed: integer('completed', { mode: 'boolean' })
      .notNull()
      .default(false),
    order_index: integer('order_index').notNull().default(0),
    created_at: text('created_at').notNull().$defaultFn(nowIso),
  },
  (t) => [index('subtasks_task_idx').on(t.task_id)],
);

// Focus sessions table
export const focusSessions = sqliteTable(
  'focus_sessions',
  {
    id: text('id').primaryKey().$defaultFn(newId),
    task_id: text('task_id')
      .notNull()
      .references(() => tasks.id, { onDelete: 'cascade' }),
    /**
     * Optional list context when the session was started from a task list or
     * project. `context_type` is 'status' or 'project' and `context_id` stores
     * the status name or project id. Existing rows keep NULL (task-only).
     */
    context_type: text('context_type').$type<'status' | 'project'>(),
    context_id: text('context_id'),
    /** Epoch milliseconds, stored as text. */
    start_time: text('start_time').notNull(),
    /** Epoch milliseconds, stored as text. */
    end_time: text('end_time'),
    /** Epoch milliseconds, stored as text. */
    paused_at: text('paused_at'),
    /** Epoch milliseconds when the timed estimate expired, or null. */
    expired_at: text('expired_at'),
    target_duration: integer('target_duration').notNull(), // milliseconds
    elapsed_time: integer('elapsed_time').notNull().default(0), // milliseconds
    paused_duration: integer('paused_duration').notNull().default(0), // milliseconds
    mode: text('mode')
      .$type<'timed' | 'overtime'>()
      .notNull()
      .default('timed'),
    status: text('status')
      .$type<'active' | 'paused' | 'expired' | 'completed' | 'skipped' | 'interrupted'>()
      .notNull()
      .default('active'),
    notes: text('notes'),
    created_at: text('created_at').notNull().$defaultFn(nowIso),
    updated_at: text('updated_at').notNull().$defaultFn(nowIso).$onUpdateFn(nowIso),
  },
  (t) => [
    index('focus_sessions_status_idx').on(t.status),
    index('focus_sessions_task_idx').on(t.task_id),
  ],
);

// Pomodoro sessions table
export const pomodoroSessions = sqliteTable(
  'pomodoro_sessions',
  {
    id: text('id').primaryKey().$defaultFn(newId),
    task_id: text('task_id').references(() => tasks.id, {
      onDelete: 'set null',
    }),
    session_type: text('session_type').$type<PomodoroType>().notNull(),
    /** Epoch milliseconds, stored as text. */
    start_time: text('start_time').notNull(),
    /** Epoch milliseconds, stored as text. */
    end_time: text('end_time'),
    /** Epoch milliseconds, stored as text. */
    paused_at: text('paused_at'),
    target_duration: integer('target_duration').notNull(), // milliseconds
    elapsed_time: integer('elapsed_time').notNull().default(0), // milliseconds
    paused_duration: integer('paused_duration').notNull().default(0), // milliseconds
    session_number: integer('session_number').notNull().default(1),
    completed_sessions: integer('completed_sessions').notNull().default(0),
    /** True when the session was started by an automatic phase transition. */
    auto_started: integer('auto_started', { mode: 'boolean' })
      .notNull()
      .default(false),
    status: text('status')
      .$type<'active' | 'paused' | 'completed' | 'skipped' | 'interrupted'>()
      .notNull()
      .default('active'),
    notes: text('notes'),
    created_at: text('created_at').notNull().$defaultFn(nowIso),
    updated_at: text('updated_at').notNull().$defaultFn(nowIso).$onUpdateFn(nowIso),
  },
  (t) => [
    index('pomodoro_sessions_status_idx').on(t.status),
    index('pomodoro_sessions_task_idx').on(t.task_id),
  ],
);

// Task notes table
export const taskNotes = sqliteTable(
  'task_notes',
  {
    id: text('id').primaryKey().$defaultFn(newId),
    task_id: text('task_id')
      .notNull()
      .references(() => tasks.id, { onDelete: 'cascade' }),
    content: text('content').notNull(),
    created_at: text('created_at').notNull().$defaultFn(nowIso),
    updated_at: text('updated_at').notNull().$defaultFn(nowIso).$onUpdateFn(nowIso),
  },
  (t) => [index('task_notes_task_idx').on(t.task_id)],
);

// Reminders table
export const reminders = sqliteTable(
  'reminders',
  {
    id: text('id').primaryKey().$defaultFn(newId),
    task_id: text('task_id')
      .notNull()
      .references(() => tasks.id, { onDelete: 'cascade' }),
    trigger_time: text('trigger_time').notNull(), // ISO datetime or HH:MM
    message: text('message').notNull(),
    sent: integer('sent', { mode: 'boolean' }).notNull().default(false),
    created_at: text('created_at').notNull().$defaultFn(nowIso),
  },
  (t) => [index('reminders_task_idx').on(t.task_id)],
);

// User settings table
export const userSettings = sqliteTable(
  'user_settings',
  {
    // The composite (user_id, key) primary key is the table's primary key;
    // `id` is a plain identifier column (SQLite allows only one PRIMARY KEY).
    id: text('id').notNull().$defaultFn(newId),
    user_id: text('user_id').notNull(),
    key: text('key').notNull(),
    value: text('value').notNull(),
    created_at: text('created_at').notNull().$defaultFn(nowIso),
    updated_at: text('updated_at').notNull().$defaultFn(nowIso).$onUpdateFn(nowIso),
  },
  (t) => [primaryKey({ columns: [t.user_id, t.key] })],
);

// Saved task list templates
export const taskTemplates = sqliteTable('task_templates', {
  id: text('id').primaryKey().$defaultFn(newId),
  name: text('name').notNull(),
  description: text('description'),
  color: text('color').notNull().default('#B8F36B'),
  sort_order: integer('sort_order').notNull().default(0),
  last_applied_date: text('last_applied_date'), // YYYY-MM-DD
  created_at: text('created_at').notNull().$defaultFn(nowIso),
  updated_at: text('updated_at').notNull().$defaultFn(nowIso).$onUpdateFn(nowIso),
});

// Template tasks belonging to a saved list template
export const templateTasks = sqliteTable(
  'template_tasks',
  {
    id: text('id').primaryKey().$defaultFn(newId),
    template_id: text('template_id')
      .notNull()
      .references(() => taskTemplates.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description'),
    estimated_duration: integer('estimated_duration'),
    priority: text('priority')
      .$type<TaskPriority>()
      .notNull()
      .default('medium'),
    tags: text('tags'), // JSON array of tag strings
    subtasks_json: text('subtasks_json'), // JSON array of subtask titles
    sort_order: integer('sort_order').notNull().default(0),
    created_at: text('created_at').notNull().$defaultFn(nowIso),
  },
  (t) => [index('template_tasks_template_idx').on(t.template_id, t.sort_order)],
);

// Estimate extension history
export const estimateChanges = sqliteTable(
  'estimate_changes',
  {
    id: text('id').primaryKey().$defaultFn(newId),
    task_id: text('task_id')
      .notNull()
      .references(() => tasks.id, { onDelete: 'cascade' }),
    session_id: text('session_id'),
    previous_estimate: integer('previous_estimate'),
    added_minutes: integer('added_minutes').notNull(),
    new_estimate: integer('new_estimate').notNull(),
    created_at: text('created_at').notNull().$defaultFn(nowIso),
  },
  (t) => [index('estimate_changes_task_idx').on(t.task_id)],
);

// Dedicated break sessions (never counted toward task actual duration)
export const breakSessions = sqliteTable(
  'break_sessions',
  {
    id: text('id').primaryKey().$defaultFn(newId),
    previous_task_id: text('previous_task_id').references(() => tasks.id, {
      onDelete: 'set null',
    }),
    label: text('label').notNull().default('Break'),
    /** Epoch milliseconds, stored as text. */
    start_time: text('start_time').notNull(),
    /** Epoch milliseconds, stored as text. */
    end_time: text('end_time'),
    /** Epoch milliseconds, stored as text. */
    paused_at: text('paused_at'),
    target_duration: integer('target_duration').notNull(), // milliseconds
    elapsed_time: integer('elapsed_time').notNull().default(0), // milliseconds
    paused_duration: integer('paused_duration').notNull().default(0), // milliseconds
    status: text('status')
      .$type<'active' | 'paused' | 'completed' | 'ended_early'>()
      .notNull()
      .default('active'),
    created_at: text('created_at').notNull().$defaultFn(nowIso),
    updated_at: text('updated_at').notNull().$defaultFn(nowIso).$onUpdateFn(nowIso),
  },
  (t) => [index('break_sessions_status_idx').on(t.status)],
);

/** Every table, in dependency order, used by the runtime bootstrap. */
export const ALL_TABLES = [
  users,
  projects,
  lists,
  tags,
  tasks,
  taskTags,
  subtasks,
  focusSessions,
  pomodoroSessions,
  taskNotes,
  reminders,
  userSettings,
  taskTemplates,
  templateTasks,
  estimateChanges,
  breakSessions,
] as const;

// Types for inference
export type User = InferSelectModel<typeof users>;
export type NewUser = InferInsertModel<typeof users>;
export type Project = InferSelectModel<typeof projects>;
export type NewProject = InferInsertModel<typeof projects>;
export type List = InferSelectModel<typeof lists>;
export type Tag = InferSelectModel<typeof tags>;
export type TaskTag = InferSelectModel<typeof taskTags>;
export type Task = InferSelectModel<typeof tasks>;
export type NewTask = InferInsertModel<typeof tasks>;
export type Subtask = InferSelectModel<typeof subtasks>;
export type FocusSession = InferSelectModel<typeof focusSessions>;
export type PomodoroSession = InferSelectModel<typeof pomodoroSessions>;
export type TaskNote = InferSelectModel<typeof taskNotes>;
export type Reminder = InferSelectModel<typeof reminders>;
export type UserSetting = InferSelectModel<typeof userSettings>;
export type TaskTemplate = InferSelectModel<typeof taskTemplates>;
export type NewTaskTemplate = InferInsertModel<typeof taskTemplates>;
export type TemplateTask = InferSelectModel<typeof templateTasks>;
export type NewTemplateTask = InferInsertModel<typeof templateTasks>;
export type EstimateChange = InferSelectModel<typeof estimateChanges>;
export type BreakSession = InferSelectModel<typeof breakSessions>;
