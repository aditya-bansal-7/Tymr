import { useMemo, useState } from 'react';
import {
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Inbox,
  Play,
  Sparkles,
} from 'lucide-react';
import type { TaskStatus } from '../../../shared/constants';
import type {
  CreateTaskInput,
  FocusContextRef,
  FocusTimerState,
} from '../../../shared/ipc';
import type { Project, Task } from '../../../shared/schemas/task-schema';
import { formatClock, formatMinutes } from '../../lib/format';
import { sortTasks } from '../../stores/task-store';
import { EmptyState } from '../../components/EmptyState';
import { Button } from '../../components/ui/button';
import { ProgressBar } from '../../components/ui/progress';
import { PomodoroTimer } from '../pomodoro/PomodoroTimer';
import { QuickAdd } from '../tasks/QuickAdd';
import { TaskList } from '../tasks/TaskList';

export interface DashboardViewProps {
  tasks: Task[];
  projects: Project[];
  focus: FocusTimerState;
  onOpenTask: (task: Task) => void;
  onToggle: (id: string, completed: boolean) => void;
  onFocusTask: (task: Task, context: FocusContextRef | null) => void;
  onFocusList: (
    contextType: 'status' | 'project',
    contextId: string,
    label: string,
  ) => void;
  onOpenFocusWindow: () => void;
  onOpenFocusMode?: () => void;
  onCreate: (input: CreateTaskInput) => Promise<boolean>;
  onMove: (task: Task, status: TaskStatus) => void;
  onDelete: (task: Task) => void;
  onReorder: (status: TaskStatus, orderedIds: string[]) => void;
  onNavigate: (view: { kind: 'status'; status: TaskStatus }) => void;
  onNewTask: () => void;
}

