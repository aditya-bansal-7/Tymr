import { useEffect, useRef, useState } from 'react';
import type { Task } from '../../shared/schemas/task-schema';
import { getApi, toErrorMessage } from '../api';

export interface TaskDetails {
  task: Task | null;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
}

/**
 * Loads a single task through the preload API and keeps it fresh when the
 * main process broadcasts task changes (e.g. focus completion updating
 * actual_duration, or edits made in the dashboard window).
 */
export function useTask(taskId: string | null): TaskDetails {
  const [task, setTask] = useState<Task | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const taskIdRef = useRef(taskId);
  taskIdRef.current = taskId;

  const reload = async (): Promise<void> => {
    const id = taskIdRef.current;
    if (!id) {
      setTask(null);
      return;
    }
    try {
      const next = await getApi().tasks.get(id);
      if (taskIdRef.current !== id) return;
      setTask(next);
      setError(null);
    } catch (err) {
      setError(toErrorMessage(err));
    }
  };

  useEffect(() => {
    let cancelled = false;
    if (!taskId) {
      setTask(null);
      setError(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    void getApi()
      .tasks.get(taskId)
      .then((next) => {
        if (cancelled) return;
        setTask(next);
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
      if (event.entity !== 'tasks') return;
      const id = taskIdRef.current;
      if (!id) return;
      void api.tasks
        .get(id)
        .then((next) => {
          if (taskIdRef.current === id) setTask(next);
        })
        .catch(() => {
          // Keep the last known task; a transient failure should not blank UI.
        });
    });
  }, [taskId]);

  return { task, loading, error, reload };
}
