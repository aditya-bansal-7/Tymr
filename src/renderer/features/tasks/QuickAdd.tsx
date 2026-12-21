import { useState, type FormEvent } from 'react';
import { Clock, Flag, Plus } from 'lucide-react';
import {
  TASK_PRIORITIES,
  type TaskPriority,
  type TaskStatus,
} from '../../../shared/constants';
import type { CreateTaskInput } from '../../../shared/ipc';
import { cn } from '../../lib/cn';
import { PRIORITY_META } from '../../lib/task-meta';
import { Button } from '../../components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../../components/ui/dropdown-menu';

export interface QuickAddProps {
  defaultStatus: TaskStatus;
  projectId?: string | null;
  placeholder?: string;
  autoFocus?: boolean;
  onCreate: (input: CreateTaskInput) => Promise<boolean>;
  className?: string;
}

const DURATION_PRESETS = [15, 25, 45, 60, 90] as const;

/**
 * Compact, single-row task capture with optional duration & priority pills.
 * Press Enter or click Add to create and keep typing.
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
  const [duration, setDuration] = useState<number | null>(null);
  const [priority, setPriority] = useState<TaskPriority>('medium');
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
      estimatedDuration: duration,
      priority,
    });
    setSubmitting(false);
    if (ok) {
      setTitle('');
      setDuration(null);
      setPriority('medium');
    }
  };

  const priorityMeta = PRIORITY_META[priority];

  return (
    <form
      onSubmit={(event) => void handleSubmit(event)}
      className={cn(
        'flex items-center gap-2 px-3 py-2 transition-colors focus-within:bg-surface-hover/25',
        className,
      )}
    >
      <Plus className="h-4 w-4 shrink-0 text-accent/80" aria-hidden="true" />
      <input
        type="text"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder={placeholder}
        aria-label="Quick add task"
        autoFocus={autoFocus}
        maxLength={500}
        disabled={submitting}
        className="h-7 min-w-0 flex-1 bg-transparent text-[13.5px] text-fg outline-none placeholder:text-fg-subtle disabled:opacity-60"
      />

      <div className="flex shrink-0 items-center gap-1">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className={cn(
                'flex h-7 items-center gap-1 rounded-md border px-2 text-[11.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/35',
                duration
                  ? 'border-accent-border bg-accent-soft text-accent'
                  : 'border-transparent text-fg-subtle hover:bg-surface-hover hover:text-fg-muted',
              )}
              title="Estimated duration"
              aria-label="Set estimated duration"
            >
              <Clock className="h-3 w-3" />
              <span className="tabular-nums">{duration ? `${duration}m` : 'Est'}</span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-32">
            <DropdownMenuItem onSelect={() => setDuration(null)}>
              No estimate
            </DropdownMenuItem>
            {DURATION_PRESETS.map((mins) => (
              <DropdownMenuItem key={mins} onSelect={() => setDuration(mins)}>
                <span className="tabular-nums">{mins} min</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className={cn(
                'flex h-7 items-center gap-1.5 rounded-md border px-2 text-[11.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/35',
                priority !== 'medium'
                  ? 'border-border-strong bg-surface-subtle text-fg'
                  : 'border-transparent text-fg-subtle hover:bg-surface-hover hover:text-fg-muted',
              )}
              title={`Priority: ${priorityMeta.label}`}
              aria-label="Set task priority"
            >
              {priority !== 'medium' ? (
                <span className={cn('h-1.5 w-1.5 rounded-full', priorityMeta.dot)} />
              ) : (
                <Flag className="h-3 w-3" />
              )}
              <span className="hidden sm:inline">
                {priority !== 'medium' ? priorityMeta.label : 'Priority'}
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-36">
            {TASK_PRIORITIES.map((value) => (
              <DropdownMenuItem key={value} onSelect={() => setPriority(value)}>
                <span
                  className={cn('h-2 w-2 rounded-full', PRIORITY_META[value].dot)}
                />
                <span>{PRIORITY_META[value].label}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <Button
          type="submit"
          variant={title.trim() ? 'primary' : 'ghost'}
          size="xs"
          disabled={!title.trim() || submitting}
          className="h-7 px-2.5 text-[11.5px]"
        >
          Add
        </Button>
      </div>
    </form>
  );
}
