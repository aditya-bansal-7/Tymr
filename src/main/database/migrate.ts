import type BetterSqlite3 from 'better-sqlite3';
import { getTableConfig } from 'drizzle-orm/sqlite-core';
import { ALL_TABLES } from '../../shared/schemas/task-schema';
import {
  columnSql,
  createTableSql,
  indexSqlForTable,
  quoteIdentifier,
} from './ddl';

/**
 * Safe, idempotent runtime migrations.
 *
 * Rules:
 *  - Existing tables and rows are never dropped, truncated or recreated.
 *  - Missing tables are created from the Drizzle schema.
 *  - Missing columns are added with ALTER TABLE ADD COLUMN when SQLite allows
 *    it (nullable columns or columns with a constant default).
 *  - Data fix-ups run once and are recorded in `app_meta`.
 */

export const SCHEMA_VERSION = 4;

export interface MigrationResult {
  createdTables: string[];
  addedColumns: string[];
  appliedDataMigrations: string[];
}

interface TableInfoRow {
  name: string;
}

interface MetaRow {
  value: string;
}

function tableExists(sqlite: BetterSqlite3.Database, name: string): boolean {
  const row = sqlite
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?")
    .get(name) as { name: string } | undefined;
  return row !== undefined;
}

function listColumns(sqlite: BetterSqlite3.Database, table: string): Set<string> {
  const rows = sqlite
    .prepare(`PRAGMA table_info(${quoteIdentifier(table)})`)
    .all() as TableInfoRow[];
  return new Set(rows.map((row) => row.name));
}

function hasDataMigration(
  sqlite: BetterSqlite3.Database,
  name: string,
): boolean {
  const row = sqlite
    .prepare('SELECT value FROM app_meta WHERE key = ?')
    .get(`data:${name}`) as MetaRow | undefined;
  return row?.value === 'applied';
}

function markDataMigration(
  sqlite: BetterSqlite3.Database,
  name: string,
): void {
  sqlite
    .prepare(
      "INSERT INTO app_meta (key, value) VALUES (?, 'applied') ON CONFLICT(key) DO UPDATE SET value = 'applied'",
    )
    .run(`data:${name}`);
}

/**
 * Legacy data fix-ups. The old code stored list ids (today/backlog/...) in
 * `list_id` while leaving `status` at its default, and used `completed` as a
 * status value. These statements normalise existing rows without deleting
 * anything.
 */
