import { useMemo, type ComponentType } from 'react';
import {
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  Clock,
  Inbox,
  Play,
  Plus,
  Timer,
} from 'lucide-react';
import type { TaskStatus } from '../../../shared/constants';
import type { CreateTaskInput, FocusContextRef, FocusTimerState } from '../../../shared/ipc';
import type { Project, Task } from '../../../shared/schemas/task-schema';
import { formatClock, formatCompletedAt, formatMinutes } from '../../lib/format';
import { sortTasks } from '../../stores/task-store';
import { EmptyState } from '../../components/EmptyState';
import { Button } from '../../components/ui/button';
import { PomodoroTimer } from '../pomodoro/PomodoroTimer';
import { QuickAdd } from '../tasks/QuickAdd';
import { TaskList } from '../tasks/TaskList';

interface DashboardSectionProps {
  status: TaskStatus;
  title: string;
  icon: ComponentType<{ className?: string }>;
  tasks: Task[];
  allStatusTasks: Task[];
  projects: Project[];
  focus: FocusTimerState;
  activeFocusTaskId: string | null;
  emptyTitle: string;
  emptyDescription: string;
  onCreate: (input: CreateTaskInput) => Promise<boolean>;
  onToggle: (id: string, completed: boolean) => void;
  onOpen: (task: Task) => void;
  onFocusTask: (task: Task, context: FocusContextRef | null) => void;
  onFocusList: (contextType: 'status' | 'project', contextId: string, label: string) => void;
  onOpenFocusWindow: () => void;
  onMove: (task: Task, status: TaskStatus) => void;
  onDelete: (task: Task) => void;
  onReorder: (status: TaskStatus, orderedIds: string[]) => void;
  onViewAll: () => void;
}

function DashboardSection({
  status,
  title,
  icon: Icon,
  tasks,
  allStatusTasks,
  projects,
  focus,
  activeFocusTaskId,
  emptyTitle,
  emptyDescription,
  onCreate,
  onToggle,
  onOpen,
  onFocusTask,
  onFocusList,
  onOpenFocusWindow,
  onMove,
  onDelete,
  onReorder,
  onViewAll,
}: DashboardSectionProps) {
  const openCount = allStatusTasks.filter((task) => task.status !== 'done').length;
  const live = focus.status === 'active' || focus.status === 'paused';
  const isActiveList =
    live &&
    focus.context?.type === 'status' &&
    focus.context.id === status;
  const context: FocusContextRef = { type: 'status', id: status };

  return (
    <section aria-label={title}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Icon className="h-4 w-4 shrink-0 text-fg-subtle" />
          <h2 className="text-[14px] font-semibold tracking-tight text-fg">{title}</h2>
          <span className="rounded-full bg-surface-subtle px-1.5 py-0.5 text-[10.5px] font-medium tabular-nums text-fg-muted">
            {tasks.length}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {openCount > 0 ? (
            isActiveList ? (
              <Button
                variant="secondary"
                size="xs"
                className="h-7 border-accent/30 bg-accent-soft text-accent hover:bg-accent/15"
                onClick={onOpenFocusWindow}
                title="Open the active focus window"
              >
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
                {focus.context
                  ? `${focus.context.position}/${focus.context.totalTasks}`
                  : 'Focusing'}
                <span className="tabular-nums text-accent/80">
                  {formatClock(focus.remainingTime)}
                </span>
              </Button>
            ) : (
              <Button
                variant="ghost"
                size="xs"
                className="h-7 text-fg-muted hover:text-accent"
                onClick={() => onFocusList('status', status, title)}
                title={`Focus through ${title} in order`}
              >
                <Play />
                Focus list
              </Button>
            )
          ) : null}
          <button
            type="button"
            onClick={onViewAll}
            className="rounded-sm px-1.5 py-1 text-[11.5px] font-medium text-fg-subtle transition-colors hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
          >
            View all
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-xs">
        <div className="border-b border-border">
          <QuickAdd
            defaultStatus={status}
            placeholder={
              status === 'today'
                ? 'Add a task for today…'
                : status === 'this_week'
                  ? 'Add a task for this week…'
                  : 'Capture something for later…'
            }
            onCreate={onCreate}
          />
        </div>
        <TaskList
          tasks={tasks}
          projects={projects}
          activeFocusTaskId={activeFocusTaskId}
          onToggle={onToggle}
          onOpen={onOpen}
          onFocus={(task) => onFocusTask(task, context)}
          onDelete={onDelete}
          onMove={onMove}
          onReorder={(ids) => onReorder(status, ids)}
          emptyState={
            <EmptyState
              icon={status === 'today' ? CalendarDays : status === 'this_week' ? CalendarRange : Inbox}
              title={emptyTitle}
              description={emptyDescription}
              className="py-9"
            />
          }
        />
      </div>
    </section>
  );
}

