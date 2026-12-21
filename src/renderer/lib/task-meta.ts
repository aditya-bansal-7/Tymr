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
  badge: string;
}

export const PRIORITY_META: Record<TaskPriority, PriorityMeta> = {
  low: {
    label: 'Low',
    dot: 'bg-blue',
    text: 'text-blue',
    badge: 'border-blue/20 bg-blue/10 text-blue',
  },
  medium: {
    label: 'Medium',
    dot: 'bg-lilac',
    text: 'text-lilac',
    badge: 'border-lilac/20 bg-lilac/10 text-lilac',
  },
  high: {
    label: 'High',
    dot: 'bg-orange',
    text: 'text-orange',
    badge: 'border-orange/25 bg-orange/10 text-orange',
  },
  urgent: {
    label: 'Urgent',
    dot: 'bg-danger',
    text: 'text-danger',
    badge: 'border-danger/25 bg-danger/10 text-danger',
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
    text: 'text-lilac',
    dot: 'bg-lilac',
  },
  this_week: {
    label: STATUS_LABELS.this_week,
    text: 'text-blue',
    dot: 'bg-blue',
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
  '#B8F36B',
  '#83B8F5',
  '#C6A7F7',
  '#F3B66B',
  '#F07878',
  '#5eead4',
  '#93c5fd',
  '#f472b6',
] as const;
