import { useMemo, useState, type ComponentType } from 'react';
import {
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  Inbox,
  Layers,
  ListFilter,
  Play,
  Search,
  X,
} from 'lucide-react';
import {
  STATUS_LABELS,
  TASK_PRIORITIES,
  type TaskPriority,
  type TaskStatus,
} from '../../../shared/constants';
import type { CreateTaskInput, FocusContextRef, FocusTimerState } from '../../../shared/ipc';
import type { Project, Task } from '../../../shared/schemas/task-schema';
import { cn } from '../../lib/cn';
import { formatClock } from '../../lib/format';
import { PRIORITY_META } from '../../lib/task-meta';
import { sortTasks } from '../../stores/task-store';
import { EmptyState } from '../../components/EmptyState';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../components/ui/select';
import { QuickAdd } from '../tasks/QuickAdd';
import { TaskList, summarizeTasks } from '../tasks/TaskList';

const STATUS_DESCRIPTIONS: Record<TaskStatus, string> = {
  inbox: 'Capture anything here first. Triage into Backlog, This Week, or Today when you are ready.',
  backlog: 'Ideas and tasks for later. Pull them forward when they matter.',
  this_week: 'The outcomes you want to move forward this week.',
  today: 'Your plan for today. Start the list and focus through it in order.',
  done: 'Everything you have completed. Reopen a task if it needs another pass.',
};

const STATUS_ICONS: Record<TaskStatus, ComponentType<{ className?: string }>> = {
  inbox: Inbox,
  backlog: Layers,
  this_week: CalendarRange,
  today: CalendarDays,
  done: CheckCircle2,
};

const ALL = '__all__';
const NO_PROJECT = '__none__';

export interface StatusListViewProps {
  status: TaskStatus;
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
  onNewTask: () => void;
}

