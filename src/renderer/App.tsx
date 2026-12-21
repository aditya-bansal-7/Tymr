import { useCallback, useEffect, useMemo, useState } from 'react';
import { MotionConfig, motion } from 'motion/react';
import { toast } from 'sonner';
import { AlertCircle, X } from 'lucide-react';
import { STATUS_LABELS, type TaskStatus } from '../shared/constants';
import type {
  CreateTaskInput,
  FocusContextRef,
  FocusContextType,
  NavigateToTaskEvent,
  UpdateTaskInput,
} from '../shared/ipc';
import type { Task } from '../shared/schemas/task-schema';
import { getApi, toErrorMessage } from './api';
import { formatDurationMs } from './lib/format';
import { focusTargetForTask } from './lib/focus';
import { VIEW_TITLES, viewKey, type AppView } from './lib/views';
import { useTaskStore } from './stores/task-store';
import { useTimerStore } from './stores/timer-store';
import { useThemeStore } from './stores/theme-store';
import { Sidebar } from './features/dashboard/Sidebar';
import { TopBar } from './features/dashboard/TopBar';
import { CommandPalette } from './features/dashboard/CommandPalette';
import { ActiveFocusBanner } from './features/dashboard/ActiveFocusBanner';
import { TaskCreateDialog } from './features/tasks/TaskCreateDialog';
import { TaskDetailPanel } from './features/tasks/TaskDetailPanel';
import { DashboardView } from './features/views/DashboardView';
import { StatusListView } from './features/views/StatusListView';
import { ThisWeekView } from './features/views/ThisWeekView';
import { UpcomingView } from './features/views/UpcomingView';
import { TemplatesView } from './features/views/TemplatesView';
import { ProjectsView } from './features/views/ProjectsView';
import { ProjectView } from './features/views/ProjectView';
import { ReportsView } from './features/views/ReportsView';
import { SettingsView } from './features/views/SettingsView';
import {
  BreakEndedCard,
  ExpiryPromptCard,
} from './features/focus/ExpiryAndBreakPanels';
import { FocusModeView } from './features/focus/FocusModeView';
import { Button } from './components/ui/button';
import { Skeleton } from './components/ui/skeleton';
import { Toaster } from './components/ui/toaster';
import { TooltipProvider } from './components/ui/tooltip';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from './components/ui/alert-dialog';

type PendingFocus =
  | { kind: 'task'; task: Task; context: FocusContextRef | null }
  | {
      kind: 'list';
      contextType: FocusContextType;
      contextId: string;
      label: string;
    };

