import { asc, eq, sql } from 'drizzle-orm';
import { projects, type Project } from '../../shared/schemas/task-schema';
import type { CreateProjectInput } from '../../shared/ipc';
import type { AppDatabase } from './client';
import { AppError } from '../errors';

export interface ProjectRepository {
  list(): Project[];
  get(id: string): Project | null;
  create(input: CreateProjectInput): Project;
}

export function createProjectRepository(db: AppDatabase): ProjectRepository {
  return {
    list(): Project[] {
      return db.select().from(projects).orderBy(asc(projects.created_at)).all();
    },

    get(id: string): Project | null {
      return db.select().from(projects).where(eq(projects.id, id)).get() ?? null;
    },

    create(input: CreateProjectInput): Project {
      const existing = db
        .select()
        .from(projects)
        .where(sql`lower(${projects.name}) = ${input.name.toLowerCase()}`)
        .get();
      if (existing) {
        throw new AppError(
          'PROJECT_EXISTS',
          `A project named "${input.name}" already exists`,
        );
      }
      return db
        .insert(projects)
        .values({
          name: input.name,
          color: input.color ?? '#3b82f6',
          icon: input.icon ?? 'folder',
        })
        .returning()
        .get();
    },
  };
}
