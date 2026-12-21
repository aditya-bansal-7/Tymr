import { BrowserWindow } from 'electron';

/**
 * Sends an event to every live renderer. Events are only ever sent to windows
 * that still exist, so a closed window can never cause an exception in the
 * timer tickers.
 */
export function broadcast(channel: string, payload: unknown): void {
  for (const win of BrowserWindow.getAllWindows()) {
    if (win.isDestroyed()) continue;
    const contents = win.webContents;
    if (contents.isDestroyed()) continue;
    contents.send(channel, payload);
  }
}
