import type { DragEvent } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  GripVertical,
  MoreHorizontal,
  Play,
  Timer,
  Trash2,
} from 'lucide-react';
import {
  STATUS_LABELS,
  TASK_STATUSES,
  type TaskStatus,
} from '../../../shared/constants';
import type { Project, Task } from '../../../shared/schemas/task-schema';
import { cn } from '../../lib/cn';
import {
  formatCompletedAt,
  formatDateLabel,
  formatMinutes,
  isOverdue,
} from '../../lib/format';
import { PRIORITY_META } from '../../lib/task-meta';
import { Checkbox } from '../../components/ui/checkbox';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../components/ui/dropdown-menu';

export interface TaskRowProps {
  task: Task;
  project: Project | null;
  isFocusing: boolean;
  draggable: boolean;
  isDragging: boolean;
  isOver: boolean;
  onToggle: (id: string, completed: boolean) => void | Promise<void>;
  onOpen: (task: Task) => void;
  onFocus: (task: Task) => void | Promise<void>;
  onDelete: (task: Task) => void | Promise<void>;
  onMove: (task: Task, status: TaskStatus) => void | Promise<void>;
  onDragStart: (event: DragEvent<HTMLDivElement>) => void;
  onDragOver: (event: DragEvent<HTMLDivElement>) => void;
  onDrop: (event: DragEvent<HTMLDivElement>) => void;
  onDragEnd: () => void;
}

