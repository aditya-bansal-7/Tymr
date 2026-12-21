import { useEffect, useMemo, useState, type ComponentType } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Clock,
  Flame,
  PauseCircle,
  Target,
} from 'lucide-react';
import { STATUS_LABELS, TASK_STATUSES } from '../../../shared/constants';
import type {
  FocusSession,
  Project,
  Task,
} from '../../../shared/schemas/task-schema';
import { getApi } from '../../api';
import { cn } from '../../lib/cn';
import { formatDurationMs, formatMinutes, toLocalDateString } from '../../lib/format';
import { STATUS_META } from '../../lib/task-meta';
import { Button } from '../../components/ui/button';

export interface ReportsViewProps {
  tasks: Task[];
  projects: Project[];
}

function Metric({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'default',
}: {
  label: string;
  value: string;
  hint: string;
  icon: ComponentType<{ className?: string }>;
  tone?: 'default' | 'success' | 'accent' | 'orange';
}) {
  return (
    <div className="rounded-xl border border-border bg-surface px-4 py-3.5 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
          {label}
        </span>
        <Icon
          className={cn(
            'h-4 w-4',
            tone === 'success' || tone === 'accent'
              ? 'text-accent'
              : tone === 'orange'
                ? 'text-orange'
                : 'text-fg-subtle',
          )}
        />
      </div>
      <p className="mt-2 font-mono text-[24px] font-semibold leading-none tracking-tight tabular-nums text-fg">
        {value}
      </p>
      <p className="mt-1.5 text-[11.5px] text-fg-muted">{hint}</p>
    </div>
  );
}

