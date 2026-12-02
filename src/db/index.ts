import { Capacitor } from '@capacitor/core';
import type { SqlDriver } from './driver';
import { migrate } from './schema';
import { Repository } from './repository';

export interface Database {
  driver: SqlDriver;
  repo: Repository;
}

/**
 * Abre la base de datos:
 *  - En Android/iOS: SQLite nativo (almacenamiento privado, persistente).
 *  - En el navegador de escritorio (sólo desarrollo): sql.js en memoria,
 *    sin persistencia. Nunca se usa localStorage ni IndexedDB.
 */
export async function openDatabase(): Promise<Database> {
  let driver: SqlDriver;
  if (Capacitor.isNativePlatform()) {
    const { createNativeDriver } = await import('./nativeDriver');
    driver = await createNativeDriver();
  } else {
    const [{ default: initSqlJs }, { default: wasmUrl }, { createMemoryDriver }] = await Promise.all([
      import('sql.js'),
      import('sql.js/dist/sql-wasm.wasm?url'),
      import('./memoryDriver'),
    ]);
    const SQL = await initSqlJs({ locateFile: () => wasmUrl });
    driver = createMemoryDriver(SQL);
  }
  await migrate(driver);
  return { driver, repo: new Repository(driver) };
}
