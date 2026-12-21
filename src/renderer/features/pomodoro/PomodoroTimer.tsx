import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Coffee,
  Pause,
  Play,
  SkipForward,
  Timer,
  X,
} from 'lucide-react';
import {
  LONG_BREAK_INTERVAL,
  POMODORO_DURATIONS,
  type PomodoroType,
} from '../../../shared/constants';
import { useTimerStore } from '../../stores/timer-store';
import { useTaskStore } from '../../stores/task-store';
import { formatClock } from '../../lib/format';

const PHASE_LABELS: Record<PomodoroType, string> = {
  work: 'Focus',
  short_break: 'Short Break',
  long_break: 'Long Break',
};

export { formatClock };

export function PomodoroTimer() {
  const pomodoro = useTimerStore((state) => state.pomodoro);
  const pomodoroEvent = useTimerStore((state) => state.pomodoroEvent);
  const start = useTimerStore((state) => state.pomodoroStart);
  const pause = useTimerStore((state) => state.pomodoroPause);
  const resume = useTimerStore((state) => state.pomodoroResume);
  const complete = useTimerStore((state) => state.pomodoroComplete);
  const skip = useTimerStore((state) => state.pomodoroSkip);
  const clearEvent = useTimerStore((state) => state.clearPomodoroEvent);

  const tasks = useTaskStore((state) => state.tasks);
  const [selectedTaskId, setSelectedTaskId] = useState('');

  const openTasks = useMemo(
    () => tasks.filter((task) => task.status !== 'done'),
    [tasks],
  );

  // Clear the completion banner automatically.
  useEffect(() => {
    if (!pomodoroEvent) return;
    const timeout = window.setTimeout(clearEvent, 6000);
    return () => window.clearTimeout(timeout);
  }, [pomodoroEvent, clearEvent]);

  // If the selected task is deleted or completed, reset the selection.
  useEffect(() => {
    if (
      selectedTaskId &&
      !openTasks.some((task) => task.id === selectedTaskId)
    ) {
      setSelectedTaskId('');
    }
  }, [openTasks, selectedTaskId]);

  const isActive = pomodoro.status === 'active';
  const isPaused = pomodoro.status === 'paused';
  const isLive = isActive || isPaused;

  const progress =
    pomodoro.targetDuration > 0
      ? Math.min(1, pomodoro.elapsedTime / pomodoro.targetDuration)
      : 0;

  const cycleCount =
    pomodoro.sessionType === 'long_break'
      ? LONG_BREAK_INTERVAL
      : pomodoro.cycleCount;

  return (
    <section
      className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-700 dark:bg-gray-800"
      aria-label="Pomodoro timer"
    >
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          {pomodoro.sessionType === 'work' ? (
            <Timer className="h-5 w-5 text-blue-600 dark:text-blue-400" />
          ) : (
            <Coffee className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
          )}
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            {PHASE_LABELS[pomodoro.sessionType]}
          </h2>
        </div>
        <div
          className="flex items-center gap-1"
          title={`${pomodoro.cycleCount}/${LONG_BREAK_INTERVAL} work sessions in this cycle`}
        >
          {Array.from({ length: LONG_BREAK_INTERVAL }, (_, index) => (
            <span
              key={index}
              className={`h-2 w-2 rounded-full ${
                index < cycleCount
                  ? 'bg-blue-600 dark:bg-blue-400'
                  : 'bg-gray-200 dark:bg-gray-600'
              }`}
            />
          ))}
        </div>
      </div>

      {pomodoroEvent && (
        <div
          className="mb-4 flex items-start justify-between gap-2 rounded-md bg-blue-50 px-3 py-2 text-sm text-blue-800 dark:bg-blue-900/30 dark:text-blue-200"
          role="status"
        >
          <span>
            {pomodoroEvent.status === 'skipped'
              ? `${PHASE_LABELS[pomodoroEvent.sessionType]} skipped.`
              : `${PHASE_LABELS[pomodoroEvent.sessionType]} complete!`}{' '}
            Next up: {PHASE_LABELS[pomodoroEvent.nextSessionType]}.
          </span>
          <button
            type="button"
            onClick={clearEvent}
            className="rounded p-0.5 hover:bg-blue-100 dark:hover:bg-blue-900/50"
            aria-label="Dismiss notification"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="mb-1 text-4xl font-bold tabular-nums text-gray-900 dark:text-white">
        {formatClock(pomodoro.remainingTime)}
      </div>
      <p className="mb-3 text-xs text-gray-500 dark:text-gray-400">
        {pomodoro.status === 'idle'
          ? `Ready · ${Math.round(
              (POMODORO_DURATIONS[pomodoro.sessionType] ?? 0) / 60000,
            )} min`
          : `${PHASE_LABELS[pomodoro.sessionType]} · ${
              pomodoro.autoStarted ? 'auto-started' : 'in progress'
            }`}
      </p>

      <div className="mb-4 h-1.5 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700">
        <div
          className={`h-full rounded-full transition-[width] duration-500 ${
            pomodoro.sessionType === 'work'
              ? 'bg-blue-600 dark:bg-blue-400'
              : 'bg-emerald-500'
          }`}
          style={{ width: `${progress * 100}%` }}
        />
      </div>

      {!isLive && pomodoro.sessionType === 'work' && (
        <div className="mb-4">
          <label
            htmlFor="pomodoro-task"
            className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400"
          >
            Link to task (optional)
          </label>
          <select
            id="pomodoro-task"
            value={selectedTaskId}
            onChange={(event) => setSelectedTaskId(event.target.value)}
            className="w-full rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
          >
            <option value="">No task</option>
            {openTasks.map((task) => (
              <option key={task.id} value={task.id}>
                {task.title}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="flex gap-2">
        {!isLive ? (
          <button
            type="button"
            onClick={() =>
              void start(pomodoro.sessionType, selectedTaskId || null)
            }
            className="flex flex-1 items-center justify-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700"
          >
            <Play className="h-4 w-4" />
            Start {PHASE_LABELS[pomodoro.sessionType]}
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={() => void (isActive ? pause() : resume())}
              className="flex flex-1 items-center justify-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700"
            >
              {isActive ? (
                <Pause className="h-4 w-4" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              {isActive ? 'Pause' : 'Resume'}
            </button>
            <button
              type="button"
              onClick={() => void complete()}
              title="Finish this session now. Early finishes do not count toward the session counter."
              className="flex items-center justify-center gap-1.5 rounded-md border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700"
            >
              <CheckCircle2 className="h-4 w-4" />
              Finish
            </button>
            <button
              type="button"
              onClick={() => void skip()}
              title="Skip this session (does not count)"
              className="flex items-center justify-center gap-1.5 rounded-md border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700"
            >
              <SkipForward className="h-4 w-4" />
              Skip
            </button>
          </>
        )}
      </div>

      <p className="mt-4 text-xs text-gray-500 dark:text-gray-400">
        Completed work sessions: {pomodoro.completedWorkSessions} ·{' '}
        {LONG_BREAK_INTERVAL - pomodoro.cycleCount} until long break
      </p>
    </section>
  );
}
