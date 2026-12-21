import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

export function Skeleton({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('animate-pulse rounded-md bg-surface-subtle', className)}
      {...props}
    />
  );
}

export function Kbd({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <kbd
      className={cn(
        'inline-flex h-5 min-w-5 items-center justify-center rounded border border-border bg-surface-subtle px-1.5 font-sans text-[10px] font-medium text-fg-muted',
        className,
      )}
    >
      {children}
    </kbd>
  );
}
