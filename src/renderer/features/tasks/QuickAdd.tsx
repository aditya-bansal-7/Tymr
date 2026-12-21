import { useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import type { CreateTaskInput } from '../../../shared/ipc';
import type { TaskStatus } from '../../../shared/constants';
import { cn } from '../../lib/cn';

export interface QuickAddProps {
  defaultStatus: TaskStatus;
  projectId?: string | null;
  placeholder?: string;
  autoFocus?: boolean;
  onCreate: (input: CreateTaskInput) => Promise<boolean>;
  className?: string;
}

/**
 * Inline, single-step task capture. Press Enter to create and keep typing for
 * the next task — no modal, no extra confirmation.
 */
export function QuickAdd({
  defaultStatus,
  projectId = null,
  placeholder = 'Add a task and press Enter…',
  autoFocus = false,
  onCreate,
  className,
}: QuickAddProps) {
  const [title, setTitle] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    const ok = await onCreate({
      title: trimmed,
      status: defaultStatus,
      projectId: projectId ?? null,
    });
    setSubmitting(false);
    if (ok) setTitle('');
  };

  return (
    <form
      onSubmit={(event) => void handleSubmit(event)}
      className={cn('flex items-center gap-2 px-3 py-2', className)}
    >
      <Plus className="h-4 w-4 shrink-0 text-fg-subtle" aria-hidden="true" />
      <input
        type="text"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder={placeholder}
        aria-label="Quick add task"
        autoFocus={autoFocus}
        maxLength={500}
        disabled={submitting}
        className="h-6 min-w-0 flex-1 bg-transparent text-[13.5px] text-fg outline-none placeholder:text-fg-subtle disabled:opacity-60"
      />
      {title.trim() ? (
        <kbd className="hidden shrink-0 rounded border border-border bg-surface-subtle px-1.5 py-0.5 text-[10px] font-medium text-fg-subtle sm:inline-block">
          Enter
        </kbd>
      ) : null}
    </form>
  );
}
