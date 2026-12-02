/** Tipos de dominio de la aplicación. */

export type Pattern = 'Tracción' | 'Empuje' | 'Piernas' | 'Core';

/** Cómo se mide un ejercicio: por repeticiones o por tiempo (segundos). */
export type Measure = 'reps' | 'time';

export interface RoutineExercise {
  /** Identificador estable, usado como clave en la base de datos. */
  id: string;
  /** Número dentro de la ficha (1..7). */
  number: number;
  name: string;
  pattern: Pattern;
  /** Intensidad o variante tal como figura en la ficha ("—" si no tiene). */
  intensity: string;
  /** Rango recomendado tal como figura en la ficha. */
  range: string;
  measure: Measure;
  /** Rango numérico (mínimo y máximo) extraído de la ficha. */
  min: number;
  max: number;
  /** Indica si el rango se expresa "por lado". */
  perSide: boolean;
}

export type DayId = 'dia1' | 'dia2' | 'dia3';

export interface Routine {
  id: DayId;
  title: string;
  weekday: string;
  /** 1 = lunes ... 5 = viernes (convención de Date.getDay()). */
  weekdayIndex: number;
  type: string;
  exercises: RoutineExercise[];
}

export interface WarmupExercise {
  id: string;
  number: number;
  name: string;
}

export interface WarmupConfig {
  exerciseId: string;
  /** Tiempo objetivo en segundos (configurable, sin valor por defecto). */
  targetSeconds: number | null;
  /** Repeticiones objetivo (configurable, sin valor por defecto). */
  targetReps: number | null;
}

export interface WarmupEntry {
  exerciseId: string;
  done: boolean;
  seconds: number | null;
  reps: number | null;
}

export interface WarmupSession {
  id: number;
  date: string; // YYYY-MM-DD
  entries: WarmupEntry[];
}

export interface WorkoutSession {
  id: number;
  date: string; // YYYY-MM-DD
  dayId: DayId;
  rounds: number;
  startedAt: string; // ISO
  finishedAt: string | null; // ISO
}

export interface SetLog {
  id: number;
  sessionId: number;
  exerciseId: string;
  round: number;
  reps: number | null;
  seconds: number | null;
  createdAt: string; // ISO
}

export interface RestLog {
  id: number;
  sessionId: number;
  kind: 'exercise' | 'round';
  seconds: number;
  createdAt: string;
}

export interface Settings {
  /** Rondas por defecto al iniciar un entrenamiento (2 a 4). */
  defaultRounds: number;
  /** Descanso entre rondas en segundos (120 a 240). */
  roundRestSeconds: number;
  /**
   * Descanso entre ejercicios en segundos. null = la ficha indica "descanso
   * mínimo" sin un valor: se usa un cronómetro ascendente.
   */
  exerciseRestSeconds: number | null;
  /** Vibrar al terminar una cuenta regresiva. */
  vibrate: boolean;
  /** Mantener la pantalla encendida durante el entrenamiento. */
  keepAwake: boolean;
}
