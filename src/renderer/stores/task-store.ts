import { create } from 'zustand';
import type { Project, Task } from '../../shared/schemas/task-schema';
import type { CreateTaskInput, UpdateTaskInput } from '../../shared/ipc';
import { TASK_STATUSES, type TaskStatus } from '../../shared/constants';
import { getApi, toErrorMessage } from '../api';

const statusRank = (status: TaskStatus): number =>
  TASK_STATUSES.indexOf(status);

export function sortTasks(list: Task[]): Task[] {
  return [...list].sort((a, b) => {
    const byStatus = statusRank(a.status) - statusRank(b.status);
    if (byStatus !== 0) return byStatus;
    const byOrder = (a.sort_order ?? 0) - (b.sort_order ?? 0);
    if (byOrder !== 0) return byOrder;
    return a.created_at.localeCompare(b.created_at);
  });
}

const replaceTask = (tasks: Task[], updated: Task): Task[] =>
  sortTasks(tasks.map((task) => (task.id === updated.id ? updated : task)));

interface TaskStore {
  tasks: Task[];
  projects: Project[];
  loading: boolean;
  error: string | null;
  /** Reloads tasks and projects. `silent` skips the loading flag/skeleton. */
  refresh: (silent?: boolean) => Promise<void>;
  refreshProjects: () => Promise<void>;
  addTask: (input: CreateTaskInput) => Promise<Task | null>;
  updateTask: (id: string, updates: UpdateTaskInput) => Promise<boolean>;
  toggleTask: (id: string, completed: boolean) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  reorderTasks: (status: TaskStatus, orderedIds: string[]) => Promise<void>;
  addProject: (name: string, color?: string) => Promise<Project | null>;
  clearError: () => void;
}

export const useTaskStore = create<TaskStore>()((set, get) => ({
  tasks: [],
  projects: [],
  loading: true,
  error: null,

  refresh: async (silent = false) => {
    if (!silent) set({ loading: true, error: null });
    try {
      const api = getApi();
      const [tasks, projects] = await Promise.all([
        api.tasks.list(),
        api.projects.list(),
      ]);
      set({ tasks: sortTasks(tasks), projects, loading: false, error: null });
    } catch (error) {
      set({ error: toErrorMessage(error), loading: false });
    }
  },

  refreshProjects: async () => {
    try {
      const projects = await getApi().projects.list();
      set({ projects });
    } catch (error) {
      set({ error: toErrorMessage(error) });
    }
  },

  addTask: async (input) => {
    try {
      const task = await getApi().tasks.create(input);
      set((state) => ({
        tasks: sortTasks([...state.tasks, task]),
        error: null,
      }));
      return task;
    } catch (error) {
      set({ error: toErrorMessage(error) });
      return null;
    }
  },

  updateTask: async (id, updates) => {
    try {
      const updated = await getApi().tasks.update(id, updates);
      set((state) => ({
        tasks: replaceTask(state.tasks, updated),
        error: null,
      }));
      return true;
    } catch (error) {
      set({ error: toErrorMessage(error) });
      return false;
    }
  },

  toggleTask: async (id, completed) => {
    try {
      const updated = await getApi().tasks.toggle(id, completed);
      set((state) => ({
        tasks: replaceTask(state.tasks, updated),
        error: null,
      }));
    } catch (error) {
      set({ error: toErrorMessage(error) });
    }
  },

  deleteTask: async (id) => {
    try {
      await getApi().tasks.remove(id);
      set((state) => ({
        tasks: state.tasks.filter((task) => task.id !== id),
        error: null,
      }));
    } catch (error) {
      set({ error: toErrorMessage(error) });
    }
  },

  reorderTasks: async (status, orderedIds) => {
    const previous = get().tasks;

    // Optimistic update so drag-and-drop feels immediate.
    const optimistic = new Map<string, number>();
    orderedIds.forEach((id, index) => optimistic.set(id, index));
    set({
      tasks: sortTasks(
        previous.map((task) =>
          optimistic.has(task.id)
            ? { ...task, sort_order: optimistic.get(task.id) ?? task.sort_order }
            : task,
        ),
      ),
      error: null,
    });

    try {
      const updated = await getApi().tasks.reorder(status, orderedIds);
      const byId = new Map(updated.map((task) => [task.id, task]));
      set((state) => ({
        tasks: sortTasks(
          state.tasks.map((task) => byId.get(task.id) ?? task),
        ),
      }));
    } catch (error) {
      // Revert to the last known persisted state.
      set({ tasks: previous, error: toErrorMessage(error) });
      void get().refresh(true);
    }
  },

  addProject: async (name, color) => {
    try {
      const project = await getApi().projects.create({ name, color });
      set((state) => ({ projects: [...state.projects, project], error: null }));
      return project;
    } catch (error) {
      const message = toErrorMessage(error);
      // If the project already exists, select the existing one.
      const existing = get().projects.find(
        (project) => project.name.toLowerCase() === name.trim().toLowerCase(),
      );
      if (existing) {
        set({ error: null });
        return existing;
      }
      set({ error: message });
      return null;
    }
  },

  clearError: () => set({ error: null }),
}));
