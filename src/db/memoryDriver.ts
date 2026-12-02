import type { Database, SqlJsStatic, SqlValue } from 'sql.js';
import type { RunResult, SqlDriver } from './driver';

/**
 * Driver sql.js en memoria. NO persiste datos: se usa sólo en pruebas y en la
 * vista previa del navegador de escritorio. En el teléfono se usa SQLite nativo.
 */
export function createMemoryDriver(SQL: SqlJsStatic): SqlDriver {
  const db: Database = new SQL.Database();
  db.run('PRAGMA foreign_keys = ON;');

  const toValues = (params: unknown[]) => params.map((p) => (p === undefined ? null : (p as SqlValue)));

  return {
    persistent: false,
    async execute(sql) {
      db.exec(sql);
    },
    async run(sql, params = []): Promise<RunResult> {
      db.run(sql, toValues(params));
      const changes = db.getRowsModified();
      const r = db.exec('SELECT last_insert_rowid() AS id');
      const lastId = Number(r[0]?.values[0]?.[0] ?? 0);
      return { changes, lastId };
    },
    async query<T>(sql: string, params: unknown[] = []) {
      const stmt = db.prepare(sql);
      try {
        stmt.bind(toValues(params));
        const rows: T[] = [];
        while (stmt.step()) rows.push(stmt.getAsObject() as T);
        return rows;
      } finally {
        stmt.free();
      }
    },
    async transaction<T>(fn: () => Promise<T>) {
      db.run('BEGIN');
      try {
        const out = await fn();
        db.run('COMMIT');
        return out;
      } catch (e) {
        db.run('ROLLBACK');
        throw e;
      }
    },
    async close() {
      db.close();
    },
  };
}
