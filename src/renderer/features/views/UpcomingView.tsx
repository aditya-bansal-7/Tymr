import { useMemo } from 'react';
import { CalendarClock, CalendarDays, AlertTriangle } from 'lucide-react';
import type { TaskStatus } from '../../../shared/constants';
import type {
  CreateTaskInput,
  FocusContextRef,
  FocusTimerState,
} from '../../../shared/ipc';
import type { Project, Task } from '../../../shared/schemas/task-schema';
import { toLocalDateString } from '../../lib/format';
import { sortTasks } from '../../stores/task-store';
import { EmptyState } from '../../components/EmptyState';
import { QuickAdd } from '../tasks/QuickAdd';
import { TaskList } from '../tasks/TaskList';

export interface UpcomingViewProps {
  tasks: Task[];
  projects: Project[];
  focus: FocusTimerState;
  onOpenTask: (task: Task) => void;
  onToggle: (id: string, completed: boolean) => void;
  onFocusTask: (task: Task, context: FocusContextRef | null) => void;
  onCreate: (input: CreateTaskInput) => Promise<boolean>;
  onMove: (task: Task, status: TaskStatus) => void;
  onDelete: (task: Task) => void;
}

interface DateGroup {
  id: string;
  label: string;
  tone?: 'danger' | 'accent' | 'default';
  tasks: Task[];
}

export function UpcomingView({
  tasks,
  projects,
  focus,
  onOpenTask,
  onToggle,
  onFocusTask,
  onCreate,
  onMove,
  onDelete,
}: UpcomingViewProps) {
  const groups = useMemo<DateGroup[]>(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayKey = toLocalDateString(today);

    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowKey = toLocalDateString(tomorrow);

    const weekEnd = new Date(today);
    weekEnd.setDate(weekEnd.getDate() + 7);
    const weekEndKey = toLocalDateString(weekEnd);

    const overdue: Task[] = [];
    const dueToday: Task[] = [];
    const dueTomorrow: Task[] = [];
    const thisWeek: Task[] = [];
    const later: Task[] = [];

    const open = sortTasks(tasks.filter((t) => t.status !== 'done'));
    for (const task of open) {
      const dateKey = (task.due_date ?? task.scheduled_date)?.slice(0, 10) ?? null;
      if (!dateKey) continue;
      if (dateKey < todayKey) overdue.push(task);
      else if (dateKey === todayKey) dueToday.push(task);
      else if (dateKey === tomorrowKey) dueTomorrow.push(task);
      else if (dateKey <= weekEndKey) thisWeek.push(task);
      else later.push(task);
    }

    const result: DateGroup[] = [];
    if (overdue.length > 0) {
      result.push({ id: 'overdue', label: 'Overdue', tone: 'danger', tasks: overdue });
    }
    if (dueToday.length > 0) {
      result.push({ id: 'today', label: 'Today', tone: 'accent', tasks: dueToday });
    }
    if (dueTomorrow.length > 0) {
      result.push({ id: 'tomorrow', label: 'Tomorrow', tasks: dueTomorrow });
    }
    if (thisWeek.length > 0) {
      result.push({ id: 'week', label: 'Next 7 days', tasks: thisWeek });
    }
    if (later.length > 0) {
      result.push({ id: 'later', label: 'Later', tasks: later });
    }
    return result;
  }, [tasks]);

  const live = focus.status === 'active' || focus.status === 'paused';
  const activeFocusTaskId = live ? focus.taskId : null;

  return (
    <div className="space-y-6">
      <header className="border-b border-border-subtle pb-4">
        <div className="flex items-center gap-2.5">
          <CalendarClock className="h-5 w-5 text-accent" />
          <h2 className="text-[22px] font-semibold tracking-tight text-fg">
            Upcoming
          </h2>
        </div>
        <p className="mt-1 max-w-xl text-[13px] text-fg-muted">
          Tasks organized by due and scheduled dates.
        </p>
      </header>

      <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-xs">
        <QuickAdd
          defaultStatus="this_week"
          placeholder="Add a task for this week…"
          onCreate={onCreate}
        />
      </div>

      {groups.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface">
          <EmptyState
            icon={CalendarDays}
            title="No scheduled tasks"
            description="Set a due date on any task in its details panel to see your upcoming timeline here."
            className="py-12"
          />
        </div>
      ) : (
        <div className="space-y-5">
          {groups.map((group) => (
            <section key={group.id} aria-label={group.label}>
              <div className="mb-2 flex items-center gap-2">
                {group.tone === 'danger' ? (
                  <AlertTriangle className="h-3.5 w-3.5 text-danger" />
                ) : null}
                <h3
                  className={
                    group.tone === 'danger'
                      ? 'text-[12.5px] font-semibold text-danger'
                      : group.tone === 'accent'
                        ? 'text-[12.5px] font-semibold text-accent'
                        : 'text-[12.5px] font-semibold text-fg-muted'
                  }
                >
                  {group.label}
                </h3>
                <span className="text-[11px] tabular-nums text-fg-subtle">
                  {group.tasks.length}
                </span>
              </div>
              <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-xs">
                <TaskList
                  tasks={group.tasks}
                  projects={projects}
                  activeFocusTaskId={activeFocusTaskId}
                  onToggle={onToggle}
                  onOpen={onOpenTask}
                  onFocus={(task) => onFocusTask(task, null)}
                  onDelete={onDelete}
                  onMove={onMove}
                />
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
