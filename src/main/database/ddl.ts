import { getTableConfig } from 'drizzle-orm/sqlite-core';
import type { SQLiteColumn, SQLiteTable } from 'drizzle-orm/sqlite-core';

/**
 * Tiny DDL generator that reads table metadata straight from the Drizzle
 * schema. Keeping DDL derived from the schema means there is no second,
 * hand-written copy of the table definitions that can drift out of sync.
 */

export const quoteIdentifier = (identifier: string): string =>
  `"${identifier.replace(/"/g, '""')}"`;

function sqlLiteral(value: unknown): string | null {
  switch (typeof value) {
    case 'string':
      return `'${value.replace(/'/g, "''")}'`;
    case 'number':
      return Number.isFinite(value) ? String(value) : null;
    case 'boolean':
      return value ? '1' : '0';
    case 'bigint':
      return value.toString();
    default:
      // SQL expressions / unsupported values are skipped rather than emitted
      // as malformed SQL.
      return null;
  }
}

function isPlainColumn(value: unknown): value is SQLiteColumn {
  return (
    typeof value === 'object' &&
    value !== null &&
    'name' in value &&
    typeof (value as { name: unknown }).name === 'string'
  );
}

export function columnSql(column: SQLiteColumn): string {
  const parts: string[] = [quoteIdentifier(column.name), column.getSQLType()];
  if (column.primary) parts.push('PRIMARY KEY');
  if (column.notNull) parts.push('NOT NULL');
  if (column.default !== undefined && column.default !== null) {
    const literal = sqlLiteral(column.default);
    if (literal !== null) parts.push(`DEFAULT ${literal}`);
  }
  if (column.isUnique) parts.push('UNIQUE');
  return parts.join(' ');
}

export function createTableSql(table: SQLiteTable): string {
  const config = getTableConfig(table);
  const lines: string[] = config.columns.map(columnSql);

  for (const pk of config.primaryKeys) {
    lines.push(
      `PRIMARY KEY (${pk.columns.map((c) => quoteIdentifier(c.name)).join(', ')})`,
    );
  }
  for (const unique of config.uniqueConstraints) {
    lines.push(
      `UNIQUE (${unique.columns.map((c) => quoteIdentifier(c.name)).join(', ')})`,
    );
  }
  for (const fk of config.foreignKeys) {
    const reference = fk.reference();
    const foreignTable = getTableConfig(reference.foreignTable).name;
    let line =
      `FOREIGN KEY (${reference.columns.map((c) => quoteIdentifier(c.name)).join(', ')}) ` +
      `REFERENCES ${quoteIdentifier(foreignTable)} (${reference.foreignColumns
        .map((c) => quoteIdentifier(c.name))
        .join(', ')})`;
    if (fk.onDelete) line += ` ON DELETE ${fk.onDelete.toUpperCase()}`;
    if (fk.onUpdate) line += ` ON UPDATE ${fk.onUpdate.toUpperCase()}`;
    lines.push(line);
  }

  return `CREATE TABLE IF NOT EXISTS ${quoteIdentifier(config.name)} (\n  ${lines.join(',\n  ')}\n)`;
}

export interface IndexSql {
  name: string;
  sql: string;
}

export function indexSqlForTable(table: SQLiteTable): IndexSql[] {
  const config = getTableConfig(table);
  const result: IndexSql[] = [];
  for (const index of config.indexes) {
    const { name, columns, unique } = index.config;
    if (!columns.every(isPlainColumn)) continue;
    const columnList = columns
      .map((column) => quoteIdentifier(column.name))
      .join(', ');
    result.push({
      name,
      sql: `CREATE ${unique ? 'UNIQUE ' : ''}INDEX IF NOT EXISTS ${quoteIdentifier(name)} ON ${quoteIdentifier(config.name)} (${columnList})`,
    });
  }
  return result;
}
