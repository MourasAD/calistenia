/**
 * Copias de seguridad: exporta/importa TODO (rutinas, historial y ajustes)
 * en un único archivo JSON legible.
 */
import type { SqlDriver } from './driver';
import { SCHEMA_VERSION } from './schema';
import { ROUTINES, ROUTINE_RULES, WARMUP_EXERCISES } from '../data/routines';

export const BACKUP_APP_ID = 'calistenia-tracker';
export const BACKUP_FORMAT = 1;

const TABLES = {
  settings: ['key', 'value'],
  warmup_config: ['exercise_id', 'target_seconds', 'target_reps'],
  warmup_sessions: ['id', 'date', 'created_at', 'updated_at'],
  warmup_entries: ['session_id', 'exercise_id', 'done', 'seconds', 'reps'],
  workout_sessions: ['id', 'date', 'day_id', 'rounds', 'started_at', 'finished_at'],
  set_logs: ['id', 'session_id', 'exercise_id', 'round', 'reps', 'seconds', 'created_at'],
  rest_logs: ['id', 'session_id', 'kind', 'seconds', 'created_at'],
} as const;
type TableName = keyof typeof TABLES;
// Orden de inserción (padres antes que hijos) y de borrado (inverso).
const INSERT_ORDER: TableName[] = ['settings', 'warmup_config', 'warmup_sessions', 'warmup_entries', 'workout_sessions', 'set_logs', 'rest_logs'];

export interface BackupFile {
  app: typeof BACKUP_APP_ID;
  format: number;
  schemaVersion: number;
  exportedAt: string;
  routine: {
    rules: typeof ROUTINE_RULES;
    routines: typeof ROUTINES;
    warmupExercises: typeof WARMUP_EXERCISES;
  };
  data: Record<TableName, Record<string, unknown>[]>;
}

export async function exportBackup(db: SqlDriver): Promise<BackupFile> {
  const data = {} as BackupFile['data'];
  for (const t of INSERT_ORDER) {
    data[t] = await db.query<Record<string, unknown>>(`SELECT ${TABLES[t].join(', ')} FROM ${t}`);
  }
  return {
    app: BACKUP_APP_ID,
    format: BACKUP_FORMAT,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    routine: { rules: ROUTINE_RULES, routines: ROUTINES, warmupExercises: WARMUP_EXERCISES },
    data,
  };
}

export function parseBackup(text: string): BackupFile {
  let obj: unknown;
  try {
    obj = JSON.parse(text);
  } catch {
    throw new Error('El archivo no es un JSON válido.');
  }
  const b = obj as Partial<BackupFile>;
  if (!b || b.app !== BACKUP_APP_ID) throw new Error('El archivo no es una copia de seguridad de esta aplicación.');
  if (typeof b.format !== 'number' || b.format > BACKUP_FORMAT) {
    throw new Error('La copia fue creada por una versión más nueva de la aplicación. Actualizá la app e intentá de nuevo.');
  }
  if (!b.data || typeof b.data !== 'object') throw new Error('La copia no contiene datos.');
  for (const t of INSERT_ORDER) {
    const rows = (b.data as Record<string, unknown>)[t];
    if (rows !== undefined && !Array.isArray(rows)) throw new Error(`Sección inválida en la copia: ${t}`);
  }
  return b as BackupFile;
}

/** Reemplaza todos los datos por los de la copia (en una única transacción). */
export async function importBackup(db: SqlDriver, backup: BackupFile): Promise<{ workouts: number; warmups: number; sets: number }> {
  await db.transaction(async () => {
    for (const t of [...INSERT_ORDER].reverse()) await db.run(`DELETE FROM ${t}`);
    for (const t of INSERT_ORDER) {
      const cols = TABLES[t];
      const rows = backup.data[t] ?? [];
      const sql = `INSERT INTO ${t} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`;
      for (const row of rows) {
        await db.run(sql, cols.map((c) => (row[c] === undefined ? null : row[c])));
      }
    }
  });
  return {
    workouts: backup.data.workout_sessions?.length ?? 0,
    warmups: backup.data.warmup_sessions?.length ?? 0,
    sets: backup.data.set_logs?.length ?? 0,
  };
}

/** Borra todo el historial y los ajustes (no toca las rutinas, que son fijas). */
export async function wipeAll(db: SqlDriver): Promise<void> {
  await db.transaction(async () => {
    for (const t of [...INSERT_ORDER].reverse()) await db.run(`DELETE FROM ${t}`);
  });
}
