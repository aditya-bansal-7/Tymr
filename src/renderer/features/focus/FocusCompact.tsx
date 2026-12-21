import {
  AlarmClock,
  Check,
  CheckCircle2,
  ChevronUp,
  Coffee,
  Folder,
  LayoutDashboard,
  ListTodo,
  Pause,
  Play,
  SkipForward,
  Square,
  Timer,
  X,
} from 'lucide-react';
import type { BreakState, FocusTimerState } from '../../../shared/ipc';
import { cn } from '../../lib/cn';
import { formatClock, formatDurationMs } from '../../lib/format';
import type { CompletedInfo } from './types';

const ICON_BUTTON =
  'flex h-[28px] w-[28px] items-center justify-center rounded-lg transition-all duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-40';

export interface FocusCompactProps {
  focus: FocusTimerState;
  breakState: BreakState;
  completed: CompletedInfo | null;
  projectName: string | null;
  queueCount: number;
  busy: boolean;
  onPauseResume: () => void;
  onStop: () => void;
  onExpand: () => void;
  onClose: () => void;
  onMarkComplete: () => void;
  onStartNext: () => void;
  onExtendTime: (minutes: number) => void;
  onContinueOvertime: () => void;
  onStartBreak: (minutes: number, label?: string) => void;
  onBreakPauseResume: () => void;
  onBreakExtend: (minutes: number) => void;
  onBreakEnd: () => void;
  onResumePreviousFromBreak: () => void;
  onOpenDashboard: () => void;
}

/**
 * Pill mode: compact always-on-top floating timer companion with live
 * elapsed/remaining readout, expiry controls, break mode, and queue indicator.
 */
