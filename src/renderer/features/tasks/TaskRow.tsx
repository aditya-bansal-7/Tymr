import type { DragEvent } from 'react';
import {
  CalendarDays,
  Clock,
  GripVertical,
  MoreHorizontal,
  Timer,
  Trash2,
  CheckCircle2,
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
  const hasMeta =
    Boolean(project) ||
    Boolean(task.due_date) ||
    task.priority !== 'medium' ||
    Boolean(task.estimated_duration) ||
    (task.actual_duration ?? 0) > 0 ||
    (isDone && Boolean(task.completed_at));

  return (
    <div
      draggable={draggable}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      className={cn(
        'group relative flex items-center gap-2 px-2.5 py-2.5 transition-colors duration-150 sm:px-3',
        isOver ? 'bg-accent-soft/70' : 'hover:bg-surface-subtle/50',
        isDragging && 'opacity-40',
        isFocusing && 'bg-accent-soft/40',
      )}
    >
      {draggable ? (
        <span
          className="flex h-6 w-4 shrink-0 cursor-grab items-center justify-center text-fg-subtle/60 transition-colors group-hover:text-fg-subtle active:cursor-grabbing"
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
          'rounded-full',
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
            isDone ? 'text-fg-subtle line-through decoration-fg-subtle/60' : 'text-fg',
          )}
          title={task.title}
        >
          {task.title}
        </span>
        {hasMeta ? (
          <span className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] leading-none text-fg-subtle">
            {project ? (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: project.color }}
                  aria-hidden="true"
                />
                {project.name}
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
            {task.priority !== 'medium' ? (
              <span className={cn('inline-flex items-center gap-1', priority.text)}>
                <span className={cn('h-1.5 w-1.5 rounded-full', priority.dot)} />
                {priority.label}
              </span>
            ) : null}
            {task.estimated_duration ? (
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {task.estimated_duration}m
              </span>
            ) : null}
            {(task.actual_duration ?? 0) > 0 ? (
              <span className="inline-flex items-center gap-1 text-fg-muted">
                <Timer className="h-3 w-3" />
                {formatMinutes(task.actual_duration)} tracked
              </span>
            ) : null}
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
        <span className="hidden shrink-0 items-center gap-1.5 rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-accent sm:inline-flex">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
          Focusing
        </span>
      ) : null}

      {!isDone ? (
        <button
          type="button"
          onClick={() => void onFocus(task)}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-fg-subtle transition-colors hover:bg-accent-soft hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
          aria-label={`Start focus on ${task.title}`}
          title="Start focus"
        >
          <Timer className="h-3.5 w-3.5" />
        </button>
      ) : null}

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-fg-subtle opacity-0 transition-all hover:bg-surface-subtle hover:text-fg focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 group-hover:opacity-100 data-[state=open]:opacity-100"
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
