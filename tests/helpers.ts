import { createDatabase, type DatabaseHandle } from '../src/main/database/client';
import { createFocusRepository } from '../src/main/database/focus';
import { createPomodoroRepository } from '../src/main/database/pomodoro';
import { createProjectRepository } from '../src/main/database/projects';
import { createTaskRepository } from '../src/main/database/tasks';
import { createFocusEngine } from '../src/main/services/focus-engine';
import { createPomodoroEngine } from '../src/main/services/pomodoro-engine';
import type {
  FocusCompletedEvent,
  FocusTimerState,
  PomodoroCompletedEvent,
  PomodoroState,
} from '../src/shared/ipc';

export interface TestContext {
  handle: DatabaseHandle;
  tasks: ReturnType<typeof createTaskRepository>;
  projects: ReturnType<typeof createProjectRepository>;
  focusRepo: ReturnType<typeof createFocusRepository>;
  pomodoroRepo: ReturnType<typeof createPomodoroRepository>;
  focus: ReturnType<typeof createFocusEngine>;
  pomodoro: ReturnType<typeof createPomodoroEngine>;
  clock: () => number;
  setNow: (value: number) => void;
  advance: (ms: number) => void;
  focusStates: FocusTimerState[];
  focusEvents: FocusCompletedEvent[];
  pomodoroStates: PomodoroState[];
  pomodoroEvents: PomodoroCompletedEvent[];
  close: () => void;
}

export const START_TIME = 1_700_000_000_000;

export function createTestContext(initialNow = START_TIME): TestContext {
  const handle = createDatabase(':memory:');
  const tasks = createTaskRepository(handle.db);
  const projects = createProjectRepository(handle.db);
  const focusRepo = createFocusRepository(handle.db);
  const pomodoroRepo = createPomodoroRepository(handle.db);

  let now = initialNow;
  const clock = (): number => now;
  const setNow = (value: number): void => {
    now = value;
  };
  const advance = (ms: number): void => {
    now += ms;
  };

  const focusStates: FocusTimerState[] = [];
  const focusEvents: FocusCompletedEvent[] = [];
  const pomodoroStates: PomodoroState[] = [];
  const pomodoroEvents: PomodoroCompletedEvent[] = [];

  const focus = createFocusEngine({
    repo: focusRepo,
    tasks,
    projects,
    now: clock,
    onState: (state) => focusStates.push(state),
    onCompleted: (event) => focusEvents.push(event),
  });

  const pomodoro = createPomodoroEngine({
    repo: pomodoroRepo,
    tasks,
    now: clock,
    onState: (state) => pomodoroStates.push(state),
    onCompleted: (event) => pomodoroEvents.push(event),
  });

  return {
    handle,
    tasks,
    projects,
    focusRepo,
    pomodoroRepo,
    focus,
    pomodoro,
    clock,
    setNow,
    advance,
    focusStates,
    focusEvents,
    pomodoroStates,
    pomodoroEvents,
    close: () => handle.close(),
  };
}
