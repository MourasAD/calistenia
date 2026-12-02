/**
 * Rutinas basadas EXACTAMENTE en las fichas originales.
 * No modificar nombres, patrones, intensidades ni rangos.
 */
import type { DayId, Routine, RoutineExercise, WarmupExercise } from '../domain/types';

/** Configuración común de las tres rutinas, según la ficha. */
export const ROUTINE_RULES = {
  roundsMin: 2,
  roundsMax: 4,
  exerciseRest: 'Descanso mínimo entre ejercicios',
  roundRestMinSeconds: 120,
  roundRestMaxSeconds: 240,
  roundRestLabel: 'Descanso entre rondas: 2 a 4 minutos',
} as const;

type ExInput = Omit<RoutineExercise, 'measure' | 'min' | 'max' | 'perSide'>;

/** Interpreta el rango de la ficha ("15-45 segundos", "5-15 por lado"...). */
export function parseRange(range: string): Pick<RoutineExercise, 'measure' | 'min' | 'max' | 'perSide'> {
  const m = range.match(/(\d+)\s*-\s*(\d+)/);
  if (!m) throw new Error(`Rango inválido: ${range}`);
  return {
    min: Number(m[1]),
    max: Number(m[2]),
    measure: /segundo/i.test(range) ? 'time' : 'reps',
    perSide: /por lado/i.test(range),
  };
}

function ex(e: ExInput): RoutineExercise {
  return { ...e, ...parseRange(e.range) };
}

export const ROUTINES: Routine[] = [
  {
    id: 'dia1',
    title: 'Día 1',
    weekday: 'Lunes',
    weekdayIndex: 1,
    type: 'Full Body',
    exercises: [
      ex({ id: 'd1-cuelgues', number: 1, name: 'Cuelgues', pattern: 'Tracción', intensity: 'Libre o asistido', range: '15-45 segundos' }),
      ex({ id: 'd1-fondos-banco', number: 2, name: 'Fondos en banco', pattern: 'Empuje', intensity: 'Piernas mesita o estiradas', range: '4-12' }),
      ex({ id: 'd1-sentadillas', number: 3, name: 'Sentadillas', pattern: 'Piernas', intensity: '—', range: '5-15' }),
      ex({ id: 'd1-remos-supinos', number: 4, name: 'Remos invertidos supinos', pattern: 'Tracción', intensity: 'Piernas mesita o estiradas', range: '5-15' }),
      ex({ id: 'd1-flexiones', number: 5, name: 'Flexiones de brazos', pattern: 'Empuje', intensity: 'Escapulares', range: '8-16' }),
      ex({ id: 'd1-elevacion-gluteos', number: 6, name: 'Elevación de glúteos', pattern: 'Piernas', intensity: '—', range: '10-30' }),
      ex({ id: 'd1-hollow-body', number: 7, name: 'Hollow body', pattern: 'Core', intensity: 'Tuck', range: '10-30 segundos' }),
    ],
  },
  {
    id: 'dia2',
    title: 'Día 2',
    weekday: 'Miércoles',
    weekdayIndex: 3,
    type: 'Full Body',
    exercises: [
      ex({ id: 'd2-dominadas-pronas', number: 1, name: 'Dominadas pronas multiplano', pattern: 'Tracción', intensity: '—', range: '3-6' }),
      ex({ id: 'd2-soporte-paralelas', number: 2, name: 'Soporte en fondo paralelas', pattern: 'Empuje', intensity: '—', range: '15-45 segundos' }),
      ex({ id: 'd2-estocadas', number: 3, name: 'Estocadas', pattern: 'Piernas', intensity: 'Andando', range: '5-15 por lado' }),
      ex({ id: 'd2-remos-pronos', number: 4, name: 'Remos invertidos pronos', pattern: 'Tracción', intensity: 'Piernas mesita o estiradas', range: '5-10' }),
      ex({ id: 'd2-flexiones', number: 5, name: 'Flexiones de brazos', pattern: 'Empuje', intensity: 'Excéntricas de 3-8 segundos', range: '3-6' }),
      ex({ id: 'd2-pmup', number: 6, name: 'PMUP', pattern: 'Piernas', intensity: 'Asistido o libre', range: '3-6 por lado' }),
      ex({ id: 'd2-plancha-frontal', number: 7, name: 'Plancha frontal', pattern: 'Core', intensity: 'Normal o avanzada', range: '15-45 segundos' }),
    ],
  },
  {
    id: 'dia3',
    title: 'Día 3',
    weekday: 'Viernes',
    weekdayIndex: 5,
    type: 'Full Body',
    exercises: [
      ex({ id: 'd3-dominadas-supinas', number: 1, name: 'Dominadas supinas', pattern: 'Tracción', intensity: 'Con banda o negativas', range: '1-5' }),
      ex({ id: 'd3-soporte-pica', number: 2, name: 'Soporte en pica', pattern: 'Empuje', intensity: '—', range: '10-30 segundos' }),
      ex({ id: 'd3-paseo-lateral', number: 3, name: 'Paseo lateral', pattern: 'Piernas', intensity: 'Opcional: bandas', range: '6-18 por lado' }),
      ex({ id: 'd3-remos-supinos', number: 4, name: 'Remos invertidos supinos', pattern: 'Tracción', intensity: 'Piernas mesita o estiradas', range: '5-15' }),
      ex({ id: 'd3-flexiones', number: 5, name: 'Flexiones de brazos', pattern: 'Empuje', intensity: 'Inclinadas', range: '5-15' }),
      ex({ id: 'd3-wall-sit', number: 6, name: 'Wall sit', pattern: 'Piernas', intensity: 'Pared', range: '15-45 segundos' }),
      ex({ id: 'd3-plancha-invertida', number: 7, name: 'Plancha invertida', pattern: 'Core', intensity: 'Piernas mesita o estiradas', range: '15-45 segundos' }),
    ],
  },
];

