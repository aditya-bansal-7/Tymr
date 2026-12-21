import Database from 'better-sqlite3';
import {
  drizzle,
  type BetterSQLite3Database,
} from 'drizzle-orm/better-sqlite3';
import * as schema from '../../shared/schemas/task-schema';
import { migrate, type MigrationResult } from './migrate';

export type AppDatabase = BetterSQLite3Database<typeof schema>;

export interface DatabaseHandle {
  readonly sqlite: Database.Database;
  readonly db: AppDatabase;
  readonly filePath: string;
  readonly migration: MigrationResult;
  readonly isOpen: () => boolean;
  readonly close: () => void;
}

/**
 * Opens (or creates) the SQLite database, enables foreign keys and runs the
 * idempotent schema bootstrap. The connection is only ever created once per
 * process by the caller (see ./index.ts).
 */
export function createDatabase(filePath: string): DatabaseHandle {
  const sqlite = new Database(filePath);
  try {
    sqlite.pragma('journal_mode = WAL');
    sqlite.pragma('foreign_keys = ON');
    sqlite.pragma('busy_timeout = 5000');

    // Verify foreign keys are actually enabled for this connection.
    const fkRow = sqlite.pragma('foreign_keys', { simple: true }) as number;
    if (fkRow !== 1) {
      throw new Error('Failed to enable SQLite foreign key enforcement');
    }

    const migration = migrate(sqlite);
    const db = drizzle(sqlite, { schema });

    let open = true;
    return {
      sqlite,
      db,
      filePath,
      migration,
      isOpen: () => open,
      close: () => {
        if (!open) return;
        open = false;
        try {
          sqlite.pragma('wal_checkpoint(TRUNCATE)');
        } catch {
          // WAL checkpoint is best effort (e.g. in-memory databases).
        }
        sqlite.close();
      },
    };
  } catch (error) {
    sqlite.close();
    throw error;
  }
}
