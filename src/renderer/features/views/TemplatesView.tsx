import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { toast } from 'sonner';
import {
  AlertTriangle,
  Bookmark,
  CalendarPlus,
  Check,
  Clock,
  Copy,
  GripVertical,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { TASK_PRIORITIES, type TaskPriority } from '../../../shared/constants';
import type { TemplateTask } from '../../../shared/schemas/task-schema';
import { cn } from '../../lib/cn';
import { formatMinutes, toLocalDateString } from '../../lib/format';
import { PRIORITY_META, PROJECT_COLORS } from '../../lib/task-meta';
import { useTaskStore } from '../../stores/task-store';
import { useTemplateStore, type TemplateWithTasks } from '../../stores/template-store';
import { EmptyState } from '../../components/EmptyState';
import { Button } from '../../components/ui/button';
import { Checkbox } from '../../components/ui/checkbox';
import { Input } from '../../components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../components/ui/select';

function SortableTemplateTaskRow({
  item,
  selected,
  onToggleSelect,
  onDelete,
}: {
  item: TemplateTask;
  selected: boolean;
  onToggleSelect: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const priority = PRIORITY_META[item.priority];
  let parsedSubtasks: string[] = [];
  if (item.subtasks_json) {
    try {
      const raw = JSON.parse(item.subtasks_json) as unknown;
      if (Array.isArray(raw)) {
        parsedSubtasks = raw.filter((s): s is string => typeof s === 'string');
      }
    } catch {
      parsedSubtasks = [];
    }
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'group flex items-center gap-2.5 border-b border-border-subtle px-3 py-2.5 transition-colors last:border-b-0 hover:bg-surface-hover/50',
        isDragging && 'z-20 rounded-lg border border-accent-border bg-elevated opacity-80 shadow-md',
      )}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        className="flex h-6 w-5 shrink-0 cursor-grab items-center justify-center rounded text-fg-disabled hover:text-fg-muted active:cursor-grabbing"
        aria-label={`Reorder ${item.title}`}
      >
        <GripVertical className="h-3.5 w-3.5" />
      </button>

      <Checkbox
        checked={selected}
        onCheckedChange={() => onToggleSelect(item.id)}
        aria-label={`Select ${item.title}`}
        className="rounded-full"
      />

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate text-[13.5px] font-medium text-fg">
            {item.title}
          </span>
          {item.priority !== 'medium' ? (
            <span className={cn('inline-flex items-center gap-1 text-[10.5px] font-medium', priority.text)}>
              <span className={cn('h-1.5 w-1.5 rounded-full', priority.dot)} />
              {priority.label}
            </span>
          ) : null}
        </div>
        {(item.estimated_duration || parsedSubtasks.length > 0 || item.description) ? (
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-fg-subtle">
            {item.estimated_duration ? (
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock className="h-3 w-3" />
                {item.estimated_duration}m
              </span>
            ) : null}
            {parsedSubtasks.length > 0 ? (
              <span>{parsedSubtasks.length} subtasks</span>
            ) : null}
            {item.description ? (
              <span className="max-w-xs truncate">{item.description}</span>
            ) : null}
          </div>
        ) : null}
      </div>

      <button
        type="button"
        onClick={() => onDelete(item.id)}
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-fg-subtle opacity-0 transition-all hover:bg-danger-soft hover:text-danger focus-visible:opacity-100 group-hover:opacity-100"
        aria-label={`Delete ${item.title}`}
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function TemplatesView() {
  const templates = useTemplateStore((s) => s.templates);
  const refresh = useTemplateStore((s) => s.refresh);
  const createTemplate = useTemplateStore((s) => s.createTemplate);
  const updateTemplate = useTemplateStore((s) => s.updateTemplate);
  const deleteTemplate = useTemplateStore((s) => s.deleteTemplate);
  const duplicateTemplate = useTemplateStore((s) => s.duplicateTemplate);
  const createTemplateTask = useTemplateStore((s) => s.createTemplateTask);
  const deleteTemplateTask = useTemplateStore((s) => s.deleteTemplateTask);
  const reorderTemplateTasks = useTemplateStore((s) => s.reorderTemplateTasks);
  const applyTemplate = useTemplateStore((s) => s.applyTemplate);
  const refreshTasks = useTaskStore((s) => s.refresh);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState<string>(PROJECT_COLORS[0]);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDuration, setTaskDuration] = useState('30');
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('medium');
  const [taskSubtasks, setTaskSubtasks] = useState('');
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(new Set());
  const [applyDate, setApplyDate] = useState(() => toLocalDateString(new Date()));
  const [duplicateWarning, setDuplicateWarning] = useState<TemplateWithTasks | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState('');

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const activeTemplate = useMemo(
    () =>
      templates.find((t) => t.id === selectedId) ?? templates[0] ?? null,
    [selectedId, templates],
  );

  useEffect(() => {
    if (!activeTemplate) {
      setSelectedTaskIds(new Set());
      return;
    }
    setSelectedTaskIds(new Set(activeTemplate.tasks.map((t) => t.id)));
    setDuplicateWarning(null);
    setRenaming(false);
  }, [activeTemplate?.id, activeTemplate?.tasks.length]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleCreateTemplate = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    const created = await createTemplate({ name: trimmed, color: newColor });
    if (created) {
      setNewName('');
      setSelectedId(created.id);
      toast.success('Saved list created', { description: created.name });
    }
  };

  const handleAddTemplateTask = async (event: FormEvent) => {
    event.preventDefault();
    if (!activeTemplate) return;
    const trimmed = taskTitle.trim();
    if (!trimmed) return;
    const est = Number.parseInt(taskDuration, 10);
    const subs = taskSubtasks
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const created = await createTemplateTask({
      templateId: activeTemplate.id,
      title: trimmed,
      estimatedDuration: Number.isFinite(est) && est > 0 ? est : null,
      priority: taskPriority,
      subtasks: subs.length > 0 ? subs : null,
    });
    if (created) {
      setTaskTitle('');
      setTaskSubtasks('');
    }
  };

  const handleApply = async (force = false) => {
    if (!activeTemplate) return;
    const ids = Array.from(selectedTaskIds);
    if (ids.length === 0) {
      toast.error('Select at least one task to add');
      return;
    }
    const todayKey = toLocalDateString(new Date());
    const targetStatus = applyDate === todayKey ? 'today' : 'this_week';
    const res = await applyTemplate({
      templateId: activeTemplate.id,
      targetStatus,
      scheduledDate: applyDate,
      templateTaskIds: ids,
      force,
    });
    if (!res) return;
    if (res.alreadyApplied) {
      setDuplicateWarning(activeTemplate);
      return;
    }
    setDuplicateWarning(null);
    await refreshTasks(true);
    toast.success(`Added ${res.created.length} tasks`, {
      description: `${activeTemplate.name} → ${applyDate === todayKey ? 'Today' : applyDate}`,
    });
  };

  const handleDragEnd = (event: DragEndEvent) => {
    if (!activeTemplate) return;
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = activeTemplate.tasks.findIndex((t) => t.id === active.id);
    const newIndex = activeTemplate.tasks.findIndex((t) => t.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    const reordered = arrayMove(activeTemplate.tasks, oldIndex, newIndex);
    void reorderTemplateTasks(
      activeTemplate.id,
      reordered.map((t) => t.id),
    );
  };

  const totalEstimate = activeTemplate
    ? activeTemplate.tasks.reduce((sum, t) => sum + (t.estimated_duration ?? 0), 0)
    : 0;

  return (
    <div className="space-y-6">
      <header className="border-b border-border-subtle pb-4">
        <div className="flex items-center gap-2.5">
          <Bookmark className="h-5 w-5 text-accent" />
          <h2 className="text-[22px] font-semibold tracking-tight text-fg">
            Saved Lists
          </h2>
        </div>
        <p className="mt-1 max-w-2xl text-[13px] text-fg-muted">
          Build reusable task templates like Daily Routine or Interview Prep and
          instantiate fresh copies into Today or any date without modifying the
          template.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[290px_minmax(0,1fr)]">
        {/* Saved Lists sidebar */}
        <div className="space-y-3">
          <form
            onSubmit={(e) => void handleCreateTemplate(e)}
            className="space-y-2 rounded-xl border border-border bg-surface p-3 shadow-xs"
          >
            <Input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="New saved list name…"
              aria-label="New saved list name"
              className="h-8 text-[13px]"
            />
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                {PROJECT_COLORS.slice(0, 5).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setNewColor(c)}
                    className={cn(
                      'h-4 w-4 rounded-full transition-transform hover:scale-110',
                      newColor === c && 'ring-2 ring-ring ring-offset-1 ring-offset-surface',
                    )}
                    style={{ backgroundColor: c }}
                    aria-label={`Color ${c}`}
                  />
                ))}
              </div>
              <Button type="submit" variant="primary" size="xs" disabled={!newName.trim()}>
                <Plus className="h-3.5 w-3.5" />
                Create
              </Button>
            </div>
          </form>

          {templates.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border-strong bg-surface/50 p-4 text-center text-[12.5px] text-fg-subtle">
              Create your first saved list above.
            </div>
          ) : (
            <ul className="space-y-1">
              {templates.map((tpl) => {
                const active = activeTemplate?.id === tpl.id;
                const mins = tpl.tasks.reduce(
                  (sum, t) => sum + (t.estimated_duration ?? 0),
                  0,
                );
                return (
                  <li key={tpl.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(tpl.id)}
                      className={cn(
                        'flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors',
                        active
                          ? 'border-accent-border bg-surface-active text-fg'
                          : 'border-transparent bg-surface/50 text-fg-muted hover:border-border hover:bg-surface hover:text-fg',
                      )}
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: tpl.color }}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold">
                          {tpl.name}
                        </span>
                        <span className="block text-[11px] tabular-nums text-fg-subtle">
                          {tpl.tasks.length} tasks
                          {mins > 0 ? ` · ${formatMinutes(mins)}` : ''}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Selected Template Editor */}
        {activeTemplate ? (
          <div className="min-w-0 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-4 shadow-xs">
              <div className="min-w-0 flex-1">
                {renaming ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (renameValue.trim()) {
                        void updateTemplate(activeTemplate.id, {
                          name: renameValue.trim(),
                        });
                      }
                      setRenaming(false);
                    }}
                    className="flex items-center gap-2"
                  >
                    <Input
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      autoFocus
                      className="h-8 max-w-xs text-[14px] font-semibold"
                    />
                    <Button type="submit" size="xs" variant="primary">
                      <Check className="h-3.5 w-3.5" />
                      Save
                    </Button>
                  </form>
                ) : (
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: activeTemplate.color }}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setRenameValue(activeTemplate.name);
                        setRenaming(true);
                      }}
                      className="truncate text-[18px] font-semibold tracking-tight text-fg hover:text-accent"
                      title="Click to rename"
                    >
                      {activeTemplate.name}
                    </button>
                    {totalEstimate > 0 ? (
                      <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-[11px] font-medium tabular-nums text-fg-muted">
                        {formatMinutes(totalEstimate)}
                      </span>
                    ) : null}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Input
                  type="date"
                  value={applyDate}
                  onChange={(e) => setApplyDate(e.target.value)}
                  className="h-8 w-[142px] text-[12px]"
                  aria-label="Target date"
                />
                <Button
                  variant="primary"
                  size="sm"
                  className="h-8"
                  onClick={() => void handleApply(false)}
                  disabled={activeTemplate.tasks.length === 0}
                >
                  <CalendarPlus className="h-3.5 w-3.5" />
                  {applyDate === toLocalDateString(new Date())
                    ? 'Add to Today'
                    : 'Apply to Date'}
                </Button>
                <Button
                  variant="secondary"
                  size="icon-sm"
                  onClick={() => void duplicateTemplate(activeTemplate.id)}
                  title="Duplicate saved list"
                  aria-label="Duplicate saved list"
                >
                  <Copy className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="danger-ghost"
                  size="icon-sm"
                  onClick={() => void deleteTemplate(activeTemplate.id)}
                  title="Delete saved list"
                  aria-label="Delete saved list"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>

            {duplicateWarning?.id === activeTemplate.id ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-orange/30 bg-warning-soft px-4 py-3 text-[12.5px]">
                <span className="flex items-center gap-2 text-orange">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  This list was already applied to {applyDate}. Apply again anyway?
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    size="xs"
                    variant="secondary"
                    onClick={() => setDuplicateWarning(null)}
                  >
                    Cancel
                  </Button>
                  <Button
                    size="xs"
                    variant="primary"
                    onClick={() => void handleApply(true)}
                  >
                    Apply again
                  </Button>
                </div>
              </div>
            ) : null}

            <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-xs">
              <form
                onSubmit={(e) => void handleAddTemplateTask(e)}
                className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2.5"
              >
                <Plus className="h-4 w-4 shrink-0 text-accent" />
                <Input
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="Add a task to this template…"
                  className="h-8 min-w-[180px] flex-1 border-transparent bg-transparent shadow-none focus-visible:border-border"
                />
                <Input
                  type="number"
                  min={1}
                  max={1440}
                  value={taskDuration}
                  onChange={(e) => setTaskDuration(e.target.value)}
                  placeholder="Min"
                  aria-label="Estimated minutes"
                  className="h-8 w-20 text-[12px] tabular-nums"
                />
                <Select
                  value={taskPriority}
                  onValueChange={(v) => setTaskPriority(v as TaskPriority)}
                >
                  <SelectTrigger className="h-8 w-28 text-[12px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TASK_PRIORITIES.map((p) => (
                      <SelectItem key={p} value={p}>
                        {PRIORITY_META[p].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  value={taskSubtasks}
                  onChange={(e) => setTaskSubtasks(e.target.value)}
                  placeholder="Subtasks (comma-separated)"
                  className="h-8 w-48 text-[12px]"
                />
                <Button type="submit" size="xs" variant="primary" disabled={!taskTitle.trim()}>
                  Add
                </Button>
              </form>

              {activeTemplate.tasks.length === 0 ? (
                <EmptyState
                  icon={Sparkles}
                  title="Empty template"
                  description="Add tasks above to build this reusable workflow."
                  className="py-10"
                />
              ) : (
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={handleDragEnd}
                >
                  <SortableContext
                    items={activeTemplate.tasks.map((t) => t.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    <div>
                      {activeTemplate.tasks.map((item) => (
                        <SortableTemplateTaskRow
                          key={item.id}
                          item={item}
                          selected={selectedTaskIds.has(item.id)}
                          onToggleSelect={(id) => {
                            setSelectedTaskIds((prev) => {
                              const next = new Set(prev);
                              if (next.has(id)) next.delete(id);
                              else next.add(id);
                              return next;
                            });
                          }}
                          onDelete={(id) => void deleteTemplateTask(id)}
                        />
                      ))}
                    </div>
                  </SortableContext>
                </DndContext>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-border bg-surface p-8">
            <EmptyState
              icon={Bookmark}
              title="No saved lists yet"
              description="Create a template like Daily Developer Routine or Interview Prep on the left."
            />
          </div>
        )}
      </div>
    </div>
  );
}
