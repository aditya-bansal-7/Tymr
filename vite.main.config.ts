import { defineConfig } from 'vite';

// https://vitejs.dev/config
export default defineConfig({
  build: {
    rollupOptions: {
      // Native module: must be loaded from node_modules at runtime, never bundled.
      external: ['better-sqlite3'],
    },
  },
});
