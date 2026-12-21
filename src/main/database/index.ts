import { app } from 'electron';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { createDatabase, type DatabaseHandle } from './client';

/**
 * Electron-aware database singleton. The file lives in the per-user
 * application data directory (`app.getPath('userData')`) so it persists across
 * updates and is never overwritten by the build process.
 */

let handle: DatabaseHandle | null = null;

export function getDatabasePath(): string {
  return path.join(app.getPath('userData'), 'tymr.db');
}

export function initDatabase(): DatabaseHandle {
  if (handle && handle.isOpen()) return handle;

  const filePath = getDatabasePath();
  mkdirSync(path.dirname(filePath), { recursive: true });

  handle = createDatabase(filePath);

  const { createdTables, addedColumns, appliedDataMigrations } =
    handle.migration;
  if (createdTables.length > 0) {
    console.log(`[db] created tables: ${createdTables.join(', ')}`);
  }
  if (addedColumns.length > 0) {
    console.log(`[db] added columns: ${addedColumns.join(', ')}`);
  }
  if (appliedDataMigrations.length > 0) {
    console.log(`[db] applied data migrations: ${appliedDataMigrations.join(', ')}`);
  }
  console.log(`[db] ready at ${filePath}`);

  return handle;
}

export function getDatabase(): DatabaseHandle {
  if (!handle || !handle.isOpen()) {
    throw new Error('Database has not been initialized');
  }
  return handle;
}

export function closeDatabase(): void {
  if (!handle) return;
  handle.close();
  handle = null;
}
