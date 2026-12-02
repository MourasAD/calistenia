/**
 * Repositorio: todas las lecturas y escrituras de la app pasan por aquí.
 * Recibe un SqlDriver, por lo que la misma lógica se prueba con sql.js y se
 * ejecuta en el teléfono con SQLite nativo.
 */
import type { SqlDriver } from './driver';
import type {
  DayId,
  RestLog,
  SetLog,
  Settings,
  WarmupConfig,
  WarmupEntry,
  WarmupSession,
  WorkoutSession,
} from '../domain/types';
import { ROUTINE_RULES, WARMUP_EXERCISES } from '../data/routines';

export const DEFAULT_SETTINGS: Settings = {
  defaultRounds: ROUTINE_RULES.roundsMin,
  roundRestSeconds: ROUTINE_RULES.roundRestMinSeconds,
  exerciseRestSeconds: null,
  vibrate: true,
  keepAwake: true,
};

const nowIso = () => new Date().toISOString();
const clampRounds = (n: number) => Math.min(ROUTINE_RULES.roundsMax, Math.max(ROUTINE_RULES.roundsMin, Math.round(n)));
const clampRoundRest = (s: number) =>
  Math.min(ROUTINE_RULES.roundRestMaxSeconds, Math.max(ROUTINE_RULES.roundRestMinSeconds, Math.round(s)));
const intOrNull = (v: unknown): number | null =>
  v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Math.max(0, Math.round(Number(v)));

interface WorkoutRow {
  id: number;
  date: string;
  day_id: string;
  rounds: number;
  started_at: string;
  finished_at: string | null;
}
const mapWorkout = (r: WorkoutRow): WorkoutSession => ({
  id: Number(r.id),
  date: r.date,
  dayId: r.day_id as DayId,
  rounds: Number(r.rounds),
  startedAt: r.started_at,
  finishedAt: r.finished_at ?? null,
});

interface SetRow {
  id: number;
  session_id: number;
  exercise_id: string;
  round: number;
  reps: number | null;
  seconds: number | null;
  created_at: string;
}
const mapSet = (r: SetRow): SetLog => ({
  id: Number(r.id),
  sessionId: Number(r.session_id),
  exerciseId: r.exercise_id,
  round: Number(r.round),
  reps: r.reps === null ? null : Number(r.reps),
  seconds: r.seconds === null ? null : Number(r.seconds),
  createdAt: r.created_at,
});

export class Repository {
  constructor(readonly db: SqlDriver) {}

  // ---------------------------------------------------------------- Ajustes
  async getSettings(): Promise<Settings> {
    const rows = await this.db.query<{ key: string; value: string }>('SELECT key, value FROM settings');
    const s: Settings = { ...DEFAULT_SETTINGS };
    for (const { key, value } of rows) {
      if (key in s) {
        try {
          (s as unknown as Record<string, unknown>)[key] = JSON.parse(value);
        } catch {
          /* valor corrupto: se ignora y queda el predeterminado */
        }
      }
    }
    s.defaultRounds = clampRounds(s.defaultRounds);
    s.roundRestSeconds = clampRoundRest(s.roundRestSeconds);
    s.exerciseRestSeconds = intOrNull(s.exerciseRestSeconds) || null;
    return s;
  }

  async saveSettings(patch: Partial<Settings>): Promise<Settings> {
    const next = { ...(await this.getSettings()), ...patch };
    next.defaultRounds = clampRounds(next.defaultRounds);
    next.roundRestSeconds = clampRoundRest(next.roundRestSeconds);
    next.exerciseRestSeconds = intOrNull(next.exerciseRestSeconds) || null;
    await this.db.transaction(async () => {
      for (const [k, v] of Object.entries(next)) {
        await this.db.run(
          'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
          [k, JSON.stringify(v)],
        );
      }
    });
    return next;
  }

  // ------------------------------------------------------ Entrada en calor
  async getWarmupConfig(): Promise<WarmupConfig[]> {
    const rows = await this.db.query<{ exercise_id: string; target_seconds: number | null; target_reps: number | null }>(
      'SELECT exercise_id, target_seconds, target_reps FROM warmup_config',
    );
    const byId = new Map(rows.map((r) => [r.exercise_id, r]));
    return WARMUP_EXERCISES.map((e) => ({
      exerciseId: e.id,
      targetSeconds: intOrNull(byId.get(e.id)?.target_seconds),
      targetReps: intOrNull(byId.get(e.id)?.target_reps),
    }));
  }

  async saveWarmupConfig(cfg: WarmupConfig): Promise<void> {
    await this.db.run(
      `INSERT INTO warmup_config (exercise_id, target_seconds, target_reps) VALUES (?, ?, ?)
       ON CONFLICT(exercise_id) DO UPDATE SET target_seconds = excluded.target_seconds, target_reps = excluded.target_reps`,
      [cfg.exerciseId, intOrNull(cfg.targetSeconds), intOrNull(cfg.targetReps)],
    );
  }