export function FocusCompact({
  focus,
  breakState,
  completed,
  projectName,
  queueCount,
  busy,
  onPauseResume,
  onStop,
  onExpand,
  onClose,
  onMarkComplete,
  onStartNext,
  onExtendTime,
  onStartBreak,
  onBreakExtend,
  onBreakEnd,
  onResumePreviousFromBreak,
  onOpenDashboard,
}: FocusCompactProps) {
  if (breakState.status !== 'idle') {
    const breakProgress =
      breakState.targetDuration > 0
        ? Math.min(1, breakState.elapsedTime / breakState.targetDuration)
        : 0;
    return (
      <div className="tymr-focus-bg drag-region relative flex h-screen w-screen items-center overflow-hidden border border-lilac/40 bg-gradient-to-r from-lilac/15 via-sidebar to-blue/10 text-fg">
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 pl-4 pr-2">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-lilac">
            <Coffee className="h-3 w-3 shrink-0" />
            <span className="truncate">{breakState.label}</span>
          </div>
          <span className="font-mono text-[26px] font-semibold leading-none tracking-tight tabular-nums text-fg">
            {formatClock(breakState.remainingTime)}
          </span>
          <p className="truncate text-[11.5px] text-fg-muted">
            {breakState.previousTaskTitle
              ? `Paused: ${breakState.previousTaskTitle}`
              : 'Relax and recharge'}
          </p>
        </div>

        <div className="no-drag grid shrink-0 grid-cols-2 gap-1 pr-2.5">
          <button
            type="button"
            onClick={() => onBreakExtend(5)}
            disabled={busy}
            className={cn(
              ICON_BUTTON,
              'bg-surface-subtle text-[10px] font-semibold text-fg-muted hover:bg-surface-hover hover:text-fg',
            )}
            aria-label="Add 5 minutes to break"
            title="Add 5 minutes"
          >
            +5m
          </button>
          <button
            type="button"
            onClick={onResumePreviousFromBreak}
            disabled={busy || !breakState.previousTaskId}
            className={cn(
              ICON_BUTTON,
              'bg-accent text-accent-fg hover:bg-accent-hover',
            )}
            aria-label="Resume previous task"
            title="Resume previous task"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
          </button>
          <button
            type="button"
            onClick={onExpand}
            className={cn(
              ICON_BUTTON,
              'text-fg-muted hover:bg-surface-hover hover:text-fg',
            )}
            aria-label="Expand break panel"
            title="Expand"
          >
            <ChevronUp className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onBreakEnd}
            disabled={busy}
            className={cn(
              ICON_BUTTON,
              'text-fg-muted hover:bg-danger-soft hover:text-danger',
            )}
            aria-label="End break"
            title="End break"
          >
            <Square className="h-3 w-3 fill-current" />
          </button>
        </div>

        <div
          className="absolute bottom-0 left-0 h-[2.5px] bg-lilac transition-[width] duration-500 ease-out"
          style={{ width: `${breakProgress * 100}%` }}
          aria-hidden="true"
        />
      </div>
    );
  }

  if (focus.status === 'expired') {
    return (
      <div className="tymr-focus-bg drag-region relative flex h-screen w-screen items-center overflow-hidden border border-orange/60 bg-warning-soft/20 text-fg">
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 pl-4 pr-2">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-orange">
            <AlarmClock className="h-3 w-3 shrink-0" />
            <span>Time&apos;s up · In progress</span>
          </div>
          <p
            className="truncate text-[13px] font-semibold text-fg"
            title={focus.taskTitle ?? undefined}
          >
            {focus.taskTitle ?? 'Focus session'}
          </p>
          <p className="truncate text-[11px] text-fg-muted">
            {formatDurationMs(focus.elapsedTime)} tracked · Expand for more options
          </p>
        </div>

        <div className="no-drag grid shrink-0 grid-cols-2 gap-1 pr-2.5">
          <button
            type="button"
            onClick={onMarkComplete}
            disabled={busy}
            className={cn(
              ICON_BUTTON,
              'bg-accent text-accent-fg hover:bg-accent-hover',
            )}
            aria-label="Complete task"
            title="Complete task"
          >
            <Check className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onExtendTime(10)}
            disabled={busy}
            className={cn(
              ICON_BUTTON,
              'bg-surface-subtle text-[10px] font-semibold text-fg hover:bg-surface-hover',
            )}
            aria-label="Add 10 minutes"
            title="Add 10 minutes"
          >
            +10m
          </button>
          <button
            type="button"
            onClick={() => onStartBreak(5, '5m Break')}
            disabled={busy}
            className={cn(
              ICON_BUTTON,
              'text-lilac hover:bg-lilac/15',
            )}
            aria-label="Take a 5-minute break"
            title="Take 5m break"
          >
            <Coffee className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onExpand}
            className={cn(
              ICON_BUTTON,
              'text-fg-muted hover:bg-surface-hover hover:text-fg',
            )}
            aria-label="Expand options"
            title="Expand for custom time or overtime"
          >
            <ChevronUp className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  const isLive = focus.status === 'active' || focus.status === 'paused';
  const isActive = focus.status === 'active';

  if (completed) {
    return (
      <div className="tymr-focus-bg drag-region relative flex h-screen w-screen items-center overflow-hidden border border-border-strong text-fg">
        <div className="flex min-w-0 flex-1 items-center gap-2.5 pl-4 pr-2">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-accent" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="truncate font-mono text-[11px] font-semibold uppercase tracking-wider text-accent">
                Done · {formatClock(completed.elapsedTime)}
              </p>
              {queueCount > 0 ? (
                <button
                  type="button"
                  onClick={onExpand}
                  className="no-drag rounded bg-surface-subtle px-1.5 py-0.5 text-[9.5px] font-medium text-fg-muted hover:bg-surface-hover hover:text-fg"
                  title="Open queue"
                >
                  {queueCount} queued
                </button>
              ) : null}
            </div>
            <p
              className="truncate text-[12.5px] font-medium text-fg"
              title={completed.taskTitle ?? undefined}
            >
              {completed.taskTitle ?? 'Task'}
            </p>
          </div>
        </div>
        <div className="no-drag grid shrink-0 grid-cols-2 gap-1 pr-2.5">
          <button
            type="button"
            onClick={onMarkComplete}
            disabled={busy}
            className={cn(
              ICON_BUTTON,
              'text-fg-muted hover:bg-accent-soft hover:text-accent',
            )}
            aria-label="Mark task complete"
            title="Mark task complete"
          >
            <Check className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onStartNext}
            disabled={busy || !completed.nextTask}
            className={cn(
              ICON_BUTTON,
              completed.nextTask
                ? 'bg-accent text-accent-fg hover:bg-accent-hover'
                : 'text-fg-muted hover:bg-surface-hover',
            )}
            aria-label="Focus next task"
            title={
              completed.nextTask
                ? `Focus next: ${completed.nextTask.title}`
                : 'No next task in this list'
            }
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onExpand}
            className={cn(ICON_BUTTON, 'text-fg-muted hover:bg-surface-hover hover:text-fg')}
            aria-label="Open task queue"
            title="Open task queue"
          >
            <ListTodo className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className={cn(ICON_BUTTON, 'text-fg-muted hover:bg-surface-hover hover:text-fg')}
            aria-label="Close focus window"
            title="Close (timer keeps running)"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  }

  if (!isLive) {
    return (
      <div className="tymr-focus-bg drag-region relative flex h-screen w-screen items-center overflow-hidden border border-border-strong text-fg">
        <div className="flex min-w-0 flex-1 items-center gap-2.5 pl-4 pr-2">
          <Timer className="h-5 w-5 shrink-0 text-fg-subtle" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold">No active session</p>
            <p className="truncate text-[11px] text-fg-muted">
              {queueCount > 0
                ? `${queueCount} ${queueCount === 1 ? 'task' : 'tasks'} in queue`
                : 'Expand to add or start a task'}
            </p>
          </div>
        </div>
        <div className="no-drag flex shrink-0 items-center gap-1 pr-2.5">
          <button
            type="button"
            onClick={onExpand}
            className={cn(ICON_BUTTON, 'bg-accent text-accent-fg hover:bg-accent-hover')}
            aria-label="Expand task queue"
            title="Expand task queue"
          >
            <ChevronUp className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onOpenDashboard}
            className={cn(ICON_BUTTON, 'text-fg-muted hover:bg-surface-hover hover:text-fg')}
            aria-label="Open workspace"
            title="Open workspace"
          >
            <LayoutDashboard className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className={cn(ICON_BUTTON, 'text-fg-muted hover:bg-surface-hover hover:text-fg')}
            aria-label="Close focus window"
            title="Close"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  }

  const isOvertime = focus.mode === 'overtime';
  const progress = isOvertime
    ? 1
    : focus.targetDuration > 0
      ? Math.min(1, focus.elapsedTime / focus.targetDuration)
      : 0;
  const targetMinutes = Math.max(1, Math.round(focus.targetDuration / 60_000));

  return (
    <div className="tymr-focus-bg drag-region relative flex h-screen w-screen items-center overflow-hidden border border-border-strong text-fg">
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 pl-4 pr-2">
        <div className="flex items-center gap-1.5 text-[10px] text-fg-muted">
          <span
            className={cn(
              'h-1.5 w-1.5 shrink-0 rounded-full',
              isOvertime
                ? 'animate-pulse bg-orange'
                : isActive
                  ? 'animate-pulse bg-accent'
                  : 'bg-orange',
            )}
            aria-hidden="true"
          />
          <span className="inline-flex min-w-0 items-center gap-1 truncate font-medium">
            <Folder className="h-2.5 w-2.5 shrink-0 text-fg-subtle" />
            <span className="truncate">{projectName ?? 'No project'}</span>
          </span>
          <span className="text-fg-disabled">·</span>
          <button
            type="button"
            onClick={onExpand}
            className="no-drag shrink-0 rounded bg-surface-subtle/90 px-1.5 py-0.5 text-[9.5px] font-medium text-fg-muted transition-colors hover:bg-surface-hover hover:text-fg"
            title="Expand to view & reorder queue"
          >
            {queueCount} queued
          </button>
        </div>

        <div className="flex items-baseline gap-2">
          <span
            className={cn(
              'font-mono text-[26px] font-semibold leading-none tracking-tight tabular-nums',
              isOvertime ? 'text-orange' : 'text-fg',
            )}
          >
            {isOvertime
              ? `+${formatClock(focus.overtimeDuration)}`
              : formatClock(focus.remainingTime)}
          </span>
          <span className="truncate font-mono text-[10.5px] tabular-nums text-fg-subtle">
            {isOvertime
              ? `Overtime · ${formatDurationMs(focus.elapsedTime)}`
              : `+${formatDurationMs(focus.elapsedTime)} / ${targetMinutes}m`}
          </span>
        </div>

        <p
          className="truncate text-[12px] font-medium text-fg-muted"
          title={focus.taskTitle ?? undefined}
        >
          {focus.taskTitle ?? 'Focus session'}
        </p>
      </div>

      <div className="no-drag grid shrink-0 grid-cols-2 gap-1 pr-2.5">
        <button
          type="button"
          onClick={onPauseResume}
          disabled={busy}
          className={cn(ICON_BUTTON, 'bg-accent text-accent-fg hover:bg-accent-hover')}
          aria-label={isActive ? 'Pause focus' : 'Resume focus'}
          title={isActive ? 'Pause' : 'Resume'}
        >
          {isActive ? (
            <Pause className="h-3.5 w-3.5" />
          ) : (
            <Play className="h-3.5 w-3.5 fill-current" />
          )}
        </button>
        <button
          type="button"
          onClick={onExpand}
          disabled={busy}
          className={cn(
            ICON_BUTTON,
            'text-fg-muted hover:bg-surface-hover hover:text-fg',
          )}
          aria-label="Switch task or expand queue"
          title="Switch task / Expand queue"
        >
          <ListTodo className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onMarkComplete}
          disabled={busy}
          className={cn(
            ICON_BUTTON,
            'text-fg-muted hover:bg-accent-soft hover:text-accent',
          )}
          aria-label="Complete task"
          title="Complete task"
        >
          <Check className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onStop}
          disabled={busy}
          className={cn(
            ICON_BUTTON,
            'text-fg-muted hover:bg-danger-soft hover:text-danger',
          )}
          aria-label="Stop focus"
          title="Stop and save session"
        >
          <Square className="h-3 w-3 fill-current" />
        </button>
      </div>

      <div
        className={cn(
          'absolute bottom-0 left-0 h-[2.5px] transition-[width] duration-500 ease-out',
          isOvertime ? 'bg-orange' : isActive ? 'bg-accent' : 'bg-orange',
        )}
        style={{ width: `${progress * 100}%` }}
        aria-hidden="true"
      />
    </div>
  );
}
