import { useMemo, useState, type FormEvent } from 'react';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  KeyboardSensor,
  closestCorners,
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
import {
  ArrowRight,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Clock,
  GripVertical,
  Play,
  Plus,
} from 'lucide-react';
import type { TaskStatus } from '../../../shared/constants';
import type { CreateTaskInput, FocusContextRef, UpdateTaskInput } from '../../../shared/ipc';
import type { Project, Task } from '../../../shared/schemas/task-schema';
import { cn } from '../../lib/cn';
import { formatMinutes, toLocalDateString } from '../../lib/format';
import { PRIORITY_META } from '../../lib/task-meta';
import { sortTasks } from '../../stores/task-store';
import { Button } from '../../components/ui/button';
import { Checkbox } from '../../components/ui/checkbox';

export interface ThisWeekViewProps {
  tasks: Task[];
  projects: Project[];
  activeFocusTaskId: string | null;
  onOpenTask: (task: Task) => void;
  onToggle: (id: string, completed: boolean) => void;
  onFocusTask: (task: Task, context: FocusContextRef | null) => void;
  onCreate: (input: CreateTaskInput) => Promise<boolean>;
  onUpdate: (id: string, updates: UpdateTaskInput) => Promise<boolean>;
}

function getWeekDays(weekOffset: number): Array<{
  key: string;
  dayName: string;
  dateLabel: string;
  isToday: boolean;
}> {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const todayKey = toLocalDateString(now);

  // Monday as start of week
  const day = now.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMonday + weekOffset * 7);

  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const key = toLocalDateString(d);
    return {
      key,
      dayName: d.toLocaleDateString(undefined, { weekday: 'short' }),
      dateLabel: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      isToday: key === todayKey,
    };
  });
}

function WeekTaskCard({
  task,
  project,
  isFocusing,
  onOpen,
  onToggle,
  onFocus,
}: {
  task: Task;
  project: Project | null;
  isFocusing: boolean;
  onOpen: (task: Task) => void;
  onToggle: (id: string, completed: boolean) => void;
  onFocus: (task: Task) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id, data: { task } });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const isDone = task.status === 'done';
  const priority = PRIORITY_META[task.priority];

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'group flex items-start gap-2 rounded-lg border border-border-subtle bg-surface p-2.5 transition-colors hover:border-border-strong hover:bg-surface-hover/50',
        isDragging && 'opacity-40',
        isFocusing && 'border-accent-border bg-surface-active/60',
      )}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        className="mt-0.5 flex h-5 w-4 shrink-0 cursor-grab items-center justify-center text-fg-disabled opacity-0 transition-opacity group-hover:opacity-100 active:cursor-grabbing"
        aria-label={`Drag ${task.title}`}
      >
        <GripVertical className="h-3.5 w-3.5" />
      </button>

      <Checkbox
        checked={isDone}
        onCheckedChange={(checked) => void onToggle(task.id, checked === true)}
        aria-label={`Mark ${task.title} done`}
        className="mt-0.5 h-4 w-4 rounded-full"
      />

      <button
        type="button"
        onClick={() => onOpen(task)}
        className="min-w-0 flex-1 text-left"
      >
        <span
          className={cn(
            'block text-[12.5px] font-medium leading-snug',
            isDone ? 'text-fg-disabled line-through' : 'text-fg',
          )}
        >
          {task.title}
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] text-fg-subtle">
          {task.priority !== 'medium' ? (
            <span className={cn('inline-flex items-center gap-1', priority.text)}>
              <span className={cn('h-1.5 w-1.5 rounded-full', priority.dot)} />
              {priority.label}
            </span>
          ) : null}
          {project ? (
            <span className="inline-flex items-center gap-1">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: project.color }}
              />
              {project.name}
            </span>
          ) : null}
          {task.estimated_duration ? (
            <span className="inline-flex items-center gap-0.5 tabular-nums">
              <Clock className="h-2.5 w-2.5" />
              {task.estimated_duration}m
            </span>
          ) : null}
        </span>
      </button>

      {!isDone ? (
        <button
          type="button"
          onClick={() => onFocus(task)}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-fg-subtle opacity-0 transition-opacity hover:bg-accent-soft hover:text-accent group-hover:opacity-100"
          title="Start focus"
          aria-label={`Focus on ${task.title}`}
        >
          <Play className="h-3 w-3 fill-current" />
        </button>
      ) : null}
    </div>
  );
}

