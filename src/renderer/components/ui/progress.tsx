import { cn } from '../../lib/cn';

export interface ProgressBarProps {
  /** Progress between 0 and 1. */
  value: number;
  className?: string;
  indicatorClassName?: string;
  label?: string;
}

export function ProgressBar({
  value,
  className,
  indicatorClassName,
  label,
}: ProgressBarProps) {
  const clamped = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped * 100)}
      aria-label={label}
      className={cn(
        'h-1.5 w-full overflow-hidden rounded-full bg-surface-subtle',
        className,
      )}
    >
      <div
        className={cn(
          'h-full rounded-full bg-accent transition-[width] duration-500 ease-out',
          indicatorClassName,
        )}
        style={{ width: `${clamped * 100}%` }}
      />
    </div>
  );
}
