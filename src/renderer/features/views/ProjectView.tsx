import { useMemo } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  FolderOpen,
  Play,
  Timer,
} from 'lucide-react';
import type { TaskStatus } from '../../../shared/constants';
import type { CreateTaskInput, FocusContextRef, FocusTimerState } from '../../../shared/ipc';
import type { Project, Task } from '../../../shared/schemas/task-schema';
import { formatClock, formatMinutes } from '../../lib/format';
import { sortTasks } from '../../stores/task-store';
import { EmptyState } from '../../components/EmptyState';
import { Button } from '../../components/ui/button';
import { QuickAdd } from '../tasks/QuickAdd';
import { TaskList, summarizeTasks } from '../tasks/TaskList';

export interface ProjectViewProps {
  projectId: string;
  projects: Project[];
  tasks: Task[];
  focus: FocusTimerState;
  onBack: () => void;
  onOpenTask: (task: Task) => void;
  onToggle: (id: string, completed: boolean) => void;
  onFocusTask: (task: Task, context: FocusContextRef | null) => void;
  onFocusList: (contextType: 'status' | 'project', contextId: string, label: string) => void;
  onOpenFocusWindow: () => void;
  onCreate: (input: CreateTaskInput) => Promise<boolean>;
  onMove: (task: Task, status: TaskStatus) => void;
  onDelete: (task: Task) => void;
}

export function ProjectView({
  projectId,
  projects,
  tasks,
  focus,
  onBack,
  onOpenTask,
  onToggle,
  onFocusTask,
  onFocusList,
  onOpenFocusWindow,
  onCreate,
  onMove,
  onDelete,
}: ProjectViewProps) {
  const project = projects.find((item) => item.id === projectId) ?? null;

  const { openTasks, doneTasks, trackedMinutes } = useMemo(() => {
    const projectTasks = tasks.filter((task) => task.project_id === projectId);
    const open = sortTasks(projectTasks.filter((task) => task.status !== 'done'));
    const done = [...projectTasks]
      .filter((task) => task.status === 'done')
      .sort((a, b) => (b.completed_at ?? '').localeCompare(a.completed_at ?? ''));
    const tracked = projectTasks.reduce(
      (sum, task) => sum + (task.actual_duration ?? 0),
      0,
    );
    return { openTasks: open, doneTasks: done, trackedMinutes: tracked };
  }, [projectId, tasks]);

  if (!project) {
    return (
      <EmptyState
        icon={FolderOpen}
        title="Project not found"
        description="This project may have been removed or is no longer available."
        action={
          <Button variant="secondary" size="sm" onClick={onBack}>
            <ArrowLeft />
            Back to projects
          </Button>
        }
        className="py-16"
      />
    );
  }

  const live = focus.status === 'active' || focus.status === 'paused';
  const isActiveProject =
    live && focus.context?.type === 'project' && focus.context.id === projectId;
  const context: FocusContextRef = { type: 'project', id: projectId };

  return (
    <div className="space-y-6">
      <div>
        <button
          type="button"
          onClick={onBack}
          className="mb-3 inline-flex items-center gap-1.5 rounded-sm text-[12px] font-medium text-fg-subtle transition-colors hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All projects
        </button>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3">
            <span
              className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
              style={{ backgroundColor: `${project.color}1f`, color: project.color }}
              aria-hidden="true"
            >
              <FolderOpen className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-[22px] font-semibold tracking-tight text-fg">
                {project.name}
              </h2>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-fg-muted">
                <span>{summarizeTasks(openTasks)}</span>
                <span className="inline-flex items-center gap-1">
                  <CheckCircle2 className="h-3 w-3 text-success" />
                  {doneTasks.length} completed
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {formatMinutes(trackedMinutes)} tracked
                </span>
              </p>
            </div>
          </div>

          {openTasks.length > 0 ? (
            isActiveProject ? (
              <Button
                variant="secondary"
                size="sm"
                className="h-8 border-accent/30 bg-accent-soft text-accent hover:bg-accent/15"
                onClick={onOpenFocusWindow}
              >
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
                Focusing {focus.context?.position}/{focus.context?.totalTasks}
                <span className="tabular-nums">{formatClock(focus.remainingTime)}</span>
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                className="h-8"
                onClick={() => onFocusList('project', projectId, project.name)}
              >
                <Play />
                Focus project
              </Button>
            )
          ) : null}
        </div>
      </div>

      <section aria-label="Open tasks" className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-[13px] font-semibold text-fg">
            <Timer className="h-3.5 w-3.5 text-fg-subtle" />
            Open tasks
            <span className="rounded-full bg-surface-subtle px-1.5 py-0.5 text-[10.5px] font-medium tabular-nums text-fg-muted">
              {openTasks.length}
            </span>
          </h3>
        </div>
        <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-xs">
          <div className="border-b border-border">
            <QuickAdd
              defaultStatus="today"
              projectId={projectId}
              placeholder={`Add a task to ${project.name}…`}
              onCreate={onCreate}
            />
          </div>
          <TaskList
            tasks={openTasks}
            projects={projects}
            activeFocusTaskId={live ? focus.taskId : null}
            onToggle={onToggle}
            onOpen={onOpenTask}
            onFocus={(task) => onFocusTask(task, context)}
            onDelete={onDelete}
            onMove={onMove}
            emptyState={
              <EmptyState
                icon={Timer}
                title="No open tasks in this project"
                description="Add a task above, then start focusing through the project."
                className="py-9"
              />
            }
          />
        </div>
      </section>

      {doneTasks.length > 0 ? (
        <section aria-label="Completed tasks" className="space-y-2">
          <h3 className="flex items-center gap-2 text-[13px] font-semibold text-fg">
            <CheckCircle2 className="h-3.5 w-3.5 text-success" />
            Completed
            <span className="rounded-full bg-surface-subtle px-1.5 py-0.5 text-[10.5px] font-medium tabular-nums text-fg-muted">
              {doneTasks.length}
            </span>
          </h3>
          <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-xs">
            <TaskList
              tasks={doneTasks}
              projects={projects}
              activeFocusTaskId={null}
              onToggle={onToggle}
              onOpen={onOpenTask}
              onFocus={(task) => onFocusTask(task, null)}
              onDelete={onDelete}
              onMove={onMove}
            />
          </div>
        </section>
      ) : null}
    </div>
  );
}
