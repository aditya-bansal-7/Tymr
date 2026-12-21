import {
  Check,
  CheckCircle2,
  ChevronUp,
  LayoutDashboard,
  Pause,
  Play,
  SkipForward,
  Square,
  Timer,
  X,
} from 'lucide-react';
import type { FocusTimerState } from '../../../shared/ipc';
import { cn } from '../../lib/cn';
import { formatClock } from '../../lib/format';
import type { CompletedInfo } from './types';

const ICON_BUTTON =
  'flex h-[30px] w-[30px] items-center justify-center rounded-lg transition-all duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-40';

export interface FocusCompactProps {
  focus: FocusTimerState;
  completed: CompletedInfo | null;
  busy: boolean;
  onPauseResume: () => void;
  onStop: () => void;
  onExpand: () => void;
  onClose: () => void;
  onMarkComplete: () => void;
  onStartNext: () => void;
  onOpenDashboard: () => void;
}

/**
 * Pill mode: compact always-on-top floating timer companion.
 */
export function FocusCompact({
  focus,
  completed,
  busy,
  onPauseResume,
  onStop,
  onExpand,
  onClose,
  onMarkComplete,
  onStartNext,
  onOpenDashboard,
}: FocusCompactProps) {
  const isLive = focus.status === 'active' || focus.status === 'paused';
  const isActive = focus.status === 'active';

  if (completed) {
    return (
      <div className="drag-region relative flex h-screen w-screen items-center overflow-hidden border border-border-strong bg-sidebar text-fg">
        <div className="flex min-w-0 flex-1 items-center gap-2.5 pl-4 pr-2">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-accent" />
          <div className="min-w-0">
            <p className="truncate font-mono text-[11px] font-semibold uppercase tracking-wider text-accent">
              Done · {formatClock(completed.elapsedTime)}
            </p>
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
            onClick={onOpenDashboard}
            disabled={busy}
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
      <div className="drag-region relative flex h-screen w-screen items-center overflow-hidden border border-border-strong bg-sidebar text-fg">
        <div className="flex min-w-0 flex-1 items-center gap-2.5 pl-4 pr-2">
          <Timer className="h-5 w-5 shrink-0 text-fg-subtle" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold">No active session</p>
            <p className="truncate text-[11px] text-fg-muted">
              Start focusing from a task
            </p>
          </div>
        </div>
        <div className="no-drag flex shrink-0 items-center gap-1 pr-2.5">
          <button
            type="button"
            onClick={onOpenDashboard}
            className={cn(ICON_BUTTON, 'bg-accent text-accent-fg hover:bg-accent-hover')}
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

  const progress =
    focus.targetDuration > 0
      ? Math.min(1, focus.elapsedTime / focus.targetDuration)
      : 0;

  return (
    <div className="drag-region relative flex h-screen w-screen items-center overflow-hidden border border-border-strong bg-sidebar text-fg">
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 pl-4 pr-2">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              'h-2 w-2 shrink-0 rounded-full',
              isActive ? 'animate-pulse bg-accent' : 'bg-orange',
            )}
            aria-hidden="true"
          />
          <span className="font-mono text-[28px] font-semibold leading-none tracking-tight tabular-nums text-fg">
            {formatClock(focus.remainingTime)}
          </span>
          <span
            className={cn(
              'rounded px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider',
              isActive
                ? 'bg-accent-soft text-accent'
                : 'bg-warning-soft text-orange',
            )}
          >
            {isActive ? 'Focus' : 'Paused'}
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
          onClick={onExpand}
          className={cn(ICON_BUTTON, 'text-fg-muted hover:bg-surface-hover hover:text-fg')}
          aria-label="Expand to Tower mode"
          title="Expand to Tower"
        >
          <ChevronUp className="h-4 w-4" />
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
          isActive ? 'bg-accent' : 'bg-orange',
        )}
        style={{ width: `${progress * 100}%` }}
        aria-hidden="true"
      />
    </div>
  );
}
