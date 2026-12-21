import { useMemo, type ComponentType } from 'react';
import {
  BarChart3,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  ChevronLeft,
  FolderOpen,
  Inbox,
  Layers,
  LayoutDashboard,
  Maximize2,
  Pause,
  Play,
  Plus,
  Settings,
  Timer,
} from 'lucide-react';
import type { TaskStatus } from '../../../shared/constants';
import type { FocusTimerState } from '../../../shared/ipc';
import type { Project, Task } from '../../../shared/schemas/task-schema';
import { cn } from '../../lib/cn';
import { formatClock } from '../../lib/format';
import { viewKey, type AppView } from '../../lib/views';
import { Button } from '../../components/ui/button';
import { SimpleTooltip } from '../../components/ui/tooltip';

interface NavItem {
  view: AppView;
  label: string;
  Icon: ComponentType<{ className?: string }>;
  count?: number;
}

function NavButton({
  active,
  collapsed,
  Icon,
  label,
  count,
  onClick,
}: {
  active: boolean;
  collapsed: boolean;
  Icon: ComponentType<{ className?: string }>;
  label: string;
  count?: number;
  onClick: () => void;
}) {
  const button = (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      aria-label={collapsed ? label : undefined}
      className={cn(
        'group flex h-8 w-full items-center gap-2.5 whitespace-nowrap rounded-md px-2.5 text-[13px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40',
        collapsed && 'justify-center px-0',
        active
          ? 'bg-accent-soft text-accent'
          : 'text-fg-muted hover:bg-surface-subtle hover:text-fg',
      )}
    >
      <Icon
        className={cn(
          'h-4 w-4 shrink-0 transition-colors',
          active ? 'text-accent' : 'text-fg-subtle group-hover:text-fg-muted',
        )}
      />
      {!collapsed ? <span className="truncate">{label}</span> : null}
      {!collapsed && count !== undefined && count > 0 ? (
        <span
          className={cn(
            'ml-auto text-[11px] tabular-nums',
            active ? 'text-accent/80' : 'text-fg-subtle',
          )}
        >
          {count}
        </span>
      ) : null}
    </button>
  );

  if (!collapsed) return button;
  return (
    <SimpleTooltip label={label} side="right">
      {button}
    </SimpleTooltip>
  );
}

export interface SidebarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  projects: Project[];
  tasks: Task[];
  focus: FocusTimerState;
  onOpenFocusWindow: () => void;
  onFocusPauseResume: () => void;
}

