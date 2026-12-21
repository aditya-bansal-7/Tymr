import { useEffect, useMemo, useState } from 'react';
import {
  AlarmClock,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Coffee,
  Maximize2,
  Pause,
  Play,
  Plus,
  SkipForward,
  Sparkles,
  Square,
} from 'lucide-react';
import type { FocusContextRef, FocusTimerState } from '../../../shared/ipc';
import type { Project, Task } from '../../../shared/schemas/task-schema';
import { cn } from '../../lib/cn';
import { focusTargetForTask } from '../../lib/focus';
import { formatClock, formatDurationMs } from '../../lib/format';
import { PRIORITY_META } from '../../lib/task-meta';
import { sortTasks } from '../../stores/task-store';
import { useTimerStore } from '../../stores/timer-store';
import { Button } from '../../components/ui/button';
import { ProgressBar } from '../../components/ui/progress';
import {
  BreakEndedCard,
  BreakPanelCard,
  ExpiryPromptCard,
} from './ExpiryAndBreakPanels';

export interface FocusModeViewProps {
  tasks: Task[];
  projects: Project[];
  focus: FocusTimerState;
  onExit: () => void;
  onCollapseToFloat: () => void;
  onStartTask: (task: Task, context: FocusContextRef | null) => void;
  onStartTodayList: () => void;
  onPauseResume: () => void;
  onCompleteTask: (taskId: string) => void;
  onSkipNext: () => void;
  onStopSession: () => void;
}

/**
 * Signature distraction-free Focus Mode panel inspired by Blitzit's Focus
 * experience. Keeps the active task and timer front-and-center while keeping
 * the remaining queue quietly accessible.
 */