function runDataMigrations(
  sqlite: BetterSqlite3.Database,
  applied: string[],
): void {
  if (!hasDataMigration(sqlite, 'normalize_task_status_v1')) {
    const columns = listColumns(sqlite, 'tasks');
    if (columns.has('status')) {
      if (columns.has('list_id')) {
        sqlite.exec(`
          UPDATE tasks SET status = 'done' WHERE status = 'completed';
          UPDATE tasks SET status = 'this_week' WHERE status IN ('this-week', 'thisWeek', 'this week');
          UPDATE tasks SET status = list_id
            WHERE list_id IN ('inbox', 'backlog', 'this_week', 'today')
              AND (status IS NULL OR status = 'backlog');
          UPDATE tasks SET status = 'done' WHERE list_id = 'completed';
          UPDATE tasks SET list_id = NULL
            WHERE list_id IN ('inbox', 'backlog', 'this_week', 'today', 'completed');
        `);
      } else {
        sqlite.exec(`
          UPDATE tasks SET status = 'done' WHERE status = 'completed';
          UPDATE tasks SET status = 'this_week' WHERE status IN ('this-week', 'thisWeek', 'this week');
        `);
      }
      sqlite.exec(`
        UPDATE tasks SET status = 'backlog'
          WHERE status IS NULL
             OR status NOT IN ('inbox', 'backlog', 'this_week', 'today', 'done');
        UPDATE tasks SET completed_at = COALESCE(completed_at, updated_at, created_at)
          WHERE status = 'done' AND completed_at IS NULL;
        UPDATE tasks SET completed_at = NULL WHERE status <> 'done';
      `);
    }
    markDataMigration(sqlite, 'normalize_task_status_v1');
    applied.push('normalize_task_status_v1');
  }

  if (!hasDataMigration(sqlite, 'backfill_task_columns_v1')) {
    const columns = listColumns(sqlite, 'tasks');
    if (columns.has('actual_duration')) {
      sqlite.exec('UPDATE tasks SET actual_duration = 0 WHERE actual_duration IS NULL');
    }
    if (columns.has('previous_status')) {
      sqlite.exec(
        "UPDATE tasks SET previous_status = 'backlog' WHERE status = 'done' AND previous_status IS NULL",
      );
    }
    if (columns.has('sort_order')) {
      sqlite.exec('UPDATE tasks SET sort_order = 0 WHERE sort_order IS NULL');
    }
    markDataMigration(sqlite, 'backfill_task_columns_v1');
    applied.push('backfill_task_columns_v1');
  }

  if (!hasDataMigration(sqlite, 'backfill_session_columns_v1')) {
    if (tableExists(sqlite, 'focus_sessions')) {
      const columns = listColumns(sqlite, 'focus_sessions');
      if (columns.has('elapsed_time')) {
        sqlite.exec('UPDATE focus_sessions SET elapsed_time = 0 WHERE elapsed_time IS NULL');
      }
      if (columns.has('paused_duration')) {
        sqlite.exec('UPDATE focus_sessions SET paused_duration = 0 WHERE paused_duration IS NULL');
      }
    }
    if (tableExists(sqlite, 'pomodoro_sessions')) {
      const columns = listColumns(sqlite, 'pomodoro_sessions');
      if (columns.has('elapsed_time')) {
        sqlite.exec('UPDATE pomodoro_sessions SET elapsed_time = 0 WHERE elapsed_time IS NULL');
      }
      if (columns.has('paused_duration')) {
        sqlite.exec('UPDATE pomodoro_sessions SET paused_duration = 0 WHERE paused_duration IS NULL');
      }
    }
    markDataMigration(sqlite, 'backfill_session_columns_v1');
    applied.push('backfill_session_columns_v1');
  }

  if (!hasDataMigration(sqlite, 'backfill_work_status_v1')) {
    const columns = listColumns(sqlite, 'tasks');
    if (columns.has('work_status')) {
      sqlite.exec(`
        UPDATE tasks SET work_status = 'completed'
          WHERE status = 'done' AND (work_status IS NULL OR work_status = 'not_started');
        UPDATE tasks SET work_status = 'not_started'
          WHERE status <> 'done' AND work_status IS NULL;
      `);
    }
    markDataMigration(sqlite, 'backfill_work_status_v1');
    applied.push('backfill_work_status_v1');
  }
}

export function migrate(sqlite: BetterSqlite3.Database): MigrationResult {
  const result: MigrationResult = {
    createdTables: [],
    addedColumns: [],
    appliedDataMigrations: [],
  };

  sqlite.exec(
    'CREATE TABLE IF NOT EXISTS app_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)',
  );

  const run = sqlite.transaction(() => {
    for (const table of ALL_TABLES) {
      const config = getTableConfig(table);

      if (!tableExists(sqlite, config.name)) {
        sqlite.exec(createTableSql(table));
        result.createdTables.push(config.name);
      } else {
        const existingColumns = listColumns(sqlite, config.name);
        for (const column of config.columns) {
          if (existingColumns.has(column.name)) continue;
          if (column.primary) continue; // cannot add a PK column after creation
          const hasConstantDefault =
            column.default !== undefined &&
            column.default !== null &&
            (typeof column.default === 'string' ||
              typeof column.default === 'number' ||
              typeof column.default === 'boolean');
          if (column.notNull && !hasConstantDefault) {
            // SQLite cannot add a NOT NULL column without a default to a
            // populated table. Leave the table untouched and log it.
            console.warn(
              `[db] cannot safely add NOT NULL column ${config.name}.${column.name} without a default`,
            );
            continue;
          }
          sqlite.exec(
            `ALTER TABLE ${quoteIdentifier(config.name)} ADD COLUMN ${columnSql(column)}`,
          );
          result.addedColumns.push(`${config.name}.${column.name}`);
        }
      }

      for (const index of indexSqlForTable(table)) {
        sqlite.exec(index.sql);
      }
    }

    runDataMigrations(sqlite, result.appliedDataMigrations);

    sqlite
      .prepare(
        "INSERT INTO app_meta (key, value) VALUES ('schema_version', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      )
      .run(String(SCHEMA_VERSION));
  });

  run();
  return result;
}
