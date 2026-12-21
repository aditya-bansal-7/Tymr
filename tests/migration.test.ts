import Database from 'better-sqlite3';
import { describe, expect, it } from 'vitest';
import { migrate } from '../src/main/database/migrate';

function createLegacyDatabase(): Database.Database {
  const sqlite = new Database(':memory:');
  sqlite.exec(`
    CREATE TABLE tasks (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT,
      status TEXT,
      priority TEXT,
      list_id TEXT,
      project_id TEXT,
      estimated_duration INTEGER,
      actual_duration INTEGER,
      scheduled_date TEXT,
      scheduled_start_time TEXT,
      due_date TEXT,
      created_at TEXT,
      updated_at TEXT,
      completed_at TEXT
    );
    INSERT INTO tasks (id, title, status, list_id, created_at, updated_at)
      VALUES ('legacy-completed', 'Old done', 'completed', NULL, '2025-01-01T00:00:00.000Z', '2025-01-02T00:00:00.000Z');
    INSERT INTO tasks (id, title, status, list_id, created_at, updated_at)
      VALUES ('legacy-list', 'Today from list', 'backlog', 'today', '2025-01-01T00:00:00.000Z', '2025-01-01T00:00:00.000Z');
    INSERT INTO tasks (id, title, status, list_id, created_at, updated_at)
      VALUES ('legacy-week', 'Week', 'this-week', NULL, '2025-01-01T00:00:00.000Z', '2025-01-01T00:00:00.000Z');
    INSERT INTO tasks (id, title, status, list_id, created_at, updated_at)
      VALUES ('legacy-unknown', 'Mystery', 'weird', 'backlog', '2025-01-01T00:00:00.000Z', '2025-01-01T00:00:00.000Z');
    INSERT INTO tasks (id, title, status, list_id, created_at, updated_at)
      VALUES ('legacy-null', 'Null status', NULL, NULL, '2025-01-01T00:00:00.000Z', '2025-01-01T00:00:00.000Z');
    INSERT INTO tasks (id, title, status, list_id, created_at, updated_at, completed_at)
      VALUES ('legacy-open-with-completed', 'Not done', 'inbox', NULL, '2025-01-01T00:00:00.000Z', '2025-01-01T00:00:00.000Z', '2025-01-01T00:00:00.000Z');
  `);
  return sqlite;
}

interface LegacyRow {
  id: string;
  status: string;
  list_id: string | null;
  completed_at: string | null;
  actual_duration: number;
  previous_status: string | null;
  sort_order: number;
}

describe('migrations', () => {
  it('normalises legacy statuses and list ids without deleting rows', () => {
    const sqlite = createLegacyDatabase();
    try {
      const before = (
        sqlite.prepare('SELECT COUNT(*) AS count FROM tasks').get() as {
          count: number;
        }
      ).count;

      const result = migrate(sqlite);
      expect(result.appliedDataMigrations).toContain(
        'normalize_task_status_v1',
      );
      expect(result.addedColumns).toContain('tasks.previous_status');
      expect(result.addedColumns).toContain('tasks.sort_order');

      const rows = sqlite
        .prepare(
          'SELECT id, status, list_id, completed_at, actual_duration, previous_status, sort_order FROM tasks ORDER BY id',
        )
        .all() as LegacyRow[];
      expect(rows).toHaveLength(before);

      const byId = new Map(rows.map((row) => [row.id, row]));
      expect(byId.get('legacy-completed')?.status).toBe('done');
      expect(byId.get('legacy-completed')?.completed_at).toBe(
        '2025-01-02T00:00:00.000Z',
      );
      expect(byId.get('legacy-list')?.status).toBe('today');
      expect(byId.get('legacy-list')?.list_id).toBeNull();
      expect(byId.get('legacy-week')?.status).toBe('this_week');
      expect(byId.get('legacy-unknown')?.status).toBe('backlog');
      expect(byId.get('legacy-unknown')?.list_id).toBeNull();
      expect(byId.get('legacy-null')?.status).toBe('backlog');
      expect(byId.get('legacy-open-with-completed')?.completed_at).toBeNull();
      expect(byId.get('legacy-open-with-completed')?.status).toBe('inbox');
      for (const row of rows) {
        expect(row.actual_duration).toBe(0);
        expect(row.sort_order).toBe(0);
      }
    } finally {
      sqlite.close();
    }
  });

  it('is idempotent when run repeatedly on an existing database', () => {
    const sqlite = createLegacyDatabase();
    try {
      migrate(sqlite);
      const snapshot = sqlite.prepare('SELECT * FROM tasks ORDER BY id').all();
      const second = migrate(sqlite);
      expect(second.createdTables).toEqual([]);
      expect(second.addedColumns).toEqual([]);
      expect(second.appliedDataMigrations).toEqual([]);
      expect(sqlite.prepare('SELECT * FROM tasks ORDER BY id').all()).toEqual(
        snapshot,
      );
    } finally {
      sqlite.close();
    }
  });

  it('creates all tables on an empty database and can run again safely', () => {
    const sqlite = new Database(':memory:');
    try {
      const first = migrate(sqlite);
      expect(first.createdTables).toContain('tasks');
      expect(first.createdTables).toContain('focus_sessions');
      const second = migrate(sqlite);
      expect(second.createdTables).toEqual([]);
    } finally {
      sqlite.close();
    }
  });
});
