import { Maximize2, Pause, Play, Sparkles } from 'lucide-react';
import type { FocusTimerState } from '../../../shared/ipc';
import { cn } from '../../lib/cn';
import { formatClock } from '../../lib/format';
import { Button } from '../../components/ui/button';

export interface ActiveFocusBannerProps {
  focus: FocusTimerState;
  onOpenFocusMode?: () => void;
  onOpenFocusWindow: () => void;
  onPauseResume: () => void;
}

/**
 * Slim workspace banner shown while a focus session is live. Mirrors the
 * main-process focus state and offers one-click access to Focus Mode or the
 * always-on-top floating timer.
 */
export function ActiveFocusBanner({
  focus,
  onOpenFocusMode,
  onOpenFocusWindow,
  onPauseResume,
}: ActiveFocusBannerProps) {
  const isActive = focus.status === 'active';
  const progress =
    focus.targetDuration > 0
      ? Math.min(1, focus.elapsedTime / focus.targetDuration)
      : 0;

  return (
    <div className="relative overflow-hidden rounded-xl border border-accent-border bg-surface-active/70 px-4 py-2.5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={cn(
              'h-2 w-2 shrink-0 rounded-full',
              isActive ? 'animate-pulse bg-accent' : 'bg-orange',
            )}
            aria-hidden="true"
          />
          <span
            className={cn(
              'shrink-0 text-[10.5px] font-semibold uppercase tracking-wider',
              isActive ? 'text-accent' : 'text-orange',
            )}
          >
            {isActive ? 'Focusing' : 'Paused'}
          </span>
          <span className="min-w-0 truncate text-[13px] font-medium text-fg">
            {focus.taskTitle ?? 'Focus session'}
          </span>
          {focus.context ? (
            <span className="hidden shrink-0 rounded-md bg-surface/80 px-1.5 py-0.5 text-[10.5px] font-medium tabular-nums text-fg-muted sm:inline">
              {focus.context.label} · {focus.context.position}/{focus.context.totalTasks}
            </span>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span className="mr-1 font-mono text-[14.5px] font-semibold tabular-nums tracking-tight text-fg">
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
          {onOpenFocusMode ? (
            <Button
              variant="primary"
              size="xs"
              className="h-7 text-[11.5px]"
              onClick={onOpenFocusMode}
            >
              <Sparkles className="h-3 w-3" />
              Focus Mode
            </Button>
          ) : null}
          <Button
            variant="secondary"
            size="xs"
            className="h-7 text-[11.5px]"
            onClick={onOpenFocusWindow}
            title="Collapse to floating timer"
          >
            <Maximize2 className="h-3 w-3" />
            Float
          </Button>
        </div>
      </div>
      <div
        className={cn(
          'absolute bottom-0 left-0 h-[2px] transition-[width] duration-500 ease-out',
          isActive ? 'bg-accent' : 'bg-orange',
        )}
        style={{ width: `${progress * 100}%` }}
        aria-hidden="true"
      />
    </div>
  );
}
