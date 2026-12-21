import { useState, type DragEvent, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { formatMinutes } from '../../lib/format';
import { sortTasks } from '../../stores/task-store';
import type { Project, Task } from '../../../shared/schemas/task-schema';
import { TaskRow } from './TaskRow';

export interface TaskListProps {
  tasks: Task[];
  projects: Project[];
  activeFocusTaskId?: string | null;
  onToggle: (id: string, completed: boolean) => void | Promise<void>;
  onOpen: (task: Task) => void;
  onFocus: (task: Task) => void | Promise<void>;
  onDelete: (task: Task) => void | Promise<void>;
  onMove: (task: Task, status: Task['status']) => void | Promise<void>;
  /** When provided, dragging a row persists the new order. */
  onReorder?: (orderedIds: string[]) => void | Promise<void>;
  emptyState?: ReactNode;
}

export function TaskList({
  tasks,
  projects,
  activeFocusTaskId = null,
  onToggle,
  onOpen,
  onFocus,
  onDelete,
  onMove,
  onReorder,
  emptyState,
}: TaskListProps) {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  const sortedTasks = sortTasks(tasks);
  const projectById = new Map(projects.map((project) => [project.id, project]));

  const finishDrag = () => {
    setDraggedId(null);
    setOverId(null);
  };

  const handleDrop = (targetId: string) => {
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
  };

  if (sortedTasks.length === 0) {
    return <>{emptyState ?? null}</>;
  }

  return (
    <ul className="divide-y divide-border/70">
      <AnimatePresence initial={false}>
        {sortedTasks.map((task) => (
          <motion.li
            key={task.id}
            initial={false}
            exit={{ opacity: 0, x: -10, transition: { duration: 0.16, ease: 'easeOut' } }}
            className="relative"
          >
            <TaskRow
              task={task}
              project={task.project_id ? projectById.get(task.project_id) ?? null : null}
              isFocusing={activeFocusTaskId === task.id}
              draggable={Boolean(onReorder)}
              isDragging={draggedId === task.id}
              isOver={overId === task.id && draggedId !== task.id}
              onToggle={onToggle}
              onOpen={onOpen}
              onFocus={onFocus}
              onDelete={onDelete}
              onMove={onMove}
              onDragStart={(event: DragEvent<HTMLDivElement>) => {
                event.dataTransfer.effectAllowed = 'move';
                event.dataTransfer.setData('text/plain', task.id);
                setDraggedId(task.id);
              }}
              onDragOver={(event: DragEvent<HTMLDivElement>) => {
                event.preventDefault();
                event.dataTransfer.dropEffect = 'move';
                if (overId !== task.id) setOverId(task.id);
              }}
              onDrop={(event: DragEvent<HTMLDivElement>) => {
                event.preventDefault();
                handleDrop(task.id);
              }}
              onDragEnd={finishDrag}
            />
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}

/** Compact summary string used in list headers ("3 tasks · 1h 20m estimated"). */
export function summarizeTasks(tasks: Task[]): string {
  const count = tasks.length;
  const estimate = tasks.reduce(
    (sum, task) => sum + (task.estimated_duration ?? 0),
    0,
  );
  const parts = [`${count} ${count === 1 ? 'task' : 'tasks'}`];
  if (estimate > 0) parts.push(`${formatMinutes(estimate)} estimated`);
  return parts.join(' · ');
}