function DayColumn({
  day,
  tasks,
  projectsById,
  activeFocusTaskId,
  onOpenTask,
  onToggle,
  onFocusTask,
  onCreateForDay,
  onMoveIncomplete,
  nextDayKey,
}: {
  day: { key: string; dayName: string; dateLabel: string; isToday: boolean };
  tasks: Task[];
  projectsById: Map<string, Project>;
  activeFocusTaskId: string | null;
  onOpenTask: (task: Task) => void;
  onToggle: (id: string, completed: boolean) => void;
  onFocusTask: (task: Task, context: FocusContextRef | null) => void;
  onCreateForDay: (dayKey: string, title: string) => Promise<boolean>;
  onMoveIncomplete: (dayTasks: Task[], targetDayKey: string) => void;
  nextDayKey: string | null;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `day:${day.key}` });
  const [title, setTitle] = useState('');

  const plannedMins = tasks.reduce(
    (sum, t) => sum + (t.estimated_duration ?? 0),
    0,
  );
  const doneCount = tasks.filter((t) => t.status === 'done').length;
  const openTasks = tasks.filter((t) => t.status !== 'done');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    const ok = await onCreateForDay(day.key, trimmed);
    if (ok) setTitle('');
  };

  return (
    <div
      ref={setNodeRef}
      className={cn(
        'flex min-h-[260px] flex-col rounded-xl border bg-surface/65 p-3 transition-colors',
        isOver
          ? 'border-accent bg-surface-active/40'
          : day.isToday
            ? 'border-accent-border bg-surface/90'
            : 'border-border',
      )}
    >
      <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-border-subtle pb-2">
        <div>
          <div className="flex items-center gap-1.5">
            <span
              className={cn(
                'text-[13px] font-semibold',
                day.isToday ? 'text-accent' : 'text-fg',
              )}
            >
              {day.dayName}
            </span>
            {day.isToday ? (
              <span className="rounded bg-accent-soft px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider text-accent">
                Today
              </span>
            ) : null}
          </div>
          <p className="text-[11px] text-fg-subtle">{day.dateLabel}</p>
        </div>

        <div className="text-right text-[10.5px] tabular-nums text-fg-subtle">
          <div>
            {doneCount}/{tasks.length}
          </div>
          {plannedMins > 0 ? <div>{formatMinutes(plannedMins)}</div> : null}
        </div>
      </div>

      <SortableContext
        items={tasks.map((t) => t.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="flex-1 space-y-1.5">
          {tasks.map((task) => (
            <WeekTaskCard
              key={task.id}
              task={task}
              project={task.project_id ? projectsById.get(task.project_id) ?? null : null}
              isFocusing={activeFocusTaskId === task.id}
              onOpen={onOpenTask}
              onToggle={onToggle}
              onFocus={(t) => onFocusTask(t, { type: 'status', id: 'this_week' })}
            />
          ))}
        </div>
      </SortableContext>

      <div className="mt-2.5 space-y-1.5 pt-1">
        {nextDayKey && openTasks.length > 0 ? (
          <button
            type="button"
            onClick={() => onMoveIncomplete(openTasks, nextDayKey)}
            className="flex w-full items-center justify-center gap-1 rounded-md py-1 text-[11px] font-medium text-fg-subtle transition-colors hover:bg-surface-hover hover:text-fg"
          >
            <span>Move incomplete</span>
            <ArrowRight className="h-3 w-3" />
          </button>
        ) : null}

        <form onSubmit={(e) => void handleSubmit(e)} className="flex items-center gap-1.5">
          <Plus className="h-3.5 w-3.5 shrink-0 text-fg-subtle" />
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Add task…"
            className="h-7 min-w-0 flex-1 rounded bg-transparent px-1 text-[12px] text-fg outline-none placeholder:text-fg-disabled focus:bg-surface"
          />
        </form>
      </div>
    </div>
  );
}

export function ThisWeekView({
  tasks,
  projects,
  activeFocusTaskId,
  onOpenTask,
  onToggle,
  onFocusTask,
  onCreate,
  onUpdate,
}: ThisWeekViewProps) {
  const [weekOffset, setWeekOffset] = useState(0);
  const [draggingTask, setDraggingTask] = useState<Task | null>(null);

  const days = useMemo(() => getWeekDays(weekOffset), [weekOffset]);
  const todayKey = useMemo(() => toLocalDateString(new Date()), []);
  const projectsById = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects],
  );

  const tasksByDay = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const d of days) map.set(d.key, []);

    const sorted = sortTasks(tasks);
    for (const task of sorted) {
      const explicitDate = (task.scheduled_date ?? task.due_date)?.slice(0, 10) ?? null;
      if (explicitDate && map.has(explicitDate)) {
        map.get(explicitDate)!.push(task);
      } else if (!explicitDate && task.status === 'today' && map.has(todayKey)) {
        map.get(todayKey)!.push(task);
      }
    }
    return map;
  }, [days, tasks, todayKey]);

  const unscheduledWeekTasks = useMemo(
    () =>
      sortTasks(
        tasks.filter(
          (t) =>
            t.status === 'this_week' &&
            !t.scheduled_date &&
            !t.due_date,
        ),
      ),
    [tasks],
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragStart = (event: DragStartEvent) => {
    const found = tasks.find((t) => t.id === event.active.id) ?? null;
    setDraggingTask(found);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setDraggingTask(null);
    const { active, over } = event;
    if (!over) return;

    const activeTask = tasks.find((t) => t.id === active.id);
    if (!activeTask) return;

    const overId = String(over.id);
    let targetDayKey: string | null = null;
    if (overId.startsWith('day:')) {
      targetDayKey = overId.slice(4);
    } else {
      const overTask = tasks.find((t) => t.id === overId);
      if (overTask) {
        targetDayKey =
          (overTask.scheduled_date ?? overTask.due_date)?.slice(0, 10) ??
          (overTask.status === 'today' ? todayKey : null);
      }
    }

    if (!targetDayKey) return;
    const currentDayKey =
      (activeTask.scheduled_date ?? activeTask.due_date)?.slice(0, 10) ??
      (activeTask.status === 'today' ? todayKey : null);

    if (targetDayKey !== currentDayKey) {
      const nextStatus: TaskStatus =
        activeTask.status === 'done'
          ? 'done'
          : targetDayKey === todayKey
            ? 'today'
            : 'this_week';
      void onUpdate(activeTask.id, {
        scheduledDate: targetDayKey,
        status: nextStatus,
      });
    }
  };

  const handleCreateForDay = async (dayKey: string, title: string) => {
    return onCreate({
      title,
      status: dayKey === todayKey ? 'today' : 'this_week',
      scheduledDate: dayKey,
    });
  };

  const handleMoveIncomplete = (dayTasks: Task[], targetDayKey: string) => {
    for (const task of dayTasks) {
      void onUpdate(task.id, {
        scheduledDate: targetDayKey,
        status: targetDayKey === todayKey ? 'today' : 'this_week',
      });
    }
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border-subtle pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <CalendarRange className="h-5 w-5 text-blue" />
            <h2 className="text-[22px] font-semibold tracking-tight text-fg">
              This Week
            </h2>
          </div>
          <p className="mt-1 text-[13px] text-fg-muted">
            Plan all seven days. Drag tasks between days without duplicating them.
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            variant="secondary"
            size="icon-sm"
            onClick={() => setWeekOffset((w) => w - 1)}
            aria-label="Previous week"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="secondary"
            size="sm"
            className="h-8 text-[12px]"
            onClick={() => setWeekOffset(0)}
          >
            This week
          </Button>
          <Button
            variant="secondary"
            size="icon-sm"
            onClick={() => setWeekOffset((w) => w + 1)}
            aria-label="Next week"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </header>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          {days.map((day, idx) => (
            <DayColumn
              key={day.key}
              day={day}
              tasks={tasksByDay.get(day.key) ?? []}
              projectsById={projectsById}
              activeFocusTaskId={activeFocusTaskId}
              onOpenTask={onOpenTask}
              onToggle={onToggle}
              onFocusTask={onFocusTask}
              onCreateForDay={handleCreateForDay}
              onMoveIncomplete={handleMoveIncomplete}
              nextDayKey={days[idx + 1]?.key ?? null}
            />
          ))}
        </div>

        {unscheduledWeekTasks.length > 0 ? (
          <section className="rounded-xl border border-border bg-surface/60 p-4">
            <h3 className="mb-2.5 text-[12px] font-semibold uppercase tracking-wider text-fg-subtle">
              Unscheduled This Week ({unscheduledWeekTasks.length}) — drag onto any day
            </h3>
            <SortableContext
              items={unscheduledWeekTasks.map((t) => t.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {unscheduledWeekTasks.map((task) => (
                  <WeekTaskCard
                    key={task.id}
                    task={task}
                    project={
                      task.project_id ? projectsById.get(task.project_id) ?? null : null
                    }
                    isFocusing={activeFocusTaskId === task.id}
                    onOpen={onOpenTask}
                    onToggle={onToggle}
                    onFocus={(t) =>
                      onFocusTask(t, { type: 'status', id: 'this_week' })
                    }
                  />
                ))}
              </div>
            </SortableContext>
          </section>
        ) : null}

        <DragOverlay>
          {draggingTask ? (
            <div className="w-56 rounded-lg border border-accent-border bg-elevated p-2.5 text-[12.5px] font-medium text-fg shadow-lg">
              {draggingTask.title}
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
