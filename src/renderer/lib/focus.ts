import {
  DEFAULT_FOCUS_DURATION_MS,
  MAX_FOCUS_DURATION_MS,
  MIN_FOCUS_DURATION_MS,
} from '../../shared/constants';
import type { Task } from '../../shared/schemas/task-schema';

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);

/**
 * Target duration for a focus session: the task's estimate (in minutes) when
 * present, clamped to the supported range, otherwise the 25 minute default.
 */
export function focusTargetForTask(
  task: Pick<Task, 'estimated_duration'> | null | undefined,
): number {
  const estimate = task?.estimated_duration;
  if (estimate && estimate > 0) {
    return clamp(estimate * 60_000, MIN_FOCUS_DURATION_MS, MAX_FOCUS_DURATION_MS);
  }
  return DEFAULT_FOCUS_DURATION_MS;
}
