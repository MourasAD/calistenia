/**
 * Interfaz mínima de acceso a SQL. La app usa el driver nativo de Capacitor
 * (SQLite en el almacenamiento privado del dispositivo). El driver sql.js en
 * memoria sólo se usa para pruebas automatizadas y para la vista previa en el
 * navegador de escritorio (sin persistencia).
 */
export interface RunResult {
  changes: number;
  lastId: number;
}

export interface SqlDriver {
  /** true si los datos se guardan en disco (SQLite nativo). */
  readonly persistent: boolean;
  /** Ejecuta uno o varios statements sin parámetros (DDL). */
  execute(sql: string): Promise<void>;
  run(sql: string, params?: unknown[]): Promise<RunResult>;
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  /** Ejecuta fn dentro de una transacción (commit o rollback automático). */
  transaction<T>(fn: () => Promise<T>): Promise<T>;
  close(): Promise<void>;
}
