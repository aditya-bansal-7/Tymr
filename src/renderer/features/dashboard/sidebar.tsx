import { useMemo, type ComponentType } from 'react';
import {
  BarChart3,
  Bookmark,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  ChevronLeft,
  FolderOpen,
  Inbox,
  Layers,
  Maximize2,
  Pause,
  Play,
  Plus,
  Settings,
  Sparkles,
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

function TymrLogoMark() {
  return (
    <span
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-fg shadow-xs"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 20 20"
        fill="none"
        className="h-4 w-4"
        xmlns="http://www.w3.org/2000/svg"
      >
        <circle
          cx="10"
          cy="10"
          r="6.5"
          stroke="currentColor"
          strokeWidth="2"
          strokeDasharray="28 12"
          strokeLinecap="round"
        />
        <path
          d="M10 6.5V10.2L12.6 11.8"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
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
        'group relative flex h-8 w-full items-center gap-2.5 whitespace-nowrap rounded-lg px-2.5 text-[13px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40',
        collapsed && 'justify-center px-0',
        active
          ? 'bg-surface-active text-accent'
          : 'text-fg-muted hover:bg-surface-hover hover:text-fg',
      )}
    >
      {active && !collapsed ? (
        <span
          className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-r-full bg-accent"
          aria-hidden="true"
        />
      ) : null}
      <Icon
        className={cn(
          'h-[15px] w-[15px] shrink-0 transition-colors',
          active ? 'text-accent' : 'text-fg-subtle group-hover:text-fg-muted',
        )}
      />
      {!collapsed ? <span className="truncate">{label}</span> : null}
      {!collapsed && count !== undefined && count > 0 ? (
        <span
          className={cn(
            'ml-auto rounded-md px-1.5 py-0.5 text-[10.5px] font-medium leading-none tabular-nums',
            active
              ? 'bg-accent-soft text-accent'
              : 'text-fg-subtle group-hover:text-fg-muted',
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
  onOpenFocusMode?: () => void;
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
  onOpenFocusMode,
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
    let upcoming = 0;
    for (const task of tasks) {
      if (task.status === 'done') {
        byStatus.done += 1;
        continue;
      }
      byStatus[task.status] += 1;
      if (task.due_date || task.scheduled_date) {
        upcoming += 1;
      }
      if (task.project_id) {
        byProject.set(task.project_id, (byProject.get(task.project_id) ?? 0) + 1);
      }
    }
    return { byStatus, byProject, upcoming };
  }, [tasks]);

  const currentKey = viewKey(activeView);
  const isLive = focus.status === 'active' || focus.status === 'paused';
  const isActive = focus.status === 'active';

  const primaryItems: NavItem[] = [
    {
      view: { kind: 'status', status: 'inbox' },
      label: 'Inbox',
      Icon: Inbox,
      count: counts.byStatus.inbox,
    },
    {
      view: { kind: 'status', status: 'backlog' },
      label: 'Backlog',
      Icon: Layers,
      count: counts.byStatus.backlog,
    },
    {
      view: { kind: 'dashboard' },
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
      view: { kind: 'upcoming' },
      label: 'Upcoming',
      Icon: CalendarClock,
      count: counts.upcoming,
    },
    {
      view: { kind: 'templates' },
      label: 'Saved Lists',
      Icon: Bookmark,
    },
    {
      view: { kind: 'status', status: 'done' },
      label: 'Completed',
      Icon: CheckCircle2,
      count: counts.byStatus.done,
    },
  ];

  return (
    <aside
      className={cn(
        'flex h-full shrink-0 flex-col overflow-hidden border-r border-border bg-sidebar transition-[width] duration-200 ease-out',
        collapsed ? 'w-[60px]' : 'w-[240px]',
      )}
      aria-label="Sidebar navigation"
    >
      {/* Brand header */}
      <div
        className={cn(
          'drag-region flex h-12 shrink-0 items-center gap-2.5 border-b border-border-subtle px-3',
          collapsed && 'justify-center px-0',
        )}
      >
        {collapsed ? (
          <button
            type="button"
            onClick={onToggleCollapsed}
            className="no-drag flex items-center justify-center rounded-lg transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            aria-label="Expand sidebar"
            title="Expand sidebar (Ctrl+B)"
          >
            <TymrLogoMark />
          </button>
        ) : (
          <>
            <TymrLogoMark />
            <div className="min-w-0 flex-1">
              <span className="block truncate text-[14px] font-semibold tracking-tight text-fg">
                TYMR
              </span>
            </div>
            <button
              type="button"
              onClick={onToggleCollapsed}
              className="no-drag flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-fg-subtle transition-colors hover:bg-surface-hover hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
              aria-label="Collapse sidebar"
              title="Collapse sidebar (Ctrl+B)"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          </>
        )}
      </div>

      {/* Navigation */}
      <nav className="scrollbar-none min-h-0 flex-1 space-y-0.5 overflow-y-auto overflow-x-hidden px-2.5 py-3">
        {primaryItems.map((item) => {
          const itemKey = viewKey(item.view);
          const isTodayItem =
            itemKey === 'dashboard' &&
            (currentKey === 'dashboard' || currentKey === 'status:today');
          return (
            <NavButton
              key={itemKey}
              active={isTodayItem || currentKey === itemKey}
              collapsed={collapsed}
              Icon={item.Icon}
              label={item.label}
              count={item.count}
              onClick={() => onNavigate(item.view)}
            />
          );
        })}

        {/* Projects */}
        <div className="pt-4">
          {!collapsed ? (
            <div className="flex items-center justify-between px-2.5 pb-1.5">
              <button
                type="button"
                onClick={() => onNavigate({ kind: 'projects' })}
                className={cn(
                  'text-[10.5px] font-semibold uppercase tracking-wider transition-colors hover:text-fg',
                  activeView.kind === 'projects' ? 'text-accent' : 'text-fg-subtle',
                )}
              >
                Projects
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ kind: 'projects' })}
                className="flex h-5 w-5 items-center justify-center rounded-sm text-fg-subtle transition-colors hover:bg-surface-hover hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                aria-label="Manage projects"
                title="All projects"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div className="mx-auto mb-2 h-px w-6 bg-border" aria-hidden="true" />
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
                className="flex h-8 w-full items-center gap-2.5 whitespace-nowrap rounded-lg px-2.5 text-left text-[12.5px] text-fg-subtle transition-colors hover:bg-surface-hover hover:text-fg-muted"
              >
                <FolderOpen className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Create a project…</span>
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
                      'group relative flex h-8 w-full items-center gap-2.5 whitespace-nowrap rounded-lg px-2.5 text-[13px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40',
                      active
                        ? 'bg-surface-active text-accent'
                        : 'text-fg-muted hover:bg-surface-hover hover:text-fg',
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
                          'ml-auto rounded-md px-1.5 py-0.5 text-[10.5px] font-medium leading-none tabular-nums',
                          active ? 'bg-accent-soft text-accent' : 'text-fg-subtle',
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

        {/* Reports */}
        <div className="pt-3">
          <NavButton
            active={currentKey === 'reports'}
            collapsed={collapsed}
            Icon={BarChart3}
            label="Reports"
            onClick={() => onNavigate({ kind: 'reports' })}
          />
        </div>
      </nav>

      {/* Live focus & bottom utilities */}
      <div className="shrink-0 space-y-1.5 border-t border-border-subtle px-2.5 py-2.5">
        {isLive ? (
          collapsed ? (
            <div className="flex justify-center pb-1">
              <SimpleTooltip
                label={`${isActive ? 'Focusing' : 'Paused'}: ${focus.taskTitle ?? 'Focus'} · ${formatClock(focus.remainingTime)}`}
                side="right"
              >
                <button
                  type="button"
                  onClick={onOpenFocusMode ?? onOpenFocusWindow}
                  className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-accent-border bg-accent-soft text-accent transition-colors hover:bg-accent/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                  aria-label="Open focus session"
                >
                  <Timer className="h-4 w-4" />
                  <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
                </button>
              </SimpleTooltip>
            </div>
          ) : (
            <div className="rounded-xl border border-accent-border bg-surface p-2.5 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={cn(
                    'flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider',
                    isActive ? 'text-accent' : 'text-orange',
                  )}
                >
                  <span
                    className={cn(
                      'h-1.5 w-1.5 rounded-full',
                      isActive ? 'animate-pulse bg-accent' : 'bg-orange',
                    )}
                  />
                  {isActive ? 'Focusing' : 'Paused'}
                </span>
                <span className="font-mono text-[13px] font-semibold tabular-nums text-fg">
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
                {onOpenFocusMode ? (
                  <Button
                    size="xs"
                    variant="primary"
                    className="h-7 flex-1 text-[11px]"
                    onClick={onOpenFocusMode}
                  >
                    <Sparkles className="h-3 w-3" />
                    Focus
                  </Button>
                ) : null}
                <Button
                  size="xs"
                  variant="secondary"
                  className="h-7 px-2 text-[11px]"
                  onClick={onOpenFocusWindow}
                  title="Open floating timer"
                  aria-label="Open floating timer"
                >
                  <Maximize2 className="h-3 w-3" />
                  {!onOpenFocusMode ? 'Float' : null}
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

        <NavButton
          active={currentKey === 'settings'}
          collapsed={collapsed}
          Icon={Settings}
          label="Settings"
          onClick={() => onNavigate({ kind: 'settings' })}
        />

        {!collapsed ? (
          <div className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[11.5px] text-fg-subtle">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border-strong bg-surface-subtle text-[10px] font-semibold text-fg-muted">
              LW
            </span>
            <span className="min-w-0 flex-1 truncate font-medium text-fg-muted">
              Local Workspace
            </span>
            <span className="shrink-0 font-mono text-[10px] text-fg-disabled">
              v1.0
            </span>
          </div>
        ) : null}
      </div>
    </aside>
  );
}
