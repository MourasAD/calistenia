import { CapacitorSQLite, SQLiteConnection, type SQLiteDBConnection } from '@capacitor-community/sqlite';
import type { RunResult, SqlDriver } from './driver';

export const DB_NAME = 'calistenia';

/**
 * Driver SQLite nativo (Android/iOS). La base se guarda en el almacenamiento
 * privado de la aplicación: persiste al cerrar la app, al reiniciar el
 * teléfono y al actualizar la app (siempre que se firme con la misma clave).
 */
export async function createNativeDriver(): Promise<SqlDriver> {
  const sqlite = new SQLiteConnection(CapacitorSQLite);
  await sqlite.checkConnectionsConsistency().catch(() => undefined);
  const exists = (await sqlite.isConnection(DB_NAME, false)).result;
  const db: SQLiteDBConnection = exists
    ? await sqlite.retrieveConnection(DB_NAME, false)
    : await sqlite.createConnection(DB_NAME, false, 'no-encryption', 1, false);
  await db.open();
  // Integridad referencial (borrado en cascada de series al borrar una sesión).
  await db.execute('PRAGMA foreign_keys = ON;', false).catch(() => undefined);
  // Cola para serializar transacciones y evitar intercalado de operaciones.
  let chain: Promise<unknown> = Promise.resolve();

  const driver: SqlDriver = {
    persistent: true,
    async execute(sql) {
      await db.execute(sql, false);
    },
    async run(sql, params = []) {
      const res = await db.run(sql, params as unknown[], false);
      return { changes: res.changes?.changes ?? 0, lastId: res.changes?.lastId ?? 0 } satisfies RunResult;
    },
    async query<T>(sql: string, params: unknown[] = []) {
      const res = await db.query(sql, params as unknown[]);
      return (res.values ?? []) as T[];
    },
    transaction<T>(fn: () => Promise<T>): Promise<T> {
      const next = chain.then(async () => {
        await db.beginTransaction();
        try {
          const out = await fn();
          await db.commitTransaction();
          return out;
        } catch (e) {
          await db.rollbackTransaction().catch(() => undefined);
          throw e;
        }
      });
      chain = next.catch(() => undefined);
      return next;
    },
    async close() {
      await sqlite.closeConnection(DB_NAME, false);
    },
  };
  return driver;
}
