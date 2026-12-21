import { Menu, Tray, nativeImage } from 'electron';

/** 16x16 blue dot icon (embedded so no binary asset pipeline is required). */
const TRAY_ICON_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAR0lEQVR4nGNgoAVQTX79HxsmWaN10zcwJsogbBrRMV5DCGlGN4QszTgNoYoBxGpGNoS6BgxsGFAcjVRJSBQnZXwGEa2RHAAAoeapGEpwgBYAAAAASUVORK5CYII=';

export interface TrayActions {
  showWindow: () => void;
  showFocusWindow: () => void;
  pauseFocus: () => void;
  resumeFocus: () => void;
  skipFocus: () => void;
  quit: () => void;
}

let tray: Tray | null = null;

export function hasTray(): boolean {
  return tray !== null && !tray.isDestroyed();
}

export function createTray(actions: TrayActions): Tray | null {
  if (hasTray()) return tray;

  const image = nativeImage.createFromDataURL(TRAY_ICON_DATA_URL);
  tray = new Tray(image.isEmpty() ? nativeImage.createEmpty() : image);
  tray.setToolTip('TYMR');

  const menu = Menu.buildFromTemplate([
    {
      label: 'Open TYMR',
      click: () => actions.showWindow(),
    },
    {
      label: 'Open Focus Window',
      click: () => actions.showFocusWindow(),
    },
    { type: 'separator' },
    {
      label: 'Pause Focus',
      click: () => actions.pauseFocus(),
    },
    {
      label: 'Resume Focus',
      click: () => actions.resumeFocus(),
    },
    {
      label: 'Skip Focus',
      click: () => actions.skipFocus(),
    },
    { type: 'separator' },
    {
      label: 'Quit TYMR',
      click: () => actions.quit(),
    },
  ]);

  tray.setContextMenu(menu);
  tray.on('double-click', () => actions.showWindow());
  tray.on('click', () => actions.showWindow());

  return tray;
}

export function destroyTray(): void {
  if (tray && !tray.isDestroyed()) {
    tray.destroy();
  }
  tray = null;
}