function AppSkeleton() {
  return (
    <div className="flex h-screen overflow-hidden bg-canvas">
      <div className="hidden w-[236px] shrink-0 flex-col gap-1.5 border-r border-border bg-surface p-3 sm:flex">
        <div className="mb-3 flex items-center gap-2 px-1">
          <Skeleton className="h-7 w-7 rounded-md" />
          <Skeleton className="h-4 w-16" />
        </div>
        {Array.from({ length: 8 }, (_, index) => (
          <Skeleton key={index} className="h-8 w-full" />
        ))}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="drag-region flex h-12 items-center justify-between border-b border-border px-5">
          <Skeleton className="h-4 w-32" />
          <div className="flex gap-2">
            <Skeleton className="h-8 w-28" />
            <Skeleton className="h-8 w-20" />
          </div>
        </div>
        <div className="mx-auto w-full max-w-6xl space-y-6 px-6 py-6">
          <div className="flex items-end justify-between border-b border-border pb-4">
            <div className="space-y-2">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-6 w-52" />
            </div>
            <div className="flex gap-6">
              {Array.from({ length: 4 }, (_, index) => (
                <Skeleton key={index} className="h-10 w-14" />
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_336px]">
            <div className="space-y-4">
              <Skeleton className="h-5 w-24" />
              <div className="overflow-hidden rounded-xl border border-border bg-surface">
                <div className="h-10 border-b border-border" />
                {Array.from({ length: 5 }, (_, index) => (
                  <div
                    key={index}
                    className="flex items-center gap-3 border-b border-border/70 px-3 py-3 last:border-b-0"
                  >
                    <Skeleton className="h-4 w-4 rounded-full" />
                    <Skeleton className="h-4 flex-1" />
                  </div>
                ))}
              </div>
            </div>
            <div className="space-y-4">
              <Skeleton className="h-64 w-full rounded-xl" />
              <Skeleton className="h-40 w-full rounded-xl" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function App() {
  const tasks = useTaskStore((state) => state.tasks);
  const projects = useTaskStore((state) => state.projects);
  const loading = useTaskStore((state) => state.loading);
  const error = useTaskStore((state) => state.error);
  const refresh = useTaskStore((state) => state.refresh);
  const addTask = useTaskStore((state) => state.addTask);
  const addProject = useTaskStore((state) => state.addProject);
  const clearError = useTaskStore((state) => state.clearError);

  const focus = useTimerStore((state) => state.focus);
  const breakState = useTimerStore((state) => state.breakState);
  const focusEvent = useTimerStore((state) => state.focusEvent);
  const breakCompletedEvent = useTimerStore((state) => state.breakCompletedEvent);
  const clearFocusEvent = useTimerStore((state) => state.clearFocusEvent);
  const clearFocusExpiredEvent = useTimerStore(
    (state) => state.clearFocusExpiredEvent,
  );
  const clearBreakCompletedEvent = useTimerStore(
    (state) => state.clearBreakCompletedEvent,
  );
  const focusExtend = useTimerStore((state) => state.focusExtend);
  const focusContinueOvertime = useTimerStore(
    (state) => state.focusContinueOvertime,
  );
  const breakStart = useTimerStore((state) => state.breakStart);
  const initTimers = useTimerStore((state) => state.init);

  const isDark = useThemeStore((state) => state.isDark);
  const themeMode = useThemeStore((state) => state.mode);
  const initTheme = useThemeStore((state) => state.init);
  const toggleTheme = useThemeStore((state) => state.toggle);

  const [view, setView] = useState<AppView>({ kind: 'dashboard' });
  const [collapsed, setCollapsed] = useState(false);
  const [focusModeOpen, setFocusModeOpen] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [editSignal, setEditSignal] = useState(0);
  const [commandOpen, setCommandOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [createDefaults, setCreateDefaults] = useState<{
    status: TaskStatus;
    projectId: string | null;
  }>({ status: 'inbox', projectId: null });
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);
  const [pendingFocus, setPendingFocus] = useState<PendingFocus | null>(null);
  const [dismissedExpiryAt, setDismissedExpiryAt] = useState<number | null>(null);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => initTimers(), [initTimers]);
  useEffect(() => initTheme(), [initTheme]);

  // Cross-window invalidation: the focus window and main process broadcast data
  // changes so both windows always render the same persisted state.
  useEffect(() => {
    return getApi().data.onChanged((event) => {
      if (event.entity === 'tasks' || event.entity === 'projects') {
        void useTaskStore.getState().refresh(true);
      }
    });
  }, []);

  // Navigation requested from the focus window ("Dashboard", "Edit task",
  // "Mark complete", "Stop"). Navigates to the task's list and opens its panel.
  const applyNavigation = useCallback((event: NavigateToTaskEvent) => {
    if (!event.taskId) {
      setView({ kind: 'dashboard' });
      setSelectedTaskId(null);
      setEditSignal(0);
      return;
    }
    const taskId = event.taskId;
    const edit = Boolean(event.edit);
    void getApi()
      .tasks.get(taskId)
      .then((task) => {
        // Batch the view switch, selection and focus signal so the detail panel
        // mounts once with the right list behind it and focuses its title.
        if (task) setView({ kind: 'status', status: task.status });
        setSelectedTaskId(taskId);
        setEditSignal(edit ? Date.now() : 0);
      })
      .catch(() => {
        setSelectedTaskId(taskId);
        setEditSignal(edit ? Date.now() : 0);
      });
  }, []);

  useEffect(() => {
    const api = getApi();
    const unsubscribe = api.window.onNavigateToTask(applyNavigation);
    void api.window
      .consumeNavigation()
      .then((event) => {
        if (event.taskId || event.edit) applyNavigation(event);
      })
      .catch(() => {
        // No pending navigation to consume.
      });
    return unsubscribe;
  }, [applyNavigation]);

  // Toast when a focus session finishes while the dashboard is open.
  useEffect(() => {
    if (!focusEvent) return;
    if (focusEvent.status === 'completed') {
      toast.success('Focus session complete', {
        description: `${focusEvent.taskTitle ?? 'Task'} · ${formatDurationMs(focusEvent.elapsedTime)} focused`,
      });
    }
    clearFocusEvent();
  }, [focusEvent, clearFocusEvent]);

  const handleCreate = useCallback(
    async (input: CreateTaskInput): Promise<boolean> => {
      const created = await addTask(input);
      if (!created) {
        toast.error('Could not create task', {
          description: useTaskStore.getState().error ?? undefined,
        });
        return false;
      }
      return true;
    },
    [addTask],
  );

  const openCreateDialog = useCallback(
    (overrides?: { status?: TaskStatus; projectId?: string | null }) => {
      let status: TaskStatus = 'inbox';
      let projectId: string | null = null;
      if (overrides) {
        status = overrides.status ?? 'inbox';
        projectId = overrides.projectId ?? null;
      } else if (view.kind === 'status') {
        status = view.status === 'done' ? 'inbox' : view.status;
      } else if (view.kind === 'project') {
        status = 'today';
        projectId = view.projectId;
      }
      setCreateDefaults({ status, projectId });
      setCreateOpen(true);
    },
    [view],
  );

  const handleDialogCreate = useCallback(
    async (input: CreateTaskInput): Promise<boolean> => {
      const ok = await handleCreate(input);
      if (ok) toast.success('Task created', { description: input.title });
      return ok;
    },
    [handleCreate],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === 'k') {
        event.preventDefault();
        setCommandOpen(true);
      } else if (key === 'n') {
        event.preventDefault();
        openCreateDialog();
      } else if (key === 'b') {
        event.preventDefault();
        setCollapsed((value) => !value);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openCreateDialog]);

  const openFocusWindow = useCallback(async () => {
    try {
      await getApi().focusWindow.show({ expanded: false });
    } catch (err) {
      toast.error('Could not open focus window', {
        description: toErrorMessage(err),
      });
    }
  }, []);

  const startTaskFocus = useCallback(
    async (task: Task, context: FocusContextRef | null) => {
      const ok = await useTimerStore
        .getState()
        .focusStart(task.id, focusTargetForTask(task), context);
      if (ok) {
        toast.success('Focus session started', { description: task.title });
      } else {
        toast.error('Could not start focus', {
          description: useTimerStore.getState().error ?? undefined,
        });
      }
    },
    [],
  );

  const startListFocus = useCallback(
    async (contextType: FocusContextType, contextId: string, label: string) => {
      const ok = await useTimerStore
        .getState()
        .focusStartList(contextType, contextId);
      if (ok) {
        const state = useTimerStore.getState().focus;
        toast.success(`Focusing ${label}`, {
          description: state.taskTitle ?? undefined,
        });
      } else {
        toast.error('Could not start focus list', {
          description: useTimerStore.getState().error ?? undefined,
        });
      }
    },
    [],
  );

  const requestTaskFocus = useCallback(
    (task: Task, context: FocusContextRef | null) => {
      const current = useTimerStore.getState().focus;
      const live = current.status === 'active' || current.status === 'paused';
      if (live && current.taskId === task.id) {
        // Never restart the same task's session — just surface the window.
        void openFocusWindow();
        return;
      }
      if (live) {
        setPendingFocus({ kind: 'task', task, context });
        return;
      }
      void startTaskFocus(task, context);
    },
    [openFocusWindow, startTaskFocus],
  );

  const requestListFocus = useCallback(
    (contextType: FocusContextType, contextId: string, label: string) => {
      const current = useTimerStore.getState().focus;
      const live = current.status === 'active' || current.status === 'paused';
      if (
        live &&
        current.context?.type === contextType &&
        current.context.id === contextId
      ) {
        void openFocusWindow();
        return;
      }
      if (live) {
        setPendingFocus({ kind: 'list', contextType, contextId, label });
        return;
      }
      void startListFocus(contextType, contextId, label);
    },
    [openFocusWindow, startListFocus],
  );

  const confirmPendingFocus = useCallback(async () => {
    const pending = pendingFocus;
    setPendingFocus(null);
    if (!pending) return;
    // Interrupt the current session first so its elapsed duration is saved
    // and the task is marked paused before starting the next task.
    await useTimerStore.getState().focusInterrupt();
    if (pending.kind === 'task') {
      await startTaskFocus(pending.task, pending.context);
    } else {
      await startListFocus(pending.contextType, pending.contextId, pending.label);
    }
  }, [pendingFocus, startListFocus, startTaskFocus]);

  const handlePauseResume = useCallback(async () => {
    const store = useTimerStore.getState();
    const ok =
      store.focus.status === 'active'
        ? await store.focusPause()
        : await store.focusResume();
    if (!ok) {
      toast.error('Could not update focus session', {
        description: useTimerStore.getState().error ?? undefined,
      });
    }
  }, []);

  const handleToggle = useCallback(async (id: string, completed: boolean) => {
    const title = useTaskStore
      .getState()
      .tasks.find((task) => task.id === id)?.title;
    await useTaskStore.getState().toggleTask(id, completed);
    const stateError = useTaskStore.getState().error;
    if (stateError) {
      toast.error('Could not update task', { description: stateError });
      return;
    }
    if (completed) toast.success('Task completed', { description: title });
  }, []);

  const handleUpdate = useCallback(
    async (id: string, updates: UpdateTaskInput): Promise<boolean> => {
      const ok = await useTaskStore.getState().updateTask(id, updates);
      if (!ok) {
        toast.error('Could not update task', {
          description: useTaskStore.getState().error ?? undefined,
        });
      }
      return ok;
    },
    [],
  );

  const handleMove = useCallback(async (task: Task, status: TaskStatus) => {
    const ok = await useTaskStore.getState().updateTask(task.id, { status });
    if (!ok) {
      toast.error('Could not move task', {
        description: useTaskStore.getState().error ?? undefined,
      });
      return;
    }
    toast(`Moved to ${STATUS_LABELS[status]}`, { description: task.title });
  }, []);

  const handleDeleteRequest = useCallback((task: Task) => {
    setDeleteTarget(task);
  }, []);

  const confirmDelete = useCallback(async () => {
    const target = deleteTarget;
    setDeleteTarget(null);
    if (!target) return;
    await useTaskStore.getState().deleteTask(target.id);
    const stateError = useTaskStore.getState().error;
    if (stateError) {
      toast.error('Could not delete task', { description: stateError });
      return;
    }
    setSelectedTaskId((current) => (current === target.id ? null : current));
    toast.success('Task deleted', { description: target.title });
  }, [deleteTarget]);

  const handleCompleteInFocusMode = useCallback(async (taskId: string) => {
    const title = useTaskStore
      .getState()
      .tasks.find((task) => task.id === taskId)?.title;
    await useTaskStore.getState().toggleTask(taskId, true);
    const store = useTimerStore.getState();
    if (store.focus.nextTask) {
      await store.focusNext();
    } else {
      await store.focusComplete();
    }
    toast.success('Task completed', { description: title });
  }, []);

  const handleSkipInFocusMode = useCallback(async () => {
    await useTimerStore.getState().focusNext();
  }, []);

  const handleStopInFocusMode = useCallback(async () => {
    await useTimerStore.getState().focusComplete();
    setFocusModeOpen(false);
  }, []);

  const handleReorder = useCallback(
    async (status: TaskStatus, orderedIds: string[]) => {
      await useTaskStore.getState().reorderTasks(status, orderedIds);
    },
    [],
  );

  const handleNavigate = useCallback((next: AppView) => {
    setView(next);
    setSelectedTaskId(null);
  }, []);

  const handleOpenTask = useCallback((task: Task) => {
    setEditSignal(0);
    setSelectedTaskId(task.id);
  }, []);

  const handleOpenTaskGlobally = useCallback((task: Task) => {
    setEditSignal(0);
    setView({ kind: 'status', status: task.status });
    setSelectedTaskId(task.id);
  }, []);

  const selectedTask = useMemo(
    () =>
      selectedTaskId
        ? tasks.find((task) => task.id === selectedTaskId) ?? null
        : null,
    [selectedTaskId, tasks],
  );

  const detailContext = useMemo<FocusContextRef | null>(() => {
    if (view.kind === 'status' && view.status !== 'done') {
      return { type: 'status', id: view.status };
    }
    if (view.kind === 'project') {
      return { type: 'project', id: view.projectId };
    }
    return null;
  }, [view]);

  const title =
    view.kind === 'status'
      ? view.status === 'done'
        ? 'Completed tasks'
        : STATUS_LABELS[view.status]
      : view.kind === 'project'
        ? projects.find((project) => project.id === view.projectId)?.name ??
          'Project'
        : VIEW_TITLES[view.kind];

  const liveFocus =
    focus.status === 'active' ||
    focus.status === 'paused' ||
    focus.status === 'expired' ||
    breakState.status !== 'idle';

  if (loading && tasks.length === 0 && !error) {
    return <AppSkeleton />;
  }

  const renderView = () => {
    if (view.kind === 'dashboard') {
      return (
        <DashboardView
          tasks={tasks}
          projects={projects}
          focus={focus}
          onOpenTask={handleOpenTask}
          onToggle={handleToggle}
          onFocusTask={requestTaskFocus}
          onFocusList={requestListFocus}
          onOpenFocusWindow={() => void openFocusWindow()}
          onOpenFocusMode={() => setFocusModeOpen(true)}
          onCreate={handleCreate}
          onMove={handleMove}
          onDelete={handleDeleteRequest}
          onReorder={handleReorder}
          onNavigate={handleNavigate}
          onNewTask={() => openCreateDialog()}
        />
      );
    }
    if (view.kind === 'status' && view.status === 'this_week') {
      return (
        <ThisWeekView
          tasks={tasks}
          projects={projects}
          activeFocusTaskId={liveFocus ? focus.taskId : null}
          onOpenTask={handleOpenTask}
          onToggle={handleToggle}
          onFocusTask={requestTaskFocus}
          onCreate={handleCreate}
          onUpdate={handleUpdate}
        />
      );
    }
    if (view.kind === 'status') {
      return (
        <StatusListView
          key={view.status}
          status={view.status}
          tasks={tasks}
          projects={projects}
          focus={focus}
          onOpenTask={handleOpenTask}
          onToggle={handleToggle}
          onFocusTask={requestTaskFocus}
          onFocusList={requestListFocus}
          onOpenFocusWindow={() => void openFocusWindow()}
          onCreate={handleCreate}
          onMove={handleMove}
          onDelete={handleDeleteRequest}
          onReorder={handleReorder}
          onNewTask={() => openCreateDialog()}
        />
      );
    }
    if (view.kind === 'upcoming') {
      return (
        <UpcomingView
          tasks={tasks}
          projects={projects}
          focus={focus}
          onOpenTask={handleOpenTask}
          onToggle={handleToggle}
          onFocusTask={requestTaskFocus}
          onCreate={handleCreate}
          onMove={handleMove}
          onDelete={handleDeleteRequest}
        />
      );
    }
    if (view.kind === 'templates') {
      return <TemplatesView />;
    }
    if (view.kind === 'projects') {
      return (
        <ProjectsView
          projects={projects}
          tasks={tasks}
          error={null}
          onAddProject={addProject}
          onOpenProject={(projectId) =>
            handleNavigate({ kind: 'project', projectId })
          }
        />
      );
    }
    if (view.kind === 'project') {
      return (
        <ProjectView
          key={view.projectId}
          projectId={view.projectId}
          projects={projects}
          tasks={tasks}
          focus={focus}
          onBack={() => handleNavigate({ kind: 'projects' })}
          onOpenTask={handleOpenTask}
          onToggle={handleToggle}
          onFocusTask={requestTaskFocus}
          onFocusList={requestListFocus}
          onOpenFocusWindow={() => void openFocusWindow()}
          onCreate={handleCreate}
          onMove={handleMove}
          onDelete={handleDeleteRequest}
        />
      );
    }
    if (view.kind === 'reports') {
      return <ReportsView tasks={tasks} projects={projects} />;
    }
    return (
      <SettingsView
        themeMode={themeMode}
        isDark={isDark}
        onToggleTheme={() => void toggleTheme()}
      />
    );
  };

  return (
    <MotionConfig reducedMotion="user">
      <TooltipProvider>
      <div className="flex h-screen overflow-hidden bg-canvas text-fg">
        <Sidebar
          activeView={view}
          onNavigate={handleNavigate}
          collapsed={collapsed}
          onToggleCollapsed={() => setCollapsed((value) => !value)}
          projects={projects}
          tasks={tasks}
          focus={focus}
          onOpenFocusMode={() => setFocusModeOpen(true)}
          onOpenFocusWindow={() => void openFocusWindow()}
          onFocusPauseResume={() => void handlePauseResume()}
        />

        <div className="tymr-workspace-bg flex min-w-0 flex-1 flex-col">
          <TopBar
            title={title}
            isDark={isDark}
            liveFocus={liveFocus}
            onToggleTheme={() => void toggleTheme()}
            onOpenSearch={() => setCommandOpen(true)}
            onNewTask={() => openCreateDialog()}
            onOpenFocusMode={() => setFocusModeOpen(true)}
          />

          <div className="flex min-h-0 flex-1">
            <main className="min-w-0 flex-1 overflow-y-auto">
              <div className="mx-auto w-full max-w-6xl px-4 py-5 sm:px-6">
                {liveFocus ? (
                  <div className="mb-5">
                    <ActiveFocusBanner
                      focus={focus}
                      breakState={breakState}
                      onOpenFocusMode={() => setFocusModeOpen(true)}
                      onOpenFocusWindow={() => void openFocusWindow()}
                      onPauseResume={() => void handlePauseResume()}
                    />
                  </div>
                ) : null}

                {focus.status === 'expired' &&
                dismissedExpiryAt !== focus.expiredAt &&
                !focusModeOpen ? (
                  <div className="mb-5">
                    <ExpiryPromptCard
                      taskTitle={focus.taskTitle}
                      elapsedTime={focus.elapsedTime}
                      onCompleteTask={() => {
                        if (focus.taskId) {
                          void handleCompleteInFocusMode(focus.taskId);
                        }
                        clearFocusExpiredEvent();
                      }}
                      onExtendTime={(mins) => {
                        void focusExtend(mins).then((ok) => {
                          if (!ok) {
                            toast.error('Could not extend time', {
                              description:
                                useTimerStore.getState().error ?? undefined,
                            });
                          }
                        });
                      }}
                      onStartBreak={(mins, label) => {
                        void breakStart(
                          mins * 60_000,
                          label,
                          focus.taskId,
                        ).then((ok) => {
                          if (!ok) {
                            toast.error('Could not start break', {
                              description:
                                useTimerStore.getState().error ?? undefined,
                            });
                          }
                        });
                      }}
                      onContinueWithoutEstimate={() => {
                        void focusContinueOvertime().then((ok) => {
                          if (!ok) {
                            toast.error('Could not continue without estimate', {
                              description:
                                useTimerStore.getState().error ?? undefined,
                            });
                          }
                        });
                      }}
                      onDismiss={() => {
                        setDismissedExpiryAt(focus.expiredAt);
                        clearFocusExpiredEvent();
                      }}
                    />
                  </div>
                ) : null}

                {breakCompletedEvent && breakState.status === 'idle' && !focusModeOpen ? (
                  <div className="mb-5">
                    <BreakEndedCard
                      event={breakCompletedEvent}
                      onResumePreviousTask={() => {
                        const prevId = breakCompletedEvent.previousTaskId;
                        const prevTask = prevId
                          ? tasks.find((t) => t.id === prevId)
                          : null;
                        if (prevTask) {
                          void startTaskFocus(prevTask, null);
                        }
                        clearBreakCompletedEvent();
                      }}
                      onDismiss={clearBreakCompletedEvent}
                    />
                  </div>
                ) : null}

                {error ? (
                  <div
                    className="mb-5 flex items-start justify-between gap-3 rounded-lg border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-[12.5px] text-danger"
                    role="alert"
                  >
                    <span className="flex min-w-0 items-start gap-2">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span className="min-w-0 break-words">{error}</span>
                    </span>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        variant="ghost"
                        size="xs"
                        className="h-7 text-danger hover:bg-danger/10"
                        onClick={() => void refresh()}
                      >
                        Retry
                      </Button>
                      <button
                        type="button"
                        onClick={clearError}
                        className="rounded-sm p-1 transition-colors hover:bg-danger/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                        aria-label="Dismiss error"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ) : null}

                <motion.div
                  key={viewKey(view)}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.16, ease: 'easeOut' }}
                >
                  {renderView()}
                </motion.div>
              </div>
            </main>

            {selectedTask ? (
              <TaskDetailPanel
                key={selectedTask.id}
                task={selectedTask}
                projects={projects}
                context={detailContext}
                focus={focus}
                focusTitleSignal={editSignal}
                onClose={() => setSelectedTaskId(null)}
                onUpdate={handleUpdate}
                onToggle={handleToggle}
                onFocus={requestTaskFocus}
                onDelete={handleDeleteRequest}
              />
            ) : null}
          </div>
        </div>

        <CommandPalette
          open={commandOpen}
          onOpenChange={setCommandOpen}
          tasks={tasks}
          projects={projects}
          isDark={isDark}
          focusActive={liveFocus}
          onNavigate={handleNavigate}
          onOpenTask={handleOpenTaskGlobally}
          onNewTask={() => openCreateDialog()}
          onToggleTheme={() => void toggleTheme()}
          onOpenFocusWindow={() => void openFocusWindow()}
        />

        <TaskCreateDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          defaultStatus={createDefaults.status}
          defaultProjectId={createDefaults.projectId}
          projects={projects}
          onCreate={handleDialogCreate}
        />

        <AlertDialog
          open={Boolean(deleteTarget)}
          onOpenChange={(open) => {
            if (!open) setDeleteTarget(null);
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete task?</AlertDialogTitle>
              <AlertDialogDescription>
                “{deleteTarget?.title}” and its subtasks, notes and focus
                history will be permanently removed. This cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={() => void confirmDelete()}>
                Delete task
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <AlertDialog
          open={Boolean(pendingFocus)}
          onOpenChange={(open) => {
            if (!open) setPendingFocus(null);
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Switch focus session?</AlertDialogTitle>
              <AlertDialogDescription>
                Only one focus session can run at a time. Starting this will end
                your current session
                {focus.taskTitle ? ` for “${focus.taskTitle}”` : ''}. Stop the
                current session first if you want its time recorded.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep current session</AlertDialogCancel>
              <AlertDialogAction
                className="bg-accent text-accent-fg hover:bg-accent-hover dark:text-accent-fg"
                onClick={() => void confirmPendingFocus()}
              >
                Start new session
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <Toaster />

        {focusModeOpen ? (
          <FocusModeView
            tasks={tasks}
            projects={projects}
            focus={focus}
            onExit={() => setFocusModeOpen(false)}
            onCollapseToFloat={() => {
              setFocusModeOpen(false);
              void openFocusWindow();
            }}
            onStartTask={requestTaskFocus}
            onStartTodayList={() =>
              requestListFocus('status', 'today', 'Today')
            }
            onPauseResume={() => void handlePauseResume()}
            onCompleteTask={(taskId) => void handleCompleteInFocusMode(taskId)}
            onSkipNext={() => void handleSkipInFocusMode()}
            onStopSession={() => void handleStopInFocusMode()}
          />
        ) : null}
      </div>
    </TooltipProvider>
    </MotionConfig>
  );
}