export function Sidebar({
  activeView,
  onNavigate,
  collapsed,
  onToggleCollapsed,
  projects,
  tasks,
  focus,
  onOpenFocusWindow,
  onFocusPauseResume,
}: SidebarProps) {
  const counts = useMemo(() => {
    const byStatus: Record<TaskStatus, number> = {
      inbox: 0,
      backlog: 0,
      this_week: 0,
      today: 0,
      done: 0,
    };
    const byProject = new Map<string, number>();
    for (const task of tasks) {
      if (task.status === 'done') {
        byStatus.done += 1;
        continue;
      }
      byStatus[task.status] += 1;
      if (task.project_id) {
        byProject.set(task.project_id, (byProject.get(task.project_id) ?? 0) + 1);
      }
    }
    return { byStatus, byProject };
  }, [tasks]);

  const currentKey = viewKey(activeView);
  const isLive = focus.status === 'active' || focus.status === 'paused';
  const isActive = focus.status === 'active';

  const primaryItems: NavItem[] = [
    { view: { kind: 'dashboard' }, label: 'Dashboard', Icon: LayoutDashboard },
    {
      view: { kind: 'status', status: 'inbox' },
      label: 'Inbox',
      Icon: Inbox,
      count: counts.byStatus.inbox,
    },
    {
      view: { kind: 'status', status: 'today' },
      label: 'Today',
      Icon: CalendarDays,
      count: counts.byStatus.today,
    },
    {
      view: { kind: 'status', status: 'this_week' },
      label: 'This Week',
      Icon: CalendarRange,
      count: counts.byStatus.this_week,
    },
    {
      view: { kind: 'status', status: 'backlog' },
      label: 'Backlog',
      Icon: Layers,
      count: counts.byStatus.backlog,
    },
  ];

  const bottomItems: NavItem[] = [
    { view: { kind: 'reports' }, label: 'Reports', Icon: BarChart3 },
    { view: { kind: 'settings' }, label: 'Settings', Icon: Settings },
  ];

  return (
    <aside
      className={cn(
        'flex h-full shrink-0 flex-col overflow-hidden border-r border-border bg-surface transition-[width] duration-200 ease-out',
        collapsed ? 'w-[58px]' : 'w-[236px]',
      )}
      aria-label="Sidebar navigation"
    >
      <div
        className={cn(
          'flex h-12 shrink-0 items-center gap-2 border-b border-border px-3',
          collapsed && 'justify-center px-0',
        )}
      >
        {collapsed ? (
          <button
            type="button"
            onClick={onToggleCollapsed}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-accent text-[11px] font-bold tracking-tight text-accent-fg transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            aria-label="Expand sidebar"
            title="Expand sidebar (Ctrl+B)"
          >
            T
          </button>
        ) : (
          <>
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-accent text-[11px] font-bold tracking-tight text-accent-fg">
              T
            </div>
            <span className="min-w-0 flex-1 truncate text-[14px] font-semibold tracking-tight text-fg">
              TYMR
            </span>
            <button
              type="button"
              onClick={onToggleCollapsed}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-fg-subtle transition-colors hover:bg-surface-subtle hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
              aria-label="Collapse sidebar"
              title="Collapse sidebar (Ctrl+B)"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          </>
        )}
      </div>

      <nav className="scrollbar-none min-h-0 flex-1 space-y-0.5 overflow-y-auto overflow-x-hidden px-2 py-2.5">
        {primaryItems.map((item) => (
          <NavButton
            key={viewKey(item.view)}
            active={currentKey === viewKey(item.view)}
            collapsed={collapsed}
            Icon={item.Icon}
            label={item.label}
            count={item.count}
            onClick={() => onNavigate(item.view)}
          />
        ))}

        <div className="pt-3">
          {!collapsed ? (
            <div className="flex items-center justify-between px-2.5 pb-1">
              <button
                type="button"
                onClick={() => onNavigate({ kind: 'projects' })}
                className="text-[10px] font-semibold uppercase tracking-wider text-fg-subtle transition-colors hover:text-fg-muted"
              >
                Projects
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ kind: 'projects' })}
                className="flex h-5 w-5 items-center justify-center rounded-sm text-fg-subtle transition-colors hover:bg-surface-subtle hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                aria-label="Manage projects"
                title="All projects"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div className="mx-auto mb-1.5 h-px w-6 bg-border" aria-hidden="true" />
          )}

          <div className="space-y-0.5">
            {collapsed ? (
              <NavButton
                active={activeView.kind === 'projects' || activeView.kind === 'project'}
                collapsed
                Icon={FolderOpen}
                label="Projects"
                onClick={() => onNavigate({ kind: 'projects' })}
              />
            ) : projects.length === 0 ? (
              <button
                type="button"
                onClick={() => onNavigate({ kind: 'projects' })}
                className="flex h-8 w-full items-center gap-2.5 whitespace-nowrap rounded-md px-2.5 text-left text-[12.5px] text-fg-subtle transition-colors hover:bg-surface-subtle hover:text-fg-muted"
              >
                <FolderOpen className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">No projects yet</span>
              </button>
            ) : (
              projects.map((project) => {
                const key = `project:${project.id}`;
                const active = currentKey === key;
                const count = counts.byProject.get(project.id) ?? 0;
                return (
                  <button
                    key={project.id}
                    type="button"
                    onClick={() =>
                      onNavigate({ kind: 'project', projectId: project.id })
                    }
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex h-8 w-full items-center gap-2.5 whitespace-nowrap rounded-md px-2.5 text-[13px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40',
                      active
                        ? 'bg-accent-soft text-accent'
                        : 'text-fg-muted hover:bg-surface-subtle hover:text-fg',
                    )}
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: project.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{project.name}</span>
                    {count > 0 ? (
                      <span
                        className={cn(
                          'ml-auto text-[11px] tabular-nums',
                          active ? 'text-accent/80' : 'text-fg-subtle',
                        )}
                      >
                        {count}
                      </span>
                    ) : null}
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="pt-2">
          <NavButton
            active={currentKey === 'status:done'}
            collapsed={collapsed}
            Icon={CheckCircle2}
            label="Completed tasks"
            count={counts.byStatus.done}
            onClick={() => onNavigate({ kind: 'status', status: 'done' })}
          />
        </div>
      </nav>

      <div className="shrink-0 space-y-0.5 border-t border-border px-2 py-2">
        {isLive ? (
          collapsed ? (
            <div className="flex justify-center pb-1">
              <SimpleTooltip
                label={`${isActive ? 'Focusing' : 'Paused'}: ${focus.taskTitle ?? 'Focus'} · ${formatClock(focus.remainingTime)}`}
                side="right"
              >
                <button
                  type="button"
                  onClick={onOpenFocusWindow}
                  className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-accent/30 bg-accent-soft text-accent transition-colors hover:bg-accent/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                  aria-label="Open focus window"
                >
                  <Timer className="h-4 w-4" />
                  <span className="absolute right-1 top-1 h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
                </button>
              </SimpleTooltip>
            </div>
          ) : (
            <div className="mb-1.5 rounded-lg border border-border bg-surface-subtle/50 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={cn(
                    'flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider',
                    isActive ? 'text-accent' : 'text-warning',
                  )}
                >
                  <span
                    className={cn(
                      'h-1.5 w-1.5 rounded-full',
                      isActive ? 'animate-pulse bg-accent' : 'bg-warning',
                    )}
                  />
                  {isActive ? 'Focusing' : 'Paused'}
                </span>
                <span className="text-[13px] font-semibold tabular-nums text-fg">
                  {formatClock(focus.remainingTime)}
                </span>
              </div>
              <p
                className="mt-1 truncate text-[12px] font-medium text-fg"
                title={focus.taskTitle ?? undefined}
              >
                {focus.taskTitle ?? 'Focus session'}
              </p>
              <div className="mt-2 flex gap-1.5">
                <Button
                  size="xs"
                  variant="secondary"
                  className="h-7 flex-1 text-[11px]"
                  onClick={onOpenFocusWindow}
                >
                  <Maximize2 />
                  Open
                </Button>
                <Button
                  size="icon-xs"
                  variant="secondary"
                  className="h-7 w-7"
                  onClick={onFocusPauseResume}
                  aria-label={isActive ? 'Pause focus' : 'Resume focus'}
                  title={isActive ? 'Pause focus' : 'Resume focus'}
                >
                  {isActive ? <Pause /> : <Play />}
                </Button>
              </div>
            </div>
          )
        ) : null}

        {bottomItems.map((item) => (
          <NavButton
            key={viewKey(item.view)}
            active={currentKey === viewKey(item.view)}
            collapsed={collapsed}
            Icon={item.Icon}
            label={item.label}
            onClick={() => onNavigate(item.view)}
          />
        ))}
      </div>
    </aside>
  );
}
