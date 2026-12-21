/**
 * Pure geometry helpers for the compact / expanded focus window. Kept free of
 * Electron imports so they can be unit tested in plain Node.
 */

export type FocusWindowMode = 'compact' | 'expanded';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const FOCUS_WINDOW_SIZES: Record<
  FocusWindowMode,
  { width: number; height: number }
> = {
  // Compact widget: ~300-360px wide x 100-130px high.
  compact: { width: 360, height: 128 },
  // Expanded panel: ~360-420px wide x 520-680px high.
  expanded: { width: 404, height: 620 },
};

export const FOCUS_WINDOW_MARGIN = 16;

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), Math.max(min, max));

export function focusWindowSize(
  mode: FocusWindowMode,
  workArea: Pick<Rect, 'width' | 'height'>,
): { width: number; height: number } {
  const desired = FOCUS_WINDOW_SIZES[mode];
  return {
    width: Math.min(desired.width, Math.max(240, workArea.width - FOCUS_WINDOW_MARGIN * 2)),
    height: Math.min(desired.height, Math.max(90, workArea.height - FOCUS_WINDOW_MARGIN * 2)),
  };
}

/**
 * Computes window bounds for a mode. When resizing an existing window the
 * bottom-right corner is anchored so expanding grows up and to the left
 * (matching the default bottom-right placement). The result is always clamped
 * inside the display work area.
 */
export function computeFocusBounds(params: {
  mode: FocusWindowMode;
  workArea: Rect;
  current?: Rect | null;
}): Rect {
  const { mode, workArea, current } = params;
  const { width, height } = focusWindowSize(mode, workArea);

  let x: number;
  let y: number;
  if (current) {
    x = current.x + current.width - width;
    y = current.y + current.height - height;
  } else {
    x = workArea.x + workArea.width - width - FOCUS_WINDOW_MARGIN;
    y = workArea.y + workArea.height - height - FOCUS_WINDOW_MARGIN;
  }

  return {
    width,
    height,
    x: clamp(x, workArea.x, workArea.x + workArea.width - width),
    y: clamp(y, workArea.y, workArea.y + workArea.height - height),
  };
}
