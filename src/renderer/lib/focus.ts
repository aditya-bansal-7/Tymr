import {
  DEFAULT_FOCUS_DURATION_MS,
  MAX_FOCUS_DURATION_MS,
  MIN_FOCUS_DURATION_MS,
} from '../../shared/constants';
import type { Task } from '../../shared/schemas/task-schema';

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);

/**
 * Target duration for a focus session: remaining estimated minutes when an
 * estimate is present and not yet exceeded, otherwise the 25 minute default.
 */
export function focusTargetForTask(
  task: Pick<Task, 'estimated_duration' | 'actual_duration'> | null | undefined,
): number {
  const estimate = task?.estimated_duration;
  const actual = task?.actual_duration ?? 0;
  if (estimate && estimate > 0) {
    const remaining = estimate > actual ? estimate - actual : estimate;
    return clamp(remaining * 60_000, MIN_FOCUS_DURATION_MS, MAX_FOCUS_DURATION_MS);
  }
  return DEFAULT_FOCUS_DURATION_MS;
}
