import { Maximize2, Pause, Play } from 'lucide-react';
import type { FocusTimerState } from '../../../shared/ipc';
import { cn } from '../../lib/cn';
import { formatClock } from '../../lib/format';
import { Button } from '../../components/ui/button';

export interface ActiveFocusBannerProps {
  focus: FocusTimerState;
  onOpenFocusWindow: () => void;
  onPauseResume: () => void;
}

/**
 * Slim dashboard banner shown while a focus session is live. It mirrors the
 * main-process state and offers a way to bring the compact window back if it
 * was closed.
 */
export function ActiveFocusBanner({
  focus,
  onOpenFocusWindow,
  onPauseResume,
}: ActiveFocusBannerProps) {
  const isActive = focus.status === 'active';
  const progress =
    focus.targetDuration > 0
      ? Math.min(1, focus.elapsedTime / focus.targetDuration)
      : 0;

  return (
    <div className="relative overflow-hidden rounded-lg border border-accent/25 bg-accent-soft px-3.5 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={cn(
              'h-2 w-2 shrink-0 rounded-full',
              isActive ? 'animate-pulse bg-accent' : 'bg-warning',
            )}
            aria-hidden="true"
          />
          <span
            className={cn(
              'shrink-0 text-[10px] font-semibold uppercase tracking-wider',
              isActive ? 'text-accent' : 'text-warning',
            )}
          >
            {isActive ? 'Focusing' : 'Paused'}
          </span>
          <span className="min-w-0 truncate text-[13px] font-medium text-fg">
            {focus.taskTitle ?? 'Focus session'}
          </span>
          {focus.context ? (
            <span className="hidden shrink-0 text-[11px] text-fg-muted sm:inline">
              {focus.context.label} {focus.context.position}/{focus.context.totalTasks}
            </span>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="text-[15px] font-semibold tabular-nums tracking-tight text-fg">
            {formatClock(focus.remainingTime)}
          </span>
          <Button
            variant="secondary"
            size="icon-xs"
            className="h-7 w-7"
            onClick={onPauseResume}
            aria-label={isActive ? 'Pause focus' : 'Resume focus'}
            title={isActive ? 'Pause focus' : 'Resume focus'}
          >
            {isActive ? <Pause /> : <Play />}
          </Button>
          <Button
            variant="secondary"
            size="xs"
            className="h-7 text-[11px]"
            onClick={onOpenFocusWindow}
          >
            <Maximize2 />
            Open focus window
          </Button>
        </div>
      </div>
      <div
        className={cn(
          'absolute bottom-0 left-0 h-[2px] transition-[width] duration-500 ease-out',
          isActive ? 'bg-accent' : 'bg-warning',
        )}
        style={{ width: `${progress * 100}%` }}
        aria-hidden="true"
      />
    </div>
  );
}
