import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import {
  CheckCircle2,
  Clock,
  PanelRightClose,
  Play,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  STATUS_LABELS,
  TASK_PRIORITIES,
  TASK_STATUSES,
  type TaskPriority,
  type TaskStatus,
} from '../../../shared/constants';
import type { FocusContextRef, FocusTimerState, UpdateTaskInput } from '../../../shared/ipc';
import type { Project, Task } from '../../../shared/schemas/task-schema';
import { useTaskExtras } from '../../hooks/useTaskExtras';
import { formatDateLabel, formatDurationMs, formatMinutes } from '../../lib/format';
import { PRIORITY_META } from '../../lib/task-meta';
import { Button } from '../../components/ui/button';
import { Input, Textarea } from '../../components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../components/ui/select';
import { NotesSection, SubtasksSection } from './TaskExtrasSections';

const NO_PROJECT = '__none__';

export interface TaskDetailPanelProps {
  task: Task;
  projects: Project[];
  context: FocusContextRef | null;
  focus: FocusTimerState;
  focusTitleSignal: number;
  onClose: () => void;
  onUpdate: (id: string, updates: UpdateTaskInput) => Promise<boolean>;
  onToggle: (id: string, completed: boolean) => void | Promise<void>;
  onFocus: (task: Task, context: FocusContextRef | null) => void | Promise<void>;
  onDelete: (task: Task) => void | Promise<void>;
}

