import type { TaskStatus } from '../../shared/constants';

export type AppView =
  | { kind: 'dashboard' }
  | { kind: 'status'; status: TaskStatus }
  | { kind: 'upcoming' }
  | { kind: 'templates' }
  | { kind: 'projects' }
  | { kind: 'project'; projectId: string }
  | { kind: 'reports' }
  | { kind: 'settings' };

export const viewKey = (view: AppView): string => {
  if (view.kind === 'status') return `status:${view.status}`;
  if (view.kind === 'project') return `project:${view.projectId}`;
  return view.kind;
};

export const VIEW_TITLES: Record<AppView['kind'], string> = {
  dashboard: 'Today',
  status: 'Tasks',
  upcoming: 'Upcoming',
  templates: 'Saved Lists',
  projects: 'Projects',
  project: 'Project',
  reports: 'Reports',
  settings: 'Settings',
};
