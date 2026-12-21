import type { TaskStatus } from '../../shared/constants';

export type AppView =
  | { kind: 'dashboard' }
  | { kind: 'status'; status: TaskStatus }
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
  dashboard: 'Dashboard',
  status: 'Tasks',
  projects: 'Projects',
  project: 'Project',
  reports: 'Reports',
  settings: 'Settings',
};
