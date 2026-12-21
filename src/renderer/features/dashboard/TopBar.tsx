import { useEffect, useState } from 'react';
import {
  Copy,
  Minus,
  Moon,
  Plus,
  Search,
  Sparkles,
  Square,
  Sun,
  X,
} from 'lucide-react';
import { getApi, toErrorMessage } from '../../api';
import { Button } from '../../components/ui/button';
import { Kbd } from '../../components/ui/skeleton';
import { SimpleTooltip } from '../../components/ui/tooltip';

export interface TopBarProps {
  title: string;
  subtitle?: string;
  isDark: boolean;
  liveFocus?: boolean;
  onToggleTheme: () => void;
  onOpenSearch: () => void;
  onNewTask: () => void;
  onOpenFocusMode?: () => void;
}

export function TopBar({
  title,
  subtitle,
  isDark,
  liveFocus = false,
  onToggleTheme,
  onOpenSearch,
  onNewTask,
  onOpenFocusMode,
}: TopBarProps) {
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    const api = getApi();
    let cancelled = false;
    void api.window
      .isMaximized()
      .then((state) => {
        if (!cancelled) setIsMaximized(state.isMaximized);
      })
      .catch(() => {
        // Window state is cosmetic; ignore transient failures.
      });
    const unsubscribe = api.window.onMaximizedChange((state) =>
      setIsMaximized(state.isMaximized),
    );
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  const handleWindowAction = async (action: 'minimize' | 'maximize' | 'close') => {
    try {
      const api = getApi();
      if (action === 'minimize') await api.window.minimize();
      else if (action === 'maximize') {
        const state = await api.window.maximize();
        setIsMaximized(state.isMaximized);
      } else await api.window.close();
    } catch (error) {
      console.error(toErrorMessage(error));
    }
  };

  return (
    <header className="drag-region flex h-12 shrink-0 items-center justify-between gap-3 border-b border-border-subtle bg-transparent pl-6 pr-2">
      <div className="flex min-w-0 flex-1 items-baseline gap-2.5">
        <h1 className="truncate text-[14px] font-semibold tracking-tight text-fg">
          {title}
        </h1>
        {subtitle ? (
          <span className="hidden truncate text-[12px] text-fg-subtle sm:inline">
            {subtitle}
          </span>
        ) : null}
      </div>

      <div className="no-drag flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={onOpenSearch}
          className="hidden h-8 w-52 items-center gap-2 rounded-lg border border-border bg-surface/80 px-2.5 text-[12px] text-fg-subtle transition-colors hover:border-border-strong hover:bg-surface hover:text-fg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/35 md:flex xl:w-60"
          aria-label="Search tasks and commands"
        >
          <Search className="h-3.5 w-3.5 shrink-0" />
          <span className="min-w-0 flex-1 truncate text-left">Search or jump…</span>
          <Kbd className="h-4 min-w-0 border-border-strong bg-surface-subtle px-1.5 text-[9.5px] text-fg-subtle">
            Ctrl K
          </Kbd>
        </button>

        <SimpleTooltip label="Search (Ctrl+K)">
          <button
            type="button"
            onClick={onOpenSearch}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-fg-muted transition-colors hover:bg-surface-hover hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/35 md:hidden"
            aria-label="Search tasks and commands"
          >
            <Search className="h-4 w-4" />
          </button>
        </SimpleTooltip>

        {onOpenFocusMode ? (
          <Button
            variant={liveFocus ? 'secondary' : 'ghost'}
            size="sm"
            className={
              liveFocus
                ? 'h-8 border-accent-border bg-accent-soft text-accent hover:bg-accent/15'
                : 'h-8 text-fg-muted hover:text-fg'
            }
            onClick={onOpenFocusMode}
            title="Enter Focus Mode"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">
              {liveFocus ? 'Focusing' : 'Focus mode'}
            </span>
          </Button>
        ) : null}

        <Button variant="primary" size="sm" className="h-8" onClick={onNewTask}>
          <Plus />
          <span className="hidden sm:inline">New task</span>
        </Button>

        <SimpleTooltip label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}>
          <button
            type="button"
            onClick={onToggleTheme}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-fg-muted transition-colors hover:bg-surface-hover hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/35"
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </SimpleTooltip>

        <div className="ml-0.5 flex items-center gap-0.5 border-l border-border-subtle pl-1.5">
          <button
            type="button"
            onClick={() => void handleWindowAction('minimize')}
            className="flex h-8 w-8 items-center justify-center rounded-md text-fg-muted transition-colors hover:bg-surface-hover hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/35"
            aria-label="Minimize window"
            title="Minimize"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void handleWindowAction('maximize')}
            className="flex h-8 w-8 items-center justify-center rounded-md text-fg-muted transition-colors hover:bg-surface-hover hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/35"
            aria-label={isMaximized ? 'Restore window' : 'Maximize window'}
            title={isMaximized ? 'Restore' : 'Maximize'}
          >
            {isMaximized ? (
              <Copy className="h-3.5 w-3.5" />
            ) : (
              <Square className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => void handleWindowAction('close')}
            className="flex h-8 w-8 items-center justify-center rounded-md text-fg-muted transition-colors hover:bg-danger hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/35"
            aria-label="Close window to tray"
            title="Close to tray"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
}
