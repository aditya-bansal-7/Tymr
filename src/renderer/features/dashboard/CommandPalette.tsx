import {
  BarChart3,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  Folder,
  FolderOpen,
  Inbox,
  Layers,
  LayoutDashboard,
  ListTodo,
  Maximize2,
  Moon,
  Plus,
  Settings,
  Sun,
} from 'lucide-react';
import type { Project, Task } from '../../../shared/schemas/task-schema';
import { STATUS_LABELS } from '../../../shared/constants';
import type { AppView } from '../../lib/views';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from '../../components/ui/command';

export interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tasks: Task[];
  projects: Project[];
  isDark: boolean;
  focusActive: boolean;
  onNavigate: (view: AppView) => void;
  onOpenTask: (task: Task) => void;
  onNewTask: () => void;
  onToggleTheme: () => void;
  onOpenFocusWindow: () => void;
}

export function CommandPalette({
  open,
  onOpenChange,
  tasks,
  projects,
  isDark,
  focusActive,
  onNavigate,
  onOpenTask,
  onNewTask,
  onToggleTheme,
  onOpenFocusWindow,
}: CommandPaletteProps) {
  const run = (action: () => void) => {
    onOpenChange(false);
    action();
  };

  const sortedTasks = [...tasks].sort((a, b) => {
    const aDone = a.status === 'done' ? 1 : 0;
    const bDone = b.status === 'done' ? 1 : 0;
    return aDone - bDone;
  });

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Search tasks, projects, views, or actions…" />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>

        <CommandGroup heading="Navigate">
          <CommandItem onSelect={() => run(() => onNavigate({ kind: 'dashboard' }))}>
            <LayoutDashboard />
            Dashboard
          </CommandItem>
          <CommandItem onSelect={() => run(() => onNavigate({ kind: 'status', status: 'inbox' }))}>
            <Inbox />
            Inbox
          </CommandItem>
          <CommandItem onSelect={() => run(() => onNavigate({ kind: 'status', status: 'today' }))}>
            <CalendarDays />
            Today
          </CommandItem>
          <CommandItem onSelect={() => run(() => onNavigate({ kind: 'status', status: 'this_week' }))}>
            <CalendarRange />
            This Week
          </CommandItem>
          <CommandItem onSelect={() => run(() => onNavigate({ kind: 'status', status: 'backlog' }))}>
            <Layers />
            Backlog
          </CommandItem>
          <CommandItem onSelect={() => run(() => onNavigate({ kind: 'status', status: 'done' }))}>
            <CheckCircle2 />
            Completed tasks
          </CommandItem>
          <CommandItem onSelect={() => run(() => onNavigate({ kind: 'projects' }))}>
            <FolderOpen />
            Projects
          </CommandItem>
          <CommandItem onSelect={() => run(() => onNavigate({ kind: 'reports' }))}>
            <BarChart3 />
            Reports
          </CommandItem>
          <CommandItem onSelect={() => run(() => onNavigate({ kind: 'settings' }))}>
            <Settings />
            Settings
          </CommandItem>
        </CommandGroup>

        {projects.length > 0 ? (
          <>
            <CommandSeparator />
            <CommandGroup heading="Projects">
              {projects.map((project) => (
                <CommandItem
                  key={project.id}
                  value={`project ${project.name}`}
                  onSelect={() =>
                    run(() => onNavigate({ kind: 'project', projectId: project.id }))
                  }
                >
                  <Folder />
                  {project.name}
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        ) : null}

        <CommandSeparator />
        <CommandGroup heading="Tasks">
          {sortedTasks.slice(0, 80).map((task) => (
            <CommandItem
              key={task.id}
              value={`task ${task.title} ${STATUS_LABELS[task.status]}`}
              onSelect={() => run(() => onOpenTask(task))}
            >
              <ListTodo />
              <span className="min-w-0 flex-1 truncate">{task.title}</span>
              <span className="shrink-0 text-[11px] text-fg-subtle">
                {STATUS_LABELS[task.status]}
              </span>
            </CommandItem>
          ))}
        </CommandGroup>

        <CommandSeparator />
        <CommandGroup heading="Actions">
          <CommandItem onSelect={() => run(onNewTask)}>
            <Plus />
            New task
            <CommandShortcut>Ctrl N</CommandShortcut>
          </CommandItem>
          <CommandItem onSelect={() => run(onToggleTheme)}>
            {isDark ? <Sun /> : <Moon />}
            Switch to {isDark ? 'light' : 'dark'} theme
          </CommandItem>
          {focusActive ? (
            <CommandItem onSelect={() => run(onOpenFocusWindow)}>
              <Maximize2 />
              Open focus window
            </CommandItem>
          ) : null}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
