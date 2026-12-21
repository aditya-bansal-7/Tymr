import { create } from 'zustand';
import type {
  FocusCompletedEvent,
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
  targetDuration: 0,
  elapsedTime: 0,
  remainingTime: 0,
  startedAt: null,
  pausedAt: null,
  pausedDuration: 0,
  taskActualDuration: null,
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
  pomodoro: PomodoroState;
  focusEvent: FocusCompletedEvent | null;
  pomodoroEvent: PomodoroCompletedEvent | null;
  initialized: boolean;
  error: string | null;

  /** Subscribes to main-process timer events. Returns an unsubscribe fn. */
  init: () => () => void;

  focusStart: (taskId: string, targetDurationMs: number) => Promise<void>;
  focusPause: () => Promise<void>;
  focusResume: () => Promise<void>;
  focusComplete: () => Promise<void>;
  focusSkip: () => Promise<void>;

  pomodoroStart: (
    sessionType: PomodoroType,
    taskId?: string | null,
  ) => Promise<void>;
  pomodoroPause: () => Promise<void>;
  pomodoroResume: () => Promise<void>;
  pomodoroComplete: () => Promise<void>;
  pomodoroSkip: () => Promise<void>;

  clearFocusEvent: () => void;
  clearPomodoroEvent: () => void;
}

let cleanup: (() => void) | null = null;

export const useTimerStore = create<TimerStore>()((set) => ({
  focus: IDLE_FOCUS_STATE,
  pomodoro: IDLE_POMODORO_STATE,
  focusEvent: null,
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
        // process, so reload tasks to reflect the persisted value.
        void useTaskStore.getState().refresh();
      }),
      api.pomodoro.onState((pomodoro) => set({ pomodoro })),
      api.pomodoro.onCompleted((pomodoroEvent) => set({ pomodoroEvent })),
    ];

    void Promise.all([api.focus.getState(), api.pomodoro.getState()])
      .then(([focus, pomodoro]) => set({ focus, pomodoro, initialized: true }))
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

  focusStart: async (taskId, targetDurationMs) => {
    try {
      const focus = await getApi().focus.start({ taskId, targetDurationMs });
      set({ focus, error: null });
    } catch (error) {
      set({ error: toErrorMessage(error) });
    }
  },

  focusPause: async () => {
    try {
      const focus = await getApi().focus.pause();
      set({ focus, error: null });
    } catch (error) {
      set({ error: toErrorMessage(error) });
    }
  },

  focusResume: async () => {
    try {
      const focus = await getApi().focus.resume();
      set({ focus, error: null });
    } catch (error) {
      set({ error: toErrorMessage(error) });
    }
  },

  focusComplete: async () => {
    try {
      const focus = await getApi().focus.complete();
      set({ focus, error: null });
    } catch (error) {
      set({ error: toErrorMessage(error) });
    }
  },

  focusSkip: async () => {
    try {
      const focus = await getApi().focus.skip();
      set({ focus, error: null });
    } catch (error) {
      set({ error: toErrorMessage(error) });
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
  clearPomodoroEvent: () => set({ pomodoroEvent: null }),
}));

/** Number of completed work sessions in the current cycle (0..3). */
export const currentCycleCount = (state: PomodoroState): number =>
  state.cycleCount % LONG_BREAK_INTERVAL;
