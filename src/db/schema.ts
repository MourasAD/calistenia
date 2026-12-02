import type { SqlDriver } from './driver';

/**
 * Migraciones versionadas. NUNCA modificar una migración ya publicada:
 * agregar una nueva al final. Así las actualizaciones de la app conservan
 * todos los datos existentes.
 */
export const MIGRATIONS: { version: number; sql: string }[] = [
  {
    version: 1,
    sql: `
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS warmup_config (
        exercise_id TEXT PRIMARY KEY NOT NULL,
        target_seconds INTEGER,
        target_reps INTEGER
      );
      CREATE TABLE IF NOT EXISTS warmup_sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT NOT NULL UNIQUE,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS warmup_entries (
        session_id INTEGER NOT NULL REFERENCES warmup_sessions(id) ON DELETE CASCADE,
        exercise_id TEXT NOT NULL,
        done INTEGER NOT NULL DEFAULT 0,
        seconds INTEGER,
        reps INTEGER,
        PRIMARY KEY (session_id, exercise_id)
      );
      CREATE TABLE IF NOT EXISTS workout_sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT NOT NULL,
        day_id TEXT NOT NULL,
        rounds INTEGER NOT NULL CHECK (rounds BETWEEN 2 AND 4),
        started_at TEXT NOT NULL,
        finished_at TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_workout_date ON workout_sessions(date);
      CREATE TABLE IF NOT EXISTS set_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id INTEGER NOT NULL REFERENCES workout_sessions(id) ON DELETE CASCADE,
        exercise_id TEXT NOT NULL,
        round INTEGER NOT NULL CHECK (round BETWEEN 1 AND 4),
        reps INTEGER,
        seconds INTEGER,
        created_at TEXT NOT NULL,
        UNIQUE (session_id, exercise_id, round)
      );
      CREATE INDEX IF NOT EXISTS idx_set_exercise ON set_logs(exercise_id);
      CREATE TABLE IF NOT EXISTS rest_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id INTEGER NOT NULL REFERENCES workout_sessions(id) ON DELETE CASCADE,
        kind TEXT NOT NULL CHECK (kind IN ('exercise', 'round')),
        seconds INTEGER NOT NULL,
        created_at TEXT NOT NULL
      );
    `,
  },
];

export const SCHEMA_VERSION = MIGRATIONS[MIGRATIONS.length - 1].version;

export async function migrate(db: SqlDriver): Promise<void> {
  await db.execute('CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);');
  const rows = await db.query<{ value: string }>("SELECT value FROM meta WHERE key = 'schema_version'");
  const current = rows.length ? Number(rows[0].value) : 0;
  for (const m of MIGRATIONS) {
    if (m.version <= current) continue;
    await db.transaction(async () => {
      await db.execute(m.sql);
      await db.run(
        "INSERT INTO meta (key, value) VALUES ('schema_version', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        [String(m.version)],
      );
    });
  }
}