/** Los ocho ejercicios de la entrada en calor, con los nombres tal cual. */
export const WARMUP_EXERCISES: WarmupExercise[] = [
  { id: 'wu-plancha-alta-rodilla', number: 1, name: 'Plancha alta + rodilla' },
  { id: 'wu-plancha-b-lateral', number: 2, name: 'Plancha B. lateral' },
  { id: 'wu-plancha-alta-baja', number: 3, name: 'Plancha alta + baja' },
  { id: 'wu-sentadilla-isometrica', number: 4, name: 'Sentadilla isométrica' },
  { id: 'wu-plancha-alta-toc-hombr', number: 5, name: 'Plancha alta + toc hombr.' },
  { id: 'wu-rodilla-a-sentadilla', number: 6, name: 'Rodilla a sentadilla' },
  { id: 'wu-ranita', number: 7, name: 'Ranita' },
  { id: 'wu-vertical', number: 8, name: 'Vertical' },
];

export function getRoutine(id: DayId): Routine {
  const r = ROUTINES.find((x) => x.id === id);
  if (!r) throw new Error(`Rutina desconocida: ${id}`);
  return r;
}

export function findExercise(exerciseId: string): { routine: Routine; exercise: RoutineExercise } | null {
  for (const routine of ROUTINES) {
    const exercise = routine.exercises.find((e) => e.id === exerciseId);
    if (exercise) return { routine, exercise };
  }
  return null;
}

export interface DayPlan {
  weekdayIndex: number; // 0 = domingo ... 6 = sábado
  short: string;
  label: string;
  warmup: boolean;
  routine: DayId | null;
}

/** Organización semanal: entrada en calor L-V; Día 1/2/3 en L/M/V. */
export const WEEK_PLAN: DayPlan[] = [
  { weekdayIndex: 1, short: 'LUN', label: 'Lunes', warmup: true, routine: 'dia1' },
  { weekdayIndex: 2, short: 'MAR', label: 'Martes', warmup: true, routine: null },
  { weekdayIndex: 3, short: 'MIÉ', label: 'Miércoles', warmup: true, routine: 'dia2' },
  { weekdayIndex: 4, short: 'JUE', label: 'Jueves', warmup: true, routine: null },
  { weekdayIndex: 5, short: 'VIE', label: 'Viernes', warmup: true, routine: 'dia3' },
  { weekdayIndex: 6, short: 'SÁB', label: 'Sábado', warmup: false, routine: null },
  { weekdayIndex: 0, short: 'DOM', label: 'Domingo', warmup: false, routine: null },
];

export function planForDate(d: Date): DayPlan {
  return WEEK_PLAN.find((p) => p.weekdayIndex === d.getDay())!;
}