export function TaskRow({
  task,
  project,
  isFocusing,
  draggable,
  isDragging,
  isOver,
  onToggle,
  onOpen,
  onFocus,
  onDelete,
  onMove,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
}: TaskRowProps) {
  const isDone = task.status === 'done';
  const priority = PRIORITY_META[task.priority];
  const overdue = !isDone && isOverdue(task.due_date);
  let tags: string[] = [];
  if (task.tags) {
    try {
      const parsed = JSON.parse(task.tags) as unknown;
      if (Array.isArray(parsed)) {
        tags = parsed.filter((t): t is string => typeof t === 'string');
      }
    } catch {
      tags = [];
    }
  }
  const estimated = task.estimated_duration ?? 0;
  const actual = task.actual_duration ?? 0;
  const overtime = estimated > 0 && actual > estimated ? actual - estimated : 0;
  const hasMeta =
    Boolean(project) ||
    Boolean(task.due_date) ||
    Boolean(task.scheduled_start_time) ||
    task.priority !== 'medium' ||
    Boolean(task.estimated_duration) ||
    actual > 0 ||
    tags.length > 0 ||
    task.work_status === 'paused' ||
    task.work_status === 'cancelled' ||
    (isDone && Boolean(task.completed_at));

  return (
    <div
      draggable={draggable}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      className={cn(
        'group relative flex items-center gap-2.5 border-b border-border-subtle px-2.5 py-2.5 transition-colors duration-150 last:border-b-0 sm:px-3.5',
        isOver ? 'bg-surface-active/80' : 'hover:bg-surface-hover/50',
        isDragging && 'opacity-40',
        isFocusing && 'bg-surface-active/70',
      )}
    >
      {isFocusing ? (
        <span
          className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-r-full bg-accent"
          aria-hidden="true"
        />
      ) : null}

      {draggable ? (
        <span
          className="flex h-6 w-3.5 shrink-0 cursor-grab items-center justify-center text-fg-disabled opacity-0 transition-opacity group-hover:opacity-100 active:cursor-grabbing"
          aria-hidden="true"
          title="Drag to reorder"
        >
          <GripVertical className="h-3.5 w-3.5" />
        </span>
      ) : null}

      <Checkbox
        checked={isDone}
        onCheckedChange={(checked) => void onToggle(task.id, checked === true)}
        aria-label={`Mark "${task.title}" as ${isDone ? 'not done' : 'done'}`}
        className={cn(
          'h-[17px] w-[17px] rounded-full transition-transform duration-150 active:scale-90',
          !isDone && 'hover:border-accent',
        )}
      />

      <button
        type="button"
        onClick={() => onOpen(task)}
        className="min-w-0 flex-1 rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/35"
      >
        <span
          className={cn(
            'block truncate text-[13.5px] font-medium leading-snug transition-colors duration-200',
            isDone
              ? 'text-fg-disabled line-through decoration-fg-disabled/70'
              : 'text-fg',
          )}
          title={task.title}
        >
          {task.title}
        </span>

        {hasMeta ? (
          <span className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] leading-none text-fg-subtle">
            {task.priority !== 'medium' ? (
              <span className={cn('inline-flex items-center gap-1 font-medium', priority.text)}>
                <span className={cn('h-1.5 w-1.5 rounded-full', priority.dot)} />
                {priority.label}
              </span>
            ) : null}
            {project ? (
              <span className="inline-flex items-center gap-1.5 text-fg-muted">
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: project.color }}
                  aria-hidden="true"
                />
                {project.name}
              </span>
            ) : null}
            {task.scheduled_start_time ? (
              <span className="inline-flex items-center gap-1 font-mono text-[10.5px] text-blue">
                {task.scheduled_start_time}
              </span>
            ) : null}
            {task.due_date ? (
              <span
                className={cn(
                  'inline-flex items-center gap-1',
                  overdue && 'font-medium text-danger',
                )}
              >
                <CalendarDays className="h-3 w-3" />
                {formatDateLabel(task.due_date)}
              </span>
            ) : null}
            {task.estimated_duration ? (
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock className="h-3 w-3" />
                {task.estimated_duration}m
              </span>
            ) : null}
            {actual > 0 ? (
              <span className="inline-flex items-center gap-1 tabular-nums text-fg-muted">
                <Timer className="h-3 w-3 text-accent/80" />
                {formatMinutes(actual)}
                {overtime > 0 ? (
                  <span className="text-orange">(+{formatMinutes(overtime)})</span>
                ) : null}
              </span>
            ) : null}
            {!isDone && task.work_status === 'paused' ? (
              <span className="rounded bg-warning-soft px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider text-orange">
                Paused
              </span>
            ) : null}
            {!isDone && task.work_status === 'cancelled' ? (
              <span className="rounded bg-surface-subtle px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider text-fg-subtle">
                Cancelled
              </span>
            ) : null}
            {tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="rounded bg-surface-subtle px-1.5 py-0.5 text-[10px] text-fg-muted"
              >
                #{tag}
              </span>
            ))}
            {isDone && task.completed_at ? (
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3 w-3 text-success" />
                {formatCompletedAt(task.completed_at)}
              </span>
            ) : null}
          </span>
        ) : null}
      </button>

      {isFocusing ? (
        <span className="hidden shrink-0 items-center gap-1.5 rounded-full border border-accent-border bg-accent-soft px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-accent sm:inline-flex">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
          Focusing
        </span>
      ) : null}

      {!isDone ? (
        <button
          type="button"
          onClick={() => void onFocus(task)}
          className={cn(
            'flex h-7 shrink-0 items-center gap-1 rounded-md px-2 text-[11.5px] font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40',
            isFocusing
              ? 'bg-accent text-accent-fg'
              : 'text-fg-subtle opacity-0 hover:bg-accent-soft hover:text-accent focus-visible:opacity-100 group-hover:opacity-100',
          )}
          aria-label={`Start focus on ${task.title}`}
          title="Start focus"
        >
          <Play className="h-3 w-3 fill-current" />
          <span className="hidden md:inline">{isFocusing ? 'Open' : 'Focus'}</span>
        </button>
      ) : null}

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-fg-subtle opacity-0 transition-all hover:bg-surface-hover hover:text-fg focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 group-hover:opacity-100 data-[state=open]:opacity-100"
            aria-label={`More actions for ${task.title}`}
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem onSelect={() => onOpen(task)}>Open details</DropdownMenuItem>
          {!isDone ? (
            <DropdownMenuItem onSelect={() => void onFocus(task)}>
              Start focus
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuSeparator />
          <DropdownMenuLabel>Move to</DropdownMenuLabel>
          {TASK_STATUSES.filter((status) => status !== task.status).map((status) => (
            <DropdownMenuItem key={status} onSelect={() => void onMove(task, status)}>
              {STATUS_LABELS[status]}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem destructive onSelect={() => void onDelete(task)}>
            <Trash2 />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
