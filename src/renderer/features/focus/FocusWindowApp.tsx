import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { TaskPriority, TaskStatus } from '../../../shared/constants';
import type {
  FocusWindowState,
} from '../../../shared/ipc';
import type { Project, Task } from '../../../shared/schemas/task-schema';
import { getApi, toErrorMessage } from '../../api';
import { useTask } from '../../hooks/useTask';
import { useTaskExtras } from '../../hooks/useTaskExtras';
import { focusTargetForTask } from '../../lib/focus';
import { sortTasks } from '../../stores/task-store';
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
  const breakState = useTimerStore((state) => state.breakState);
  const focusEvent = useTimerStore((state) => state.focusEvent);
  const breakCompletedEvent = useTimerStore((state) => state.breakCompletedEvent);
  const clearFocusEvent = useTimerStore((state) => state.clearFocusEvent);
  const clearBreakCompletedEvent = useTimerStore(
    (state) => state.clearBreakCompletedEvent,
  );
  const focusPause = useTimerStore((state) => state.focusPause);
  const focusResume = useTimerStore((state) => state.focusResume);
  const focusComplete = useTimerStore((state) => state.focusComplete);
  const focusNext = useTimerStore((state) => state.focusNext);
  const focusStart = useTimerStore((state) => state.focusStart);
  const focusExtend = useTimerStore((state) => state.focusExtend);
  const focusContinueOvertime = useTimerStore(
    (state) => state.focusContinueOvertime,
  );
  const breakStart = useTimerStore((state) => state.breakStart);
  const breakPause = useTimerStore((state) => state.breakPause);
  const breakResume = useTimerStore((state) => state.breakResume);
  const breakExtend = useTimerStore((state) => state.breakExtend);
  const breakEnd = useTimerStore((state) => state.breakEnd);

  useEffect(() => initTheme(), [initTheme]);
  useEffect(() => initTimers(), [initTimers]);

  const [winState, setWinState] = useState<FocusWindowState | null>(null);
  const [completed, setCompleted] = useState<CompletedInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [openTasks, setOpenTasks] = useState<Task[]>([]);
  const [completedTasks, setCompletedTasks] = useState<Task[]>([]);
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
      setOpenTasks(sortTasks(allTasks.filter((task) => task.status !== 'done')));
      const today = new Date();
      const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
      setCompletedTasks(
        allTasks
          .filter(
            (task) =>
              task.status === 'done' &&
              task.completed_at?.slice(0, 10) === todayKey,
          )
          .sort((a, b) =>
            (b.completed_at ?? '').localeCompare(a.completed_at ?? ''),
          ),
      );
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
    try {
      const api = getApi();
      const freshTask = (await api.tasks.get(nextTask.id)) ?? nextTask;
      const context = focus.context ?? completed?.context ?? null;
      const contextRef = context ? { type: context.type, id: context.id } : null;
      const ok = await focusStart(
        freshTask.id,
        focusTargetForTask(freshTask),
        contextRef,
      );
      if (!ok) {
        setActionError(useTimerStore.getState().error ?? 'Could not switch task');
      } else {
        setCompleted(null);
      }
    } catch (err) {
      setActionError(toErrorMessage(err));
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

  const handleExtendTime = async (minutes: number): Promise<void> => {
    if (busy || minutes <= 0) return;
    setBusy(true);
    setActionError(null);
    const ok = await focusExtend(minutes);
    if (!ok) {
      setActionError(useTimerStore.getState().error ?? 'Could not extend time');
    }
    setBusy(false);
  };

  const handleContinueOvertime = async (): Promise<void> => {
    if (busy) return;
    setBusy(true);
    setActionError(null);
    const ok = await focusContinueOvertime();
    if (!ok) {
      setActionError(
        useTimerStore.getState().error ?? 'Could not continue without estimate',
      );
    }
    setBusy(false);
  };

  const handleStartBreak = async (
    minutes: number,
    label = 'Break',
  ): Promise<void> => {
    if (busy || minutes <= 0) return;
    setBusy(true);
    setActionError(null);
    suppressCompletion.current = true;
    const taskId = focus.taskId ?? completed?.taskId ?? null;
    const ok = await breakStart(minutes * 60_000, label, taskId);
    if (!ok) {
      setActionError(useTimerStore.getState().error ?? 'Could not start break');
    } else {
      setCompleted(null);
    }
    setBusy(false);
    window.setTimeout(() => {
      suppressCompletion.current = false;
    }, 400);
  };

  const handleBreakPauseResume = async (): Promise<void> => {
    if (busy) return;
    setBusy(true);
    const ok =
      breakState.status === 'active'
        ? await breakPause()
        : await breakResume();
    if (!ok) {
      setActionError(useTimerStore.getState().error ?? 'Could not update break');
    }
    setBusy(false);
  };

  const handleBreakExtend = async (minutes: number): Promise<void> => {
    if (busy) return;
    setBusy(true);
    const ok = await breakExtend(minutes);
    if (!ok) {
      setActionError(useTimerStore.getState().error ?? 'Could not extend break');
    }
    setBusy(false);
  };

  const handleBreakEnd = async (): Promise<void> => {
    if (busy) return;
    setBusy(true);
    const ok = await breakEnd();
    if (!ok) {
      setActionError(useTimerStore.getState().error ?? 'Could not end break');
    }
    setBusy(false);
  };

  const handleResumePreviousFromBreak = async (): Promise<void> => {
    const prevId =
      breakState.previousTaskId ?? breakCompletedEvent?.previousTaskId ?? null;
    if (!prevId || busy) return;
    setBusy(true);
    setActionError(null);
    try {
      const api = getApi();
      const prevTask = await api.tasks.get(prevId);
      if (!prevTask) {
        setActionError('Previous task no longer exists');
      } else {
        const ok = await focusStart(
          prevTask.id,
          focusTargetForTask(prevTask),
          null,
        );
        if (!ok) {
          setActionError(
            useTimerStore.getState().error ?? 'Could not resume task',
          );
        } else {
          clearBreakCompletedEvent();
        }
      }
    } catch (err) {
      setActionError(toErrorMessage(err));
    }
    setBusy(false);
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

  const activeContext = focus.context ?? completed?.context ?? null;
  const activeTaskId = focus.taskId ?? completed?.taskId ?? null;

  const queueTasks = useMemo(() => {
    const rotateAfterCurrent = (list: Task[]): Task[] => {
      if (!activeTaskId) return list;
      const idx = list.findIndex((t) => t.id === activeTaskId);
      if (idx === -1) return list;
      return [...list.slice(idx + 1), ...list.slice(0, idx)];
    };

    if (activeContext?.type === 'status') {
      const inStatus = openTasks.filter((t) => t.status === activeContext.id);
      return rotateAfterCurrent(inStatus);
    }
    if (activeContext?.type === 'project') {
      const inProject = openTasks.filter((t) => t.project_id === activeContext.id);
      return rotateAfterCurrent(inProject);
    }
    const today = openTasks.filter((t) => t.status === 'today' && t.id !== activeTaskId);
    const rest = openTasks.filter((t) => t.status !== 'today' && t.id !== activeTaskId);
    return [...today, ...rest];
  }, [openTasks, activeContext, activeTaskId]);

  const handleAddQueueTask = async (
    title: string,
    estimatedMinutes?: number | null,
  ): Promise<boolean> => {
    setActionError(null);
    try {
      const status: TaskStatus =
        activeContext?.type === 'status' && activeContext.id !== 'done'
          ? (activeContext.id as TaskStatus)
          : 'today';
      const projectId =
        activeContext?.type === 'project' ? activeContext.id : null;
      await getApi().tasks.create({
        title,
        status,
        projectId,
        estimatedDuration: estimatedMinutes ?? null,
      });
      await reloadLists();
      return true;
    } catch (err) {
      setActionError(toErrorMessage(err));
      return false;
    }
  };

  const handleToggleQueueTask = async (
    taskId: string,
    isDone: boolean,
  ): Promise<void> => {
    if (busy) return;
    setActionError(null);
    try {
      await getApi().tasks.toggle(taskId, isDone);
      await reloadLists();
    } catch (err) {
      setActionError(toErrorMessage(err));
    }
  };

  const handleRenameQueueTask = async (
    taskId: string,
    title: string,
  ): Promise<void> => {
    if (busy) return;
    setActionError(null);
    try {
      await getApi().tasks.update(taskId, { title });
      await reloadLists();
    } catch (err) {
      setActionError(toErrorMessage(err));
    }
  };

  const handleChangeQueuePriority = async (
    taskId: string,
    priority: TaskPriority,
  ): Promise<void> => {
    if (busy) return;
    setActionError(null);
    try {
      await getApi().tasks.update(taskId, { priority });
      await reloadLists();
    } catch (err) {
      setActionError(toErrorMessage(err));
    }
  };

  const handleRemoveFromQueue = async (taskId: string): Promise<void> => {
    if (busy) return;
    setActionError(null);
    try {
      await getApi().tasks.update(taskId, { status: 'backlog' });
      await reloadLists();
    } catch (err) {
      setActionError(toErrorMessage(err));
    }
  };

  const handleReorderQueue = async (
    draggedId: string,
    targetId: string,
  ): Promise<void> => {
    if (busy || draggedId === targetId) return;
    const draggedTask = openTasks.find((t) => t.id === draggedId);
    const targetTask = openTasks.find((t) => t.id === targetId);
    if (!draggedTask || !targetTask) return;

    const fromIndex = queueTasks.findIndex((t) => t.id === draggedId);
    const toIndex = queueTasks.findIndex((t) => t.id === targetId);
    if (fromIndex === -1 || toIndex === -1) return;

    const reorderedQueue = [...queueTasks];
    const [moved] = reorderedQueue.splice(fromIndex, 1);
    reorderedQueue.splice(toIndex, 0, moved);

    const targetStatus = targetTask.status;
    setActionError(null);
    try {
      const api = getApi();
      if (draggedTask.status !== targetStatus) {
        await api.tasks.update(draggedId, { status: targetStatus });
      }
      const queueIdsInStatus = reorderedQueue
        .filter((t) => t.id === draggedId || t.status === targetStatus)
        .map((t) => t.id);
      const otherIdsInStatus = openTasks
        .filter(
          (t) =>
            t.status === targetStatus &&
            t.id !== activeTaskId &&
            !queueIdsInStatus.includes(t.id),
        )
        .map((t) => t.id);
      const currentTask = activeTaskId
        ? openTasks.find((t) => t.id === activeTaskId)
        : null;
      const orderedIds =
        currentTask && currentTask.status === targetStatus
          ? [currentTask.id, ...queueIdsInStatus, ...otherIdsInStatus]
          : [...queueIdsInStatus, ...otherIdsInStatus];

      await api.tasks.reorder(targetStatus, orderedIds);
      await reloadLists();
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
        breakState={breakState}
        completed={completed}
        projectName={projectName}
        queueCount={queueTasks.length}
        busy={busy}
        onPauseResume={() => void handlePauseResume()}
        onStop={() => void handleStop()}
        onExpand={() => void handleExpand()}
        onClose={() => void handleClose()}
        onMarkComplete={() => void handleMarkComplete()}
        onStartNext={() => void handleStartNext()}
        onExtendTime={(min) => void handleExtendTime(min)}
        onContinueOvertime={() => void handleContinueOvertime()}
        onStartBreak={(min, label) => void handleStartBreak(min, label)}
        onBreakPauseResume={() => void handleBreakPauseResume()}
        onBreakExtend={(min) => void handleBreakExtend(min)}
        onBreakEnd={() => void handleBreakEnd()}
        onResumePreviousFromBreak={() => void handleResumePreviousFromBreak()}
        onOpenDashboard={() => void handleOpenDashboard()}
      />
    );
  }

  return (
    <FocusExpanded
      focus={focus}
      breakState={breakState}
      breakCompletedEvent={breakCompletedEvent}
      completed={completed}
      windowState={winState}
      task={task}
      projectName={projectName}
      projects={projects}
      extras={extras}
      openTasks={openTasks}
      queueTasks={queueTasks}
      completedTasks={completedTasks}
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
      onExtendTime={(min) => void handleExtendTime(min)}
      onContinueOvertime={() => void handleContinueOvertime()}
      onStartBreak={(min, label) => void handleStartBreak(min, label)}
      onBreakPauseResume={() => void handleBreakPauseResume()}
      onBreakExtend={(min) => void handleBreakExtend(min)}
      onBreakEnd={() => void handleBreakEnd()}
      onResumePreviousFromBreak={() => void handleResumePreviousFromBreak()}
      onDismissBreakEnded={clearBreakCompletedEvent}
      onAddQueueTask={handleAddQueueTask}
      onToggleQueueTask={handleToggleQueueTask}
      onRenameQueueTask={handleRenameQueueTask}
      onChangeQueuePriority={handleChangeQueuePriority}
      onRemoveFromQueue={handleRemoveFromQueue}
      onReorderQueue={handleReorderQueue}
      onTogglePin={() => void handleTogglePin()}
      onClose={() => void handleClose()}
    />
  );
}
