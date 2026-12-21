import { Toaster as SonnerToaster } from 'sonner';
import { useThemeStore } from '../../stores/theme-store';

export function Toaster() {
  const isDark = useThemeStore((state) => state.isDark);
  return (
    <SonnerToaster
      position="bottom-right"
      theme={isDark ? 'dark' : 'light'}
      closeButton
      toastOptions={{
        classNames: {
          toast:
            '!rounded-lg !border !border-border !bg-elevated !text-fg !shadow-popover !text-[13px]',
          title: '!font-medium',
          description: '!text-fg-muted !text-xs',
          actionButton: '!bg-accent !text-accent-fg !rounded-md !text-xs',
          cancelButton: '!bg-surface-subtle !text-fg-muted !rounded-md !text-xs',
          closeButton:
            '!bg-elevated !border-border !text-fg-muted hover:!bg-surface-subtle',
        },
      }}
    />
  );
}
