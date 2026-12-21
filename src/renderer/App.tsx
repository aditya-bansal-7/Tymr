import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Clock,
  Database,
  FolderOpen,
  FolderPlus,
  Inbox,
  Minus,
  Moon,
  Plus,
  Square,
  Sun,
  Target,
  X,
} from 'lucide-react';
import {
  DEFAULT_FOCUS_DURATION_MS,
  MAX_FOCUS_DURATION_MS,
  MIN_FOCUS_DURATION_MS,
  STATUS_LABELS,
  TASK_STATUSES,
  type TaskStatus,
} from '../shared/constants';
import type { AppInfo, CreateTaskInput, UpdateTaskInput } from '../shared/ipc';
import type { Project, Task } from '../shared/schemas/task-schema';
import { getApi, toErrorMessage } from './api';
import { formatMinutes } from './lib/format';
import { PomodoroTimer } from './features/pomodoro/PomodoroTimer';
import { FloatingTimer } from './features/focus/FloatingTimer';
import {
  Sidebar,
  TaskCreationForm,
  TaskEditModal,
  TaskList,
  type AppView,
} from './features/dashboard/sidebar';
import { useTaskStore } from './stores/task-store';
import { useTimerStore } from './stores/timer-store';
import { useThemeStore } from './stores/theme-store';

const VIEW_TITLES: Record<AppView, string> = {
  dashboard: 'Dashboard',
  inbox: 'Inbox',
  backlog: 'Backlog',
  this_week: 'This Week',
  today: 'Today',
  done: 'Completed',
  projects: 'Projects',
  reports: 'Reports',
  settings: 'Settings',
};

const DASHBOARD_COLUMNS: readonly TaskStatus[] = [
  'today',
  'this_week',
  'backlog',
  'done',
];

const STATUS_ACCENT: Record<TaskStatus, string> = {
  inbox: 'text-slate-600 dark:text-slate-300',
  backlog: 'text-gray-600 dark:text-gray-300',
  this_week: 'text-indigo-600 dark:text-indigo-400',
  today: 'text-blue-600 dark:text-blue-400',
  done: 'text-emerald-600 dark:text-emerald-400',
};

const statusForView = (view: AppView): TaskStatus => {
  if (view === 'dashboard' || view === 'projects' || view === 'reports' || view === 'settings') {
    return 'inbox';
  }
  return view;
};

const cardClass =
  'rounded-xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-700 dark:bg-gray-800';

interface StatCardProps {
  label: string;
  value: string;
  hint?: string;
  Icon: typeof Clock;
  accent?: string;
}

function StatCard({ label, value, hint, Icon, accent }: StatCardProps) {
  return (
    <div className={cardClass}>
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
          {label}
        </span>
        <Icon className={`h-5 w-5 ${accent ?? 'text-blue-600 dark:text-blue-400'}`} />
      </div>
      <p className="mt-2 text-2xl font-bold text-gray-900 dark:text-white">
        {value}
      </p>
      {hint ? (
        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{hint}</p>
      ) : null}
    </div>
  );
}

