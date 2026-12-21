import type { TymrApi } from '../shared/api';

/**
 * Typed accessor for the preload bridge. Renderer code never imports Electron
 * or main-process modules; the only channel to the main process is
 * `window.tymr` (exposed by src/preload.ts).
 */
export function getApi(): TymrApi {
  if (typeof window === 'undefined' || !window.tymr) {
    throw new Error(
      'TYMR preload API is unavailable. The preload script failed to load.',
    );
  }
  return window.tymr;
}

export function toErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  return 'Unexpected error';
}