export function TaskDetailPanel({
  task,
  projects,
  context,
  focus,
  focusTitleSignal,
  onClose,
  onUpdate,
  onToggle,
  onFocus,
  onDelete,
}: TaskDetailPanelProps) {
  const extras = useTaskExtras(task.id);
  const titleRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? '');
  const [estimate, setEstimate] = useState(
    task.estimated_duration === null ? '' : String(task.estimated_duration),
  );

  useEffect(() => {
    setTitle(task.title);
    setDescription(task.description ?? '');
    setEstimate(task.estimated_duration === null ? '' : String(task.estimated_duration));
  }, [task.id, task.title, task.description, task.estimated_duration]);

  useEffect(() => {
    if (focusTitleSignal > 0) {
      titleRef.current?.focus();
      titleRef.current?.select();
    }
  }, [focusTitleSignal]);

  const saveTitle = () => {
    const trimmed = title.trim();
    if (!trimmed) {
      setTitle(task.title);
      return;
    }
    if (trimmed !== task.title) void onUpdate(task.id, { title: trimmed });
  };

  const saveDescription = () => {
    const next = description.trim() ? description.trim() : null;
    if (next !== (task.description ?? null)) {
      void onUpdate(task.id, { description: next });
    }
  };

  const saveEstimate = () => {
    const trimmed = estimate.trim();
    let next: number | null = null;
    if (trimmed) {
      const parsed = Number.parseInt(trimmed, 10);
      if (Number.isFinite(parsed) && parsed >= 0) next = parsed;
      else {
        setEstimate(
          task.estimated_duration === null ? '' : String(task.estimated_duration),
        );
        return;
      }
    }
    if (next !== task.estimated_duration) {
      void onUpdate(task.id, { estimatedDuration: next });
    }
  };

  const handleTitleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      titleRef.current?.blur();
    } else if (event.key === 'Escape') {
      setTitle(task.title);
      titleRef.current?.blur();
    }
  };

  const isDone = task.status === 'done';
  const isFocusingThisTask =
    (focus.status === 'active' || focus.status === 'paused') &&
    focus.taskId === task.id;
  const project = projects.find((item) => item.id === task.project_id) ?? null;

  return (
    <aside
      className="flex h-full w-[332px] shrink-0 animate-[tymr-panel-in_180ms_cubic-bezier(0.16,1,0.3,1)] flex-col border-l border-border bg-sidebar"
      aria-label="Task details"
    >
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-border-subtle pl-4 pr-2.5">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
          Task details
        </span>
        <button
          type="button"
          onClick={onClose}
          className="flex h-7 w-7 items-center justify-center rounded-md text-fg-muted transition-colors hover:bg-surface-hover hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
          aria-label="Collapse task details"
          title="Close details"
        >
          <PanelRightClose className="h-4 w-4" />
        </button>
      </div>

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4">
        <div>
          <input
            ref={titleRef}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            onBlur={saveTitle}
            onKeyDown={handleTitleKeyDown}
            aria-label="Task title"
            maxLength={500}
            className="-mx-2 w-[calc(100%+1rem)] rounded-lg bg-transparent px-2 py-1 text-[16px] font-semibold leading-snug tracking-tight text-fg outline-none transition-colors hover:bg-surface-hover/50 focus:bg-surface focus:ring-2 focus:ring-ring/25"
          />
          <Textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            onBlur={saveDescription}
            placeholder="Add context, links, or acceptance criteria…"
            aria-label="Task description"
            rows={3}
            className="mt-2 min-h-[68px] resize-y border-border-subtle bg-surface/60 text-[12.5px] shadow-none focus-visible:border-border-strong focus-visible:bg-surface"
          />
        </div>

        <div className="grid grid-cols-2 gap-x-2.5 gap-y-3">
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-fg-subtle">List</label>
            <Select
              value={task.status}
              onValueChange={(value) =>
                void onUpdate(task.id, { status: value as TaskStatus })
              }
            >
              <SelectTrigger aria-label="Status" className="h-8 text-[12.5px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TASK_STATUSES.map((value) => (
                  <SelectItem key={value} value={value}>
                    {STATUS_LABELS[value]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-medium text-fg-subtle">Priority</label>
            <Select
              value={task.priority}
              onValueChange={(value) =>
                void onUpdate(task.id, { priority: value as TaskPriority })
              }
            >
              <SelectTrigger aria-label="Priority" className="h-8 text-[12.5px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TASK_PRIORITIES.map((value) => (
                  <SelectItem key={value} value={value}>
                    <span className="inline-flex items-center gap-2">
                      <span className={`h-1.5 w-1.5 rounded-full ${PRIORITY_META[value].dot}`} />
                      {PRIORITY_META[value].label}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-medium text-fg-subtle">Project</label>
            <Select
              value={task.project_id ?? NO_PROJECT}
              onValueChange={(value) =>
                void onUpdate(task.id, {
                  projectId: value === NO_PROJECT ? null : value,
                })
              }
            >
              <SelectTrigger aria-label="Project" className="h-8 text-[12.5px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_PROJECT}>No project</SelectItem>
                {projects.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <label htmlFor="detail-due-date" className="text-[11px] font-medium text-fg-subtle">
              Due date
            </label>
            <Input
              id="detail-due-date"
              type="date"
              value={task.due_date ?? ''}
              onChange={(event) =>
                void onUpdate(task.id, { dueDate: event.target.value || null })
              }
              className="h-8 text-[12.5px]"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="detail-estimate" className="text-[11px] font-medium text-fg-subtle">
              Estimate (min)
            </label>
            <Input
              id="detail-estimate"
              type="number"
              min={0}
              max={43200}
              value={estimate}
              onChange={(event) => setEstimate(event.target.value)}
              onBlur={saveEstimate}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.currentTarget.blur();
              }}
              className="h-8 text-[12.5px] tabular-nums"
            />
          </div>

          <div className="space-y-1">
            <span className="text-[11px] font-medium text-fg-subtle">Tracked</span>
            <div className="flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 text-[12.5px] text-fg">
              <Clock className="h-3.5 w-3.5 text-fg-subtle" />
              <span className="font-medium tabular-nums">
                {formatMinutes(task.actual_duration)}
              </span>
              {isFocusingThisTask ? (
                <span className="tabular-nums text-[11px] text-accent">
                  +{formatDurationMs(focus.elapsedTime)}
                </span>
              ) : null}
            </div>
          </div>
        </div>

        {task.due_date ? (
          <p className="text-[11px] text-fg-subtle">
            Due {formatDateLabel(task.due_date)}
            {project ? ` · ${project.name}` : ''}
          </p>
        ) : null}

        <SubtasksSection extras={extras} />
        <NotesSection extras={extras} />

        {extras.error ? (
          <p className="text-[11px] text-danger" role="alert">
            {extras.error}
          </p>
        ) : null}
      </div>

      <div className="flex shrink-0 items-center gap-2 border-t border-border-subtle p-3">
        {isDone ? (
          <Button
            variant="primary"
            size="sm"
            className="h-8 flex-1"
            onClick={() => void onToggle(task.id, false)}
          >
            <RotateCcw />
            Reopen task
          </Button>
        ) : (
          <>
            <Button
              variant="primary"
              size="sm"
              className="h-8 flex-1"
              onClick={() => void onFocus(task, context ?? null)}
            >
              <Play className="fill-current" />
              {isFocusingThisTask ? 'Open timer' : 'Start focus'}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="h-8"
              onClick={() => void onToggle(task.id, true)}
            >
              <CheckCircle2 />
              Done
            </Button>
          </>
        )}
        <Button
          variant="danger-ghost"
          size="icon-sm"
          onClick={() => void onDelete(task)}
          aria-label="Delete task"
          title="Delete task"
        >
          <Trash2 />
        </Button>
      </div>
    </aside>
  );
}
