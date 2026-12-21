import { useEffect, useState, type FormEvent } from 'react';
import {
  STATUS_LABELS,
  TASK_PRIORITIES,
  TASK_STATUSES,
  type TaskPriority,
  type TaskStatus,
} from '../../../shared/constants';
import type { CreateTaskInput } from '../../../shared/ipc';
import type { Project } from '../../../shared/schemas/task-schema';
import { PRIORITY_META } from '../../lib/task-meta';
import { Button } from '../../components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../components/ui/dialog';
import { Input, Textarea } from '../../components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../components/ui/select';

export interface TaskCreateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultStatus?: TaskStatus;
  defaultProjectId?: string | null;
  projects: Project[];
  onCreate: (input: CreateTaskInput) => Promise<boolean>;
}

const NO_PROJECT = '__none__';

export function TaskCreateDialog({
  open,
  onOpenChange,
  defaultStatus = 'inbox',
  defaultProjectId = null,
  projects,
  onCreate,
}: TaskCreateDialogProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TaskStatus>(defaultStatus);
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [projectId, setProjectId] = useState<string>(defaultProjectId ?? NO_PROJECT);
  const [dueDate, setDueDate] = useState('');
  const [estimate, setEstimate] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle('');
    setDescription('');
    setStatus(defaultStatus);
    setPriority('medium');
    setProjectId(defaultProjectId ?? NO_PROJECT);
    setDueDate('');
    setEstimate('');
    setSubmitting(false);
  }, [open, defaultStatus, defaultProjectId]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || submitting) return;
    const parsedEstimate = estimate.trim() ? Number.parseInt(estimate, 10) : null;
    const safeEstimate =
      parsedEstimate !== null && Number.isFinite(parsedEstimate) && parsedEstimate >= 0
        ? parsedEstimate
        : null;
    setSubmitting(true);
    const ok = await onCreate({
      title: trimmed,
      description: description.trim() ? description.trim() : null,
      status,
      priority,
      projectId: projectId === NO_PROJECT ? null : projectId,
      dueDate: dueDate || null,
      estimatedDuration: safeEstimate,
    });
    setSubmitting(false);
    if (ok) onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[480px]">
        <DialogHeader>
          <DialogTitle>New task</DialogTitle>
          <DialogDescription>
            Capture the task now — you can add details, subtasks and notes later.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="new-task-title" className="text-[12px] font-medium text-fg-muted">
              Title
            </label>
            <Input
              id="new-task-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="What needs to be done?"
              autoFocus
              maxLength={500}
              required
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="new-task-description" className="text-[12px] font-medium text-fg-muted">
              Description
            </label>
            <Textarea
              id="new-task-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Optional details"
              rows={2}
              className="min-h-[60px]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[12px] font-medium text-fg-muted">Status</label>
              <Select value={status} onValueChange={(value) => setStatus(value as TaskStatus)}>
                <SelectTrigger aria-label="Status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TASK_STATUSES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {STATUS_LABELS[value]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <label className="text-[12px] font-medium text-fg-muted">Priority</label>
              <Select
                value={priority}
                onValueChange={(value) => setPriority(value as TaskPriority)}
              >
                <SelectTrigger aria-label="Priority">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TASK_PRIORITIES.map((value) => (
                    <SelectItem key={value} value={value}>
                      <span className="inline-flex items-center gap-2">
                        <span className={`h-1.5 w-1.5 rounded-full ${PRIORITY_META[value].dot}`} />
                        {PRIORITY_META[value].label}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[12px] font-medium text-fg-muted">Project</label>
              <Select value={projectId} onValueChange={setProjectId}>
                <SelectTrigger aria-label="Project">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_PROJECT}>No project</SelectItem>
                  {projects.map((project) => (
                    <SelectItem key={project.id} value={project.id}>
                      {project.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="new-task-due" className="text-[12px] font-medium text-fg-muted">
                Due date
              </label>
              <Input
                id="new-task-due"
                type="date"
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="new-task-estimate" className="text-[12px] font-medium text-fg-muted">
              Estimate (minutes)
            </label>
            <Input
              id="new-task-estimate"
              type="number"
              min={0}
              max={43200}
              value={estimate}
              onChange={(event) => setEstimate(event.target.value)}
              placeholder="Defaults to 25 minutes for focus"
              className="w-40"
            />
          </div>

          <DialogFooter>
            <Button type="submit" variant="primary" disabled={!title.trim() || submitting}>
              {submitting ? 'Creating…' : 'Create task'}
            </Button>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
