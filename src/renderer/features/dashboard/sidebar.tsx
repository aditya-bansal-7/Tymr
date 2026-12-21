import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ComponentType, FormEvent } from 'react';
import {
  BarChart3,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FolderOpen,
  GripVertical,
  Inbox,
  Layers,
  LayoutDashboard,
  Pencil,
  Plus,
  Settings,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import {
  STATUS_LABELS,
  TASK_PRIORITIES,
  TASK_STATUSES,
  type TaskPriority,
  type TaskStatus,
} from '../../../shared/constants';
import type { Project, Task } from '../../../shared/schemas/task-schema';
import type { CreateTaskInput, UpdateTaskInput } from '../../../shared/ipc';

export type AppView =
  | 'dashboard'
  | TaskStatus
  | 'projects'
  | 'reports'
  | 'settings';

interface NavItem {
  id: AppView;
  label: string;
  Icon: ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { id: 'inbox', label: 'Inbox', Icon: Inbox },
  { id: 'today', label: 'Today', Icon: CalendarDays },
  { id: 'this_week', label: 'This Week', Icon: CalendarRange },
  { id: 'backlog', label: 'Backlog', Icon: Layers },
  { id: 'done', label: 'Completed', Icon: CheckCircle2 },
  { id: 'projects', label: 'Projects', Icon: FolderOpen },
  { id: 'reports', label: 'Reports', Icon: BarChart3 },
  { id: 'settings', label: 'Settings', Icon: Settings },
];

export const PRIORITY_STYLES: Record<TaskPriority, string> = {
  low: 'text-green-600 dark:text-green-400',
  medium: 'text-yellow-600 dark:text-yellow-400',
  high: 'text-orange-600 dark:text-orange-400',
  urgent: 'text-red-600 dark:text-red-400',
};

// ---------------------------------------------------------------------------
// Sidebar
// ---------------------------------------------------------------------------

export interface SidebarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
}

export function Sidebar({
  activeView,
  onNavigate,
  collapsed,
  onToggleCollapsed,
}: SidebarProps) {
  return (
    <aside
      className={`flex h-full shrink-0 flex-col border-r border-gray-200 bg-white transition-[width] duration-200 dark:border-gray-700 dark:bg-gray-800 ${
        collapsed ? 'w-16' : 'w-56'
      }`}
    >
      <div className="flex items-center justify-between px-3 py-4">
        {!collapsed && (
          <div>
            <h1 className="text-lg font-bold text-gray-900 dark:text-white">
              TYMR
            </h1>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Plan · Focus · Execute
            </p>
          </div>
        )}
        <button
          type="button"
          onClick={onToggleCollapsed}
          className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-white"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </button>
      </div>

      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-2 pb-4">
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const active = activeView === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onNavigate(id)}
              title={label}
              aria-label={label}
              aria-current={active ? 'page' : undefined}
              className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                collapsed ? 'justify-center px-2' : ''
              } ${
                active
                  ? 'bg-blue-50 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300'
                  : 'text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="truncate">{label}</span>}
            </button>
          );
        })}
      </nav>
    </aside>
  );
}

// ---------------------------------------------------------------------------
// Task list with drag-and-drop reordering
// ---------------------------------------------------------------------------

export interface TaskListProps {
  tasks: Task[];
  onToggle: (id: string, completed: boolean) => void | Promise<void>;
  onDelete: (id: string) => void | Promise<void>;
  onEdit: (task: Task) => void;
  onFocus: (task: Task) => void | Promise<void>;
  /** When provided, dragging a row persists the new order. */
  onReorder?: (orderedIds: string[]) => void | Promise<void>;
  emptyLabel?: string;
}

