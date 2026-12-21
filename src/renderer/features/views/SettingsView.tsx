import { useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { toast } from 'sonner';
import {
  Database,
  HardDrive,
  Info,
  Keyboard,
  Palette,
  Pin,
  Sun,
  Moon,
} from 'lucide-react';
import type { AppInfo, FocusWindowState, ThemeMode } from '../../../shared/ipc';
import { getApi, toErrorMessage } from '../../api';
import { Button } from '../../components/ui/button';
import { Kbd } from '../../components/ui/skeleton';
import { Switch } from '../../components/ui/switch';

export interface SettingsViewProps {
  themeMode: ThemeMode;
  isDark: boolean;
  onToggleTheme: () => void;
}

function SettingsSection({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: ComponentType<{ className?: string }>;
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <section className="grid grid-cols-1 gap-4 border-b border-border py-5 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] sm:gap-8">
      <div>
        <h3 className="flex items-center gap-2 text-[13.5px] font-semibold text-fg">
          <Icon className="h-4 w-4 text-fg-subtle" />
          {title}
        </h3>
        <p className="mt-1 text-[12.5px] leading-relaxed text-fg-muted">{description}</p>
      </div>
      <div className="min-w-0 text-[12.5px]">{children}</div>
    </section>
  );
}

const SHORTCUTS: Array<{ keys: string[]; label: string }> = [
  { keys: ['Ctrl', 'K'], label: 'Open command palette' },
  { keys: ['Ctrl', 'N'], label: 'Create a new task' },
  { keys: ['Ctrl', 'B'], label: 'Collapse or expand the sidebar' },
  { keys: ['Enter'], label: 'Create task from quick add' },
  { keys: ['Esc'], label: 'Close dialogs, menus and panels' },
];

export function SettingsView({
  themeMode,
  isDark,
  onToggleTheme,
}: SettingsViewProps) {
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null);
  const [infoError, setInfoError] = useState<string | null>(null);
  const [windowState, setWindowState] = useState<FocusWindowState | null>(null);
  const [pinError, setPinError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const api = getApi();
    void api.app
      .info()
      .then((info) => {
        if (!cancelled) setAppInfo(info);
      })
      .catch((error: unknown) => {
        if (!cancelled) setInfoError(toErrorMessage(error));
      });
    void api.focusWindow
      .getState()
      .then((state) => {
        if (!cancelled) setWindowState(state);
      })
      .catch(() => {
        // Fall back to the default switch state if the query fails.
      });
    const unsubscribe = api.focusWindow.onState((state) => setWindowState(state));
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  const handleToggleAlwaysOnTop = async (value: boolean) => {
    setPinError(null);
    try {
      const next = await getApi().focusWindow.setAlwaysOnTop(value);
      setWindowState(next);
    } catch (error) {
      const message = toErrorMessage(error);
      setPinError(message);
      toast.error('Could not update focus window', { description: message });
    }
  };

  const alwaysOnTop = windowState?.alwaysOnTop ?? true;

  return (
    <div className="max-w-3xl">
      <div className="mb-2">
        <h2 className="text-[22px] font-semibold tracking-tight text-fg">Settings</h2>
        <p className="mt-1 text-[13px] leading-relaxed text-fg-muted">
          Preferences are stored locally in your TYMR database.
        </p>
      </div>

      <div className="rounded-xl border border-border bg-surface px-5 shadow-xs">
        <SettingsSection
          icon={Palette}
          title="Appearance"
          description="Switch between light and dark themes. The choice is remembered across restarts."
        >
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="font-medium text-fg">
                {isDark ? 'Dark theme' : 'Light theme'}
              </p>
              <p className="mt-0.5 text-[11.5px] text-fg-subtle">
                Current mode: {themeMode}
              </p>
            </div>
            <Button variant="secondary" size="sm" onClick={onToggleTheme}>
              {isDark ? <Sun /> : <Moon />}
              Switch to {isDark ? 'light' : 'dark'}
            </Button>
          </div>
        </SettingsSection>

        <SettingsSection
          icon={Pin}
          title="Focus window"
          description="The compact focus timer floats above other windows while you work. You can change this here or from the expanded panel."
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-surface-subtle/40 px-3 py-2.5">
              <div>
                <label htmlFor="always-on-top-switch" className="block font-medium text-fg">
                  Always on top
                </label>
                <p className="mt-0.5 text-[11.5px] text-fg-muted">
                  Keep the compact timer visible above other apps.
                </p>
              </div>
              <Switch
                id="always-on-top-switch"
                checked={alwaysOnTop}
                onCheckedChange={(checked) => void handleToggleAlwaysOnTop(checked)}
                aria-label="Always keep focus window on top"
              />
            </div>
            <p className="text-[11.5px] text-fg-subtle">
              Closing the focus window only hides it — your session keeps running
              and can be reopened from the sidebar, the dashboard banner, or the
              tray icon.
            </p>
            {pinError ? (
              <p className="text-[11.5px] text-danger" role="alert">
                {pinError}
              </p>
            ) : null}
          </div>
        </SettingsSection>

        <SettingsSection
          icon={HardDrive}
          title="Data & storage"
          description="All tasks, notes, and focus sessions are stored locally in SQLite. Nothing leaves this device."
        >
          {infoError ? (
            <p className="text-danger" role="alert">
              {infoError}
            </p>
          ) : appInfo ? (
            <dl className="space-y-3">
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
                  Database file
                </dt>
                <dd className="mt-1 break-all rounded-md border border-border bg-surface-subtle/50 px-2.5 py-1.5 font-mono text-[11px] leading-relaxed text-fg-muted">
                  {appInfo.databasePath}
                </dd>
              </div>
              <div className="flex flex-wrap gap-x-6 gap-y-1">
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
                    Version
                  </dt>
                  <dd className="mt-0.5 text-fg">
                    {appInfo.name} {appInfo.version}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
                    Platform
                  </dt>
                  <dd className="mt-0.5 text-fg">{appInfo.platform}</dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
                    Build
                  </dt>
                  <dd className="mt-0.5 text-fg">
                    {appInfo.isPackaged ? 'Packaged' : 'Development'}
                  </dd>
                </div>
              </div>
            </dl>
          ) : (
            <p className="text-fg-subtle">Loading app information…</p>
          )}
        </SettingsSection>

        <SettingsSection
          icon={Keyboard}
          title="Keyboard shortcuts"
          description="Move around TYMR without reaching for the mouse."
        >
          <ul className="space-y-2">
            {SHORTCUTS.map((shortcut) => (
              <li key={shortcut.label} className="flex items-center justify-between gap-4">
                <span className="text-fg-muted">{shortcut.label}</span>
                <span className="flex shrink-0 items-center gap-1">
                  {shortcut.keys.map((key) => (
                    <Kbd key={key}>{key}</Kbd>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </SettingsSection>

        <SettingsSection
          icon={Info}
          title="About TYMR"
          description="A calm, local-first productivity app built around planning, focusing, and finishing."
        >
          <div className="flex items-start gap-2.5 rounded-lg border border-border bg-surface-subtle/40 px-3 py-2.5">
            <Database className="mt-0.5 h-4 w-4 shrink-0 text-fg-subtle" />
            <p className="text-[12px] leading-relaxed text-fg-muted">
              TYMR combines a task list, a task-aware focus timer with a compact
              always-on-top window, and a Pomodoro timer — all backed by a single
              local database and a single timer engine in the main process.
            </p>
          </div>
        </SettingsSection>
      </div>
    </div>
  );
}
