import { AlarmClock, Coffee, Maximize2, Pause, Play, Sparkles } from 'lucide-react';
import type { BreakState, FocusTimerState } from '../../../shared/ipc';
import { cn } from '../../lib/cn';
import { formatClock } from '../../lib/format';
import { Button } from '../../components/ui/button';

export interface ActiveFocusBannerProps {
  focus: FocusTimerState;
  breakState?: BreakState;
  onOpenFocusMode?: () => void;
  onOpenFocusWindow: () => void;
  onPauseResume: () => void;
}

/**
 * Slim workspace banner shown while a focus or break session is live. Mirrors
 * the main-process timer state and offers one-click access to Focus Mode or
 * the always-on-top floating timer.
 */
export function ActiveFocusBanner({
  focus,
  breakState,
  onOpenFocusMode,
  onOpenFocusWindow,
  onPauseResume,
}: ActiveFocusBannerProps) {
  if (breakState && breakState.status !== 'idle') {
    const breakProgress =
      breakState.targetDuration > 0
        ? Math.min(1, breakState.elapsedTime / breakState.targetDuration)
        : 0;
    return (
      <div className="relative overflow-hidden rounded-xl border border-lilac/35 bg-lilac/10 px-4 py-2.5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <Coffee className="h-4 w-4 shrink-0 text-lilac" />
            <span className="shrink-0 text-[10.5px] font-semibold uppercase tracking-wider text-lilac">
              {breakState.label}
            </span>
            <span className="min-w-0 truncate text-[13px] font-medium text-fg">
              {breakState.previousTaskTitle
                ? `Paused: ${breakState.previousTaskTitle}`
                : 'Taking a break'}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <span className="mr-1 font-mono text-[14.5px] font-semibold tabular-nums tracking-tight text-fg">
              {formatClock(breakState.remainingTime)}
            </span>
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
            >
              <Maximize2 className="h-3 w-3" />
              Float
            </Button>
          </div>
        </div>
        <div
          className="absolute bottom-0 left-0 h-[2px] bg-lilac transition-[width] duration-500 ease-out"
          style={{ width: `${breakProgress * 100}%` }}
          aria-hidden="true"
        />
      </div>
    );
  }

  const isActive = focus.status === 'active';
  const isExpired = focus.status === 'expired';
  const isOvertime = focus.mode === 'overtime';
  const progress = isOvertime || isExpired
    ? 1
    : focus.targetDuration > 0
      ? Math.min(1, focus.elapsedTime / focus.targetDuration)
      : 0;

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-xl border px-4 py-2.5 shadow-xs',
        isExpired
          ? 'border-orange/50 bg-warning-soft/30'
          : 'border-accent-border bg-surface-active/70',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex min-w-0 items-center gap-2.5">
          {isExpired ? (
            <AlarmClock className="h-4 w-4 shrink-0 text-orange" />
          ) : (
            <span
              className={cn(
                'h-2 w-2 shrink-0 rounded-full',
                isOvertime
                  ? 'animate-pulse bg-orange'
                  : isActive
                    ? 'animate-pulse bg-accent'
                    : 'bg-orange',
              )}
              aria-hidden="true"
            />
          )}
          <span
            className={cn(
              'shrink-0 text-[10.5px] font-semibold uppercase tracking-wider',
              isExpired || isOvertime
                ? 'text-orange'
                : isActive
                  ? 'text-accent'
                  : 'text-orange',
            )}
          >
            {isExpired
              ? "Time's up"
              : isOvertime
                ? 'Overtime'
                : isActive
                  ? 'Focusing'
                  : 'Paused'}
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
          <span
            className={cn(
              'mr-1 font-mono text-[14.5px] font-semibold tabular-nums tracking-tight',
              isOvertime || isExpired ? 'text-orange' : 'text-fg',
            )}
          >
            {isOvertime
              ? `+${formatClock(focus.overtimeDuration)}`
              : formatClock(focus.remainingTime)}
          </span>
          {!isExpired ? (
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
          ) : null}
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
          isOvertime || isExpired ? 'bg-orange' : isActive ? 'bg-accent' : 'bg-orange',
        )}
        style={{ width: `${progress * 100}%` }}
        aria-hidden="true"
      />
    </div>
  );
}
