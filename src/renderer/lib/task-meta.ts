import {
  STATUS_LABELS,
  TASK_PRIORITIES,
  TASK_STATUSES,
  type TaskPriority,
  type TaskStatus,
} from '../../shared/constants';

export interface PriorityMeta {
  label: string;
  dot: string;
  text: string;
}

export const PRIORITY_META: Record<TaskPriority, PriorityMeta> = {
  low: {
    label: 'Low',
    dot: 'bg-sky-500',
    text: 'text-sky-600 dark:text-sky-400',
  },
  medium: {
    label: 'Medium',
    dot: 'bg-amber-500',
    text: 'text-amber-600 dark:text-amber-400',
  },
  high: {
    label: 'High',
    dot: 'bg-orange-500',
    text: 'text-orange-600 dark:text-orange-400',
  },
  urgent: {
    label: 'Urgent',
    dot: 'bg-red-500',
    text: 'text-red-600 dark:text-red-400',
  },
};

export const PRIORITY_OPTIONS: readonly TaskPriority[] = TASK_PRIORITIES;

export const STATUS_OPTIONS: readonly TaskStatus[] = TASK_STATUSES;

export const STATUS_META: Record<
  TaskStatus,
  { label: string; text: string; dot: string }
> = {
  inbox: {
    label: STATUS_LABELS.inbox,
    text: 'text-fg-muted',
    dot: 'bg-fg-subtle',
  },
  backlog: {
    label: STATUS_LABELS.backlog,
    text: 'text-fg-muted',
    dot: 'bg-slate-400',
  },
  this_week: {
    label: STATUS_LABELS.this_week,
    text: 'text-blue-600 dark:text-blue-400',
    dot: 'bg-blue-500',
  },
  today: {
    label: STATUS_LABELS.today,
    text: 'text-accent',
    dot: 'bg-accent',
  },
  done: {
    label: STATUS_LABELS.done,
    text: 'text-success',
    dot: 'bg-success',
  },
};

export const PROJECT_COLORS = [
  '#5b5bd6',
  '#3b82f6',
  '#0ea5e9',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#ec4899',
  '#8b5cf6',
] as const;
