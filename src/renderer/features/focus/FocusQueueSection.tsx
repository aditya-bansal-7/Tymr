import { useState, type FormEvent } from 'react';
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  closestCenter,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpToLine,
  Check,
  CheckCircle2,
  GripVertical,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  X,
} from 'lucide-react';
import { TASK_PRIORITIES, type TaskPriority } from '../../../shared/constants';
import type { Project, Task } from '../../../shared/schemas/task-schema';
import { cn } from '../../lib/cn';
import { PRIORITY_META } from '../../lib/task-meta';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';

export interface FocusQueueSectionProps {
  tasks: Task[];
  completedTasks: Task[];
  projects: Project[];
  nextTaskId?: string | null;
  contextLabel?: string | null;
  isLive?: boolean;
  busy?: boolean;
  onStartTask: (task: Task) => void;
  onAddTask: (title: string, estimatedMinutes?: number | null) => Promise<boolean>;
  onToggleComplete: (taskId: string, completed: boolean) => Promise<void>;
  onRenameTask: (taskId: string, title: string) => Promise<void>;
  onChangePriority: (taskId: string, priority: TaskPriority) => Promise<void>;
  onRemoveFromQueue: (taskId: string) => Promise<void>;
  onReorder: (draggedId: string, targetId: string) => Promise<void>;
}

const COMPLETED_DROPZONE_ID = 'focus-completed-dropzone';

function nextPriority(current: TaskPriority): TaskPriority {
  const idx = TASK_PRIORITIES.indexOf(current);
  return TASK_PRIORITIES[(idx + 1) % TASK_PRIORITIES.length];
}

interface SortableQueueRowProps {
  task: Task;
  projectName: string | null;
  index: number;
  total: number;
  isNext: boolean;
  busy: boolean;
  onStart: () => void;
  onComplete: () => void;
  onRename: (title: string) => Promise<void>;
  onCyclePriority: () => void;
  onMoveToTop: () => void;
  onMoveBy: (delta: -1 | 1) => void;
  onRemoveFromQueue: () => void;
}

function SortableQueueRow({
  task,
  projectName,
  index,
  total,
  isNext,
  busy,
  onStart,
  onComplete,
  onRename,
  onCyclePriority,
  onMoveToTop,
  onMoveBy,
  onRemoveFromQueue,
}: SortableQueueRowProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(task.title);
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id, disabled: busy || editing });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const priority = PRIORITY_META[task.priority];

  const commitRename = async () => {
    const trimmed = draft.trim();
    setEditing(false);
    if (!trimmed || trimmed === task.title) {
      setDraft(task.title);
      return;
    }
    await onRename(trimmed);
  };

  return (
    <motion.li
      ref={setNodeRef}
      style={style}
      layout="position"
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: isDragging ? 0.55 : 1, y: 0 }}
      exit={{ opacity: 0, x: -8, transition: { duration: 0.14 } }}
      className={cn(
        'group flex items-center gap-1.5 px-2 py-1.5 text-[12px] transition-colors',
        isDragging
          ? 'z-10 rounded-md bg-elevated shadow-md ring-1 ring-accent/50'
          : 'hover:bg-surface-hover',
      )}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        className="flex h-5 w-4 shrink-0 cursor-grab items-center justify-center rounded text-fg-disabled transition-colors hover:text-fg-muted active:cursor-grabbing focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        aria-label={`Drag ${task.title}`}
        title="Drag to reorder"
      >
        <GripVertical className="h-3.5 w-3.5" />
      </button>

      <button
        type="button"
        onClick={onComplete}
        disabled={busy}
        className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border border-border-strong text-transparent transition-colors hover:border-accent hover:bg-accent-soft hover:text-accent"
        aria-label={`Complete ${task.title}`}
        title="Mark task complete"
      >
        <Check className="h-2.5 w-2.5" />
      </button>

      <button
        type="button"
        onClick={onCyclePriority}
        disabled={busy}
        className="flex h-4 w-4 shrink-0 items-center justify-center rounded hover:bg-surface-active"
        aria-label={`Priority: ${priority.label}. Click to cycle`}
        title={`Priority: ${priority.label} (click to change)`}
      >
        <span className={cn('h-2 w-2 rounded-full', priority.dot)} />
      </button>

      {editing ? (
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={() => void commitRename()}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              void commitRename();
            } else if (event.key === 'Escape') {
              setDraft(task.title);
              setEditing(false);
            }
          }}
          autoFocus
          maxLength={200}
          aria-label="Edit task title"
          className="min-w-0 flex-1 rounded bg-surface-subtle px-1.5 py-0.5 text-[12px] font-medium text-fg outline-none ring-1 ring-accent"
        />
      ) : (
        <button
          type="button"
          onClick={onStart}
          onDoubleClick={(event) => {
            event.preventDefault();
            setDraft(task.title);
            setEditing(true);
          }}
          disabled={busy}
          className="flex min-w-0 flex-1 items-center gap-1.5 py-0.5 text-left"
          title={`Focus now: ${task.title} (double-click to rename)`}
        >
          <span className="min-w-0 flex-1 truncate font-medium text-fg-muted group-hover:text-fg">
            {task.title}
          </span>
          {projectName ? (
            <span className="hidden max-w-[76px] truncate rounded bg-surface-subtle px-1.5 py-0.5 text-[9.5px] text-fg-subtle sm:inline">
              {projectName}
            </span>
          ) : null}
          {isNext ? (
            <span className="shrink-0 rounded bg-accent-soft px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider text-accent">
              Next
            </span>
          ) : null}
          {task.estimated_duration ? (
            <span className="shrink-0 tabular-nums text-[10.5px] text-fg-subtle">
              {task.estimated_duration}m
            </span>
          ) : null}
        </button>
      )}

      {!editing ? (
        <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
          {index > 0 ? (
            <button
              type="button"
              onClick={onMoveToTop}
              disabled={busy}
              className="flex h-5 w-5 items-center justify-center rounded text-fg-subtle transition-colors hover:bg-surface-active hover:text-fg"
              aria-label={`Move ${task.title} to next`}
              title="Move to top (Next)"
            >
              <ArrowUpToLine className="h-3 w-3" />
            </button>
          ) : null}
          {index > 0 ? (
            <button
              type="button"
              onClick={() => onMoveBy(-1)}
              disabled={busy}
              className="flex h-5 w-5 items-center justify-center rounded text-fg-subtle transition-colors hover:bg-surface-active hover:text-fg"
              aria-label={`Move ${task.title} up`}
              title="Move up"
            >
              <ArrowUp className="h-3 w-3" />
            </button>
          ) : null}
          {index < total - 1 ? (
            <button
              type="button"
              onClick={() => onMoveBy(1)}
              disabled={busy}
              className="flex h-5 w-5 items-center justify-center rounded text-fg-subtle transition-colors hover:bg-surface-active hover:text-fg"
              aria-label={`Move ${task.title} down`}
              title="Move down"
            >
              <ArrowDown className="h-3 w-3" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => {
              setDraft(task.title);
              setEditing(true);
            }}
            disabled={busy}
            className="flex h-5 w-5 items-center justify-center rounded text-fg-subtle transition-colors hover:bg-surface-active hover:text-fg"
            aria-label={`Rename ${task.title}`}
            title="Rename"
          >
            <Pencil className="h-2.5 w-2.5" />
          </button>
          <button
            type="button"
            onClick={onRemoveFromQueue}
            disabled={busy}
            className="flex h-5 w-5 items-center justify-center rounded text-fg-subtle transition-colors hover:bg-danger-soft hover:text-danger"
            aria-label={`Remove ${task.title} from queue`}
            title="Remove from queue"
          >
            <X className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={onStart}
            disabled={busy}
            className="flex h-5 w-5 items-center justify-center rounded text-fg-subtle transition-colors hover:bg-accent-soft hover:text-accent"
            aria-label={`Start focusing on ${task.title}`}
            title="Focus now"
          >
            <Play className="h-3 w-3 fill-current" />
          </button>
        </div>
      ) : null}
    </motion.li>
  );
}