export function StatusListView({
  status,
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
  onNewTask,
}: StatusListViewProps) {
  const [search, setSearch] = useState('');
  const [priority, setPriority] = useState<TaskPriority | typeof ALL>(ALL);
  const [projectFilter, setProjectFilter] = useState<string>(ALL);

  const allStatusTasks = useMemo(() => {
    const list = tasks.filter((task) => task.status === status);
    if (status === 'done') {
      return [...list].sort((a, b) =>
        (b.completed_at ?? '').localeCompare(a.completed_at ?? ''),
      );
    }
    return sortTasks(list);
  }, [tasks, status]);

  const isFiltered =
    search.trim().length > 0 || priority !== ALL || projectFilter !== ALL;

  const filteredTasks = useMemo(() => {
    const query = search.trim().toLowerCase();
    return allStatusTasks.filter((task) => {
      if (query) {
        const haystack = `${task.title} ${task.description ?? ''}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      if (priority !== ALL && task.priority !== priority) return false;
      if (projectFilter === NO_PROJECT) {
        if (task.project_id !== null) return false;
      } else if (projectFilter !== ALL && task.project_id !== projectFilter) {
        return false;
      }
      return true;
    });
  }, [allStatusTasks, priority, projectFilter, search]);

  const clearFilters = () => {
    setSearch('');
    setPriority(ALL);
    setProjectFilter(ALL);
  };

  const Icon = STATUS_ICONS[status];
  const isDone = status === 'done';
  const live = focus.status === 'active' || focus.status === 'paused';
  const isActiveList =
    live && focus.context?.type === 'status' && focus.context.id === status;
  const context: FocusContextRef = { type: 'status', id: status };
  const openCount = allStatusTasks.length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <Icon className="h-5 w-5 shrink-0 text-fg-subtle" />
            <h2 className="text-[22px] font-semibold tracking-tight text-fg">
              {isDone ? 'Completed tasks' : STATUS_LABELS[status]}
            </h2>
            <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-[11px] font-medium tabular-nums text-fg-muted">
              {allStatusTasks.length}
            </span>
          </div>
          <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-fg-muted">
            {STATUS_DESCRIPTIONS[status]}
          </p>
        </div>

        {!isDone && openCount > 0 ? (
          isActiveList ? (
            <Button
              variant="secondary"
              size="sm"
              className="h-8 border-accent/30 bg-accent-soft text-accent hover:bg-accent/15"
              onClick={onOpenFocusWindow}
              title="Open the active focus window"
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
              onClick={() => onFocusList('status', status, STATUS_LABELS[status])}
              title={`Focus through ${STATUS_LABELS[status]} in order`}
            >
              <Play />
              Focus list
            </Button>
          )
        ) : null}
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-xs">
        {!isDone ? (
          <div className="border-b border-border">
            <QuickAdd
              defaultStatus={status}
              placeholder={`Add a task to ${STATUS_LABELS[status]}…`}
              onCreate={onCreate}
            />
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-2 border-b border-border bg-surface-subtle/30 px-3 py-2.5">
          <div className="relative min-w-[180px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-fg-subtle" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search tasks…"
              aria-label="Search tasks"
              className="h-8 pl-8 pr-7 text-[12.5px] shadow-none"
            />
            {search ? (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-sm p-0.5 text-fg-subtle transition-colors hover:text-fg"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>

          <Select
            value={priority}
            onValueChange={(value) => setPriority(value as TaskPriority | typeof ALL)}
          >
            <SelectTrigger aria-label="Filter by priority" className="h-8 w-[132px] text-[12.5px] shadow-none">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All priorities</SelectItem>
              {TASK_PRIORITIES.map((value) => (
                <SelectItem key={value} value={value}>
                  <span className="inline-flex items-center gap-2">
                    <span className={cn('h-1.5 w-1.5 rounded-full', PRIORITY_META[value].dot)} />
                    {PRIORITY_META[value].label}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={projectFilter} onValueChange={setProjectFilter}>
            <SelectTrigger aria-label="Filter by project" className="h-8 w-[150px] text-[12.5px] shadow-none">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All projects</SelectItem>
              <SelectItem value={NO_PROJECT}>No project</SelectItem>
              {projects.map((project) => (
                <SelectItem key={project.id} value={project.id}>
                  {project.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {isFiltered ? (
            <Button variant="ghost" size="xs" className="h-8" onClick={clearFilters}>
              <X />
              Clear
            </Button>
          ) : null}

          <span className="ml-auto hidden shrink-0 text-[11.5px] tabular-nums text-fg-subtle sm:inline">
            {summarizeTasks(filteredTasks)}
          </span>
        </div>

        <TaskList
          tasks={filteredTasks}
          projects={projects}
          activeFocusTaskId={live ? focus.taskId : null}
          onToggle={onToggle}
          onOpen={onOpenTask}
          onFocus={(task) => onFocusTask(task, isDone ? null : context)}
          onDelete={onDelete}
          onMove={onMove}
          onReorder={
            !isFiltered && !isDone
              ? (ids) => onReorder(status, ids)
              : undefined
          }
          emptyState={
            isFiltered ? (
              <EmptyState
                icon={ListFilter}
                title="No tasks match these filters"
                description="Try a different search term or clear the filters to see everything in this list."
                action={
                  <Button variant="secondary" size="sm" onClick={clearFilters}>
                    Clear filters
                  </Button>
                }
              />
            ) : isDone ? (
              <EmptyState
                icon={CheckCircle2}
                title="Nothing completed yet"
                description="Finished tasks will collect here so you can look back on what you got done."
              />
            ) : (
              <EmptyState
                icon={Icon}
                title={`${STATUS_LABELS[status]} is empty`}
                description="Add a task above to get started."
                action={
                  <Button variant="secondary" size="sm" onClick={onNewTask}>
                    Open task form
                  </Button>
                }
              />
            )
          }
        />
      </div>
    </div>
  );
}