export function FocusModeView({
  tasks,
  projects,
  focus,
  onExit,
  onCollapseToFloat,
  onStartTask,
  onStartTodayList,
  onPauseResume,
  onCompleteTask,
  onSkipNext,
  onStopSession,
}: FocusModeViewProps) {
  const breakState = useTimerStore((state) => state.breakState);
  const breakCompletedEvent = useTimerStore((state) => state.breakCompletedEvent);
  const clearBreakCompletedEvent = useTimerStore(
    (state) => state.clearBreakCompletedEvent,
  );
  const focusExtend = useTimerStore((state) => state.focusExtend);
  const focusContinueOvertime = useTimerStore(
    (state) => state.focusContinueOvertime,
  );
  const focusStart = useTimerStore((state) => state.focusStart);
  const breakStart = useTimerStore((state) => state.breakStart);
  const breakPause = useTimerStore((state) => state.breakPause);
  const breakResume = useTimerStore((state) => state.breakResume);
  const breakExtend = useTimerStore((state) => state.breakExtend);
  const breakEnd = useTimerStore((state) => state.breakEnd);
  const [quickPanel, setQuickPanel] = useState<'none' | 'extend' | 'break'>('none');

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onExit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onExit]);

  const isLive =
    focus.status === 'active' ||
    focus.status === 'paused' ||
    focus.status === 'expired';
  const isActive = focus.status === 'active';
  const isExpired = focus.status === 'expired';
  const isOvertime = focus.mode === 'overtime';
  const isBreakLive = breakState.status !== 'idle';

  const currentTask = useMemo(
    () => (focus.taskId ? tasks.find((t) => t.id === focus.taskId) ?? null : null),
    [focus.taskId, tasks],
  );

  const currentProject = useMemo(
    () =>
      currentTask?.project_id
        ? projects.find((p) => p.id === currentTask.project_id) ?? null
        : null,
    [currentTask, projects],
  );

  const queueTasks = useMemo(() => {
    const todayOpen = sortTasks(tasks.filter((t) => t.status === 'today'));
    const otherOpen = sortTasks(
      tasks.filter((t) => t.status !== 'done' && t.status !== 'today'),
    );
    const combined = [...todayOpen, ...otherOpen];
    return combined.filter((t) => t.id !== focus.taskId);
  }, [tasks, focus.taskId]);

  const completedToday = useMemo(() => {
    const today = new Date();
    const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    return tasks.filter(
      (t) => t.status === 'done' && t.completed_at?.slice(0, 10) === todayKey,
    );
  }, [tasks]);

  const progress = isOvertime || isExpired
    ? 1
    : focus.targetDuration > 0
      ? Math.min(1, focus.elapsedTime / focus.targetDuration)
      : 0;
  const targetMinutes = Math.max(1, Math.round(focus.targetDuration / 60_000));

  const handleStartBreak = async (minutes = 5, label = `${minutes}m Break`) => {
    await breakStart(minutes * 60_000, label, focus.taskId);
  };

  const handleResumePreviousTask = async () => {
    const prevId =
      breakState.previousTaskId ?? breakCompletedEvent?.previousTaskId ?? null;
    if (!prevId) return;
    const prevTask = tasks.find((t) => t.id === prevId);
    if (!prevTask) return;
    const ok = await focusStart(prevTask.id, focusTargetForTask(prevTask), null);
    if (ok) clearBreakCompletedEvent();
  };

  return (
    <div className="tymr-focus-bg fixed inset-0 z-50 flex flex-col overflow-hidden text-fg">
      {/* Minimal top bar */}
      <header className="drag-region flex h-14 shrink-0 items-center justify-between px-6">
        <div className="no-drag flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            className="h-8 gap-1.5 text-fg-muted hover:text-fg"
            onClick={onExit}
          >
            <ArrowLeft className="h-4 w-4" />
            Exit focus
          </Button>
          {isLive ? (
            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface/80 px-3 py-1 text-[11.5px] font-medium">
              {isExpired ? (
                <AlarmClock className="h-3 w-3 text-orange" />
              ) : (
                <span
                  className={cn(
                    'h-1.5 w-1.5 rounded-full',
                    isOvertime
                      ? 'animate-pulse bg-orange'
                      : isActive
                        ? 'animate-pulse bg-accent'
                        : 'bg-orange',
                  )}
                />
              )}
              <span
                className={
                  isExpired || isOvertime
                    ? 'text-orange'
                    : isActive
                      ? 'text-accent'
                      : 'text-orange'
                }
              >
                {isExpired
                  ? "Time's up"
                  : isOvertime
                    ? 'Overtime'
                    : isActive
                      ? 'Focusing'
                      : 'Paused'}
              </span>
              {focus.context ? (
                <span className="text-fg-subtle">
                  · {focus.context.label} {focus.context.position}/
                  {focus.context.totalTasks}
                </span>
              ) : null}
            </span>
          ) : null}
        </div>

        <div className="no-drag flex items-center gap-2">
          {!isBreakLive ? (
            <Button
              variant="secondary"
              size="sm"
              className="h-8 text-[12px]"
              onClick={() => void handleStartBreak(5, '5m Break')}
              title="Take a 5-minute break"
            >
              <Coffee className="h-3.5 w-3.5 text-lilac" />
              Take break
            </Button>
          ) : null}
          <Button
            variant="secondary"
            size="sm"
            className="h-8 text-[12px]"
            onClick={onCollapseToFloat}
            title="Collapse into always-on-top floating timer"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            Floating timer
          </Button>
        </div>
      </header>

      {/* Main focus stage */}
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-6 py-6">
        <div className="w-full max-w-2xl space-y-8">
          {isBreakLive ? (
            <BreakPanelCard
              breakState={breakState}
              onPauseResume={() =>
                void (breakState.status === 'active'
                  ? breakPause()
                  : breakResume())
              }
              onEndBreak={() => void breakEnd()}
              onExtendBreak={(mins) => void breakExtend(mins)}
              onResumePreviousTask={() => void handleResumePreviousTask()}
            />
          ) : isExpired ? (
            <ExpiryPromptCard
              taskTitle={focus.taskTitle ?? currentTask?.title ?? null}
              elapsedTime={focus.elapsedTime}
              onCompleteTask={() => {
                if (focus.taskId) onCompleteTask(focus.taskId);
              }}
              onExtendTime={(mins) => void focusExtend(mins)}
              onStartBreak={(mins, label) => void handleStartBreak(mins, label)}
              onContinueWithoutEstimate={() => void focusContinueOvertime()}
            />
          ) : isLive ? (
            <div className="rounded-2xl border border-border-strong bg-surface/85 p-8 shadow-lg backdrop-blur-sm sm:p-10">
              {/* Task metadata */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {currentProject ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-subtle px-2.5 py-0.5 text-[11.5px] font-medium text-fg-muted">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: currentProject.color }}
                      />
                      {currentProject.name}
                    </span>
                  ) : null}
                  {currentTask && currentTask.priority !== 'medium' ? (
                    <span
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium',
                        PRIORITY_META[currentTask.priority].badge,
                      )}
                    >
                      <span
                        className={cn(
                          'h-1.5 w-1.5 rounded-full',
                          PRIORITY_META[currentTask.priority].dot,
                        )}
                      />
                      {PRIORITY_META[currentTask.priority].label}
                    </span>
                  ) : null}
                </div>
                <span className="flex items-center gap-1.5 text-[12px] tabular-nums text-fg-subtle">
                  <Clock className="h-3.5 w-3.5" />
                  {targetMinutes}m target
                </span>
              </div>

              {/* Active task title */}
              <h2 className="mt-4 text-[26px] font-semibold leading-tight tracking-tight text-fg sm:text-[32px]">
                {focus.taskTitle ?? currentTask?.title ?? 'Focus session'}
              </h2>
              {currentTask?.description ? (
                <p className="mt-2 line-clamp-2 text-[13.5px] leading-relaxed text-fg-muted">
                  {currentTask.description}
                </p>
              ) : null}

              {/* Large tabular timer */}
              <div className="mt-8 flex flex-wrap items-baseline justify-between gap-4">
                <div
                  className={cn(
                    'font-mono text-[64px] font-semibold leading-none tracking-tight tabular-nums sm:text-[76px]',
                    isOvertime ? 'text-orange' : 'text-fg',
                  )}
                >
                  {isOvertime
                    ? `+${formatClock(focus.overtimeDuration)}`
                    : formatClock(focus.remainingTime)}
                </div>
                <div className="text-right text-[12.5px] tabular-nums text-fg-muted">
                  <div className="font-medium text-fg">
                    {formatDurationMs(focus.elapsedTime)} elapsed
                  </div>
                  <div className={isOvertime ? 'font-medium text-orange' : 'text-fg-subtle'}>
                    {isOvertime
                      ? 'Overtime (no estimate)'
                      : `${Math.round(progress * 100)}% complete`}
                  </div>
                </div>
              </div>

              <ProgressBar
                value={progress}
                className="mt-5 h-2 bg-surface-subtle"
                indicatorClassName={
                  isOvertime ? 'bg-orange' : isActive ? 'bg-accent' : 'bg-orange'
                }
                label="Focus session progress"
              />

              {/* Primary focus actions */}
              <div className="mt-7 flex flex-wrap items-center gap-2.5">
                <Button
                  variant="primary"
                  size="lg"
                  className="h-11 px-6 text-[14px]"
                  onClick={onPauseResume}
                >
                  {isActive ? <Pause /> : <Play className="fill-current" />}
                  {isActive ? 'Pause' : 'Resume'}
                </Button>

                <Button
                  variant="secondary"
                  size="lg"
                  className="h-11 text-[13.5px]"
                  onClick={() =>
                    setQuickPanel((p) => (p === 'extend' ? 'none' : 'extend'))
                  }
                >
                  <Plus className="h-4 w-4" />
                  Add time
                </Button>

                {focus.taskId ? (
                  <Button
                    variant="secondary"
                    size="lg"
                    className="h-11 border-accent-border/60 text-[13.5px] hover:border-accent-border hover:bg-surface-active hover:text-accent"
                    onClick={() => onCompleteTask(focus.taskId!)}
                  >
                    <CheckCircle2 />
                    Complete task
                  </Button>
                ) : null}

                {focus.nextTask ? (
                  <Button
                    variant="secondary"
                    size="lg"
                    className="h-11 text-[13.5px]"
                    onClick={onSkipNext}
                    title={`Skip to: ${focus.nextTask.title}`}
                  >
                    <SkipForward />
                    Skip
                  </Button>
                ) : null}

                <Button
                  variant="ghost"
                  size="lg"
                  className="ml-auto h-11 text-[13px] text-fg-muted hover:bg-danger-soft hover:text-danger"
                  onClick={onStopSession}
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  Stop
                </Button>
              </div>

              {quickPanel === 'extend' ? (
                <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-border-subtle bg-surface-subtle/60 p-3">
                  <span className="text-xs font-medium text-fg-muted">
                    Extend estimate:
                  </span>
                  {[5, 10, 15, 20, 30].map((m) => (
                    <Button
                      key={m}
                      variant="secondary"
                      size="sm"
                      className="h-7 px-2.5 text-xs"
                      onClick={() => {
                        setQuickPanel('none');
                        void focusExtend(m);
                      }}
                    >
                      +{m}m
                    </Button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : (
            <div className="space-y-4">
              {breakCompletedEvent ? (
                <BreakEndedCard
                  event={breakCompletedEvent}
                  onResumePreviousTask={() => void handleResumePreviousTask()}
                  onDismiss={clearBreakCompletedEvent}
                />
              ) : null}
              <div className="rounded-2xl border border-border bg-surface/85 p-8 text-center shadow-lg">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                <Sparkles className="h-5 w-5" />
              </div>
              <h2 className="text-[22px] font-semibold tracking-tight text-fg">
                Ready to focus
              </h2>
              <p className="mx-auto mt-1.5 max-w-md text-[13.5px] text-fg-muted">
                Start your Today queue or pick any task below to enter a dedicated
                focus session.
              </p>
              {queueTasks.length > 0 ? (
                <div className="mt-6 flex justify-center">
                  <Button variant="primary" size="lg" onClick={onStartTodayList}>
                    <Play className="fill-current" />
                    Start Focus Session
                  </Button>
                </div>
              ) : null}
              </div>
            </div>
          )}

          {/* Secondary queue */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <section className="rounded-xl border border-border bg-surface/65 p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <h3 className="text-[11.5px] font-semibold uppercase tracking-wider text-fg-subtle">
                  Remaining queue
                </h3>
                <span className="text-[11px] tabular-nums text-fg-disabled">
                  {queueTasks.length}
                </span>
              </div>
              {queueTasks.length === 0 ? (
                <p className="py-3 text-[12.5px] text-fg-subtle">
                  No other open tasks in queue.
                </p>
              ) : (
                <ul className="max-h-48 space-y-1 overflow-y-auto pr-1">
                  {queueTasks.slice(0, 8).map((task) => (
                    <li key={task.id}>
                      <button
                        type="button"
                        onClick={() =>
                          onStartTask(
                            task,
                            task.status === 'today'
                              ? { type: 'status', id: 'today' }
                              : null,
                          )
                        }
                        className="group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-surface-hover"
                      >
                        <Play className="h-3 w-3 shrink-0 text-fg-subtle transition-colors group-hover:text-accent" />
                        <span className="min-w-0 flex-1 truncate text-[13px] text-fg-muted group-hover:text-fg">
                          {task.title}
                        </span>
                        {task.estimated_duration ? (
                          <span className="shrink-0 text-[11px] tabular-nums text-fg-subtle">
                            {task.estimated_duration}m
                          </span>
                        ) : null}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-xl border border-border bg-surface/50 p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <h3 className="text-[11.5px] font-semibold uppercase tracking-wider text-fg-subtle">
                  Completed today
                </h3>
                <span className="text-[11px] tabular-nums text-fg-disabled">
                  {completedToday.length}
                </span>
              </div>
              {completedToday.length === 0 ? (
                <p className="py-3 text-[12.5px] text-fg-subtle">
                  Completed tasks will appear here.
                </p>
              ) : (
                <ul className="max-h-48 space-y-1 overflow-y-auto pr-1">
                  {completedToday.slice(0, 8).map((task) => (
                    <li
                      key={task.id}
                      className="flex items-center gap-2 px-2 py-1.5 text-[12.5px] text-fg-subtle"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-accent/70" />
                      <span className="min-w-0 flex-1 truncate line-through decoration-fg-disabled">
                        {task.title}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
