import type { TymrApi } from '../shared/api';

declare global {
  interface Window {
    tymr: TymrApi;
  }
}

export {};
