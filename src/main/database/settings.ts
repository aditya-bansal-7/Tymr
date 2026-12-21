import { and, eq } from 'drizzle-orm';
import { userSettings } from '../../shared/schemas/task-schema';
import type { AppDatabase } from './client';

const LOCAL_USER_ID = 'local';

export interface SettingsRepository {
  get(key: string): string | null;
  set(key: string, value: string): void;
}

export function createSettingsRepository(
  db: AppDatabase,
): SettingsRepository {
  return {
    get(key: string): string | null {
      const row = db
        .select({ value: userSettings.value })
        .from(userSettings)
        .where(
          and(
            eq(userSettings.user_id, LOCAL_USER_ID),
            eq(userSettings.key, key),
          ),
        )
        .get();
      return row?.value ?? null;
    },

    set(key: string, value: string): void {
      db.insert(userSettings)
        .values({ user_id: LOCAL_USER_ID, key, value })
        .onConflictDoUpdate({
          target: [userSettings.user_id, userSettings.key],
          set: { value, updated_at: new Date().toISOString() },
        })
        .run();
    },
  };
}
