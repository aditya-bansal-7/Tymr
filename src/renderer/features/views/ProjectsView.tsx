import { useState, type FormEvent } from 'react';
import { CheckCircle2, ChevronRight, FolderOpen, FolderPlus, Plus } from 'lucide-react';
import type { Project, Task } from '../../../shared/schemas/task-schema';
import { cn } from '../../lib/cn';
import { formatMinutes } from '../../lib/format';
import { PROJECT_COLORS } from '../../lib/task-meta';
import { EmptyState } from '../../components/EmptyState';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';

export interface ProjectsViewProps {
  projects: Project[];
  tasks: Task[];
  error: string | null;
  onAddProject: (name: string, color?: string) => Promise<Project | null>;
  onOpenProject: (projectId: string) => void;
}

export function ProjectsView({
  projects,
  tasks,
  error,
  onAddProject,
  onOpenProject,
}: ProjectsViewProps) {
  const [name, setName] = useState('');
  const [color, setColor] = useState<string>(PROJECT_COLORS[0]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || submitting) {
      if (!trimmed) setFormError('Project name is required.');
      return;
    }
    setSubmitting(true);
    const project = await onAddProject(trimmed, color);
    setSubmitting(false);
    if (project) {
      setName('');
      setFormError(null);
      setColor(PROJECT_COLORS[projects.length % PROJECT_COLORS.length]);
    } else {
      setFormError('A project with that name already exists or could not be created.');
    }
  };

  const stats = projects.map((project) => {
    const projectTasks = tasks.filter((task) => task.project_id === project.id);
    const done = projectTasks.filter((task) => task.status === 'done').length;
    const tracked = projectTasks.reduce(
      (sum, task) => sum + (task.actual_duration ?? 0),
      0,
    );
    return {
      project,
      total: projectTasks.length,
      open: projectTasks.length - done,
      done,
      tracked,
    };
  });

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-[22px] font-semibold tracking-tight text-fg">Projects</h2>
        <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-fg-muted">
          Group related tasks into projects, then focus through a project in one
          continuous session.
        </p>
      </div>

      <form
        onSubmit={(event) => void handleSubmit(event)}
        className="rounded-xl border border-border bg-surface p-4 shadow-xs"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-subtle text-fg-subtle">
            <FolderPlus className="h-4 w-4" />
          </span>
          <Input
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              if (formError) setFormError(null);
            }}
            placeholder="New project name"
            aria-label="New project name"
            maxLength={120}
            className="h-9 min-w-[200px] flex-1"
          />
          <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Project color">
            {PROJECT_COLORS.map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={color === option}
                aria-label={`Project color ${option}`}
                onClick={() => setColor(option)}
                className={cn(
                  'h-5 w-5 rounded-full transition-transform duration-150 hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
                  color === option && 'ring-2 ring-ring/60 ring-offset-2 ring-offset-surface',
                )}
                style={{ backgroundColor: option }}
              />
            ))}
          </div>
          <Button type="submit" variant="primary" size="sm" className="h-9" disabled={!name.trim() || submitting}>
            <Plus />
            {submitting ? 'Creating…' : 'Create project'}
          </Button>
        </div>
        {formError ? (
          <p className="mt-2 text-[12px] text-danger" role="alert">
            {formError}
          </p>
        ) : error ? (
          <p className="mt-2 text-[12px] text-danger" role="alert">
            {error}
          </p>
        ) : null}
      </form>

      {stats.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border-strong bg-surface/50">
          <EmptyState
            icon={FolderOpen}
            title="No projects yet"
            description="Create your first project above to organise related tasks and focus through them together."
          />
        </div>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface shadow-xs">
          {stats.map(({ project, total, open, done, tracked }) => (
            <li key={project.id}>
              <button
                type="button"
                onClick={() => onOpenProject(project.id)}
                className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-subtle/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/35"
              >
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                  style={{ backgroundColor: `${project.color}1f`, color: project.color }}
                  aria-hidden="true"
                >
                  <FolderOpen className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-medium text-fg">
                    {project.name}
                  </span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-2.5 text-[11.5px] text-fg-subtle">
                    <span className="tabular-nums">
                      {open} open · {total} total
                    </span>
                    {done > 0 ? (
                      <span className="inline-flex items-center gap-1 text-success">
                        <CheckCircle2 className="h-3 w-3" />
                        {done} done
                      </span>
                    ) : null}
                    {tracked > 0 ? <span>{formatMinutes(tracked)} tracked</span> : null}
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-fg-subtle" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
