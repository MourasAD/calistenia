/** Cálculos de progreso derivados de los registros (sin datos ficticios). */
import type { RoutineExercise, SetLog, WorkoutSession } from './types';
import { addDays, startOfWeek, toDateKey } from '../lib/dates';

/** Valor principal de una serie según cómo se mide el ejercicio. */
export function setValue(ex: Pick<RoutineExercise, 'measure'>, s: SetLog): number | null {
  return ex.measure === 'time' ? s.seconds : s.reps;
}

export interface SessionSummary {
  date: string;
  sessionId: number;
  best: number;
  total: number;
  values: (number | null)[];
}

export function summarizeSessions(ex: RoutineExercise, history: { session: WorkoutSession; sets: SetLog[] }[]): SessionSummary[] {
  return history.map(({ session, sets }) => {
    const values = Array.from({ length: Math.max(session.rounds, ...sets.map((s) => s.round)) }, (_, i) => {
      const s = sets.find((x) => x.round === i + 1);
      return s ? setValue(ex, s) : null;
    });
    const nums = values.filter((v): v is number => v !== null);
    return {
      date: session.date,
      sessionId: session.id,
      best: nums.length ? Math.max(...nums) : 0,
      total: nums.reduce((a, b) => a + b, 0),
      values,
    };
  });
}

export interface WeekCount {
  weekStart: string;
  workouts: number;
  warmups: number;
}

/** Sesiones por semana (lunes a domingo) de las últimas `weeks` semanas. */
export function sessionsPerWeek(
  workoutDates: string[],
  warmupDates: string[],
  weeks: number,
  today: Date = new Date(),
): WeekCount[] {
  const current = startOfWeek(today);
  const result: WeekCount[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const ws = addDays(current, -7 * i);
    const from = toDateKey(ws);
    const to = toDateKey(addDays(ws, 6));
    const inRange = (d: string) => d >= from && d <= to;
    result.push({ weekStart: from, workouts: workoutDates.filter(inRange).length, warmups: warmupDates.filter(inRange).length });
  }
  return result;
}
