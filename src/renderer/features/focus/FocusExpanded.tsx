import type { ReactNode } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Flag,
  Folder,
  LayoutDashboard,
  ListTodo,
  Pause,
  Pencil,
  Pin,
  PinOff,
  Play,
  SkipForward,
  Square,
  Timer,
  X,
} from 'lucide-react';
import type { FocusTimerState, FocusWindowState } from '../../../shared/ipc';
import type { Task } from '../../../shared/schemas/task-schema';
import type { TaskExtras } from '../../hooks/useTaskExtras';
import { cn } from '../../lib/cn';
import {
  formatClock,
  formatDateLabel,
  formatDurationMs,
  formatMinutes,
  isOverdue,
} from '../../lib/format';
import { PRIORITY_META } from '../../lib/task-meta';
import { Button } from '../../components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '../../components/ui/dropdown-menu';
import { ProgressBar } from '../../components/ui/progress';
import {
  NotesSection,
  SubtasksSection,
} from '../tasks/TaskExtrasSections';
import type { CompletedInfo } from './types';

const HEADER_ICON_BUTTON =
  'flex h-7 w-7 items-center justify-center rounded-md text-fg-muted transition-colors duration-150 hover:bg-surface-hover hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40';

export interface FocusExpandedProps {
  focus: FocusTimerState;
  completed: CompletedInfo | null;
  windowState: FocusWindowState;
  task: Task | null;
  projectName: string | null;
  extras: TaskExtras;
  openTasks: Task[];
  busy: boolean;
  actionError: string | null;
  onPauseResume: () => void;
  onStop: () => void;
  onNext: () => void;
  onCollapse: () => void;
  onOpenDashboard: () => void;
  onEditTask: () => void;
  onMarkComplete: () => void;
  onSwitchTask: (task: Task) => void;
  onStartNext: () => void;
  onTogglePin: () => void;
  onClose: () => void;
}

interface HeaderProps {
  statusLabel: string;
  statusTone: 'accent' | 'warning' | 'success' | 'muted';
  title: string;
  subtitle: string;
  contextLabel?: string | null;
  alwaysOnTop: boolean;
  onTogglePin: () => void;
  onCollapse: () => void;
  onOpenDashboard: () => void;
  onClose: () => void;
  showPin?: boolean;
}

function ExpandedHeader({
  statusLabel,
  statusTone,
  title,
  subtitle,
  contextLabel,
  alwaysOnTop,
  onTogglePin,
  onCollapse,
  onOpenDashboard,
  onClose,
  showPin = true,
}: HeaderProps) {
  const toneClasses: Record<HeaderProps['statusTone'], { dot: string; text: string }> = {
    accent: { dot: 'bg-accent animate-pulse', text: 'text-accent' },
    warning: { dot: 'bg-orange', text: 'text-orange' },
    success: { dot: 'bg-accent', text: 'text-accent' },
    muted: { dot: 'bg-fg-subtle', text: 'text-fg-subtle' },
  };
  const tone = toneClasses[statusTone];

  return (
    <header className="drag-region flex h-[62px] shrink-0 items-center justify-between gap-2 border-b border-border-subtle bg-sidebar pl-4 pr-2">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider">
          <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', tone.dot)} aria-hidden="true" />
          <span className={tone.text}>{statusLabel}</span>
          {contextLabel ? (
            <span className="truncate font-medium normal-case tracking-normal text-fg-subtle">
              · {contextLabel}
            </span>
          ) : null}
        </div>
        <h1 className="mt-0.5 truncate text-[13px] font-semibold leading-tight text-fg" title={title}>
          {title}
        </h1>
        <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-fg-muted">
          <Folder className="h-3 w-3 shrink-0 text-fg-subtle" />
          <span className="truncate">{subtitle}</span>
        </p>
      </div>
      <div className="no-drag flex shrink-0 items-center gap-0.5">
        {showPin ? (
          <button
            type="button"
            onClick={onTogglePin}
            className={cn(HEADER_ICON_BUTTON, alwaysOnTop && 'text-accent hover:text-accent')}
            aria-label={alwaysOnTop ? 'Disable always on top' : 'Enable always on top'}
            aria-pressed={alwaysOnTop}
            title={alwaysOnTop ? 'Always on top: on' : 'Always on top: off'}
          >
            {alwaysOnTop ? <Pin className="h-3.5 w-3.5" /> : <PinOff className="h-3.5 w-3.5" />}
          </button>
        ) : null}
        <button
          type="button"
          onClick={onCollapse}
          className={HEADER_ICON_BUTTON}
          aria-label="Collapse to Pill mode"
          title="Collapse to Pill"
        >
          <ChevronDown className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onOpenDashboard}
          className={HEADER_ICON_BUTTON}
          aria-label="Open workspace"
          title="Open workspace"
        >
          <LayoutDashboard className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onClose}
          className={HEADER_ICON_BUTTON}
          aria-label="Close focus window"
          title="Close (timer keeps running)"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
}

