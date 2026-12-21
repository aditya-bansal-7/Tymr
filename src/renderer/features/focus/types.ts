import type {
  FocusContextInfo,
  FocusTaskRef,
} from '../../../shared/ipc';

export interface CompletedInfo {
  taskId: string;
  taskTitle: string | null;
  elapsedTime: number;
  targetDuration: number;
  context: FocusContextInfo | null;
  nextTask: FocusTaskRef | null;
}