  /** Devuelve la entrada en calor de una fecha (las 8 filas, aunque no exista aún). */
  async getWarmup(date: string): Promise<WarmupSession | null> {
    const s = await this.db.query<{ id: number }>('SELECT id FROM warmup_sessions WHERE date = ?', [date]);
    const id = s.length ? Number(s[0].id) : 0;
    const rows = id
      ? await this.db.query<{ exercise_id: string; done: number; seconds: number | null; reps: number | null }>(
          'SELECT exercise_id, done, seconds, reps FROM warmup_entries WHERE session_id = ?',
          [id],
        )
      : [];
    const byId = new Map(rows.map((r) => [r.exercise_id, r]));
    const entries: WarmupEntry[] = WARMUP_EXERCISES.map((e) => {
      const r = byId.get(e.id);
      return { exerciseId: e.id, done: !!Number(r?.done ?? 0), seconds: intOrNull(r?.seconds), reps: intOrNull(r?.reps) };
    });
    return { id, date, entries };
  }

  async saveWarmupEntry(date: string, entry: WarmupEntry): Promise<void> {
    if (!WARMUP_EXERCISES.some((e) => e.id === entry.exerciseId)) throw new Error('Ejercicio de entrada en calor desconocido');
    await this.db.transaction(async () => {
      const ts = nowIso();
      await this.db.run(
        `INSERT INTO warmup_sessions (date, created_at, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(date) DO UPDATE SET updated_at = excluded.updated_at`,
        [date, ts, ts],
      );
      const [{ id }] = await this.db.query<{ id: number }>('SELECT id FROM warmup_sessions WHERE date = ?', [date]);
      await this.db.run(
        `INSERT INTO warmup_entries (session_id, exercise_id, done, seconds, reps) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(session_id, exercise_id) DO UPDATE SET done = excluded.done, seconds = excluded.seconds, reps = excluded.reps`,
        [Number(id), entry.exerciseId, entry.done ? 1 : 0, intOrNull(entry.seconds), intOrNull(entry.reps)],
      );
    });
  }

  async deleteWarmup(date: string): Promise<void> {
    await this.db.run('DELETE FROM warmup_sessions WHERE date = ?', [date]);
  }

  /** Resumen de todas las entradas en calor registradas (más reciente primero). */
  async listWarmups(): Promise<{ date: string; done: number; total: number; seconds: number }[]> {
    const rows = await this.db.query<{ date: string; done: number; seconds: number | null }>(
      `SELECT s.date AS date, COALESCE(SUM(e.done), 0) AS done, SUM(e.seconds) AS seconds
       FROM warmup_sessions s LEFT JOIN warmup_entries e ON e.session_id = s.id
       GROUP BY s.id ORDER BY s.date DESC`,
    );
    return rows
      .map((r) => ({ date: r.date, done: Number(r.done), total: WARMUP_EXERCISES.length, seconds: Number(r.seconds ?? 0) }))
      .filter((r) => r.done > 0 || r.seconds > 0);
  }

  // --------------------------------------------------------- Entrenamientos
  async startWorkout(dayId: DayId, rounds: number, date: string): Promise<WorkoutSession> {
    const { lastId } = await this.db.run(
      'INSERT INTO workout_sessions (date, day_id, rounds, started_at) VALUES (?, ?, ?, ?)',
      [date, dayId, clampRounds(rounds), nowIso()],
    );
    return (await this.getWorkout(lastId))!;
  }

  async getWorkout(id: number): Promise<WorkoutSession | null> {
    const rows = await this.db.query<WorkoutRow>('SELECT * FROM workout_sessions WHERE id = ?', [id]);
    return rows.length ? mapWorkout(rows[0]) : null;
  }

  /** Entrenamiento en curso (iniciado y no finalizado), si existe. */
  async getActiveWorkout(): Promise<WorkoutSession | null> {
    const rows = await this.db.query<WorkoutRow>(
      'SELECT * FROM workout_sessions WHERE finished_at IS NULL ORDER BY started_at DESC LIMIT 1',
    );
    return rows.length ? mapWorkout(rows[0]) : null;
  }

  async setWorkoutRounds(id: number, rounds: number): Promise<void> {
    const r = clampRounds(rounds);
    await this.db.transaction(async () => {
      await this.db.run('UPDATE workout_sessions SET rounds = ? WHERE id = ?', [r, id]);
      await this.db.run('DELETE FROM set_logs WHERE session_id = ? AND round > ?', [id, r]);
    });
  }

  async finishWorkout(id: number): Promise<void> {
    await this.db.run('UPDATE workout_sessions SET finished_at = ? WHERE id = ?', [nowIso(), id]);
  }

  async deleteWorkout(id: number): Promise<void> {
    await this.db.run('DELETE FROM workout_sessions WHERE id = ?', [id]);
  }

  async listWorkouts(): Promise<(WorkoutSession & { setCount: number })[]> {
    const rows = await this.db.query<WorkoutRow & { set_count: number }>(
      `SELECT w.*, (SELECT COUNT(*) FROM set_logs s WHERE s.session_id = w.id) AS set_count
       FROM workout_sessions w ORDER BY w.date DESC, w.started_at DESC`,
    );
    return rows.map((r) => ({ ...mapWorkout(r), setCount: Number(r.set_count) }));
  }

