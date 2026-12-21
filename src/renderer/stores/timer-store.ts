import { create } from 'zustand';
import type {
  BreakCompletedEvent,
  BreakState,
  FocusCompletedEvent,
  FocusContextRef,
  FocusContextType,
  FocusExpiredEvent,
  FocusTimerState,
  PomodoroCompletedEvent,
  PomodoroState,
} from '../../shared/ipc';
import {
  LONG_BREAK_INTERVAL,
  POMODORO_DURATIONS,
  type PomodoroType,
} from '../../shared/constants';
import { getApi, toErrorMessage } from '../api';
import { useTaskStore } from './task-store';

export const IDLE_FOCUS_STATE: FocusTimerState = {
  sessionId: null,
  taskId: null,
  taskTitle: null,
  status: 'idle',
  mode: 'timed',
  targetDuration: 0,
  elapsedTime: 0,
  remainingTime: 0,
  overtimeDuration: 0,
  startedAt: null,
  pausedAt: null,
  expiredAt: null,
  pausedDuration: 0,
  taskActualDuration: null,
  context: null,
  nextTask: null,
};

export const IDLE_BREAK_STATE: BreakState = {
  sessionId: null,
  previousTaskId: null,
  previousTaskTitle: null,
  label: 'Break',
  status: 'idle',
  targetDuration: 0,
  elapsedTime: 0,
  remainingTime: 0,
  startedAt: null,
  pausedAt: null,
};

export const IDLE_POMODORO_STATE: PomodoroState = {
  sessionId: null,
  sessionType: 'work',
  status: 'idle',
  targetDuration: POMODORO_DURATIONS.work,
  elapsedTime: 0,
  remainingTime: POMODORO_DURATIONS.work,
  completedWorkSessions: 0,
  cycleCount: 0,
  nextSessionType: 'work',
  autoStarted: false,
  startedAt: null,
  pausedAt: null,
  taskId: null,
};

interface TimerStore {
  focus: FocusTimerState;
  breakState: BreakState;
  pomodoro: PomodoroState;
  focusEvent: FocusCompletedEvent | null;
  focusExpiredEvent: FocusExpiredEvent | null;
  breakCompletedEvent: BreakCompletedEvent | null;
  pomodoroEvent: PomodoroCompletedEvent | null;
  initialized: boolean;
  error: string | null;

  /** Subscribes to main-process timer events. Returns an unsubscribe fn. */
  init: () => () => void;

  focusStart: (
    taskId: string,
    targetDurationMs: number,
    context?: FocusContextRef | null,
  ) => Promise<boolean>;
  focusStartList: (
    contextType: FocusContextType,
    contextId: string,
    targetDurationMs?: number,
  ) => Promise<boolean>;
  focusNext: () => Promise<boolean>;
  focusPause: () => Promise<boolean>;
  focusResume: () => Promise<boolean>;
  focusComplete: () => Promise<boolean>;
  focusSkip: () => Promise<boolean>;
  focusInterrupt: () => Promise<boolean>;
  focusExtend: (addedMinutes: number) => Promise<boolean>;
  focusContinueOvertime: () => Promise<boolean>;

  breakStart: (
    durationMs: number,
    label?: string,
    taskId?: string | null,
  ) => Promise<boolean>;
  breakPause: () => Promise<boolean>;
  breakResume: () => Promise<boolean>;
  breakExtend: (addedMinutes: number) => Promise<boolean>;
  breakEnd: () => Promise<boolean>;

  pomodoroStart: (
    sessionType: PomodoroType,
    taskId?: string | null,
  ) => Promise<void>;
  pomodoroPause: () => Promise<void>;
  pomodoroResume: () => Promise<void>;
  pomodoroComplete: () => Promise<void>;
  pomodoroSkip: () => Promise<void>;

  clearFocusEvent: () => void;
  clearFocusExpiredEvent: () => void;
  clearBreakCompletedEvent: () => void;
  clearPomodoroEvent: () => void;
  clearError: () => void;
}

let cleanup: (() => void) | null = null;

