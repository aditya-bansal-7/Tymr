import { create } from 'zustand';
import type {
  ApplyTemplateInput,
  CreateTemplateInput,
  CreateTemplateTaskInput,
  UpdateTemplateInput,
  UpdateTemplateTaskInput,
} from '../../shared/ipc';
import type { Task, TaskTemplate, TemplateTask } from '../../shared/schemas/task-schema';
import { getApi, toErrorMessage } from '../api';

export type TemplateWithTasks = TaskTemplate & { tasks: TemplateTask[] };

interface TemplateStore {
  templates: TemplateWithTasks[];
  loading: boolean;
  error: string | null;

  refresh: (silent?: boolean) => Promise<void>;
  createTemplate: (input: CreateTemplateInput) => Promise<TaskTemplate | null>;
  updateTemplate: (id: string, updates: UpdateTemplateInput) => Promise<boolean>;
  deleteTemplate: (id: string) => Promise<boolean>;
  duplicateTemplate: (id: string) => Promise<TemplateWithTasks | null>;
  reorderTemplates: (orderedIds: string[]) => Promise<void>;

  createTemplateTask: (input: CreateTemplateTaskInput) => Promise<TemplateTask | null>;
  updateTemplateTask: (id: string, updates: UpdateTemplateTaskInput) => Promise<boolean>;
  deleteTemplateTask: (id: string) => Promise<boolean>;
  reorderTemplateTasks: (templateId: string, orderedIds: string[]) => Promise<void>;

  applyTemplate: (
    input: ApplyTemplateInput,
  ) => Promise<{ created: Task[]; alreadyApplied: boolean } | null>;
}

export const useTemplateStore = create<TemplateStore>()((set, get) => ({
  templates: [],
  loading: false,
  error: null,

  refresh: async (silent = false) => {
    if (!silent) set({ loading: true, error: null });
    try {
      const templates = await getApi().templates.list();
      set({ templates, loading: false, error: null });
    } catch (error) {
      set({ loading: false, error: toErrorMessage(error) });
    }
  },

  createTemplate: async (input) => {
    try {
      const created = await getApi().templates.create(input);
      await get().refresh(true);
      return created;
    } catch (error) {
      set({ error: toErrorMessage(error) });
      return null;
    }
  },

  updateTemplate: async (id, updates) => {
    try {
      await getApi().templates.update(id, updates);
      await get().refresh(true);
      return true;
    } catch (error) {
      set({ error: toErrorMessage(error) });
      return false;
    }
  },

  deleteTemplate: async (id) => {
    try {
      await getApi().templates.remove(id);
      await get().refresh(true);
      return true;
    } catch (error) {
      set({ error: toErrorMessage(error) });
      return false;
    }
  },

  duplicateTemplate: async (id) => {
    try {
      const copy = await getApi().templates.duplicate(id);
      await get().refresh(true);
      return copy;
    } catch (error) {
      set({ error: toErrorMessage(error) });
      return null;
    }
  },

  reorderTemplates: async (orderedIds) => {
    try {
      await getApi().templates.reorder(orderedIds);
      await get().refresh(true);
    } catch (error) {
      set({ error: toErrorMessage(error) });
    }
  },

  createTemplateTask: async (input) => {
    try {
      const created = await getApi().templates.createTask(input);
      await get().refresh(true);
      return created;
    } catch (error) {
      set({ error: toErrorMessage(error) });
      return null;
    }
  },

  updateTemplateTask: async (id, updates) => {
    try {
      await getApi().templates.updateTask(id, updates);
      await get().refresh(true);
      return true;
    } catch (error) {
      set({ error: toErrorMessage(error) });
      return false;
    }
  },

  deleteTemplateTask: async (id) => {
    try {
      await getApi().templates.removeTask(id);
      await get().refresh(true);
      return true;
    } catch (error) {
      set({ error: toErrorMessage(error) });
      return false;
    }
  },

  reorderTemplateTasks: async (templateId, orderedIds) => {
    try {
      await getApi().templates.reorderTasks(templateId, orderedIds);
      await get().refresh(true);
    } catch (error) {
      set({ error: toErrorMessage(error) });
    }
  },

  applyTemplate: async (input) => {
    try {
      const res = await getApi().templates.apply(input);
      await get().refresh(true);
      return res;
    } catch (error) {
      set({ error: toErrorMessage(error) });
      return null;
    }
  },
}));