export function App() {
  const {
    tasks,
    projects,
    loading,
    error,
    refresh,
    addTask,
    updateTask,
    toggleTask,
    deleteTask,
    reorderTasks,
    addProject,
    clearError,
  } = useTaskStore();

  const focus = useTimerStore((state) => state.focus);
  const initTimers = useTimerStore((state) => state.init);
  const isDark = useThemeStore((state) => state.isDark);
  const themeMode = useThemeStore((state) => state.mode);
  const initTheme = useThemeStore((state) => state.init);
  const toggleTheme = useThemeStore((state) => state.toggle);

  const [view, setView] = useState<AppView>('dashboard');
  const [collapsed, setCollapsed] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [createStatus, setCreateStatus] = useState<TaskStatus>('inbox');
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null);
  const [infoError, setInfoError] = useState<string | null>(null);
  const [newProjectName, setNewProjectName] = useState('');
  const [projectFormError, setProjectFormError] = useState<string | null>(null);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => initTimers(), [initTimers]);
  useEffect(() => initTheme(), [initTheme]);

  useEffect(() => {
    let cancelled = false;
    void getApi()
      .app.info()
      .then((info) => {
        if (!cancelled) setAppInfo(info);
      })
      .catch((err: unknown) => {
        if (!cancelled) setInfoError(toErrorMessage(err));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const tasksByStatus = useMemo(() => {
    const grouped: Record<TaskStatus, Task[]> = {
      inbox: [],
      backlog: [],
      this_week: [],
      today: [],
      done: [],
    };
    for (const task of tasks) {
      grouped[task.status].push(task);
    }
    for (const status of TASK_STATUSES) {
      grouped[status].sort(
        (a, b) =>
          (a.sort_order ?? 0) - (b.sort_order ?? 0) ||
          a.created_at.localeCompare(b.created_at),
      );
    }
    return grouped;
  }, [tasks]);

  const stats = useMemo(() => {
    const done = tasksByStatus.done.length;
    const total = tasks.length;
    const active = total - done;
    const actualMinutes = tasks.reduce(
      (sum, task) => sum + (task.actual_duration ?? 0),
      0,
    );
    const estimatedMinutes = tasks.reduce(
      (sum, task) => sum + (task.estimated_duration ?? 0),
      0,
    );
    const completionRate = total === 0 ? 0 : Math.round((done / total) * 100);
    return {
      done,
      total,
      active,
      actualMinutes,
      estimatedMinutes,
      completionRate,
    };
  }, [tasks, tasksByStatus.done.length]);

  const handleCreate = useCallback(
    async (input: CreateTaskInput) => {
      const created = await addTask(input);
      if (!created) {
        throw new Error(
          useTaskStore.getState().error ?? 'Failed to create task',
        );
      }
    },
    [addTask],
  );

  const handleToggle = useCallback(
    async (id: string, completed: boolean) => {
      await toggleTask(id, completed);
    },
    [toggleTask],
  );

  const handleDelete = useCallback(
    async (id: string) => {
      await deleteTask(id);
    },
    [deleteTask],
  );

  const handleSaveEdit = useCallback(
    async (id: string, updates: UpdateTaskInput): Promise<boolean> =>
      updateTask(id, updates),
    [updateTask],
  );

  const handleReorder = useCallback(
    async (status: TaskStatus, orderedIds: string[]) => {
      await reorderTasks(status, orderedIds);
    },
    [reorderTasks],
  );

  const handleFocus = useCallback(async (task: Task) => {
    const estimate = task.estimated_duration;
    const rawMs =
      estimate && estimate > 0 ? estimate * 60_000 : DEFAULT_FOCUS_DURATION_MS;
    const targetMs = Math.min(
      Math.max(rawMs, MIN_FOCUS_DURATION_MS),
      MAX_FOCUS_DURATION_MS,
    );
    await useTimerStore.getState().focusStart(task.id, targetMs);
  }, []);

  const openCreate = useCallback((status: TaskStatus) => {
    setCreateStatus(status);
    setCreateOpen(true);
  }, []);

  const handleCreateProject = useCallback(
    async (name: string) => {
      const project = await addProject(name);
      if (!project) {
        setProjectFormError(
          useTaskStore.getState().error ?? 'Failed to create project',
        );
      } else {
        setProjectFormError(null);
      }
      return project;
    },
    [addProject],
  );

  const handleProjectFormSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    const name = newProjectName.trim();
    if (!name) {
      setProjectFormError('Project name is required');
      return;
    }
    const project = await handleCreateProject(name);
    if (project) setNewProjectName('');
  };

  const handleWindowAction = (action: 'minimize' | 'maximize' | 'close') => {
    try {
      const api = getApi();
      if (action === 'minimize') void api.window.minimize();
      else if (action === 'maximize') void api.window.maximize();
      else void api.window.close();
    } catch (err) {
      setInfoError(toErrorMessage(err));
    }
  };

  if (loading && tasks.length === 0) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50 dark:bg-gray-950">
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Loading workspace…
        </p>
      </div>
    );
  }

  const renderTaskSection = (status: TaskStatus) => (
    <section key={status} className={cardClass}>
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-gray-900 dark:text-white">
          <span className={STATUS_ACCENT[status]}>{STATUS_LABELS[status]}</span>
          <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600 dark:bg-gray-700 dark:text-gray-300">
            {tasksByStatus[status].length}
          </span>
        </h2>
        {status !== 'done' && (
          <button
            type="button"
            onClick={() => openCreate(status)}
            className="flex items-center gap-1 rounded-md px-2 py-1 text-sm font-medium text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-900/30"
            aria-label={`Add task to ${STATUS_LABELS[status]}`}
          >
            <Plus className="h-4 w-4" />
            Add
          </button>
        )}
      </div>
      <TaskList
        tasks={tasksByStatus[status]}
        onToggle={handleToggle}
        onDelete={handleDelete}
        onEdit={setEditingTask}
        onFocus={handleFocus}
        onReorder={(ids) => handleReorder(status, ids)}
        emptyLabel={
          status === 'done' ? 'Nothing completed yet' : 'No tasks here yet'
        }
      />
    </section>
  );

  const renderDashboard = () => (
    <div className="space-y-6">
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard
            label="Active tasks"
            value={String(stats.active)}
            hint={`${stats.total} total`}
            Icon={Inbox}
          />
          <StatCard
            label="Completed"
            value={String(stats.done)}
            hint={`${stats.completionRate}% completion rate`}
            Icon={CheckCircle2}
            accent="text-emerald-600 dark:text-emerald-400"
          />
          <StatCard
            label="Focused time"
            value={formatMinutes(stats.actualMinutes)}
            hint="Recorded on tasks"
            Icon={Clock}
            accent="text-purple-600 dark:text-purple-400"
          />
          <StatCard
            label="Estimated"
            value={formatMinutes(stats.estimatedMinutes)}
            hint="Total planned effort"
            Icon={Target}
            accent="text-orange-600 dark:text-orange-400"
          />
        </div>
        <PomodoroTimer />
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 2xl:grid-cols-4">
        {DASHBOARD_COLUMNS.map((status) => renderTaskSection(status))}
      </div>
    </div>
  );

  const renderProjects = () => {
    const unassigned = tasks.filter((task) => task.project_id === null);
    return (
      <div className="space-y-6">
        <section className={cardClass}>
          <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold text-gray-900 dark:text-white">
            <FolderPlus className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            New project
          </h2>
          <form
            onSubmit={(event) => void handleProjectFormSubmit(event)}
            className="flex max-w-md gap-2"
          >
            <input
              type="text"
              value={newProjectName}
              onChange={(event) => setNewProjectName(event.target.value)}
              placeholder="Project name"
              aria-label="Project name"
              className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
            />
            <button
              type="submit"
              className="shrink-0 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Create
            </button>
          </form>
          {projectFormError && (
            <p className="mt-2 text-sm text-red-600 dark:text-red-400" role="alert">
              {projectFormError}
            </p>
          )}
        </section>

        {projects.length === 0 ? (
          <p className="rounded-xl border border-dashed border-gray-300 p-8 text-center text-sm text-gray-500 dark:border-gray-700 dark:text-gray-400">
            No projects yet. Create one above to group your tasks.
          </p>
        ) : (
          projects.map((project: Project) => {
            const projectTasks = tasks.filter(
              (task) => task.project_id === project.id,
            );
            return (
              <section key={project.id} className={cardClass}>
                <div className="mb-4 flex items-center gap-2">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: project.color }}
                    aria-hidden="true"
                  />
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                    {project.name}
                  </h2>
                  <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600 dark:bg-gray-700 dark:text-gray-300">
                    {projectTasks.length}
                  </span>
                </div>
                <TaskList
                  tasks={projectTasks}
                  onToggle={handleToggle}
                  onDelete={handleDelete}
                  onEdit={setEditingTask}
                  onFocus={handleFocus}
                  emptyLabel="No tasks in this project"
                />
              </section>
            );
          })
        )}

        {unassigned.length > 0 && (
          <section className={cardClass}>
            <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-gray-900 dark:text-white">
              <FolderOpen className="h-5 w-5 text-gray-500 dark:text-gray-400" />
              No project
              <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600 dark:bg-gray-700 dark:text-gray-300">
                {unassigned.length}
              </span>
            </h2>
            <TaskList
              tasks={unassigned}
              onToggle={handleToggle}
              onDelete={handleDelete}
              onEdit={setEditingTask}
              onFocus={handleFocus}
            />
          </section>
        )}
      </div>
    );
  };

  const renderReports = () => (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Completion rate"
          value={`${stats.completionRate}%`}
          hint={`${stats.done} of ${stats.total} tasks done`}
          Icon={CheckCircle2}
          accent="text-emerald-600 dark:text-emerald-400"
        />
        <StatCard
          label="Actual focus time"
          value={formatMinutes(stats.actualMinutes)}
          hint="Completed focus sessions"
          Icon={Clock}
          accent="text-purple-600 dark:text-purple-400"
        />
        <StatCard
          label="Estimated effort"
          value={formatMinutes(stats.estimatedMinutes)}
          hint="Sum of task estimates"
          Icon={Target}
          accent="text-orange-600 dark:text-orange-400"
        />
        <StatCard
          label="Active tasks"
          value={String(stats.active)}
          hint="Not yet completed"
          Icon={BarChart3}
        />
      </div>

      <section className={cardClass}>
        <h2 className="mb-4 text-lg font-semibold text-gray-900 dark:text-white">
          Tasks by status
        </h2>
        <div className="space-y-3">
          {TASK_STATUSES.map((status) => {
            const count = tasksByStatus[status].length;
            const width =
              stats.total === 0 ? 0 : Math.round((count / stats.total) * 100);
            return (
              <div key={status}>
                <div className="mb-1 flex items-center justify-between text-sm">
                  <span className="font-medium text-gray-700 dark:text-gray-200">
                    {STATUS_LABELS[status]}
                  </span>
                  <span className="text-gray-500 dark:text-gray-400">
                    {count}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700">
                  <div
                    className="h-full rounded-full bg-blue-600 dark:bg-blue-400"
                    style={{ width: `${width}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className={cardClass}>
        <h2 className="mb-4 text-lg font-semibold text-gray-900 dark:text-white">
          Tasks by project
        </h2>
        {projects.length === 0 ? (
          <p className="text-sm text-gray-500 dark:text-gray-400">
            No projects yet.
          </p>
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-gray-700">
            {projects.map((project) => {
              const count = tasks.filter(
                (task) => task.project_id === project.id,
              ).length;
              return (
                <li
                  key={project.id}
                  className="flex items-center justify-between py-2 text-sm"
                >
                  <span className="flex items-center gap-2 text-gray-700 dark:text-gray-200">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: project.color }}
                      aria-hidden="true"
                    />
                    {project.name}
                  </span>
                  <span className="text-gray-500 dark:text-gray-400">
                    {count} tasks
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );

  const renderSettings = () => (
    <div className="space-y-6">
      <section className={cardClass}>
        <h2 className="mb-1 text-lg font-semibold text-gray-900 dark:text-white">
          Appearance
        </h2>
        <p className="mb-4 text-sm text-gray-500 dark:text-gray-400">
          Theme preference is persisted in the local database.
        </p>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => void toggleTheme()}
            className="flex items-center gap-2 rounded-md border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700"
          >
            {isDark ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
            Switch to {isDark ? 'light' : 'dark'} theme
          </button>
          <span className="text-sm text-gray-500 dark:text-gray-400">
            Current: {themeMode}
          </span>
        </div>
      </section>

      <section className={cardClass}>
        <h2 className="mb-1 flex items-center gap-2 text-lg font-semibold text-gray-900 dark:text-white">
          <Database className="h-5 w-5 text-blue-600 dark:text-blue-400" />
          Data &amp; storage
        </h2>
        <p className="mb-4 text-sm text-gray-500 dark:text-gray-400">
          All tasks and sessions are stored locally in SQLite. Nothing leaves
          this device.
        </p>
        {infoError ? (
          <p className="text-sm text-red-600 dark:text-red-400">{infoError}</p>
        ) : appInfo ? (
          <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-gray-500 dark:text-gray-400">Database file</dt>
              <dd className="break-all font-mono text-xs text-gray-800 dark:text-gray-200">
                {appInfo.databasePath}
              </dd>
            </div>
            <div>
              <dt className="text-gray-500 dark:text-gray-400">Version</dt>
              <dd className="text-gray-800 dark:text-gray-200">
                {appInfo.name} {appInfo.version} · {appInfo.platform}
              </dd>
            </div>
          </dl>
        ) : (
          <p className="text-sm text-gray-500 dark:text-gray-400">Loading…</p>
        )}
      </section>

      <section className={cardClass}>
        <h2 className="mb-1 text-lg font-semibold text-gray-900 dark:text-white">
          Focus timer
        </h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Focus sessions default to 25 minutes and use each task&apos;s estimate
          when one is set. Closing the window keeps timers running in the
          system tray.
        </p>
      </section>
    </div>
  );

  const renderView = () => {
    if (view === 'dashboard') return renderDashboard();
    if (view === 'projects') return renderProjects();
    if (view === 'reports') return renderReports();
    if (view === 'settings') return renderSettings();
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        {view === 'inbox' && (
          <section className={cardClass}>
            <h2 className="mb-1 text-lg font-semibold text-gray-900 dark:text-white">
              Capture anything
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              New tasks land in your Inbox until you triage them into Backlog,
              This Week, or Today.
            </p>
          </section>
        )}
        {renderTaskSection(view)}
      </div>
    );
  };

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50 text-gray-900 dark:bg-gray-950 dark:text-gray-100">
      <Sidebar
        activeView={view}
        onNavigate={setView}
        collapsed={collapsed}
        onToggleCollapsed={() => setCollapsed((value) => !value)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex shrink-0 items-center justify-between gap-4 border-b border-gray-200 bg-white px-6 py-3 dark:border-gray-700 dark:bg-gray-800">
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold text-gray-900 dark:text-white">
              {VIEW_TITLES[view]}
            </h1>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Plan → Focus → Execute → Review
            </p>
          </div>

          <div className="flex items-center gap-2">
            {focus.status === 'active' && focus.taskTitle ? (
              <span className="hidden max-w-48 truncate rounded-full bg-purple-50 px-3 py-1 text-xs font-medium text-purple-700 md:inline dark:bg-purple-900/30 dark:text-purple-300">
                Focusing: {focus.taskTitle}
              </span>
            ) : null}

            <button
              type="button"
              onClick={() => openCreate(statusForView(view))}
              className="flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              New Task
            </button>

            <button
              type="button"
              onClick={() => void toggleTheme()}
              className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-white"
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            >
              {isDark ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <div className="ml-1 flex items-center gap-1 border-l border-gray-200 pl-2 dark:border-gray-700">
              <button
                type="button"
                onClick={() => handleWindowAction('minimize')}
                className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-white"
                aria-label="Minimize window"
                title="Minimize"
              >
                <Minus className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => handleWindowAction('maximize')}
                className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-white"
                aria-label="Maximize or restore window"
                title="Maximize"
              >
                <Square className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleWindowAction('close')}
                className="rounded-md p-1.5 text-gray-500 hover:bg-red-100 hover:text-red-700 dark:text-gray-400 dark:hover:bg-red-900/40 dark:hover:text-red-300"
                aria-label="Close window to tray"
                title="Close to tray"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-6">
          {error ? (
            <div
              className="mb-6 flex items-start justify-between gap-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-800 dark:bg-red-900/30 dark:text-red-200"
              role="alert"
            >
              <span className="min-w-0 break-words">{error}</span>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => void refresh()}
                  className="rounded border border-red-300 px-2 py-1 text-xs font-medium hover:bg-red-100 dark:border-red-700 dark:hover:bg-red-900/50"
                >
                  Retry
                </button>
                <button
                  type="button"
                  onClick={clearError}
                  className="rounded p-1 hover:bg-red-100 dark:hover:bg-red-900/50"
                  aria-label="Dismiss error"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : null}

          {renderView()}
        </main>
      </div>

      <FloatingTimer />

      <TaskCreationForm
        isOpen={createOpen}
        defaultStatus={createStatus}
        projects={projects}
        onClose={() => setCreateOpen(false)}
        onCreate={handleCreate}
        onCreateProject={handleCreateProject}
      />

      <TaskEditModal
        task={editingTask}
        projects={projects}
        onClose={() => setEditingTask(null)}
        onSave={handleSaveEdit}
        onDelete={handleDelete}
      />
    </div>
  );
}