export function TaskList({
  tasks,
  onToggle,
  onDelete,
  onEdit,
  onFocus,
  onReorder,
  emptyLabel = 'No tasks yet',
}: TaskListProps) {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  // Never sort the prop array in place: build a sorted copy.
  const sortedTasks = useMemo(
    () =>
      [...tasks].sort(
        (a, b) =>
          (a.sort_order ?? 0) - (b.sort_order ?? 0) ||
          a.created_at.localeCompare(b.created_at),
      ),
    [tasks],
  );

  const finishDrag = useCallback(() => {
    setDraggedId(null);
    setOverId(null);
  }, []);

  const handleDrop = useCallback(
    (targetId: string) => {
      if (!onReorder || !draggedId || draggedId === targetId) {
        finishDrag();
        return;
      }
      const ids = sortedTasks.map((task) => task.id);
      const fromIndex = ids.indexOf(draggedId);
      const toIndex = ids.indexOf(targetId);
      if (fromIndex === -1 || toIndex === -1) {
        finishDrag();
        return;
      }
      const [moved] = ids.splice(fromIndex, 1);
      ids.splice(toIndex, 0, moved);
      finishDrag();
      void onReorder(ids);
    },
    [draggedId, finishDrag, onReorder, sortedTasks],
  );

  if (sortedTasks.length === 0) {
    return (
      <p className="rounded-md border border-dashed border-gray-200 px-3 py-6 text-center text-sm text-gray-400 dark:border-gray-700 dark:text-gray-500">
        {emptyLabel}
      </p>
    );
  }

  return (
    <ul className="space-y-2">
      {sortedTasks.map((task) => {
        const isDone = task.status === 'done';
        const isDragging = draggedId === task.id;
        const isOver = overId === task.id && draggedId !== task.id;
        return (
          <li
            key={task.id}
            draggable={Boolean(onReorder)}
            onDragStart={(event) => {
              if (!onReorder) return;
              event.dataTransfer.effectAllowed = 'move';
              event.dataTransfer.setData('text/plain', task.id);
              setDraggedId(task.id);
            }}
            onDragOver={(event) => {
              if (!onReorder) return;
              event.preventDefault();
              event.dataTransfer.dropEffect = 'move';
              if (overId !== task.id) setOverId(task.id);
            }}
            onDragLeave={() => {
              setOverId((current) => (current === task.id ? null : current));
            }}
            onDrop={(event) => {
              if (!onReorder) return;
              event.preventDefault();
              handleDrop(task.id);
            }}
            onDragEnd={finishDrag}
            className={`flex items-center justify-between gap-3 rounded-md border px-3 py-2 transition-colors ${
              isDragging ? 'opacity-50' : ''
            } ${
              isOver
                ? 'border-blue-400 bg-blue-50 dark:border-blue-500 dark:bg-blue-900/20'
                : 'border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800'
            } ${isDone ? 'opacity-70' : ''}`}
          >
            <div className="flex min-w-0 items-center gap-2">
              {onReorder && (
                <GripVertical
                  className="h-4 w-4 shrink-0 cursor-grab text-gray-300 dark:text-gray-600"
                  aria-hidden="true"
                />
              )}
              <input
                type="checkbox"
                checked={isDone}
                onChange={(event) => void onToggle(task.id, event.target.checked)}
                className="h-4 w-4 shrink-0 cursor-pointer rounded border-gray-400"
                aria-label={`Mark "${task.title}" as ${isDone ? 'not done' : 'done'}`}
              />
              <span
                className={`truncate text-sm ${
                  isDone
                    ? 'text-gray-400 line-through dark:text-gray-500'
                    : 'text-gray-800 dark:text-gray-100'
                }`}
                title={task.title}
              >
                {task.title}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <span
                className={`text-xs font-medium ${
                  PRIORITY_STYLES[task.priority]
                }`}
              >
                {task.priority}
              </span>
              {task.estimated_duration ? (
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  {task.estimated_duration}m
                </span>
              ) : null}
              <button
                type="button"
                onClick={() => void onFocus(task)}
                className="rounded p-1 text-purple-600 hover:bg-purple-50 dark:text-purple-400 dark:hover:bg-purple-900/30"
                aria-label={`Start focus session for ${task.title}`}
                title="Start focus session"
              >
                <Timer className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onEdit(task)}
                className="rounded p-1 text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-900/30"
                aria-label={`Edit ${task.title}`}
                title="Edit task"
              >
                <Pencil className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`Delete "${task.title}"?`)) {
                    void onDelete(task.id);
                  }
                }}
                className="rounded p-1 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/30"
                aria-label={`Delete ${task.title}`}
                title="Delete task"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

// ---------------------------------------------------------------------------
// Task creation modal
// ---------------------------------------------------------------------------

export interface TaskCreationFormProps {
  isOpen: boolean;
  defaultStatus?: TaskStatus;
  projects: Project[];
  onClose: () => void;
  onCreate: (input: CreateTaskInput) => Promise<void>;
  onCreateProject: (name: string) => Promise<Project | null>;
}

const inputClass =
  'w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white';
const labelClass =
  'mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300';

export function TaskCreationForm({
  isOpen,
  defaultStatus = 'inbox',
  projects,
  onClose,
  onCreate,
  onCreateProject,
}: TaskCreationFormProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TaskStatus>(defaultStatus);
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [projectId, setProjectId] = useState('');
  const [estimatedDuration, setEstimatedDuration] = useState('');
  const [newProjectName, setNewProjectName] = useState('');
  const [showNewProject, setShowNewProject] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setTitle('');
    setDescription('');
    setStatus(defaultStatus);
    setPriority('medium');
    setProjectId('');
    setEstimatedDuration('');
    setNewProjectName('');
    setShowNewProject(false);
    setFormError(null);
  }, [isOpen, defaultStatus]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setFormError('Title is required');
      return;
    }
    const duration = estimatedDuration.trim()
      ? Number.parseInt(estimatedDuration, 10)
      : null;
    if (duration !== null && (!Number.isFinite(duration) || duration < 0)) {
      setFormError('Estimated duration must be a positive number of minutes');
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      await onCreate({
        title: trimmedTitle,
        description: description.trim() ? description.trim() : null,
        status,
        priority,
        projectId: projectId || null,
        estimatedDuration: duration,
      });
      onClose();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Failed to create task');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateProject = async () => {
    const name = newProjectName.trim();
    if (!name) return;
    const project = await onCreateProject(name);
    if (project) {
      setProjectId(project.id);
      setNewProjectName('');
      setShowNewProject(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-task-title"
    >
      <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl dark:bg-gray-800">
        <div className="mb-4 flex items-center justify-between">
          <h2
            id="create-task-title"
            className="text-xl font-bold text-gray-900 dark:text-white"
          >
            Quick Add Task
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
          <div>
            <label htmlFor="task-title" className={labelClass}>
              Task Title
            </label>
            <input
              id="task-title"
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="What needs to be done?"
              className={inputClass}
              autoFocus
              required
            />
          </div>

          <div>
            <label htmlFor="task-description" className={labelClass}>
              Description
            </label>
            <textarea
              id="task-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={2}
              placeholder="Optional details"
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="task-status" className={labelClass}>
                Status
              </label>
              <select
                id="task-status"
                value={status}
                onChange={(event) => setStatus(event.target.value as TaskStatus)}
                className={inputClass}
              >
                {TASK_STATUSES.map((value) => (
                  <option key={value} value={value}>
                    {STATUS_LABELS[value]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="task-priority" className={labelClass}>
                Priority
              </label>
              <select
                id="task-priority"
                value={priority}
                onChange={(event) =>
                  setPriority(event.target.value as TaskPriority)
                }
                className={inputClass}
              >
                {TASK_PRIORITIES.map((value) => (
                  <option key={value} value={value}>
                    {value.charAt(0).toUpperCase() + value.slice(1)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="task-project" className={labelClass}>
              Project
            </label>
            <div className="flex gap-2">
              <select
                id="task-project"
                value={projectId}
                onChange={(event) => setProjectId(event.target.value)}
                className={inputClass}
              >
                <option value="">No project</option>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setShowNewProject((value) => !value)}
                className="shrink-0 rounded-md border border-gray-300 px-3 text-sm text-gray-600 hover:bg-gray-100 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700"
                aria-label="Create a new project"
                title="New project"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            {showNewProject && (
              <div className="mt-2 flex gap-2">
                <input
                  type="text"
                  value={newProjectName}
                  onChange={(event) => setNewProjectName(event.target.value)}
                  placeholder="Project name"
                  className={inputClass}
                  aria-label="New project name"
                />
                <button
                  type="button"
                  onClick={() => void handleCreateProject()}
                  className="shrink-0 rounded-md bg-gray-800 px-3 text-sm text-white hover:bg-gray-700 dark:bg-gray-600 dark:hover:bg-gray-500"
                >
                  Add
                </button>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="task-duration" className={labelClass}>
              Estimated Duration (minutes)
            </label>
            <input
              id="task-duration"
              type="number"
              min={0}
              max={480}
              value={estimatedDuration}
              onChange={(event) => setEstimatedDuration(event.target.value)}
              placeholder="e.g., 30"
              className={inputClass}
            />
          </div>

          {formError && (
            <p className="text-sm text-red-600 dark:text-red-400" role="alert">
              {formError}
            </p>
          )}

          <div className="flex gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 rounded-md bg-blue-600 px-4 py-2 font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
            >
              {submitting ? 'Adding…' : 'Add Task'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-md bg-gray-200 px-4 py-2 font-medium text-gray-800 transition-colors hover:bg-gray-300 dark:bg-gray-600 dark:text-gray-200 dark:hover:bg-gray-500"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Task edit modal
// ---------------------------------------------------------------------------

export interface TaskEditModalProps {
  task: Task | null;
  projects: Project[];
  onClose: () => void;
  onSave: (id: string, updates: UpdateTaskInput) => Promise<boolean>;
  onDelete: (id: string) => Promise<void>;
}

export function TaskEditModal({
  task,
  projects,
  onClose,
  onSave,
  onDelete,
}: TaskEditModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TaskStatus>('inbox');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [projectId, setProjectId] = useState('');
  const [estimatedDuration, setEstimatedDuration] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!task) return;
    setTitle(task.title);
    setDescription(task.description ?? '');
    setStatus(task.status);
    setPriority(task.priority);
    setProjectId(task.project_id ?? '');
    setEstimatedDuration(
      task.estimated_duration === null ? '' : String(task.estimated_duration),
    );
    setFormError(null);
  }, [task]);

  useEffect(() => {
    if (!task) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [task, onClose]);

  if (!task) return null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setFormError('Title is required');
      return;
    }
    const duration = estimatedDuration.trim()
      ? Number.parseInt(estimatedDuration, 10)
      : null;
    if (duration !== null && (!Number.isFinite(duration) || duration < 0)) {
      setFormError('Estimated duration must be a positive number of minutes');
      return;
    }

    const saved = await onSave(task.id, {
      title: trimmedTitle,
      description: description.trim() ? description.trim() : null,
      status,
      priority,
      projectId: projectId || null,
      estimatedDuration: duration,
    });
    if (saved) onClose();
    else setFormError('Failed to save task');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-task-title"
    >
      <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl dark:bg-gray-800">
        <div className="mb-4 flex items-center justify-between">
          <h2
            id="edit-task-title"
            className="text-xl font-bold text-gray-900 dark:text-white"
          >
            Edit Task
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
          <div>
            <label htmlFor="edit-task-title-input" className={labelClass}>
              Task Title
            </label>
            <input
              id="edit-task-title-input"
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className={inputClass}
              required
            />
          </div>

          <div>
            <label htmlFor="edit-task-description" className={labelClass}>
              Description
            </label>
            <textarea
              id="edit-task-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={2}
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="edit-task-status" className={labelClass}>
                Status
              </label>
              <select
                id="edit-task-status"
                value={status}
                onChange={(event) => setStatus(event.target.value as TaskStatus)}
                className={inputClass}
              >
                {TASK_STATUSES.map((value) => (
                  <option key={value} value={value}>
                    {STATUS_LABELS[value]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="edit-task-priority" className={labelClass}>
                Priority
              </label>
              <select
                id="edit-task-priority"
                value={priority}
                onChange={(event) =>
                  setPriority(event.target.value as TaskPriority)
                }
                className={inputClass}
              >
                {TASK_PRIORITIES.map((value) => (
                  <option key={value} value={value}>
                    {value.charAt(0).toUpperCase() + value.slice(1)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="edit-task-project" className={labelClass}>
                Project
              </label>
              <select
                id="edit-task-project"
                value={projectId}
                onChange={(event) => setProjectId(event.target.value)}
                className={inputClass}
              >
                <option value="">No project</option>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="edit-task-duration" className={labelClass}>
                Estimate (minutes)
              </label>
              <input
                id="edit-task-duration"
                type="number"
                min={0}
                max={480}
                value={estimatedDuration}
                onChange={(event) => setEstimatedDuration(event.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          {formError && (
            <p className="text-sm text-red-600 dark:text-red-400" role="alert">
              {formError}
            </p>
          )}

          <div className="flex items-center gap-3">
            <button
              type="submit"
              className="flex-1 rounded-md bg-blue-600 px-4 py-2 font-medium text-white transition-colors hover:bg-blue-700"
            >
              Save Changes
            </button>
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`Delete "${task.title}"?`)) {
                  void onDelete(task.id).then(() => onClose());
                }
              }}
              className="rounded-md border border-red-300 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 dark:border-red-700 dark:text-red-400 dark:hover:bg-red-900/30"
            >
              Delete
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
