import { useCallback, useEffect, useRef, useState } from 'react';
import type { Subtask, TaskNote } from '../../shared/schemas/task-schema';
import { getApi, toErrorMessage } from '../api';

export interface TaskExtras {
  subtasks: Subtask[];
  notes: TaskNote[];
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
  addSubtask: (title: string) => Promise<boolean>;
  toggleSubtask: (id: string, completed: boolean) => Promise<void>;
  deleteSubtask: (id: string) => Promise<void>;
  addNote: (content: string) => Promise<boolean>;
  updateNote: (id: string, content: string) => Promise<boolean>;
  deleteNote: (id: string) => Promise<void>;
}

/**
 * Loads real subtasks and notes for a task through the preload API and keeps
 * them in sync across windows via the `data:changed` broadcast. All mutations
 * are persisted in SQLite by the main process.
 */
export function useTaskExtras(taskId: string | null): TaskExtras {
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [notes, setNotes] = useState<TaskNote[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const taskIdRef = useRef(taskId);
  taskIdRef.current = taskId;

  const reload = useCallback(async () => {
    const id = taskIdRef.current;
    if (!id) {
      setSubtasks([]);
      setNotes([]);
      return;
    }
    try {
      const api = getApi();
      const [nextSubtasks, nextNotes] = await Promise.all([
        api.subtasks.list(id),
        api.notes.list(id),
      ]);
      if (taskIdRef.current !== id) return;
      setSubtasks(nextSubtasks);
      setNotes(nextNotes);
      setError(null);
    } catch (err) {
      setError(toErrorMessage(err));
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!taskId) {
      setSubtasks([]);
      setNotes([]);
      setError(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const api = getApi();
    void Promise.all([api.subtasks.list(taskId), api.notes.list(taskId)])
      .then(([nextSubtasks, nextNotes]) => {
        if (cancelled) return;
        setSubtasks(nextSubtasks);
        setNotes(nextNotes);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(toErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [taskId]);

  useEffect(() => {
    const api = getApi();
    return api.data.onChanged((event) => {
      if (!taskId) return;
      if (event.entity !== 'subtasks' && event.entity !== 'notes') return;
      if (event.taskId && event.taskId !== taskId) return;
      void reload();
    });
  }, [taskId, reload]);

  const addSubtask = useCallback(async (title: string): Promise<boolean> => {
    const id = taskIdRef.current;
    const trimmed = title.trim();
    if (!id || !trimmed) return false;
    try {
      const created = await getApi().subtasks.create({ taskId: id, title: trimmed });
      if (taskIdRef.current === id) {
        setSubtasks((current) =>
          current.some((item) => item.id === created.id)
            ? current
            : [...current, created],
        );
      }
      setError(null);
      return true;
    } catch (err) {
      setError(toErrorMessage(err));
      return false;
    }
  }, []);

  const toggleSubtask = useCallback(
    async (id: string, completed: boolean): Promise<void> => {
      try {
        const updated = await getApi().subtasks.toggle({ id, completed });
        setSubtasks((current) =>
          current.map((item) => (item.id === id ? updated : item)),
        );
        setError(null);
      } catch (err) {
        setError(toErrorMessage(err));
      }
    },
    [],
  );

  const deleteSubtask = useCallback(async (id: string): Promise<void> => {
    try {
      await getApi().subtasks.remove(id);
      setSubtasks((current) => current.filter((item) => item.id !== id));
      setError(null);
    } catch (err) {
      setError(toErrorMessage(err));
    }
  }, []);

  const addNote = useCallback(async (content: string): Promise<boolean> => {
    const id = taskIdRef.current;
    const trimmed = content.trim();
    if (!id || !trimmed) return false;
    try {
      const created = await getApi().notes.create({ taskId: id, content: trimmed });
      if (taskIdRef.current === id) {
        setNotes((current) =>
          current.some((item) => item.id === created.id)
            ? current
            : [...current, created],
        );
      }
      setError(null);
      return true;
    } catch (err) {
      setError(toErrorMessage(err));
      return false;
    }
  }, []);

  const updateNote = useCallback(
    async (id: string, content: string): Promise<boolean> => {
      const trimmed = content.trim();
      if (!trimmed) return false;
      try {
        const updated = await getApi().notes.update({ id, content: trimmed });
        setNotes((current) =>
          current.map((item) => (item.id === id ? updated : item)),
        );
        setError(null);
        return true;
      } catch (err) {
        setError(toErrorMessage(err));
        return false;
      }
    },
    [],
  );

  const deleteNote = useCallback(async (id: string): Promise<void> => {
    try {
      await getApi().notes.remove(id);
      setNotes((current) => current.filter((item) => item.id !== id));
      setError(null);
    } catch (err) {
      setError(toErrorMessage(err));
    }
  }, []);

  return {
    subtasks,
    notes,
    loading,
    error,
    reload,
    addSubtask,
    toggleSubtask,
    deleteSubtask,
    addNote,
    updateNote,
    deleteNote,
  };
}
