import { describe, expect, it } from 'vitest';
import { ROUTINES, WARMUP_EXERCISES, WEEK_PLAN, parseRange } from '../src/data/routines';

describe('fichas originales', () => {
  it('tres rutinas de siete ejercicios, Full Body, en lunes/miércoles/viernes', () => {
    expect(ROUTINES.map((r) => [r.title, r.weekday, r.type, r.exercises.length])).toEqual([
      ['Día 1', 'Lunes', 'Full Body', 7],
      ['Día 2', 'Miércoles', 'Full Body', 7],
      ['Día 3', 'Viernes', 'Full Body', 7],
    ]);
  });

  it('respeta nombres, patrones, intensidades y rangos', () => {
    const table = ROUTINES.map((r) => r.exercises.map((e) => [e.number, e.name, e.pattern, e.intensity, e.range]));
    expect(table).toEqual([
      [
        [1, 'Cuelgues', 'Tracción', 'Libre o asistido', '15-45 segundos'],
        [2, 'Fondos en banco', 'Empuje', 'Piernas mesita o estiradas', '4-12'],
        [3, 'Sentadillas', 'Piernas', '—', '5-15'],
        [4, 'Remos invertidos supinos', 'Tracción', 'Piernas mesita o estiradas', '5-15'],
        [5, 'Flexiones de brazos', 'Empuje', 'Escapulares', '8-16'],
        [6, 'Elevación de glúteos', 'Piernas', '—', '10-30'],
        [7, 'Hollow body', 'Core', 'Tuck', '10-30 segundos'],
      ],
      [
        [1, 'Dominadas pronas multiplano', 'Tracción', '—', '3-6'],
        [2, 'Soporte en fondo paralelas', 'Empuje', '—', '15-45 segundos'],
        [3, 'Estocadas', 'Piernas', 'Andando', '5-15 por lado'],
        [4, 'Remos invertidos pronos', 'Tracción', 'Piernas mesita o estiradas', '5-10'],
        [5, 'Flexiones de brazos', 'Empuje', 'Excéntricas de 3-8 segundos', '3-6'],
        [6, 'PMUP', 'Piernas', 'Asistido o libre', '3-6 por lado'],
        [7, 'Plancha frontal', 'Core', 'Normal o avanzada', '15-45 segundos'],
      ],
      [
        [1, 'Dominadas supinas', 'Tracción', 'Con banda o negativas', '1-5'],
        [2, 'Soporte en pica', 'Empuje', '—', '10-30 segundos'],
        [3, 'Paseo lateral', 'Piernas', 'Opcional: bandas', '6-18 por lado'],
        [4, 'Remos invertidos supinos', 'Tracción', 'Piernas mesita o estiradas', '5-15'],
        [5, 'Flexiones de brazos', 'Empuje', 'Inclinadas', '5-15'],
        [6, 'Wall sit', 'Piernas', 'Pared', '15-45 segundos'],
        [7, 'Plancha invertida', 'Core', 'Piernas mesita o estiradas', '15-45 segundos'],
      ],
    ]);
  });

  it('la intensidad "Excéntricas de 3-8 segundos" no convierte el ejercicio en uno por tiempo', () => {
    const e = ROUTINES[1].exercises[4];
    expect(e.measure).toBe('reps');
    expect([e.min, e.max]).toEqual([3, 6]);
  });

  it('interpreta los rangos', () => {
    expect(parseRange('15-45 segundos')).toEqual({ min: 15, max: 45, measure: 'time', perSide: false });
    expect(parseRange('6-18 por lado')).toEqual({ min: 6, max: 18, measure: 'reps', perSide: true });
  });

  it('ocho ejercicios de entrada en calor con los nombres exactos', () => {
    expect(WARMUP_EXERCISES.map((e) => e.name)).toEqual([
      'Plancha alta + rodilla',
      'Plancha B. lateral',
      'Plancha alta + baja',
      'Sentadilla isométrica',
      'Plancha alta + toc hombr.',
      'Rodilla a sentadilla',
      'Ranita',
      'Vertical',
    ]);
  });

  it('organización semanal', () => {
    const p = Object.fromEntries(WEEK_PLAN.map((d) => [d.label, [d.warmup, d.routine]]));
    expect(p).toEqual({
      Lunes: [true, 'dia1'],
      Martes: [true, null],
      Miércoles: [true, 'dia2'],
      Jueves: [true, null],
      Viernes: [true, 'dia3'],
      Sábado: [false, null],
      Domingo: [false, null],
    });
  });

  it('ids únicos', () => {
    const ids = [...ROUTINES.flatMap((r) => r.exercises.map((e) => e.id)), ...WARMUP_EXERCISES.map((e) => e.id)];
    expect(new Set(ids).size).toBe(ids.length);
  });
});
