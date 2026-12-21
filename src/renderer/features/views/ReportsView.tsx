import { useMemo, type ComponentType } from 'react';
import { BarChart3, CheckCircle2, Clock, Target } from 'lucide-react';
import { STATUS_LABELS, TASK_STATUSES } from '../../../shared/constants';
import type { Project, Task } from '../../../shared/schemas/task-schema';
import { cn } from '../../lib/cn';
import { formatMinutes, toLocalDateString } from '../../lib/format';
import { STATUS_META } from '../../lib/task-meta';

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
  tone?: 'default' | 'success' | 'accent';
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
            tone === 'success'
              ? 'text-success'
              : tone === 'accent'
                ? 'text-accent'
                : 'text-fg-subtle',
          )}
        />
      </div>
      <p className="mt-2 text-[24px] font-semibold leading-none tracking-tight tabular-nums text-fg">
        {value}
      </p>
      <p className="mt-1.5 text-[11.5px] text-fg-muted">{hint}</p>
    </div>
  );
}

export function ReportsView({ tasks, projects }: ReportsViewProps) {
  const data = useMemo(() => {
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

    const unassigned = tasks.filter((task) => task.project_id === null);
    const unassignedTracked = unassigned.reduce(
      (sum, task) => sum + (task.actual_duration ?? 0),
      0,
    );
    const maxTracked = Math.max(
      1,
      ...projectRows.map((row) => row.tracked),
      unassignedTracked,
    );

    const days: Array<{ key: string; label: string; count: number }> = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const date = new Date();
      date.setHours(0, 0, 0, 0);
      date.setDate(date.getDate() - offset);
      const key = toLocalDateString(date);
      days.push({
        key,
        label: date.toLocaleDateString(undefined, { weekday: 'short' }),
        count: 0,
      });
    }
    const dayIndex = new Map(days.map((day, index) => [day.key, index]));
    for (const task of tasks) {
      if (task.status !== 'done' || !task.completed_at) continue;
      const completed = new Date(task.completed_at);
      if (Number.isNaN(completed.getTime())) continue;
      const index = dayIndex.get(toLocalDateString(completed));
      if (index !== undefined) days[index].count += 1;
    }
    const maxDay = Math.max(1, ...days.map((day) => day.count));

    return {
      total,
      done,
      completionRate: total === 0 ? 0 : Math.round((done / total) * 100),
      tracked,
      estimated,
      active: total - done,
      byStatus,
      projectRows,
      unassignedCount: unassigned.length,
      unassignedTracked,
      maxTracked,
      days,
      maxDay,
    };
  }, [projects, tasks]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-[22px] font-semibold tracking-tight text-fg">Reports</h2>
        <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-fg-muted">
          A clear view of what is done, what is in flight, and where your focus
          time went.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Metric
          label="Completion"
          value={`${data.completionRate}%`}
          hint={`${data.done} of ${data.total} tasks done`}
          icon={CheckCircle2}
          tone="success"
        />
        <Metric
          label="Focus time"
          value={formatMinutes(data.tracked)}
          hint="Recorded on tasks"
          icon={Clock}
          tone="accent"
        />
        <Metric
          label="Estimated effort"
          value={formatMinutes(data.estimated)}
          hint="Sum of task estimates"
          icon={Target}
        />
        <Metric
          label="Active tasks"
          value={String(data.active)}
          hint="Not yet completed"
          icon={BarChart3}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-border bg-surface p-5 shadow-xs">
          <h3 className="text-[13.5px] font-semibold text-fg">Tasks by status</h3>
          <p className="mt-0.5 text-[12px] text-fg-muted">
            Where your {data.total} {data.total === 1 ? 'task' : 'tasks'} sit right now.
          </p>
          <ul className="mt-4 space-y-3.5">
            {data.byStatus.map(({ status, count, share }) => (
              <li key={status}>
                <div className="mb-1.5 flex items-center justify-between text-[12.5px]">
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
                <div className="h-2 overflow-hidden rounded-full bg-surface-subtle">
                  <div
                    className="h-full rounded-full bg-accent transition-[width] duration-500 ease-out"
                    style={{ width: `${share * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl border border-border bg-surface p-5 shadow-xs">
          <h3 className="text-[13.5px] font-semibold text-fg">
            Completed in the last 7 days
          </h3>
          <p className="mt-0.5 text-[12px] text-fg-muted">
            {data.days.reduce((sum, day) => sum + day.count, 0)} tasks finished this week.
          </p>
          <div className="mt-5 flex h-40 items-stretch gap-2.5">
            {data.days.map((day) => (
              <div
                key={day.key}
                className="flex min-w-0 flex-1 flex-col items-center gap-1.5"
              >
                <span className="h-4 text-[11px] font-medium tabular-nums text-fg-muted">
                  {day.count > 0 ? day.count : ''}
                </span>
                <div className="flex min-h-0 w-full flex-1 items-end">
                  <div
                    className={cn(
                      'w-full rounded-t-md transition-[height] duration-500 ease-out',
                      day.count > 0 ? 'bg-success/80' : 'bg-surface-subtle',
                    )}
                    style={{
                      height:
                        day.count > 0
                          ? `${Math.max(8, (day.count / data.maxDay) * 100)}%`
                          : '4px',
                    }}
                    title={`${day.count} completed on ${day.key}`}
                  />
                </div>
                <span className="text-[10.5px] font-medium uppercase tracking-wider text-fg-subtle">
                  {day.label}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="rounded-xl border border-border bg-surface p-5 shadow-xs">
        <h3 className="text-[13.5px] font-semibold text-fg">Focus time by project</h3>
        <p className="mt-0.5 text-[12px] text-fg-muted">
          Recorded focus minutes across projects and unassigned tasks.
        </p>
        {data.projectRows.length === 0 && data.unassignedTracked === 0 ? (
          <p className="mt-4 text-[12.5px] text-fg-muted">
            No focus time recorded yet. Start a focus session from any task to see
            it appear here.
          </p>
        ) : (
          <ul className="mt-4 space-y-3.5">
            {data.projectRows.map((row) => (
              <li key={row.id}>
                <div className="mb-1.5 flex items-center justify-between gap-3 text-[12.5px]">
                  <span className="flex min-w-0 items-center gap-2 font-medium text-fg">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: row.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{row.name}</span>
                    <span className="shrink-0 text-[11px] font-normal text-fg-subtle">
                      {row.done}/{row.tasks} done
                    </span>
                  </span>
                  <span className="shrink-0 tabular-nums text-fg-muted">
                    {formatMinutes(row.tracked)}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-surface-subtle">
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
            {data.unassignedCount > 0 || data.unassignedTracked > 0 ? (
              <li>
                <div className="mb-1.5 flex items-center justify-between gap-3 text-[12.5px]">
                  <span className="flex items-center gap-2 font-medium text-fg">
                    <span className="h-2 w-2 rounded-full bg-fg-subtle" aria-hidden="true" />
                    No project
                    <span className="text-[11px] font-normal text-fg-subtle">
                      {data.unassignedCount} tasks
                    </span>
                  </span>
                  <span className="tabular-nums text-fg-muted">
                    {formatMinutes(data.unassignedTracked)}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-surface-subtle">
                  <div
                    className="h-full rounded-full bg-fg-subtle/60 transition-[width] duration-500 ease-out"
                    style={{
                      width: `${(data.unassignedTracked / data.maxTracked) * 100}%`,
                    }}
                  />
                </div>
              </li>
            ) : null}
          </ul>
        )}
      </section>
    </div>
  );
}