function MetaTile({
  icon,
  label,
  children,
}: {
  icon: ReactNode;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0 rounded-lg border border-border-subtle bg-surface px-2.5 py-2">
      <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-fg-subtle">
        {icon}
        {label}
      </div>
      <div className="mt-0.5 truncate text-[12px] font-medium text-fg">{children}</div>
    </div>
  );
}

function FooterActions({
  canEdit,
  canComplete,
  canNext,
  nextTitle,
  openTasks,
  currentTaskId,
  busy,
  onEditTask,
  onMarkComplete,
  onStartNext,
  onSwitchTask,
  onOpenDashboard,
  onClose,
}: {
  canEdit: boolean;
  canComplete: boolean;
  canNext: boolean;
  nextTitle: string | null;
  openTasks: Task[];
  currentTaskId: string | null;
  busy: boolean;
  onEditTask: () => void;
  onMarkComplete: () => void;
  onStartNext: () => void;
  onSwitchTask: (task: Task) => void;
  onOpenDashboard: () => void;
  onClose: () => void;
}) {
  const otherTasks = openTasks.filter((task) => task.id !== currentTaskId);
  return (
    <footer className="no-drag grid shrink-0 grid-cols-2 gap-2 border-t border-border-subtle bg-sidebar p-3">
      <Button
        variant="secondary"
        size="sm"
        className="h-8 justify-start text-xs"
        onClick={onEditTask}
        disabled={busy || !canEdit}
      >
        <Pencil />
        Edit task
      </Button>
      <Button
        variant="secondary"
        size="sm"
        className="h-8 justify-start text-xs"
        onClick={onMarkComplete}
        disabled={busy || !canComplete}
      >
        <CheckCircle2 />
        Mark complete
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="secondary"
            size="sm"
            className="h-8 justify-start text-xs"
            disabled={busy}
          >
            <ListTodo />
            Switch task
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="start" className="max-h-64 w-64 overflow-y-auto">
          <DropdownMenuLabel>Switch to task</DropdownMenuLabel>
          {otherTasks.length === 0 ? (
            <DropdownMenuItem disabled>No other open tasks</DropdownMenuItem>
          ) : (
            otherTasks.map((task) => (
              <DropdownMenuItem
                key={task.id}
                onSelect={() => onSwitchTask(task)}
                className="truncate"
              >
                <span className="truncate">{task.title}</span>
              </DropdownMenuItem>
            ))
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {canNext ? (
        <Button
          variant="secondary"
          size="sm"
          className="h-8 justify-start text-xs"
          onClick={onStartNext}
          disabled={busy}
          title={nextTitle ? `Focus next: ${nextTitle}` : undefined}
        >
          <SkipForward />
          <span className="truncate">Next task</span>
        </Button>
      ) : (
        <Button
          variant="secondary"
          size="sm"
          className="h-8 justify-start text-xs"
          onClick={onOpenDashboard}
          disabled={busy}
        >
          <LayoutDashboard />
          Workspace
        </Button>
      )}
      {canNext ? (
        <Button
          variant="ghost"
          size="sm"
          className="col-span-2 h-7 justify-center text-xs"
          onClick={onOpenDashboard}
          disabled={busy}
        >
          <LayoutDashboard />
          Return to workspace
        </Button>
      ) : null}
      {!canNext && !canEdit ? (
        <Button
          variant="ghost"
          size="sm"
          className="col-span-2 h-7 justify-center text-xs"
          onClick={onClose}
        >
          Close window
        </Button>
      ) : null}
    </footer>
  );
}

/**
 * Tower mode: narrow vertical always-on-top desktop companion.
 */
export function FocusExpanded({
  focus,
  completed,
  windowState,
  task,
  projectName,
  extras,
  openTasks,
  busy,
  actionError,
  onPauseResume,
  onStop,
  onNext,
  onCollapse,
  onOpenDashboard,
  onEditTask,
  onMarkComplete,
  onSwitchTask,
  onStartNext,
  onTogglePin,
  onClose,
}: FocusExpandedProps) {
  const isLive = focus.status === 'active' || focus.status === 'paused';
  const isActive = focus.status === 'active';

  if (completed) {
    const contextLabel = completed.context
      ? `${completed.context.label} ${completed.context.position}/${completed.context.totalTasks}`
      : null;
    const targetMinutes = Math.max(1, Math.round(completed.targetDuration / 60_000));
    const canComplete = task ? task.status !== 'done' : true;
    return (
      <div className="flex h-screen w-screen flex-col overflow-hidden border border-border-strong bg-workspace text-fg">
        <ExpandedHeader
          statusLabel="Session complete"
          statusTone="success"
          title={completed.taskTitle ?? 'Focus session'}
          subtitle={projectName ?? 'No project'}
          contextLabel={contextLabel}
          alwaysOnTop={windowState.alwaysOnTop}
          onTogglePin={onTogglePin}
          onCollapse={onCollapse}
          onOpenDashboard={onOpenDashboard}
          onClose={onClose}
        />

        <div className="shrink-0 border-b border-border-subtle px-5 pb-4 pt-4">
          <div className="flex items-end justify-between gap-2">
            <span className="font-mono text-[42px] font-semibold leading-none tracking-tight tabular-nums">
              {formatClock(completed.elapsedTime)}
            </span>
            <div className="pb-1 text-right text-[11px] leading-relaxed text-fg-muted">
              <div>of {targetMinutes} min</div>
              <div className="text-fg-subtle">
                {formatDurationMs(completed.elapsedTime)} focused
              </div>
            </div>
          </div>
          <ProgressBar value={1} className="mt-3" indicatorClassName="bg-accent" label="Session complete" />
        </div>

        <div className="no-drag flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <div className="flex items-start gap-2.5 rounded-xl border border-accent-border bg-accent-soft px-3 py-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            <div className="min-w-0 text-[13px] leading-relaxed">
              <p className="font-medium text-fg">Focus session recorded</p>
              <p className="text-fg-muted">
                {formatDurationMs(completed.elapsedTime)} focused on{' '}
                {completed.taskTitle ?? 'this task'}.
              </p>
            </div>
          </div>

          {completed.nextTask ? (
            <div className="rounded-xl border border-border bg-surface px-3.5 py-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-fg-subtle">
                Up next
              </p>
              <p className="mt-1 truncate text-[13px] font-medium text-fg">
                {completed.nextTask.title}
              </p>
              <Button
                variant="primary"
                size="sm"
                className="mt-2.5 h-8 text-xs"
                onClick={onStartNext}
                disabled={busy}
              >
                <Play className="fill-current" />
                Start next task
              </Button>
            </div>
          ) : completed.context ? (
            <p className="text-[13px] text-fg-muted">
              You reached the end of {completed.context.label}. Pick another task to keep going.
            </p>
          ) : null}
        </div>

        <FooterActions
          canEdit={Boolean(completed.taskId)}
          canComplete={canComplete}
          canNext={Boolean(completed.nextTask)}
          nextTitle={completed.nextTask?.title ?? null}
          openTasks={openTasks}
          currentTaskId={completed.taskId}
          busy={busy}
          onEditTask={onEditTask}
          onMarkComplete={onMarkComplete}
          onStartNext={onStartNext}
          onSwitchTask={onSwitchTask}
          onOpenDashboard={onOpenDashboard}
          onClose={onClose}
        />
        {actionError ? (
          <p className="border-t border-danger/30 bg-danger-soft px-4 py-1.5 text-[11px] text-danger" role="alert">
            {actionError}
          </p>
        ) : null}
      </div>
    );
  }

  if (!isLive) {
    return (
      <div className="flex h-screen w-screen flex-col overflow-hidden border border-border-strong bg-workspace text-fg">
        <ExpandedHeader
          statusLabel="Ready"
          statusTone="muted"
          title="TYMR Focus"
          subtitle="No active session"
          alwaysOnTop={windowState.alwaysOnTop}
          onTogglePin={onTogglePin}
          onCollapse={onCollapse}
          onOpenDashboard={onOpenDashboard}
          onClose={onClose}
        />
        <div className="no-drag flex flex-1 flex-col items-center justify-center gap-3 px-8 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
            <Timer className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold">No active focus session</p>
            <p className="mt-1 text-[13px] leading-relaxed text-fg-muted">
              Start focusing from any task or task list in TYMR. The floating
              timer stays on top while you work.
            </p>
          </div>
          <Button variant="primary" size="sm" className="mt-1" onClick={onOpenDashboard}>
            <LayoutDashboard />
            Open workspace
          </Button>
        </div>
      </div>
    );
  }

  const progress =
    focus.targetDuration > 0
      ? Math.min(1, focus.elapsedTime / focus.targetDuration)
      : 0;
  const targetMinutes = Math.max(1, Math.round(focus.targetDuration / 60_000));
  const minutesLeft = Math.max(0, Math.ceil(focus.remainingTime / 60_000));
  const contextLabel = focus.context
    ? `${focus.context.label} ${focus.context.position}/${focus.context.totalTasks}`
    : null;
  const priority = task ? PRIORITY_META[task.priority] : null;
  const dueDate = task?.due_date ?? null;
  const dueOverdue = dueDate ? isOverdue(dueDate) : false;
  const recordedMinutes = task?.actual_duration ?? 0;
  const otherQueueTasks = openTasks.filter((t) => t.id !== focus.taskId).slice(0, 4);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden border border-border-strong bg-workspace text-fg">
      <ExpandedHeader
        statusLabel={isActive ? 'Focusing' : 'Paused'}
        statusTone={isActive ? 'accent' : 'warning'}
        title={focus.taskTitle ?? 'Focus session'}
        subtitle={projectName ?? 'No project'}
        contextLabel={contextLabel}
        alwaysOnTop={windowState.alwaysOnTop}
        onTogglePin={onTogglePin}
        onCollapse={onCollapse}
        onOpenDashboard={onOpenDashboard}
        onClose={onClose}
      />

      <div className="shrink-0 border-b border-border-subtle px-5 pb-4 pt-4">
        <div className="flex items-end justify-between gap-2">
          <span className="font-mono text-[42px] font-semibold leading-none tracking-tight tabular-nums text-fg">
            {formatClock(focus.remainingTime)}
          </span>
          <div className="pb-1 text-right text-[11px] leading-relaxed text-fg-muted">
            <div>of {targetMinutes} min</div>
            <div className="text-fg-subtle">
              {minutesLeft === 0 ? 'finishing' : `${minutesLeft} min left`}
            </div>
          </div>
        </div>

        <ProgressBar
          value={progress}
          className="mt-3"
          indicatorClassName={isActive ? 'bg-accent' : 'bg-orange'}
          label="Focus session progress"
        />

        <div className="no-drag mt-4 flex items-center gap-2">
          <Button
            variant="primary"
            size="sm"
            className="h-9 flex-1"
            onClick={onPauseResume}
            disabled={busy}
          >
            {isActive ? <Pause /> : <Play className="fill-current" />}
            {isActive ? 'Pause' : 'Resume'}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            className="h-9"
            onClick={onMarkComplete}
            disabled={busy}
            title="Complete task"
          >
            <Check className="h-3.5 w-3.5 text-accent" />
          </Button>
          {focus.nextTask ? (
            <Button
              variant="secondary"
              size="sm"
              className="h-9"
              onClick={onNext}
              disabled={busy}
              title={`Skip to: ${focus.nextTask.title}`}
            >
              <SkipForward />
            </Button>
          ) : null}
          <Button
            variant="secondary"
            size="sm"
            className="h-9 text-danger hover:bg-danger-soft hover:text-danger"
            onClick={onStop}
            disabled={busy}
            title="Stop focus and return to workspace"
          >
            <Square className="h-3 w-3 fill-current" />
          </Button>
        </div>

        {actionError ? (
          <p className="mt-2 text-[11px] text-danger" role="alert">
            {actionError}
          </p>
        ) : null}
      </div>

      <div className="no-drag flex-1 space-y-4 overflow-y-auto px-5 py-4">
        <div className="grid grid-cols-2 gap-2">
          <MetaTile icon={<Flag className="h-3 w-3" />} label="Priority">
            {task && priority ? (
              <span className={cn('inline-flex items-center gap-1.5', priority.text)}>
                <span className={cn('h-1.5 w-1.5 rounded-full', priority.dot)} />
                {priority.label}
              </span>
            ) : (
              <span className="text-fg-subtle">—</span>
            )}
          </MetaTile>
          <MetaTile icon={<Calendar className="h-3 w-3" />} label="Due date">
            {dueDate ? (
              <span className={dueOverdue ? 'text-danger' : undefined}>
                {formatDateLabel(dueDate)}
              </span>
            ) : (
              <span className="text-fg-subtle">None</span>
            )}
          </MetaTile>
          <MetaTile icon={<Folder className="h-3 w-3" />} label="Project">
            {projectName ?? <span className="text-fg-subtle">No project</span>}
          </MetaTile>
          <MetaTile icon={<Clock className="h-3 w-3" />} label="Tracked">
            {formatMinutes(recordedMinutes)}
            <span className="ml-1 text-[10px] font-normal text-fg-subtle">
              +{formatDurationMs(focus.elapsedTime)} now
            </span>
          </MetaTile>
        </div>

        {task?.description?.trim() ? (
          <section aria-label="Description">
            <h3 className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-fg-subtle">
              Description
            </h3>
            <p className="whitespace-pre-wrap break-words text-[12.5px] leading-relaxed text-fg-muted">
              {task.description}
            </p>
          </section>
        ) : null}

        <SubtasksSection extras={extras} />
        <NotesSection extras={extras} />

        {otherQueueTasks.length > 0 ? (
          <section aria-label="Remaining queue" className="space-y-1.5">
            <h3 className="text-[10.5px] font-semibold uppercase tracking-wider text-fg-subtle">
              Remaining queue
            </h3>
            <div className="divide-y divide-border-subtle overflow-hidden rounded-lg border border-border-subtle bg-surface">
              {otherQueueTasks.map((queued) => (
                <button
                  key={queued.id}
                  type="button"
                  onClick={() => onSwitchTask(queued)}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-[12px] text-fg-muted transition-colors hover:bg-surface-hover hover:text-fg"
                >
                  <Play className="h-3 w-3 shrink-0 text-fg-subtle" />
                  <span className="min-w-0 flex-1 truncate">{queued.title}</span>
                  {queued.estimated_duration ? (
                    <span className="shrink-0 tabular-nums text-[10.5px] text-fg-subtle">
                      {queued.estimated_duration}m
                    </span>
                  ) : null}
                </button>
              ))}
            </div>
          </section>
        ) : null}
      </div>

      <FooterActions
        canEdit={Boolean(focus.taskId)}
        canComplete={task ? task.status !== 'done' : true}
        canNext={false}
        nextTitle={focus.nextTask?.title ?? null}
        openTasks={openTasks}
        currentTaskId={focus.taskId}
        busy={busy}
        onEditTask={onEditTask}
        onMarkComplete={onMarkComplete}
        onStartNext={onStartNext}
        onSwitchTask={onSwitchTask}
        onOpenDashboard={onOpenDashboard}
        onClose={onClose}
      />
    </div>
  );
}