  /** Guarda (o reemplaza) el resultado real de una ronda de un ejercicio. */
  async saveSet(sessionId: number, exerciseId: string, round: number, reps: number | null, seconds: number | null): Promise<void> {
    const w = await this.getWorkout(sessionId);
    if (!w) throw new Error('Entrenamiento inexistente');
    if (round < 1 || round > w.rounds) throw new Error('Ronda fuera de rango');
    const r = intOrNull(reps);
    const s = intOrNull(seconds);
    if (r === null && s === null) throw new Error('Ingresá repeticiones o tiempo');
    await this.db.run(
      `INSERT INTO set_logs (session_id, exercise_id, round, reps, seconds, created_at) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(session_id, exercise_id, round) DO UPDATE SET reps = excluded.reps, seconds = excluded.seconds, created_at = excluded.created_at`,
      [sessionId, exerciseId, round, r, s, nowIso()],
    );
  }

  async deleteSet(sessionId: number, exerciseId: string, round: number): Promise<void> {
    await this.db.run('DELETE FROM set_logs WHERE session_id = ? AND exercise_id = ? AND round = ?', [sessionId, exerciseId, round]);
  }

  async getSets(sessionId: number): Promise<SetLog[]> {
    const rows = await this.db.query<SetRow>('SELECT * FROM set_logs WHERE session_id = ? ORDER BY exercise_id, round', [sessionId]);
    return rows.map(mapSet);
  }

  async logRest(sessionId: number, kind: RestLog['kind'], seconds: number): Promise<void> {
    if (seconds <= 0) return;
    await this.db.run('INSERT INTO rest_logs (session_id, kind, seconds, created_at) VALUES (?, ?, ?, ?)', [
      sessionId,
      kind,
      Math.round(seconds),
      nowIso(),
    ]);
  }

  async getRests(sessionId: number): Promise<RestLog[]> {
    const rows = await this.db.query<{ id: number; session_id: number; kind: string; seconds: number; created_at: string }>(
      'SELECT * FROM rest_logs WHERE session_id = ? ORDER BY created_at',
      [sessionId],
    );
    return rows.map((r) => ({
      id: Number(r.id),
      sessionId: Number(r.session_id),
      kind: r.kind as RestLog['kind'],
      seconds: Number(r.seconds),
      createdAt: r.created_at,
    }));
  }

  // ---------------------------------------------------------------- Progreso
  /** Todos los registros de un ejercicio, agrupados por sesión (cronológico). */
  async exerciseHistory(exerciseId: string): Promise<{ session: WorkoutSession; sets: SetLog[] }[]> {
    const rows = await this.db.query<SetRow & { w_date: string; w_day: string; w_rounds: number; w_started: string; w_finished: string | null }>(
      `SELECT s.*, w.date AS w_date, w.day_id AS w_day, w.rounds AS w_rounds, w.started_at AS w_started, w.finished_at AS w_finished
       FROM set_logs s JOIN workout_sessions w ON w.id = s.session_id
       WHERE s.exercise_id = ? ORDER BY w.date ASC, w.started_at ASC, s.round ASC`,
      [exerciseId],
    );
    const out: { session: WorkoutSession; sets: SetLog[] }[] = [];
    for (const r of rows) {
      let g = out[out.length - 1];
      if (!g || g.session.id !== Number(r.session_id)) {
        g = {
          session: mapWorkout({ id: r.session_id, date: r.w_date, day_id: r.w_day, rounds: r.w_rounds, started_at: r.w_started, finished_at: r.w_finished }),
          sets: [],
        };
        out.push(g);
      }
      g.sets.push(mapSet(r));
    }
    return out;
  }

  /** Cantidad de registros por ejercicio (para listar los que tienen historial). */
  async exerciseLogCounts(): Promise<Record<string, number>> {
    const rows = await this.db.query<{ exercise_id: string; n: number }>(
      'SELECT exercise_id, COUNT(DISTINCT session_id) AS n FROM set_logs GROUP BY exercise_id',
    );
    return Object.fromEntries(rows.map((r) => [r.exercise_id, Number(r.n)]));
  }

  /** Fechas con actividad: entrenamientos finalizados y entradas en calor. */
  async activityByDate(): Promise<Record<string, { workouts: DayId[]; warmupDone: number }>> {
    const out: Record<string, { workouts: DayId[]; warmupDone: number }> = {};
    const ws = await this.db.query<{ date: string; day_id: string }>(
      'SELECT date, day_id FROM workout_sessions WHERE finished_at IS NOT NULL ORDER BY date',
    );
    for (const w of ws) (out[w.date] ??= { workouts: [], warmupDone: 0 }).workouts.push(w.day_id as DayId);
    for (const wu of await this.listWarmups()) (out[wu.date] ??= { workouts: [], warmupDone: 0 }).warmupDone = wu.done;
    return out;
  }
}
