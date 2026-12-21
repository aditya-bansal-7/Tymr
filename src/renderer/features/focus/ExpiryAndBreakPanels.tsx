import { useState, type FormEvent } from 'react';
import {
  AlarmClock,
  CheckCircle2,
  Clock,
  Coffee,
  Infinity as InfinityIcon,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import type { BreakCompletedEvent, BreakState } from '../../../shared/ipc';
import { cn } from '../../lib/cn';
import { formatClock, formatDurationMs } from '../../lib/format';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';

const EXTEND_PRESETS = [5, 10, 15, 20, 30] as const;
const BREAK_PRESETS = [5, 10, 15, 20, 30] as const;

export interface ExpiryPromptCardProps {
  taskTitle: string | null;
  elapsedTime: number;
  busy?: boolean;
  compact?: boolean;
  onCompleteTask: () => void;
  onExtendTime: (minutes: number) => void;
  onStartBreak: (minutes: number, label?: string) => void;
  onContinueWithoutEstimate: () => void;
  onDismiss?: () => void;
}

/**
 * Interactive prompt shown when a task's estimated time expires.
 * Never auto-completes the task; offers Complete, Add More Time, Take a Break,
 * or Continue Without Estimate.
 */
export function ExpiryPromptCard({
  taskTitle,
  elapsedTime,
  busy = false,
  compact = false,
  onCompleteTask,
  onExtendTime,
  onStartBreak,
  onContinueWithoutEstimate,
  onDismiss,
}: ExpiryPromptCardProps) {
  const [panel, setPanel] = useState<'main' | 'extend' | 'break'>('main');
  const [hours, setHours] = useState('');
  const [minutes, setMinutes] = useState('');

  const submitCustom = (event: FormEvent, target: 'extend' | 'break') => {
    event.preventDefault();
    const h = Number.parseInt(hours || '0', 10);
    const m = Number.parseInt(minutes || '0', 10);
    const total = (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
    if (total <= 0) return;
    setHours('');
    setMinutes('');
    if (target === 'extend') {
      onExtendTime(total);
    } else {
      onStartBreak(total, 'Break');
    }
  };

  return (
    <div
      className={cn(
        'rounded-xl border border-orange/40 bg-warning-soft/35 text-fg shadow-sm',
        compact ? 'p-3' : 'p-4',
      )}
      role="region"
      aria-label="Estimated time expired"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-orange/15 text-orange">
            <AlarmClock className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-fg">
              Estimated time is up!
            </p>
            <p className="mt-0.5 text-[12px] leading-snug text-fg-muted">
              <span className="font-medium text-fg">
                {taskTitle ?? 'Your task'}
              </span>{' '}
              is still in progress ({formatDurationMs(elapsedTime)} tracked). What
              would you like to do?
            </p>
          </div>
        </div>
        {onDismiss ? (
          <button
            type="button"
            onClick={onDismiss}
            className="rounded p-1 text-fg-subtle hover:bg-surface-hover hover:text-fg"
            aria-label="Dismiss notification"
            title="Dismiss (keeps task in progress)"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>

      {panel === 'main' ? (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button
            variant="primary"
            size="sm"
            className="h-8 justify-start text-xs"
            onClick={onCompleteTask}
            disabled={busy}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Complete Task
          </Button>
          <Button
            variant="secondary"
            size="sm"
            className="h-8 justify-start text-xs"
            onClick={() => setPanel('extend')}
            disabled={busy}
          >
            <Plus className="h-3.5 w-3.5 text-accent" />
            Add More Time
          </Button>
          <Button
            variant="secondary"
            size="sm"
            className="h-8 justify-start text-xs"
            onClick={() => setPanel('break')}
            disabled={busy}
          >
            <Coffee className="h-3.5 w-3.5 text-lilac" />
            Take a Break
          </Button>
          <Button
            variant="secondary"
            size="sm"
            className="h-8 justify-start text-xs"
            onClick={onContinueWithoutEstimate}
            disabled={busy}
          >
            <InfinityIcon className="h-3.5 w-3.5 text-orange" />
            No Estimate
          </Button>
        </div>
      ) : null}

      {panel === 'extend' ? (
        <div className="mt-3 space-y-2.5 border-t border-border-subtle pt-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
              Add time to estimate
            </span>
            <button
              type="button"
              onClick={() => setPanel('main')}
              className="text-[11px] text-fg-muted hover:text-fg"
            >
              Back
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {EXTEND_PRESETS.map((min) => (
              <Button
                key={min}
                variant="secondary"
                size="xs"
                className="h-7 px-2.5 text-[11.5px]"
                onClick={() => onExtendTime(min)}
                disabled={busy}
              >
                +{min}m
              </Button>
            ))}
          </div>
          <form
            onSubmit={(e) => submitCustom(e, 'extend')}
            className="flex items-center gap-1.5"
          >
            <Input
              type="number"
              min={0}
              max={8}
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              placeholder="hr"
              aria-label="Custom hours"
              className="h-7 w-14 px-2 text-center text-xs tabular-nums"
            />
            <span className="text-xs text-fg-subtle">h</span>
            <Input
              type="number"
              min={0}
              max={480}
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
              placeholder="min"
              aria-label="Custom minutes"
              className="h-7 w-16 px-2 text-center text-xs tabular-nums"
            />
            <span className="text-xs text-fg-subtle">m</span>
            <Button
              type="submit"
              variant="primary"
              size="xs"
              className="ml-auto h-7 text-xs"
              disabled={busy || (!hours && !minutes)}
            >
              Add
            </Button>
          </form>
        </div>
      ) : null}

      {panel === 'break' ? (
        <div className="mt-3 space-y-2.5 border-t border-border-subtle pt-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
              Choose break duration
            </span>
            <button
              type="button"
              onClick={() => setPanel('main')}
              className="text-[11px] text-fg-muted hover:text-fg"
            >
              Back
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {BREAK_PRESETS.map((min) => (
              <Button
                key={min}
                variant="secondary"
                size="xs"
                className="h-7 px-2.5 text-[11.5px]"
                onClick={() => onStartBreak(min, `${min}m Break`)}
                disabled={busy}
              >
                {min}m
              </Button>
            ))}
          </div>
          <form
            onSubmit={(e) => submitCustom(e, 'break')}
            className="flex items-center gap-1.5"
          >
            <Input
              type="number"
              min={0}
              max={4}
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              placeholder="hr"
              aria-label="Custom break hours"
              className="h-7 w-14 px-2 text-center text-xs tabular-nums"
            />
            <span className="text-xs text-fg-subtle">h</span>
            <Input
              type="number"
              min={0}
              max={240}
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
              placeholder="min"
              aria-label="Custom break minutes"
              className="h-7 w-16 px-2 text-center text-xs tabular-nums"
            />
            <span className="text-xs text-fg-subtle">m</span>
            <Button
              type="submit"
              variant="primary"
              size="xs"
              className="ml-auto h-7 text-xs"
              disabled={busy || (!hours && !minutes)}
            >
              Start Break
            </Button>
          </form>
        </div>
      ) : null}
    </div>
  );
}

export interface BreakPanelCardProps {
  breakState: BreakState;
  busy?: boolean;
  compact?: boolean;
  onPauseResume: () => void;
  onEndBreak: () => void;
  onExtendBreak: (minutes: number) => void;
  onResumePreviousTask: () => void;
  onChooseAnotherTask?: () => void;
}

/**
 * Relaxing break interface shown while a dedicated break timer is active.
 */
export function BreakPanelCard({
  breakState,
  busy = false,
  compact = false,
  onPauseResume,
  onEndBreak,
  onExtendBreak,
  onResumePreviousTask,
  onChooseAnotherTask,
}: BreakPanelCardProps) {
  const isActive = breakState.status === 'active';
  const progress =
    breakState.targetDuration > 0
      ? Math.min(1, breakState.elapsedTime / breakState.targetDuration)
      : 0;

  return (
    <div
      className={cn(
        'rounded-xl border border-lilac/30 bg-gradient-to-br from-lilac/12 via-surface/90 to-blue/10 text-fg shadow-sm',
        compact ? 'p-3.5' : 'p-6',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-lilac/15 px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-wider text-lilac">
          <Coffee className="h-3 w-3" />
          {breakState.label}
        </span>
        <span className="text-[11px] text-fg-muted">
          {isActive ? 'Resting' : 'Paused'}
        </span>
      </div>

      <div className="mt-3 flex items-baseline justify-between gap-2">
        <span
          className={cn(
            'font-mono font-semibold leading-none tracking-tight tabular-nums text-fg',
            compact ? 'text-[36px]' : 'text-[52px]',
          )}
        >
          {formatClock(breakState.remainingTime)}
        </span>
        <span className="text-[11.5px] tabular-nums text-fg-muted">
          {Math.round(progress * 100)}%
        </span>
      </div>

      {breakState.previousTaskTitle ? (
        <p className="mt-2 truncate text-[12px] text-fg-muted">
          Paused task:{' '}
          <span className="font-medium text-fg">
            {breakState.previousTaskTitle}
          </span>
        </p>
      ) : null}

      <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
        <Button
          variant="secondary"
          size="sm"
          className="h-8 text-xs"
          onClick={onPauseResume}
          disabled={busy}
        >
          {isActive ? <Pause /> : <Play className="fill-current" />}
          {isActive ? 'Pause' : 'Resume'}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          className="h-8 text-xs"
          onClick={() => onExtendBreak(5)}
          disabled={busy}
        >
          +5m
        </Button>
        <Button
          variant="secondary"
          size="sm"
          className="h-8 text-xs"
          onClick={() => onExtendBreak(10)}
          disabled={busy}
        >
          +10m
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="ml-auto h-8 text-xs text-fg-muted hover:bg-danger-soft hover:text-danger"
          onClick={onEndBreak}
          disabled={busy}
        >
          <Square className="h-3 w-3 fill-current" />
          End Break
        </Button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border-subtle pt-3">
        {breakState.previousTaskId ? (
          <Button
            variant="primary"
            size="sm"
            className="h-8 flex-1 text-xs"
            onClick={onResumePreviousTask}
            disabled={busy}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Resume Previous Task
          </Button>
        ) : null}
        {onChooseAnotherTask ? (
          <Button
            variant="secondary"
            size="sm"
            className="h-8 flex-1 text-xs"
            onClick={onChooseAnotherTask}
            disabled={busy}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Choose Another Task
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export function BreakEndedCard({
  event,
  busy = false,
  onResumePreviousTask,
  onChooseAnotherTask,
  onDismiss,
}: {
  event: BreakCompletedEvent;
  busy?: boolean;
  onResumePreviousTask: () => void;
  onChooseAnotherTask?: () => void;
  onDismiss: () => void;
}) {
  return (
    <div className="rounded-xl border border-lilac/35 bg-lilac/10 p-3.5 text-fg">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <Coffee className="mt-0.5 h-4 w-4 shrink-0 text-lilac" />
          <div className="min-w-0">
            <p className="text-[13px] font-semibold">Break ended</p>
            <p className="mt-0.5 text-[12px] text-fg-muted">
              {event.previousTaskTitle
                ? `Ready to resume "${event.previousTaskTitle}"?`
                : 'Ready to start your next task?'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="rounded p-1 text-fg-subtle hover:bg-surface-hover hover:text-fg"
          aria-label="Dismiss"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {event.previousTaskId ? (
          <Button
            variant="primary"
            size="sm"
            className="h-8 flex-1 text-xs"
            onClick={onResumePreviousTask}
            disabled={busy}
          >
            <Play className="fill-current" />
            Resume Previous Task
          </Button>
        ) : null}
        {onChooseAnotherTask ? (
          <Button
            variant="secondary"
            size="sm"
            className="h-8 flex-1 text-xs"
            onClick={onChooseAnotherTask}
            disabled={busy}
          >
            <Clock className="h-3.5 w-3.5" />
            Choose Another Task
          </Button>
        ) : null}
      </div>
    </div>
  );
}
