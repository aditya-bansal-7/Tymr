import {
  CheckCircle2,
  Pause,
  Play,
  SkipForward,
  Timer,
  X,
} from 'lucide-react';
import { useTimerStore } from '../../stores/timer-store';
import { formatClock } from '../../lib/format';

/**
 * Floating focus timer. It renders the state pushed from the main-process
 * focus engine; it never runs its own countdown interval. The main process is
 * the single source of truth for elapsed/remaining time.
 */
export function FloatingTimer() {
  const focus = useTimerStore((state) => state.focus);
  const focusEvent = useTimerStore((state) => state.focusEvent);
  const pause = useTimerStore((state) => state.focusPause);
  const resume = useTimerStore((state) => state.focusResume);
  const complete = useTimerStore((state) => state.focusComplete);
  const skip = useTimerStore((state) => state.focusSkip);
  const clearEvent = useTimerStore((state) => state.clearFocusEvent);

  const isLive = focus.status === 'active' || focus.status === 'paused';

  if (!isLive && !focusEvent) return null;

  if (!isLive && focusEvent) {
    return (
      <div
        className="fixed bottom-5 right-5 z-40 w-80 rounded-xl border border-gray-200 bg-white p-4 shadow-xl dark:border-gray-700 dark:bg-gray-800"
        role="status"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2">
            <CheckCircle2
              className={`mt-0.5 h-5 w-5 shrink-0 ${
                focusEvent.status === 'completed'
                  ? 'text-emerald-500'
                  : 'text-gray-400'
              }`}
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-gray-900 dark:text-white">
                {focusEvent.status === 'completed'
                  ? 'Focus session complete'
                  : 'Focus session skipped'}
              </p>
              <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                {focusEvent.taskTitle ?? 'Task'} ·{' '}
                {formatClock(focusEvent.elapsedTime)} focused
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={clearEvent}
            className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-700 dark:hover:text-gray-200"
            aria-label="Dismiss focus notification"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  const progress =
    focus.targetDuration > 0
      ? Math.min(1, focus.elapsedTime / focus.targetDuration)
      : 0;

  return (
    <aside
      className="fixed bottom-5 right-5 z-40 w-80 rounded-xl border border-gray-200 bg-white p-4 shadow-xl dark:border-gray-700 dark:bg-gray-800"
      aria-label="Focus timer"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Timer className="h-4 w-4 shrink-0 text-purple-600 dark:text-purple-400" />
          <span className="truncate text-sm font-medium text-gray-700 dark:text-gray-200">
            {focus.taskTitle ?? 'Focus session'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => void skip()}
          className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-700 dark:hover:text-gray-200"
          aria-label="Skip focus session"
          title="Skip focus session"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mb-2 flex items-baseline justify-between">
        <span className="text-3xl font-bold tabular-nums text-gray-900 dark:text-white">
          {formatClock(focus.remainingTime)}
        </span>
        <span className="text-xs text-gray-500 dark:text-gray-400">
          {focus.status === 'paused' ? 'Paused' : 'Focusing'}
        </span>
      </div>

      <div className="mb-3 h-1.5 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700">
        <div
          className="h-full rounded-full bg-purple-600 transition-[width] duration-500 dark:bg-purple-400"
          style={{ width: `${progress * 100}%` }}
        />
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => void (focus.status === 'active' ? pause() : resume())}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-purple-600 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-purple-700"
        >
          {focus.status === 'active' ? (
            <Pause className="h-4 w-4" />
          ) : (
            <Play className="h-4 w-4" />
          )}
          {focus.status === 'active' ? 'Pause' : 'Resume'}
        </button>
        <button
          type="button"
          onClick={() => void complete()}
          className="flex items-center justify-center gap-1.5 rounded-md border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700"
          title="Finish this focus session now"
        >
          <CheckCircle2 className="h-4 w-4" />
          Finish
        </button>
        <button
          type="button"
          onClick={() => void skip()}
          className="flex items-center justify-center rounded-md border border-gray-300 px-3 py-2 text-gray-700 transition-colors hover:bg-gray-100 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700"
          aria-label="Skip focus session"
          title="Skip (does not add time to the task)"
        >
          <SkipForward className="h-4 w-4" />
        </button>
      </div>
    </aside>
  );
}
