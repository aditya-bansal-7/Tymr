import { useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Coffee,
  Maximize2,
  Pause,
  Play,
  SkipForward,
  Sparkles,
  Square,
} from 'lucide-react';
import type { FocusContextRef, FocusTimerState } from '../../../shared/ipc';
import type { Project, Task } from '../../../shared/schemas/task-schema';
import { cn } from '../../lib/cn';
import { formatClock, formatDurationMs } from '../../lib/format';
import { PRIORITY_META } from '../../lib/task-meta';
import { sortTasks } from '../../stores/task-store';
import { useTimerStore } from '../../stores/timer-store';
import { Button } from '../../components/ui/button';
import { ProgressBar } from '../../components/ui/progress';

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
  const pomodoro = useTimerStore((state) => state.pomodoro);
  const pomodoroStart = useTimerStore((state) => state.pomodoroStart);
  const pomodoroPause = useTimerStore((state) => state.pomodoroPause);
  const pomodoroResume = useTimerStore((state) => state.pomodoroResume);
  const pomodoroComplete = useTimerStore((state) => state.pomodoroComplete);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onExit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onExit]);

  const isLive = focus.status === 'active' || focus.status === 'paused';
  const isActive = focus.status === 'active';
  const isBreakLive =
    (pomodoro.status === 'active' || pomodoro.status === 'paused') &&
    pomodoro.sessionType !== 'work';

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

  const progress =
    focus.targetDuration > 0
      ? Math.min(1, focus.elapsedTime / focus.targetDuration)
      : 0;
  const targetMinutes = Math.max(1, Math.round(focus.targetDuration / 60_000));

  const handleStartBreak = async () => {
    if (isActive) {
      onPauseResume();
    }
    await pomodoroStart('short_break', null);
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
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  isActive ? 'animate-pulse bg-accent' : 'bg-orange',
                )}
              />
              <span className={isActive ? 'text-accent' : 'text-orange'}>
                {isActive ? 'Focusing' : 'Paused'}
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
              onClick={() => void handleStartBreak()}
              title="Take a 5-minute short break"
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
            <div className="rounded-2xl border border-lilac/25 bg-surface/90 p-8 text-center shadow-lg">
              <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-lilac/15 text-lilac">
                <Coffee className="h-5 w-5" />
              </div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-lilac">
                {pomodoro.sessionType === 'long_break' ? 'Long Break' : 'Short Break'}
              </p>
              <div className="mt-3 font-mono text-[68px] font-semibold leading-none tracking-tight tabular-nums text-fg">
                {formatClock(pomodoro.remainingTime)}
              </div>
              <p className="mt-3 text-[13px] text-fg-muted">
                Step away, stretch, or hydrate. Your focus queue is waiting.
              </p>
              <div className="mt-6 flex items-center justify-center gap-2.5">
                <Button
                  variant="primary"
                  size="md"
                  onClick={() =>
                    void (pomodoro.status === 'active'
                      ? pomodoroPause()
                      : pomodoroResume())
                  }
                >
                  {pomodoro.status === 'active' ? <Pause /> : <Play />}
                  {pomodoro.status === 'active' ? 'Pause break' : 'Resume break'}
                </Button>
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => void pomodoroComplete()}
                >
                  End break
                </Button>
              </div>
            </div>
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
                <div className="font-mono text-[64px] font-semibold leading-none tracking-tight tabular-nums text-fg sm:text-[76px]">
                  {formatClock(focus.remainingTime)}
                </div>
                <div className="text-right text-[12.5px] tabular-nums text-fg-muted">
                  <div className="font-medium text-fg">
                    {formatDurationMs(focus.elapsedTime)} elapsed
                  </div>
                  <div className="text-fg-subtle">
                    {Math.round(progress * 100)}% complete
                  </div>
                </div>
              </div>

              <ProgressBar
                value={progress}
                className="mt-5 h-2 bg-surface-subtle"
                indicatorClassName={isActive ? 'bg-accent' : 'bg-orange'}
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
            </div>
          ) : (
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