export const useTimerStore = create<TimerStore>()((set) => ({
  focus: IDLE_FOCUS_STATE,
  breakState: IDLE_BREAK_STATE,
  pomodoro: IDLE_POMODORO_STATE,
  focusEvent: null,
  focusExpiredEvent: null,
  breakCompletedEvent: null,
  pomodoroEvent: null,
  initialized: false,
  error: null,

  init: () => {
    if (cleanup) return cleanup;

    const api = getApi();
    const unsubscribers: Array<() => void> = [
      api.focus.onState((focus) => set({ focus })),
      api.focus.onCompleted((focusEvent) => {
        set({ focusEvent });
        // Focus completion updates the task's actual_duration in the main
        // process, so reload tasks silently to reflect the persisted value.
        void useTaskStore.getState().refresh(true);
      }),
      api.focus.onExpired((focusExpiredEvent) => set({ focusExpiredEvent })),
      api.breaks.onState((breakState) => set({ breakState })),
      api.breaks.onCompleted((breakCompletedEvent) => set({ breakCompletedEvent })),
      api.pomodoro.onState((pomodoro) => set({ pomodoro })),
      api.pomodoro.onCompleted((pomodoroEvent) => set({ pomodoroEvent })),
    ];

    void Promise.all([
      api.focus.getState(),
      api.breaks.getState(),
      api.pomodoro.getState(),
    ])
      .then(([focus, breakState, pomodoro]) =>
        set({ focus, breakState, pomodoro, initialized: true }),
      )
      .catch((error: unknown) =>
        set({ error: toErrorMessage(error), initialized: true }),
      );

    cleanup = () => {
      unsubscribers.forEach((unsubscribe) => unsubscribe());
      cleanup = null;
      set({ initialized: false });
    };
    return cleanup;
  },

  focusStart: async (taskId, targetDurationMs, context = null) => {
    try {
      const focus = await getApi().focus.start({
        taskId,
        targetDurationMs,
        context: context ?? null,
      });
      set({ focus, error: null });
      return true;
    } catch (error) {
      set({ error: toErrorMessage(error) });
      return false;
    }
  },

  focusStartList: async (contextType, contextId, targetDurationMs) => {
    try {
      const focus = await getApi().focus.startList({
        contextType,
        contextId,
        ...(targetDurationMs !== undefined ? { targetDurationMs } : {}),
      });
      set({ focus, error: null });
      return true;
    } catch (error) {
      set({ error: toErrorMessage(error) });
      return false;
    }
  },

  focusNext: async () => {
    try {
      const focus = await getApi().focus.next();
      set({ focus, error: null });
      return true;
    } catch (error) {
      set({ error: toErrorMessage(error) });
      return false;
    }
  },

  focusPause: async () => {
    try {
      const focus = await getApi().focus.pause();
      set({ focus, error: null });
      return true;
    } catch (error) {
      set({ error: toErrorMessage(error) });
      return false;
    }
  },

  focusResume: async () => {
    try {
      const focus = await getApi().focus.resume();
      set({ focus, error: null });
      return true;
    } catch (error) {
      set({ error: toErrorMessage(error) });
      return false;
    }
  },

  focusComplete: async () => {
    try {
      const focus = await getApi().focus.complete();
      set({ focus, error: null });
      return true;
    } catch (error) {
      set({ error: toErrorMessage(error) });
      return false;
    }
  },

  focusSkip: async () => {
    try {
      const focus = await getApi().focus.skip();
      set({ focus, error: null });
      return true;
    } catch (error) {
      set({ error: toErrorMessage(error) });
      return false;
    }
  },

  focusInterrupt: async () => {
    try {
      const focus = await getApi().focus.interrupt();
      set({ focus, error: null });
      return true;
    } catch (error) {
      set({ error: toErrorMessage(error) });
      return false;
    }
  },

  focusExtend: async (addedMinutes) => {
    try {
      const focus = await getApi().focus.extend({ addedMinutes });
      set({ focus, focusExpiredEvent: null, error: null });
      void useTaskStore.getState().refresh(true);
      return true;
    } catch (error) {
      set({ error: toErrorMessage(error) });
      return false;
    }
  },

  focusContinueOvertime: async () => {
    try {
      const focus = await getApi().focus.continueOvertime();
      set({ focus, focusExpiredEvent: null, error: null });
      return true;
    } catch (error) {
      set({ error: toErrorMessage(error) });
      return false;
    }
  },

  breakStart: async (durationMs, label, taskId) => {
    try {
      const breakState = await getApi().breaks.start({
        durationMs,
        label,
        taskId,
      });
      set({
        breakState,
        breakCompletedEvent: null,
        focusExpiredEvent: null,
        error: null,
      });
      void useTaskStore.getState().refresh(true);
      return true;
    } catch (error) {
      set({ error: toErrorMessage(error) });
      return false;
    }
  },

  breakPause: async () => {
    try {
      const breakState = await getApi().breaks.pause();
      set({ breakState, error: null });
      return true;
    } catch (error) {
      set({ error: toErrorMessage(error) });
      return false;
    }
  },

  breakResume: async () => {
    try {
      const breakState = await getApi().breaks.resume();
      set({ breakState, error: null });
      return true;
    } catch (error) {
      set({ error: toErrorMessage(error) });
      return false;
    }
  },

  breakExtend: async (addedMinutes) => {
    try {
      const breakState = await getApi().breaks.extend({ addedMinutes });
      set({ breakState, error: null });
      return true;
    } catch (error) {
      set({ error: toErrorMessage(error) });
      return false;
    }
  },

  breakEnd: async () => {
    try {
      const breakState = await getApi().breaks.end();
      set({ breakState, error: null });
      return true;
    } catch (error) {
      set({ error: toErrorMessage(error) });
      return false;
    }
  },

  pomodoroStart: async (sessionType, taskId = null) => {
    try {
      const pomodoro = await getApi().pomodoro.start({
        sessionType,
        taskId,
      });
      set({ pomodoro, error: null });
    } catch (error) {
      set({ error: toErrorMessage(error) });
    }
  },

  pomodoroPause: async () => {
    try {
      const pomodoro = await getApi().pomodoro.pause();
      set({ pomodoro, error: null });
    } catch (error) {
      set({ error: toErrorMessage(error) });
    }
  },

  pomodoroResume: async () => {
    try {
      const pomodoro = await getApi().pomodoro.resume();
      set({ pomodoro, error: null });
    } catch (error) {
      set({ error: toErrorMessage(error) });
    }
  },

  pomodoroComplete: async () => {
    try {
      const pomodoro = await getApi().pomodoro.complete();
      set({ pomodoro, error: null });
    } catch (error) {
      set({ error: toErrorMessage(error) });
    }
  },

  pomodoroSkip: async () => {
    try {
      const pomodoro = await getApi().pomodoro.skip();
      set({ pomodoro, error: null });
    } catch (error) {
      set({ error: toErrorMessage(error) });
    }
  },

  clearFocusEvent: () => set({ focusEvent: null }),
  clearFocusExpiredEvent: () => set({ focusExpiredEvent: null }),
  clearBreakCompletedEvent: () => set({ breakCompletedEvent: null }),
  clearPomodoroEvent: () => set({ pomodoroEvent: null }),
  clearError: () => set({ error: null }),
}));

/** Number of completed work sessions in the current cycle (0..3). */
export const currentCycleCount = (state: PomodoroState): number =>
  state.cycleCount % LONG_BREAK_INTERVAL;