export function DashboardView({
  tasks,
  projects,
  focus,
  onOpenTask,
  onToggle,
  onFocusTask,
  onFocusList,
  onOpenFocusWindow,
  onOpenFocusMode,
  onCreate,
  onMove,
  onDelete,
  onReorder,
  onNavigate,
}: DashboardViewProps) {
  const [showSecondary, setShowSecondary] = useState(true);

  const grouped = useMemo(() => {
    const map: Record<TaskStatus, Task[]> = {
      inbox: [],
      backlog: [],
      this_week: [],
      today: [],
      done: [],
    };
    for (const task of tasks) map[task.status].push(task);
    for (const status of Object.keys(map) as TaskStatus[]) {
      map[status] = sortTasks(map[status]);
    }
    return map;
  }, [tasks]);

  const overview = useMemo(() => {
    const todayOpen = grouped.today;
    const today = new Date();
    const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const completedToday = grouped.done.filter(
      (task) => task.completed_at?.slice(0, 10) === todayKey,
    );
    const totalTodayCount = todayOpen.length + completedToday.length;
    const progress =
      totalTodayCount === 0 ? 0 : completedToday.length / totalTodayCount;
    const trackedToday = [...todayOpen, ...completedToday].reduce(
      (sum, task) => sum + (task.actual_duration ?? 0),
      0,
    );
    const estimatedToday = todayOpen.reduce(
      (sum, task) => sum + (task.estimated_duration ?? 0),
      0,
    );
    return {
      todayCount: todayOpen.length,
      completedTodayCount: completedToday.length,
      totalTodayCount,
      progress,
      trackedToday,
      estimatedToday,
      completedToday,
    };
  }, [grouped.done, grouped.today]);

  const live = focus.status === 'active' || focus.status === 'paused';
  const activeFocusTaskId = live ? focus.taskId : null;
  const isTodayFocus =
    live && focus.context?.type === 'status' && focus.context.id === 'today';

  const dateLabel = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  const todayContext: FocusContextRef = { type: 'status', id: 'today' };

  return (
    <div className="space-y-6">
      {/* Today Header */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border-subtle pb-5">
        <div className="min-w-0 space-y-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
            {dateLabel}
          </p>
          <div className="flex items-center gap-3">
            <h2 className="text-[24px] font-semibold leading-none tracking-tight text-fg">
              Today
            </h2>
            {overview.totalTodayCount > 0 ? (
              <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11.5px] font-medium tabular-nums text-fg-muted">
                {overview.completedTodayCount}/{overview.totalTodayCount} done
              </span>
            ) : null}
          </div>
          {overview.totalTodayCount > 0 ? (
            <div className="flex items-center gap-3 pt-1">
              <ProgressBar
                value={overview.progress}
                className="h-1.5 w-44 bg-surface-subtle"
                indicatorClassName="bg-accent"
                label="Daily progress"
              />
              <span className="text-[11.5px] tabular-nums text-fg-subtle">
                {overview.trackedToday > 0
                  ? `${formatMinutes(overview.trackedToday)} focused`
                  : overview.estimatedToday > 0
                    ? `${formatMinutes(overview.estimatedToday)} estimated`
                    : 'Ready to start'}
              </span>
            </div>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          {live ? (
            <>
              <Button
                variant="primary"
                size="sm"
                className="h-9 px-4"
                onClick={onOpenFocusMode ?? onOpenFocusWindow}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>
                  {isTodayFocus && focus.context
                    ? `Focusing ${focus.context.position}/${focus.context.totalTasks}`
                    : 'Open Focus'}
                </span>
                <span className="ml-0.5 font-mono text-[12px] tabular-nums">
                  {formatClock(focus.remainingTime)}
                </span>
              </Button>
            </>
          ) : overview.todayCount > 0 ? (
            <Button
              variant="primary"
              size="sm"
              className="h-9 px-4"
              onClick={() => onFocusList('status', 'today', 'Today')}
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              Start Focus
            </Button>
          ) : null}
        </div>
      </header>

      {/* Main execution layout */}
      <div className="grid grid-cols-1 items-start gap-7 xl:grid-cols-[minmax(0,1fr)_310px]">
        <div className="min-w-0 space-y-6">
          {/* Primary Today Task List */}
          <section aria-label="Today's tasks">
            <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-xs">
              <div className="border-b border-border">
                <QuickAdd
                  defaultStatus="today"
                  placeholder="Add a task for today…"
                  onCreate={onCreate}
                />
              </div>
              <TaskList
                tasks={grouped.today}
                projects={projects}
                activeFocusTaskId={activeFocusTaskId}
                onToggle={onToggle}
                onOpen={onOpenTask}
                onFocus={(task) => onFocusTask(task, todayContext)}
                onDelete={onDelete}
                onMove={onMove}
                onReorder={(ids) => onReorder('today', ids)}
                emptyState={
                  <EmptyState
                    icon={CalendarDays}
                    title="Your day is clear"
                    description="Add your top priorities above, or pull tasks in from This Week or Inbox."
                    className="py-10"
                  />
                }
              />
            </div>
          </section>

          {/* Secondary triage: This Week & Inbox */}
          <section className="space-y-3" aria-label="Up next">
            <button
              type="button"
              onClick={() => setShowSecondary((v) => !v)}
              className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wider text-fg-subtle transition-colors hover:text-fg-muted"
            >
              {showSecondary ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
              <span>Triage &amp; This Week</span>
              <span className="ml-1 font-normal tabular-nums text-fg-disabled">
                {grouped.this_week.length + grouped.inbox.length}
              </span>
            </button>

            {showSecondary ? (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {/* This Week */}
                <div className="overflow-hidden rounded-xl border border-border bg-surface/80">
                  <div className="flex items-center justify-between border-b border-border-subtle px-3.5 py-2.5">
                    <span className="flex items-center gap-2 text-[12.5px] font-semibold text-fg">
                      <CalendarRange className="h-3.5 w-3.5 text-blue" />
                      This Week
                      <span className="text-[11px] font-normal tabular-nums text-fg-subtle">
                        {grouped.this_week.length}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate({ kind: 'status', status: 'this_week' })
                      }
                      className="text-[11px] font-medium text-fg-subtle transition-colors hover:text-fg"
                    >
                      View all
                    </button>
                  </div>
                  <TaskList
                    tasks={grouped.this_week.slice(0, 5)}
                    projects={projects}
                    activeFocusTaskId={activeFocusTaskId}
                    onToggle={onToggle}
                    onOpen={onOpenTask}
                    onFocus={(task) =>
                      onFocusTask(task, { type: 'status', id: 'this_week' })
                    }
                    onDelete={onDelete}
                    onMove={onMove}
                    emptyState={
                      <p className="px-4 py-6 text-center text-[12px] text-fg-subtle">
                        No tasks scheduled for this week.
                      </p>
                    }
                  />
                </div>

                {/* Inbox */}
                <div className="overflow-hidden rounded-xl border border-border bg-surface/80">
                  <div className="flex items-center justify-between border-b border-border-subtle px-3.5 py-2.5">
                    <span className="flex items-center gap-2 text-[12.5px] font-semibold text-fg">
                      <Inbox className="h-3.5 w-3.5 text-fg-muted" />
                      Inbox
                      <span className="text-[11px] font-normal tabular-nums text-fg-subtle">
                        {grouped.inbox.length}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate({ kind: 'status', status: 'inbox' })
                      }
                      className="text-[11px] font-medium text-fg-subtle transition-colors hover:text-fg"
                    >
                      View all
                    </button>
                  </div>
                  <TaskList
                    tasks={grouped.inbox.slice(0, 5)}
                    projects={projects}
                    activeFocusTaskId={activeFocusTaskId}
                    onToggle={onToggle}
                    onOpen={onOpenTask}
                    onFocus={(task) =>
                      onFocusTask(task, { type: 'status', id: 'inbox' })
                    }
                    onDelete={onDelete}
                    onMove={onMove}
                    emptyState={
                      <p className="px-4 py-6 text-center text-[12px] text-fg-subtle">
                        Inbox zero.
                      </p>
                    }
                  />
                </div>
              </div>
            ) : null}
          </section>
        </div>

        {/* Quiet secondary rail */}
        <aside className="min-w-0 space-y-4">
          <PomodoroTimer />

          <section
            className="rounded-xl border border-border bg-surface p-4"
            aria-label="Completed today"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-[12.5px] font-semibold text-fg">
                <CheckCircle2 className="h-3.5 w-3.5 text-accent" />
                Completed today
              </h3>
              <button
                type="button"
                onClick={() => onNavigate({ kind: 'status', status: 'done' })}
                className="text-[11px] font-medium text-fg-subtle transition-colors hover:text-fg"
              >
                History
              </button>
            </div>
            {overview.completedToday.length === 0 ? (
              <p className="mt-2.5 text-[12px] leading-relaxed text-fg-subtle">
                Finished tasks from today will appear here.
              </p>
            ) : (
              <ul className="mt-2.5 space-y-1">
                {overview.completedToday.slice(0, 6).map((task) => (
                  <li key={task.id}>
                    <button
                      type="button"
                      onClick={() => onOpenTask(task)}
                      className="flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left transition-colors hover:bg-surface-hover/60"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-accent/80" />
                      <span className="min-w-0 flex-1 truncate text-[12px] text-fg-muted line-through decoration-fg-disabled">
                        {task.title}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
