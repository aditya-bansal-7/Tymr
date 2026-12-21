import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  Coffee,
  Pause,
  Play,
  SkipForward,
  Timer,
  X,
} from 'lucide-react';
import {
  LONG_BREAK_INTERVAL,
  POMODORO_DURATIONS,
  type PomodoroType,
} from '../../../shared/constants';
import { useTimerStore } from '../../stores/timer-store';
import { useTaskStore } from '../../stores/task-store';
import { formatClock } from '../../lib/format';
import { cn } from '../../lib/cn';
import { Button } from '../../components/ui/button';
import { ProgressBar } from '../../components/ui/progress';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../components/ui/select';

const PHASE_LABELS: Record<PomodoroType, string> = {
  work: 'Focus',
  short_break: 'Short Break',
  long_break: 'Long Break',
};

const NO_TASK = '__none__';

export { formatClock };

/**
 * Pomodoro card. All timing and phase transitions are owned by the
 * main-process Pomodoro engine; this component only renders state and sends
 * commands through the preload API.
 */
export function PomodoroTimer() {
  const pomodoro = useTimerStore((state) => state.pomodoro);
  const pomodoroEvent = useTimerStore((state) => state.pomodoroEvent);
  const start = useTimerStore((state) => state.pomodoroStart);
  const pause = useTimerStore((state) => state.pomodoroPause);
  const resume = useTimerStore((state) => state.pomodoroResume);
  const complete = useTimerStore((state) => state.pomodoroComplete);
  const skip = useTimerStore((state) => state.pomodoroSkip);
  const clearEvent = useTimerStore((state) => state.clearPomodoroEvent);

  const tasks = useTaskStore((state) => state.tasks);
  const [selectedTaskId, setSelectedTaskId] = useState(NO_TASK);

  const openTasks = useMemo(
    () => tasks.filter((task) => task.status !== 'done'),
    [tasks],
  );

  // Clear the completion banner automatically.
  useEffect(() => {
    if (!pomodoroEvent) return;
    const timeout = window.setTimeout(clearEvent, 6000);
    return () => window.clearTimeout(timeout);
  }, [pomodoroEvent, clearEvent]);

  // If the selected task is deleted or completed, reset the selection.
  useEffect(() => {
    if (
      selectedTaskId !== NO_TASK &&
      !openTasks.some((task) => task.id === selectedTaskId)
    ) {
      setSelectedTaskId(NO_TASK);
    }
  }, [openTasks, selectedTaskId]);

  const isWork = pomodoro.sessionType === 'work';
  const isActive = pomodoro.status === 'active';
  const isPaused = pomodoro.status === 'paused';
  const isLive = isActive || isPaused;

  const progress =
    pomodoro.targetDuration > 0
      ? Math.min(1, pomodoro.elapsedTime / pomodoro.targetDuration)
      : 0;

  const cycleCount =
    pomodoro.sessionType === 'long_break'
      ? LONG_BREAK_INTERVAL
      : pomodoro.cycleCount;
  const untilLongBreak = Math.max(0, LONG_BREAK_INTERVAL - pomodoro.cycleCount);
  const linkedTask = pomodoro.taskId
    ? tasks.find((task) => task.id === pomodoro.taskId) ?? null
    : null;

  return (
    <section
      className="rounded-xl border border-border bg-surface p-4 shadow-xs"
      aria-label="Pomodoro timer"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={cn(
              'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
              isWork ? 'bg-accent-soft text-accent' : 'bg-success-soft text-success',
            )}
          >
            {isWork ? (
              <Timer className="h-3.5 w-3.5" />
            ) : (
              <Coffee className="h-3.5 w-3.5" />
            )}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold leading-tight">
              {PHASE_LABELS[pomodoro.sessionType]}
            </p>
            <p className="text-[10px] font-medium uppercase tracking-wider text-fg-subtle">
              {pomodoro.status === 'idle'
                ? 'Pomodoro ready'
                : pomodoro.autoStarted
                  ? 'Auto-started'
                  : isPaused
                    ? 'Paused'
                    : 'In progress'}
            </p>
          </div>
        </div>
        <div
          className="flex shrink-0 items-center gap-1"
          title={`${pomodoro.cycleCount}/${LONG_BREAK_INTERVAL} work sessions in this cycle`}
        >
          {Array.from({ length: LONG_BREAK_INTERVAL }, (_, index) => (
            <span
              key={index}
              className={cn(
                'h-1.5 w-1.5 rounded-full transition-colors',
                index < cycleCount
                  ? isWork
                    ? 'bg-accent'
                    : 'bg-success'
                  : 'bg-border-strong',
              )}
            />
          ))}
        </div>
      </div>

      <AnimatePresence initial={false}>
        {pomodoroEvent ? (
          <motion.div
            initial={{ opacity: 0, height: 0, marginTop: 0 }}
            animate={{ opacity: 1, height: 'auto', marginTop: 12 }}
            exit={{ opacity: 0, height: 0, marginTop: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="overflow-hidden"
          >
            <div
              className="flex items-start justify-between gap-2 rounded-md border border-border bg-surface-subtle/60 px-2.5 py-2 text-[12px] leading-snug text-fg-muted"
              role="status"
            >
              <span>
                {pomodoroEvent.status === 'skipped'
                  ? `${PHASE_LABELS[pomodoroEvent.sessionType]} skipped.`
                  : `${PHASE_LABELS[pomodoroEvent.sessionType]} complete.`}{' '}
                Next up: {PHASE_LABELS[pomodoroEvent.nextSessionType]}.
              </span>
              <button
                type="button"
                onClick={clearEvent}
                className="rounded-sm p-0.5 text-fg-subtle transition-colors hover:bg-surface-subtle hover:text-fg"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <div className="mt-4 flex items-end justify-between gap-2">
        <span className="text-[40px] font-semibold leading-none tracking-tight tabular-nums text-fg">
          {formatClock(pomodoro.remainingTime)}
        </span>
        <div className="pb-0.5 text-right text-[11px] leading-relaxed text-fg-muted">
          <div>
            {Math.round((POMODORO_DURATIONS[pomodoro.sessionType] ?? 0) / 60_000)} min
          </div>
          {isLive ? (
            <div className="text-fg-subtle">
              {Math.max(1, Math.ceil(pomodoro.remainingTime / 60_000))} min left
            </div>
          ) : null}
        </div>
      </div>

      <ProgressBar
        value={progress}
        className="mt-3"
        indicatorClassName={isWork ? 'bg-accent' : 'bg-success'}
        label="Pomodoro progress"
      />

      {!isLive && isWork ? (
        <div className="mt-3.5 space-y-1">
          <label
            htmlFor="pomodoro-task"
            className="block text-[11px] font-medium text-fg-subtle"
          >
            Link to task (optional)
          </label>
          <Select value={selectedTaskId} onValueChange={setSelectedTaskId}>
            <SelectTrigger id="pomodoro-task" className="h-8 text-[12.5px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_TASK}>No task</SelectItem>
              {openTasks.map((task) => (
                <SelectItem key={task.id} value={task.id}>
                  {task.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : linkedTask ? (
        <p className="mt-3 truncate text-[11px] text-fg-muted" title={linkedTask.title}>
          Linked to <span className="font-medium text-fg">{linkedTask.title}</span>
        </p>
      ) : null}

      <div className="mt-3.5 flex items-center gap-2">
        {!isLive ? (
          <Button
            variant="primary"
            size="sm"
            className="h-8 flex-1"
            onClick={() =>
              void start(
                pomodoro.sessionType,
                selectedTaskId === NO_TASK ? null : selectedTaskId,
              )
            }
          >
            <Play />
            Start {PHASE_LABELS[pomodoro.sessionType]}
          </Button>
        ) : (
          <>
            <Button
              variant="primary"
              size="sm"
              className="h-8 flex-1"
              onClick={() => void (isActive ? pause() : resume())}
            >
              {isActive ? <Pause /> : <Play />}
              {isActive ? 'Pause' : 'Resume'}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="h-8 px-2.5 text-xs"
              onClick={() => void complete()}
              title="Finish this session now. Early finishes do not count toward the session counter."
            >
              <CheckCircle2 />
              Finish
            </Button>
            <Button
              variant="secondary"
              size="icon-sm"
              className="h-8 w-8"
              onClick={() => void skip()}
              aria-label="Skip this session"
              title="Skip this session (does not count)"
            >
              <SkipForward />
            </Button>
          </>
        )}
      </div>

      <p className="mt-3 text-[11px] leading-relaxed text-fg-subtle">
        {pomodoro.completedWorkSessions} work{' '}
        {pomodoro.completedWorkSessions === 1 ? 'session' : 'sessions'} completed
        {pomodoro.sessionType === 'long_break'
          ? ' · long break in progress'
          : ` · ${untilLongBreak} until long break`}
      </p>
    </section>
  );
}