export function ReportsView({ tasks, projects }: ReportsViewProps) {
  const [range, setRange] = useState<'week' | 'month'>('week');
  const [sessions, setSessions] = useState<FocusSession[]>([]);

  useEffect(() => {
    let cancelled = false;
    void getApi()
      .focus.listSessions()
      .then((rows) => {
        if (!cancelled) setSessions(rows);
      })
      .catch(() => {
        if (!cancelled) setSessions([]);
      });
    return () => {
      cancelled = true;
    };
  }, [tasks]);

  const data = useMemo(() => {
    const dayCount = range === 'week' ? 7 : 30;
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const todayKey = toLocalDateString(now);

    const rangeStart = new Date(now);
    rangeStart.setDate(now.getDate() - (dayCount - 1));
    const rangeStartKey = toLocalDateString(rangeStart);

    const total = tasks.length;
    const byStatus = TASK_STATUSES.map((status) => {
      const count = tasks.filter((task) => task.status === status).length;
      return { status, count, share: total === 0 ? 0 : count / total };
    });
    const done = tasks.filter((task) => task.status === 'done').length;
    const tracked = tasks.reduce((sum, task) => sum + (task.actual_duration ?? 0), 0);
    const estimated = tasks.reduce(
      (sum, task) => sum + (task.estimated_duration ?? 0),
      0,
    );

    // Real session-backed metrics
    let focusTodayMs = 0;
    let focusRangeMs = 0;
    let interruptedCount = 0;
    const sessionsByTask = new Map<string, { count: number; ms: number }>();

    const days: Array<{ key: string; label: string; completed: number; focusMins: number }> = [];
    for (let offset = dayCount - 1; offset >= 0; offset -= 1) {
      const date = new Date(now);
      date.setDate(now.getDate() - offset);
      const key = toLocalDateString(date);
      days.push({
        key,
        label:
          range === 'week'
            ? date.toLocaleDateString(undefined, { weekday: 'short' })
            : String(date.getDate()),
        completed: 0,
        focusMins: 0,
      });
    }
    const dayIndex = new Map(days.map((day, index) => [day.key, index]));

    for (const s of sessions) {
      const dateKey = toLocalDateString(new Date(s.created_at));
      if (dateKey === todayKey) {
        focusTodayMs += s.elapsed_time;
      }
      if (dateKey >= rangeStartKey) {
        focusRangeMs += s.elapsed_time;
        if (s.status === 'interrupted') interruptedCount += 1;
        const idx = dayIndex.get(dateKey);
        if (idx !== undefined) {
          days[idx].focusMins += Math.round(s.elapsed_time / 60_000);
        }
      }
      const prev = sessionsByTask.get(s.task_id) ?? { count: 0, ms: 0 };
      prev.count += 1;
      prev.ms += s.elapsed_time;
      sessionsByTask.set(s.task_id, prev);
    }

    for (const task of tasks) {
      if (task.status !== 'done' || !task.completed_at) continue;
      const completed = new Date(task.completed_at);
      if (Number.isNaN(completed.getTime())) continue;
      const index = dayIndex.get(toLocalDateString(completed));
      if (index !== undefined) days[index].completed += 1;
    }

    const maxDayFocus = Math.max(1, ...days.map((d) => d.focusMins));
    const maxDayCompleted = Math.max(1, ...days.map((d) => d.completed));

    const tasksById = new Map(tasks.map((t) => [t.id, t]));
    const frequentTasks = Array.from(sessionsByTask.entries())
      .map(([taskId, info]) => ({
        task: tasksById.get(taskId) ?? null,
        taskId,
        count: info.count,
        ms: info.ms,
      }))
      .filter((item) => item.task !== null)
      .sort((a, b) => b.ms - a.ms || b.count - a.count)
      .slice(0, 6);

    const overtimeTasks = tasks
      .filter(
        (t) =>
          t.estimated_duration !== null &&
          t.estimated_duration > 0 &&
          t.actual_duration > t.estimated_duration,
      )
      .sort(
        (a, b) =>
          b.actual_duration -
          (b.estimated_duration ?? 0) -
          (a.actual_duration - (a.estimated_duration ?? 0)),
      )
      .slice(0, 5);

    const projectRows = projects
      .map((project) => {
        const projectTasks = tasks.filter((task) => task.project_id === project.id);
        return {
          id: project.id,
          name: project.name,
          color: project.color,
          tasks: projectTasks.length,
          done: projectTasks.filter((task) => task.status === 'done').length,
          tracked: projectTasks.reduce(
            (sum, task) => sum + (task.actual_duration ?? 0),
            0,
          ),
        };
      })
      .sort((a, b) => b.tracked - a.tracked || b.tasks - a.tasks);

    const maxTracked = Math.max(1, ...projectRows.map((row) => row.tracked));

    return {
      total,
      done,
      completionRate: total === 0 ? 0 : Math.round((done / total) * 100),
      tracked,
      estimated,
      focusTodayMs,
      focusRangeMs,
      interruptedCount,
      byStatus,
      projectRows,
      maxTracked,
      days,
      maxDayFocus,
      maxDayCompleted,
      frequentTasks,
      overtimeTasks,
    };
  }, [projects, range, sessions, tasks]);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border-subtle pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <BarChart3 className="h-5 w-5 text-accent" />
            <h2 className="text-[22px] font-semibold tracking-tight text-fg">
              Reports
            </h2>
          </div>
          <p className="mt-1 max-w-xl text-[13px] text-fg-muted">
            Real productivity analytics calculated from persisted focus sessions
            and tasks.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-border bg-surface p-1">
          <Button
            size="xs"
            variant={range === 'week' ? 'primary' : 'ghost'}
            onClick={() => setRange('week')}
          >
            Weekly
          </Button>
          <Button
            size="xs"
            variant={range === 'month' ? 'primary' : 'ghost'}
            onClick={() => setRange('month')}
          >
            Monthly
          </Button>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Metric
          label="Focused today"
          value={formatDurationMs(data.focusTodayMs)}
          hint="Recorded today"
          icon={Flame}
          tone="accent"
        />
        <Metric
          label={range === 'week' ? 'Focused this week' : 'Focused (30d)'}
          value={formatDurationMs(data.focusRangeMs)}
          hint={`${sessions.length} total sessions`}
          icon={Clock}
          tone="accent"
        />
        <Metric
          label="Completion"
          value={`${data.completionRate}%`}
          hint={`${data.done} of ${data.total} tasks done`}
          icon={CheckCircle2}
          tone="success"
        />
        <Metric
          label="Interrupted"
          value={String(data.interruptedCount)}
          hint={`In selected ${range}`}
          icon={PauseCircle}
          tone="orange"
        />
      </div>

      {/* Estimated vs Actual + Daily Trend */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-border bg-surface p-5 shadow-xs">
          <h3 className="text-[13.5px] font-semibold text-fg">
            Focus trend ({range === 'week' ? '7 days' : '30 days'})
          </h3>
          <p className="mt-0.5 text-[12px] text-fg-muted">
            Daily focus minutes recorded from sessions.
          </p>
          <div className="mt-5 flex h-40 items-stretch gap-1.5">
            {data.days.map((day) => (
              <div
                key={day.key}
                className="flex min-w-0 flex-1 flex-col items-center gap-1.5"
              >
                <span className="h-4 text-[10px] font-medium tabular-nums text-fg-muted">
                  {range === 'week' && day.focusMins > 0 ? `${day.focusMins}m` : ''}
                </span>
                <div className="flex min-h-0 w-full flex-1 items-end">
                  <div
                    className={cn(
                      'w-full rounded-t-md transition-[height] duration-500 ease-out',
                      day.focusMins > 0 ? 'bg-accent/85' : 'bg-surface-subtle',
                    )}
                    style={{
                      height:
                        day.focusMins > 0
                          ? `${Math.max(8, (day.focusMins / data.maxDayFocus) * 100)}%`
                          : '4px',
                    }}
                    title={`${day.focusMins}m focused · ${day.completed} completed on ${day.key}`}
                  />
                </div>
                <span className="text-[10px] font-medium uppercase tracking-wider text-fg-subtle">
                  {range === 'week' || Number(day.label) % 5 === 0 ? day.label : ''}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-border bg-surface p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-[13.5px] font-semibold text-fg">
                Estimated vs Actual
              </h3>
              <p className="mt-0.5 text-[12px] text-fg-muted">
                {formatMinutes(data.tracked)} tracked vs {formatMinutes(data.estimated)} estimated
              </p>
            </div>
            <Target className="h-4 w-4 text-fg-subtle" />
          </div>

          <ul className="mt-4 space-y-3">
            {data.byStatus.map(({ status, count, share }) => (
              <li key={status}>
                <div className="mb-1 flex items-center justify-between text-[12px]">
                  <span className="flex items-center gap-2 font-medium text-fg">
                    <span
                      className={cn('h-2 w-2 rounded-full', STATUS_META[status].dot)}
                      aria-hidden="true"
                    />
                    {STATUS_LABELS[status]}
                  </span>
                  <span className="tabular-nums text-fg-muted">
                    {count} · {Math.round(share * 100)}%
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-surface-subtle">
                  <div
                    className="h-full rounded-full bg-accent transition-[width] duration-500 ease-out"
                    style={{ width: `${share * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Top Worked Tasks + Overtime */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-border bg-surface p-5 shadow-xs">
          <h3 className="text-[13.5px] font-semibold text-fg">
            Most worked-on tasks
          </h3>
          <p className="mt-0.5 text-[12px] text-fg-muted">
            Ranked by total recorded focus time across sessions.
          </p>
          {data.frequentTasks.length === 0 ? (
            <p className="mt-4 text-[12.5px] text-fg-subtle">
              Start focusing on tasks to see session breakdowns here.
            </p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {data.frequentTasks.map(({ task, taskId, count, ms }) => (
                <li
                  key={taskId}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border-subtle bg-surface-subtle/40 px-3 py-2 text-[12.5px]"
                >
                  <span className="min-w-0 flex-1 truncate font-medium text-fg">
                    {task?.title}
                  </span>
                  <span className="shrink-0 text-[11px] tabular-nums text-fg-subtle">
                    {count} {count === 1 ? 'session' : 'sessions'}
                  </span>
                  <span className="shrink-0 font-mono text-[12px] font-semibold tabular-nums text-accent">
                    {formatDurationMs(ms)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-border bg-surface p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-[13.5px] font-semibold text-fg">
                Tasks exceeding estimates
              </h3>
              <p className="mt-0.5 text-[12px] text-fg-muted">
                Tasks where actual tracked time exceeded the estimate.
              </p>
            </div>
            <AlertTriangle className="h-4 w-4 text-orange" />
          </div>
          {data.overtimeTasks.length === 0 ? (
            <p className="mt-4 text-[12.5px] text-fg-subtle">
              No tasks have exceeded their estimated duration.
            </p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {data.overtimeTasks.map((task) => {
                const over = task.actual_duration - (task.estimated_duration ?? 0);
                return (
                  <li
                    key={task.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border-subtle bg-surface-subtle/40 px-3 py-2 text-[12.5px]"
                  >
                    <span className="min-w-0 flex-1 truncate font-medium text-fg">
                      {task.title}
                    </span>
                    <span className="shrink-0 text-[11px] tabular-nums text-fg-subtle">
                      {formatMinutes(task.actual_duration)} / {formatMinutes(task.estimated_duration)}
                    </span>
                    <span className="shrink-0 font-mono text-[11.5px] font-semibold tabular-nums text-orange">
                      +{formatMinutes(over)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Focus time by project */}
      <section className="rounded-xl border border-border bg-surface p-5 shadow-xs">
        <h3 className="text-[13.5px] font-semibold text-fg">
          Focus time by project
        </h3>
        {data.projectRows.length === 0 ? (
          <p className="mt-3 text-[12.5px] text-fg-subtle">
            Create projects to track time per project.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {data.projectRows.map((row) => (
              <li key={row.id}>
                <div className="mb-1 flex items-center justify-between gap-3 text-[12.5px]">
                  <span className="flex min-w-0 items-center gap-2 font-medium text-fg">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: row.color }}
                    />
                    <span className="truncate">{row.name}</span>
                    <span className="text-[11px] font-normal text-fg-subtle">
                      {row.done}/{row.tasks} done
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-[12px] tabular-nums text-fg-muted">
                    {formatMinutes(row.tracked)}
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-surface-subtle">
                  <div
                    className="h-full rounded-full transition-[width] duration-500 ease-out"
                    style={{
                      width: `${(row.tracked / data.maxTracked) * 100}%`,
                      backgroundColor: row.color,
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