function CompletedDropZone({
  completedTasks,
  isDraggingQueueItem,
  busy,
  onReopen,
}: {
  completedTasks: Task[];
  isDraggingQueueItem: boolean;
  busy: boolean;
  onReopen: (taskId: string) => void;
}) {
  const { isOver, setNodeRef } = useDroppable({ id: COMPLETED_DROPZONE_ID });
  const [expanded, setExpanded] = useState(false);

  if (completedTasks.length === 0 && !isDraggingQueueItem) {
    return null;
  }

  return (
    <div
      ref={setNodeRef}
      className={cn(
        'rounded-lg border transition-colors',
        isOver
          ? 'border-accent bg-accent-soft/40 ring-1 ring-accent'
          : isDraggingQueueItem
            ? 'border-dashed border-accent/60 bg-surface/60'
            : 'border-border-subtle bg-surface/50',
      )}
    >
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wider text-fg-subtle hover:text-fg-muted"
      >
        <span className="flex items-center gap-1.5">
          <CheckCircle2 className="h-3.5 w-3.5 text-accent" />
          {isOver ? 'Drop to mark complete' : 'Completed'}
        </span>
        <span className="tabular-nums">{completedTasks.length}</span>
      </button>

      {expanded && completedTasks.length > 0 ? (
        <ul className="divide-y divide-border-subtle border-t border-border-subtle">
          {completedTasks.slice(0, 6).map((item) => (
            <li
              key={item.id}
              className="group flex items-center gap-2 px-3 py-1.5 text-[12px] text-fg-subtle"
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-accent/70" />
              <span className="min-w-0 flex-1 truncate line-through decoration-fg-disabled">
                {item.title}
              </span>
              <button
                type="button"
                onClick={() => onReopen(item.id)}
                disabled={busy}
                className="flex h-5 w-5 items-center justify-center rounded opacity-0 transition-opacity hover:bg-surface-hover hover:text-fg group-hover:opacity-100"
                aria-label={`Reopen ${item.title}`}
                title="Reopen task"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/**
 * Interactive task queue for Float/Tower mode using dnd-kit:
 * supports inline task creation with duration, drag-and-drop reordering,
 * drag-to-complete, inline renaming, priority cycling, and quick controls.
 */
export function FocusQueueSection({
  tasks,
  completedTasks,
  projects,
  nextTaskId = null,
  contextLabel = null,
  isLive = false,
  busy = false,
  onStartTask,
  onAddTask,
  onToggleComplete,
  onRenameTask,
  onChangePriority,
  onRemoveFromQueue,
  onReorder,
}: FocusQueueSectionProps) {
  const [title, setTitle] = useState('');
  const [estimateInput, setEstimateInput] = useState('');
  const [adding, setAdding] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const projectNames = new Map(projects.map((p) => [p.id, p.name]));

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || adding || busy) return;
    const parsedMinutes = Number.parseInt(estimateInput, 10);
    const estimatedMinutes =
      Number.isFinite(parsedMinutes) && parsedMinutes > 0 ? parsedMinutes : null;
    setAdding(true);
    const ok = await onAddTask(trimmed, estimatedMinutes);
    setAdding(false);
    if (ok) {
      setTitle('');
      setEstimateInput('');
    }
  };

  const handleDragStart = (event: DragStartEvent) => {
    setDraggingId(String(event.active.id));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setDraggingId(null);
    const { active, over } = event;
    if (!over) return;
    const activeId = String(active.id);
    const overId = String(over.id);
    if (overId === COMPLETED_DROPZONE_ID) {
      void onToggleComplete(activeId, true);
      return;
    }
    if (activeId !== overId) {
      void onReorder(activeId, overId);
    }
  };

  return (
    <section aria-label="Task queue" className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <h3 className="text-[10.5px] font-semibold uppercase tracking-wider text-fg-subtle">
            {isLive ? 'Up next' : 'Task queue'}
          </h3>
          {contextLabel ? (
            <span className="rounded bg-surface-subtle px-1.5 py-0.5 text-[10px] font-medium text-fg-muted">
              {contextLabel}
            </span>
          ) : null}
        </div>
        <span className="text-[10.5px] tabular-nums text-fg-subtle">
          {tasks.length}
        </span>
      </div>

      <form
        onSubmit={(event) => void handleSubmit(event)}
        className="flex items-center gap-1.5"
      >
        <Input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder={
            contextLabel ? `Add task to ${contextLabel}…` : 'Add task to queue…'
          }
          aria-label="Add task to queue"
          className="h-8 min-w-0 flex-1 text-[12.5px]"
          maxLength={200}
          disabled={adding || busy}
        />
        <Input
          type="number"
          min={1}
          max={480}
          value={estimateInput}
          onChange={(event) => setEstimateInput(event.target.value)}
          placeholder="min"
          aria-label="Estimated minutes"
          title="Estimated duration (minutes)"
          className="h-8 w-14 shrink-0 px-2 text-center text-[12px] tabular-nums"
          disabled={adding || busy}
        />
        <Button
          type="submit"
          variant="secondary"
          size="icon-sm"
          disabled={!title.trim() || adding || busy}
          aria-label="Add task"
          title="Add task"
        >
          <Plus className="h-3.5 w-3.5" />
        </Button>
      </form>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={() => setDraggingId(null)}
      >
        {tasks.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border-subtle px-3 py-3 text-center text-[12px] text-fg-subtle">
            No upcoming tasks. Add one above to queue it next.
          </p>
        ) : (
          <SortableContext
            items={tasks.map((t) => t.id)}
            strategy={verticalListSortingStrategy}
          >
            <ul className="divide-y divide-border-subtle overflow-hidden rounded-lg border border-border-subtle bg-surface">
              <AnimatePresence initial={false}>
                {tasks.map((queued, index) => {
                  const isNext =
                    nextTaskId !== null
                      ? queued.id === nextTaskId
                      : isLive && index === 0;
                  return (
                    <SortableQueueRow
                      key={queued.id}
                      task={queued}
                      projectName={
                        queued.project_id
                          ? projectNames.get(queued.project_id) ?? null
                          : null
                      }
                      index={index}
                      total={tasks.length}
                      isNext={isNext}
                      busy={busy}
                      onStart={() => onStartTask(queued)}
                      onComplete={() => void onToggleComplete(queued.id, true)}
                      onRename={(nextTitle) => onRenameTask(queued.id, nextTitle)}
                      onCyclePriority={() =>
                        void onChangePriority(
                          queued.id,
                          nextPriority(queued.priority),
                        )
                      }
                      onMoveToTop={() => void onReorder(queued.id, tasks[0].id)}
                      onMoveBy={(delta) => {
                        const target = tasks[index + delta];
                        if (target) void onReorder(queued.id, target.id);
                      }}
                      onRemoveFromQueue={() => void onRemoveFromQueue(queued.id)}
                    />
                  );
                })}
              </AnimatePresence>
            </ul>
          </SortableContext>
        )}

        <CompletedDropZone
          completedTasks={completedTasks}
          isDraggingQueueItem={draggingId !== null}
          busy={busy}
          onReopen={(id) => void onToggleComplete(id, false)}
        />
      </DndContext>
    </section>
  );
}