export interface DashboardViewProps {
  tasks: Task[];
  projects: Project[];
  focus: FocusTimerState;
  onOpenTask: (task: Task) => void;
  onToggle: (id: string, completed: boolean) => void;
  onFocusTask: (task: Task, context: FocusContextRef | null) => void;
  onFocusList: (contextType: 'status' | 'project', contextId: string, label: string) => void;
  onOpenFocusWindow: () => void;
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
  onCreate,
  onMove,
  onDelete,
  onReorder,
  onNavigate,
  onNewTask,
}: DashboardViewProps) {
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
    const done = grouped.done;
    const open = tasks.length - done.length;
    const tracked = tasks.reduce((sum, task) => sum + (task.actual_duration ?? 0), 0);
    const estimated = tasks.reduce(
      (sum, task) => sum + (task.estimated_duration ?? 0),
      0,
    );
    const today = new Date();
    const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const completedToday = done.filter(
      (task) => task.completed_at?.slice(0, 10) === todayKey,
    ).length;
    return { open, done: done.length, tracked, estimated, completedToday };
  }, [grouped.done, tasks]);

  const recentlyCompleted = useMemo(
    () =>
      [...grouped.done]
        .sort((a, b) => (b.completed_at ?? '').localeCompare(a.completed_at ?? ''))
        .slice(0, 5),
    [grouped.done],
  );

  const live = focus.status === 'active' || focus.status === 'paused';
  const activeFocusTaskId = live ? focus.taskId : null;
  const dateLabel = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  const sectionProps = {
    projects,
    focus,
    activeFocusTaskId,
    onCreate,
    onToggle,
    onOpen: onOpenTask,
    onFocusTask,
    onFocusList,
    onOpenFocusWindow,
    onMove,
    onDelete,
    onReorder,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
            {dateLabel}
          </p>
          <p className="mt-0.5 text-[20px] font-semibold tracking-tight text-fg">
            Plan, focus, finish.
          </p>
        </div>
        <dl className="flex flex-wrap items-center gap-x-7 gap-y-2">
          <div>
            <dt className="text-[10.5px] font-semibold uppercase tracking-wider text-fg-subtle">
              Open
            </dt>
            <dd className="text-[17px] font-semibold tabular-nums tracking-tight text-fg">
              {overview.open}
            </dd>
          </div>
          <div>
            <dt className="text-[10.5px] font-semibold uppercase tracking-wider text-fg-subtle">
              Done today
            </dt>
            <dd className="text-[17px] font-semibold tabular-nums tracking-tight text-fg">
              {overview.completedToday}
            </dd>
          </div>
          <div>
            <dt className="text-[10.5px] font-semibold uppercase tracking-wider text-fg-subtle">
              Tracked
            </dt>
            <dd className="text-[17px] font-semibold tabular-nums tracking-tight text-fg">
              {formatMinutes(overview.tracked)}
            </dd>
          </div>
          <div className="hidden sm:block">
            <dt className="text-[10.5px] font-semibold uppercase tracking-wider text-fg-subtle">
              Estimated
            </dt>
            <dd className="text-[17px] font-semibold tabular-nums tracking-tight text-fg">
              {formatMinutes(overview.estimated)}
            </dd>
          </div>
        </dl>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_336px]">
        <div className="min-w-0 space-y-7">
          <DashboardSection
            {...sectionProps}
            status="today"
            title="Today"
            icon={CalendarDays}
            tasks={grouped.today}
            allStatusTasks={grouped.today}
            emptyTitle="A clear day ahead"
            emptyDescription="Add the first task you want to focus on, or pull something in from This Week."
            onViewAll={() => onNavigate({ kind: 'status', status: 'today' })}
          />
          <DashboardSection
            {...sectionProps}
            status="this_week"
            title="This Week"
            icon={CalendarRange}
            tasks={grouped.this_week}
            allStatusTasks={grouped.this_week}
            emptyTitle="Nothing planned for this week yet"
            emptyDescription="Add tasks here to shape the week, then move them to Today when you're ready."
            onViewAll={() => onNavigate({ kind: 'status', status: 'this_week' })}
          />
          <DashboardSection
            {...sectionProps}
            status="inbox"
            title="Inbox"
            icon={Inbox}
            tasks={grouped.inbox.slice(0, 4)}
            allStatusTasks={grouped.inbox}
            emptyTitle="Inbox zero"
            emptyDescription="Quickly capture anything on your mind — triage it later."
            onViewAll={() => onNavigate({ kind: 'status', status: 'inbox' })}
          />
        </div>

        <aside className="min-w-0 space-y-4">
          <PomodoroTimer />

          <section
            className="rounded-xl border border-border bg-surface p-4 shadow-xs"
            aria-label="Recently completed"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-[13px] font-semibold text-fg">
                <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                Recently completed
              </h2>
              <button
                type="button"
                onClick={() => onNavigate({ kind: 'status', status: 'done' })}
                className="text-[11.5px] font-medium text-fg-subtle transition-colors hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
              >
                View all
              </button>
            </div>
            {recentlyCompleted.length === 0 ? (
              <p className="mt-3 text-[12.5px] leading-relaxed text-fg-muted">
                Completed tasks will show up here. Finishing something feels
                better when you can see it.
              </p>
            ) : (
              <ul className="mt-2.5 space-y-0.5">
                {recentlyCompleted.map((task) => (
                  <li key={task.id}>
                    <button
                      type="button"
                      onClick={() => onOpenTask(task)}
                      className="flex w-full items-center gap-2 rounded-md px-1.5 py-1.5 text-left transition-colors hover:bg-surface-subtle/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/35"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success/80" />
                      <span className="min-w-0 flex-1 truncate text-[12.5px] text-fg-muted line-through decoration-fg-subtle/60">
                        {task.title}
                      </span>
                      <span className="shrink-0 text-[10.5px] text-fg-subtle">
                        {formatCompletedAt(task.completed_at)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section
            className="rounded-xl border border-border bg-surface p-4 shadow-xs"
            aria-label="Quick start"
          >
            <h2 className="flex items-center gap-2 text-[13px] font-semibold text-fg">
              <Timer className="h-3.5 w-3.5 text-fg-subtle" />
              Focus mode
            </h2>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-fg-muted">
              Start focus from any task or list to open the compact always-on-top
              timer. Expand it for details, subtasks and notes without losing
              your session.
            </p>
            <div className="mt-3 flex items-center gap-2">
              <Button variant="secondary" size="sm" className="h-8" onClick={onNewTask}>
                <Plus />
                New task
              </Button>
              {live ? (
                <Button variant="ghost" size="sm" className="h-8" onClick={onOpenFocusWindow}>
                  <Clock />
                  Open timer
                </Button>
              ) : null}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
