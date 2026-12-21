import type { ComponentType, ReactNode } from 'react';
import { cn } from '../lib/cn';

export interface EmptyStateProps {
  icon: ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

/** Calm, consistent empty state used across lists and panels. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center px-6 py-10 text-center',
        className,
      )}
    >
      <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface-subtle/60 text-fg-subtle">
        <Icon className="h-4.5 w-4.5" />
      </span>
      <p className="text-[13.5px] font-semibold text-fg">{title}</p>
      {description ? (
        <p className="mt-1 max-w-xs text-[12.5px] leading-relaxed text-fg-muted">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-3.5">{action}</div> : null}
    </div>
  );
}
