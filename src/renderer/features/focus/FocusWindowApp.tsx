import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  FocusWindowState,
} from '../../../shared/ipc';
import type { Project, Task } from '../../../shared/schemas/task-schema';
import { getApi, toErrorMessage } from '../../api';
import { useTask } from '../../hooks/useTask';
import { useTaskExtras } from '../../hooks/useTaskExtras';
import { focusTargetForTask } from '../../lib/focus';
import { useThemeStore } from '../../stores/theme-store';
import { useTimerStore } from '../../stores/timer-store';
import { FocusCompact } from './FocusCompact';
import { FocusExpanded } from './FocusExpanded';
import type { CompletedInfo } from './types';

/**
 * Root component of the real Electron focus window (loaded with `#focus`).
 *
 * Every timer value comes from the main-process focus engine via
 * `focus:state` broadcasts — this component never runs its own countdown.
 */
export function FocusWindowApp() {
  const initTheme = useThemeStore((state) => state.init);
  const initTimers = useTimerStore((state) => state.init);
  const focus = useTimerStore((state) => state.focus);
  const focusEvent = useTimerStore((state) => state.focusEvent);
  const clearFocusEvent = useTimerStore((state) => state.clearFocusEvent);
  const focusPause = useTimerStore((state) => state.focusPause);
  const focusResume = useTimerStore((state) => state.focusResume);
  const focusComplete = useTimerStore((state) => state.focusComplete);
  const focusNext = useTimerStore((state) => state.focusNext);
  const focusStart = useTimerStore((state) => state.focusStart);

  useEffect(() => initTheme(), [initTheme]);
  useEffect(() => initTimers(), [initTimers]);

  const [winState, setWinState] = useState<FocusWindowState | null>(null);
  const [completed, setCompleted] = useState<CompletedInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [openTasks, setOpenTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);

  const suppressCompletion = useRef(false);
  const focusRef = useRef(focus);
  focusRef.current = focus;

  useEffect(() => {
    const api = getApi();
    void api.focusWindow
      .getState()
      .then(setWinState)
      .catch(() => {
        setWinState({ open: true, visible: true, expanded: false, alwaysOnTop: true });
      });
    return api.focusWindow.onState(setWinState);
  }, []);

  const reloadLists = useCallback(async () => {
    try {
      const api = getApi();
      const [allTasks, allProjects] = await Promise.all([
        api.tasks.list(),
        api.projects.list(),
      ]);
      setOpenTasks(allTasks.filter((task) => task.status !== 'done'));
      setProjects(allProjects);
    } catch {
      // Non-critical: the switch-task menu simply stays as it was.
    }
  }, []);

  useEffect(() => {
    void reloadLists();
    return getApi().data.onChanged((event) => {
      if (event.entity === 'tasks' || event.entity === 'projects') {
        void reloadLists();
      }
    });
  }, [reloadLists]);

  const detailTaskId = completed?.taskId ?? focus.taskId ?? null;
  const { task } = useTask(detailTaskId);
  const extras = useTaskExtras(detailTaskId);

  // A completed event arrives just before the idle focus state when the timer
  // reaches its target. Wait briefly so `focus:next` (which immediately emits
  // a new active state) does not flash the completion card.
  useEffect(() => {
    if (!focusEvent) return;
    if (focusEvent.status !== 'completed') {
      clearFocusEvent();
      return;
    }
    if (suppressCompletion.current) {
      clearFocusEvent();
      return;
    }
    const previous = focusRef.current;
    const context = previous.context;
    const nextTask = previous.nextTask;
    const timer = window.setTimeout(() => {
      const current = focusRef.current;
      if (current.status === 'active' || current.status === 'paused') {
        clearFocusEvent();
        return;
      }
      setCompleted({
        taskId: focusEvent.taskId,
        taskTitle: focusEvent.taskTitle,
        elapsedTime: focusEvent.elapsedTime,
        targetDuration: focusEvent.targetDuration,
        context,
        nextTask,
      });
      clearFocusEvent();
    }, 250);
    return () => window.clearTimeout(timer);
  }, [focusEvent, clearFocusEvent]);

  // Starting/resuming any session clears a stale completion card.
  useEffect(() => {
    if (focus.status === 'active' || focus.status === 'paused') {
      setCompleted(null);
      setActionError(null);
    }
  }, [focus.status, focus.sessionId]);

  const handlePauseResume = async (): Promise<void> => {
    if (busy) return;
    setBusy(true);
    setActionError(null);
    const ok =
      focus.status === 'active' ? await focusPause() : await focusResume();
    if (!ok) {
      setActionError(useTimerStore.getState().error ?? 'Could not update the session');
    }
    setBusy(false);
  };

  const handleStop = async (): Promise<void> => {
    if (busy) return;
    setBusy(true);
    setActionError(null);
    suppressCompletion.current = true;
    const ok = await focusComplete();
    if (!ok) {
      suppressCompletion.current = false;
      setActionError(useTimerStore.getState().error ?? 'Could not stop the session');
      setBusy(false);
      return;
    }
    try {
      const api = getApi();
      setCompleted(null);
      await api.focusWindow.hide();
      await api.window.showMain({ taskId: null });
    } catch (err) {
      setActionError(toErrorMessage(err));
    }
    setBusy(false);
    window.setTimeout(() => {
      suppressCompletion.current = false;
    }, 400);
  };

  const handleNext = async (): Promise<void> => {
    if (busy) return;
    setBusy(true);
    setActionError(null);
    const ok = await focusNext();
    if (!ok) {
      setActionError(useTimerStore.getState().error ?? 'Could not move to the next task');
    }
    setBusy(false);
  };

  const handleStartNext = async (): Promise<void> => {
    if (busy || !completed?.nextTask) return;
    setBusy(true);
    setActionError(null);
    try {
      const api = getApi();
      const next = await api.tasks.get(completed.nextTask.id);
      const contextRef = completed.context
        ? { type: completed.context.type, id: completed.context.id }
        : null;
      const ok = await focusStart(
        completed.nextTask.id,
        focusTargetForTask(next),
        contextRef,
      );
      if (!ok) {
        setActionError(useTimerStore.getState().error ?? 'Could not start the next task');
      }
    } catch (err) {
      setActionError(toErrorMessage(err));
    }
    setBusy(false);
  };

  const handleSwitchTask = async (nextTask: Task): Promise<void> => {
    if (busy) return;
    setBusy(true);
    setActionError(null);
    const context = focus.context ?? completed?.context ?? null;
    const contextRef = context ? { type: context.type, id: context.id } : null;
    const ok = await focusStart(
      nextTask.id,
      focusTargetForTask(nextTask),
      contextRef,
    );
    if (!ok) {
      setActionError(useTimerStore.getState().error ?? 'Could not switch task');
    } else {
      setCompleted(null);
    }
    setBusy(false);
  };

  const handleMarkComplete = async (): Promise<void> => {
    const taskId = completed?.taskId ?? focus.taskId;
    if (!taskId || busy) return;
    setBusy(true);
    setActionError(null);
    suppressCompletion.current = true;
    try {
      const api = getApi();
      await api.tasks.toggle(taskId, true);
      await focusComplete();
      setCompleted(null);
      await api.focusWindow.hide();
      await api.window.showMain({ taskId });
    } catch (err) {
      suppressCompletion.current = false;
      setActionError(toErrorMessage(err));
    }
    setBusy(false);
    window.setTimeout(() => {
      suppressCompletion.current = false;
    }, 400);
  };

  const handleExpand = async (): Promise<void> => {
    if (!winState) return;
    try {
      const next = await getApi().focusWindow.setExpanded(!winState.expanded);
      setWinState(next);
    } catch (err) {
      setActionError(toErrorMessage(err));
    }
  };

  const handleCollapse = async (): Promise<void> => {
    try {
      const next = await getApi().focusWindow.setExpanded(false);
      setWinState(next);
    } catch (err) {
      setActionError(toErrorMessage(err));
    }
  };

  const handleClose = async (): Promise<void> => {
    try {
      await getApi().focusWindow.hide();
    } catch {
      // The window is already gone; nothing else to do.
    }
  };

  const handleTogglePin = async (): Promise<void> => {
    if (!winState) return;
    try {
      const next = await getApi().focusWindow.setAlwaysOnTop(!winState.alwaysOnTop);
      setWinState(next);
    } catch (err) {
      setActionError(toErrorMessage(err));
    }
  };

  const handleOpenDashboard = async (): Promise<void> => {
    const taskId = focus.taskId ?? completed?.taskId ?? null;
    try {
      const api = getApi();
      if (winState?.expanded) {
        const next = await api.focusWindow.setExpanded(false);
        setWinState(next);
      }
      await api.window.showMain({ taskId });
    } catch (err) {
      setActionError(toErrorMessage(err));
    }
  };

  const handleEditTask = async (): Promise<void> => {
    const taskId = focus.taskId ?? completed?.taskId;
    if (!taskId) return;
    try {
      const api = getApi();
      if (winState?.expanded) {
        const next = await api.focusWindow.setExpanded(false);
        setWinState(next);
      }
      await api.window.showMain({ taskId, edit: true });
    } catch (err) {
      setActionError(toErrorMessage(err));
    }
  };

  if (!winState) {
    return <div className="h-screen w-screen bg-surface" />;
  }

  const projectName =
    projects.find((project) => project.id === task?.project_id)?.name ?? null;

  if (!winState.expanded) {
    return (
      <FocusCompact
        focus={focus}
        completed={completed}
        busy={busy}
        onPauseResume={() => void handlePauseResume()}
        onStop={() => void handleStop()}
        onExpand={() => void handleExpand()}
        onClose={() => void handleClose()}
        onMarkComplete={() => void handleMarkComplete()}
        onStartNext={() => void handleStartNext()}
        onOpenDashboard={() => void handleOpenDashboard()}
      />
    );
  }

  return (
    <FocusExpanded
      focus={focus}
      completed={completed}
      windowState={winState}
      task={task}
      projectName={projectName}
      extras={extras}
      openTasks={openTasks}
      busy={busy}
      actionError={actionError}
      onPauseResume={() => void handlePauseResume()}
      onStop={() => void handleStop()}
      onNext={() => void handleNext()}
      onCollapse={() => void handleCollapse()}
      onOpenDashboard={() => void handleOpenDashboard()}
      onEditTask={() => void handleEditTask()}
      onMarkComplete={() => void handleMarkComplete()}
      onSwitchTask={(nextTask) => void handleSwitchTask(nextTask)}
      onStartNext={() => void handleStartNext()}
      onTogglePin={() => void handleTogglePin()}
      onClose={() => void handleClose()}
    />
  );
}
