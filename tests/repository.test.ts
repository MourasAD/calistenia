import { describe, expect, it } from 'vitest';
import { freshRepo } from './helpers';
import { exportBackup, importBackup, parseBackup, wipeAll } from '../src/db/backup';
import { migrate } from '../src/db/schema';
import { sessionsPerWeek, summarizeSessions } from '../src/domain/stats';
import { getRoutine } from '../src/data/routines';

describe('ajustes', () => {
  it('valores iniciales sin inventar descansos entre ejercicios', async () => {
    const { repo } = await freshRepo();
    const s = await repo.getSettings();
    expect(s.defaultRounds).toBe(2);
    expect(s.roundRestSeconds).toBe(120);
    expect(s.exerciseRestSeconds).toBeNull();
  });
  it('limita rondas (2-4) y descanso entre rondas (2-4 min)', async () => {
    const { repo } = await freshRepo();
    await repo.saveSettings({ defaultRounds: 9, roundRestSeconds: 999 });
    let s = await repo.getSettings();
    expect([s.defaultRounds, s.roundRestSeconds]).toEqual([4, 240]);
    await repo.saveSettings({ defaultRounds: 1, roundRestSeconds: 10, exerciseRestSeconds: 30 });
    s = await repo.getSettings();
    expect([s.defaultRounds, s.roundRestSeconds, s.exerciseRestSeconds]).toEqual([2, 120, 30]);
  });
  it('migrar dos veces no pierde datos', async () => {
    const { repo, driver } = await freshRepo();
    await repo.saveSettings({ defaultRounds: 3 });
    await migrate(driver);
    expect((await repo.getSettings()).defaultRounds).toBe(3);
  });
});

describe('entrada en calor', () => {
  it('sin configuración predeterminada de tiempos ni repeticiones', async () => {
    const { repo } = await freshRepo();
    const cfg = await repo.getWarmupConfig();
    expect(cfg).toHaveLength(8);
    expect(cfg.every((c) => c.targetSeconds === null && c.targetReps === null)).toBe(true);
    await repo.saveWarmupConfig({ exerciseId: cfg[0].exerciseId, targetSeconds: 30, targetReps: null });
    expect((await repo.getWarmupConfig())[0].targetSeconds).toBe(30);
  });
  it('marca ejercicios, guarda tiempos y conserva la fecha', async () => {
    const { repo } = await freshRepo();
    const empty = await repo.getWarmup('2026-12-01');
    expect(empty!.entries.every((e) => !e.done)).toBe(true);
    const id0 = empty!.entries[0].exerciseId;
    await repo.saveWarmupEntry('2026-12-01', { exerciseId: id0, done: true, seconds: 42, reps: null });
    await repo.saveWarmupEntry('2026-12-01', { exerciseId: empty!.entries[1].exerciseId, done: true, seconds: null, reps: 10 });
    const w = await repo.getWarmup('2026-12-01');
    expect(w!.entries.filter((e) => e.done)).toHaveLength(2);
    expect(w!.entries[0].seconds).toBe(42);
    const list = await repo.listWarmups();
    expect(list).toEqual([{ date: '2026-12-01', done: 2, total: 8, seconds: 42 }]);
    // desmarcar
    await repo.saveWarmupEntry('2026-12-01', { exerciseId: id0, done: false, seconds: 42, reps: null });
    expect((await repo.listWarmups())[0].done).toBe(1);
  });
});

describe('entrenamientos', () => {
  it('flujo completo: iniciar, registrar rondas distintas, descansos y finalizar', async () => {
    const { repo } = await freshRepo();
    const w = await repo.startWorkout('dia1', 3, '2026-11-30');
    expect(await repo.getActiveWorkout()).toMatchObject({ id: w.id, rounds: 3, finishedAt: null });

    await repo.saveSet(w.id, 'd1-fondos-banco', 1, 10, null);
    await repo.saveSet(w.id, 'd1-fondos-banco', 2, 8, null);
    await repo.saveSet(w.id, 'd1-fondos-banco', 3, 7, null);
    await repo.saveSet(w.id, 'd1-cuelgues', 1, null, 33);
    // corregir una ronda reemplaza el valor
    await repo.saveSet(w.id, 'd1-fondos-banco', 2, 9, null);
    await expect(repo.saveSet(w.id, 'd1-cuelgues', 4, null, 10)).rejects.toThrow();
    await expect(repo.saveSet(w.id, 'd1-cuelgues', 2, null, null)).rejects.toThrow();
    await repo.logRest(w.id, 'exercise', 25);
    await repo.logRest(w.id, 'round', 180);

    const sets = await repo.getSets(w.id);
    expect(sets.filter((s) => s.exerciseId === 'd1-fondos-banco').map((s) => s.reps)).toEqual([10, 9, 7]);
    expect((await repo.getRests(w.id)).map((r) => [r.kind, r.seconds])).toEqual([['exercise', 25], ['round', 180]]);

    await repo.finishWorkout(w.id);
    expect(await repo.getActiveWorkout()).toBeNull();
    const act = await repo.activityByDate();
    expect(act['2026-11-30'].workouts).toEqual(['dia1']);
  });

  it('reducir las rondas elimina los registros sobrantes', async () => {
    const { repo } = await freshRepo();
    const w = await repo.startWorkout('dia2', 4, '2026-12-02');
    await repo.saveSet(w.id, 'd2-estocadas', 4, 12, null);
    await repo.setWorkoutRounds(w.id, 3);
    expect(await repo.getSets(w.id)).toHaveLength(0);
  });

  it('historial por ejercicio, ordenado cronológicamente', async () => {
    const { repo } = await freshRepo();
    const a = await repo.startWorkout('dia1', 2, '2026-11-23');
    await repo.saveSet(a.id, 'd1-sentadillas', 1, 10, null);
    await repo.saveSet(a.id, 'd1-sentadillas', 2, 9, null);
    const b = await repo.startWorkout('dia1', 2, '2026-11-30');
    await repo.saveSet(b.id, 'd1-sentadillas', 1, 12, null);
    const h = await repo.exerciseHistory('d1-sentadillas');
    expect(h.map((g) => g.session.date)).toEqual(['2026-11-23', '2026-11-30']);
    const ex = getRoutine('dia1').exercises[2];
    const sum = summarizeSessions(ex, h);
    expect(sum.map((s) => [s.best, s.total, s.values])).toEqual([
      [10, 19, [10, 9]],
      [12, 12, [12, null]],
    ]);
    expect(await repo.exerciseLogCounts()).toEqual({ 'd1-sentadillas': 2 });
  });

  it('borrar un entrenamiento borra sus series', async () => {
    const { repo, driver } = await freshRepo();
    const w = await repo.startWorkout('dia3', 2, '2026-12-04');
    await repo.saveSet(w.id, 'd3-wall-sit', 1, null, 40);
    await repo.deleteWorkout(w.id);
    expect(await driver.query('SELECT * FROM set_logs')).toHaveLength(0);
  });
});

describe('copias de seguridad', () => {
  it('exporta e importa todo (rutina, historial y ajustes)', async () => {
    const src = await freshRepo();
    await src.repo.saveSettings({ defaultRounds: 4, exerciseRestSeconds: 20 });
    await src.repo.saveWarmupConfig({ exerciseId: 'wu-ranita', targetSeconds: null, targetReps: 12 });
    await src.repo.saveWarmupEntry('2026-12-01', { exerciseId: 'wu-ranita', done: true, seconds: 50, reps: 12 });
    const w = await src.repo.startWorkout('dia2', 2, '2026-12-02');
    await src.repo.saveSet(w.id, 'd2-pmup', 1, 4, null);
    await src.repo.logRest(w.id, 'round', 150);
    await src.repo.finishWorkout(w.id);

    const backup = await exportBackup(src.driver);
    expect(backup.routine.routines).toHaveLength(3);
    expect(backup.routine.warmupExercises).toHaveLength(8);
    const text = JSON.stringify(backup);

    const dst = await freshRepo();
    await dst.repo.startWorkout('dia1', 2, '2026-01-01'); // datos previos que deben reemplazarse
    const res = await importBackup(dst.driver, parseBackup(text));
    expect(res).toEqual({ workouts: 1, warmups: 1, sets: 1 });
    expect(await dst.repo.getSettings()).toMatchObject({ defaultRounds: 4, exerciseRestSeconds: 20 });
    expect((await dst.repo.getWarmupConfig()).find((c) => c.exerciseId === 'wu-ranita')!.targetReps).toBe(12);
    expect((await dst.repo.listWorkouts()).map((x) => x.date)).toEqual(['2026-12-02']);
    expect((await dst.repo.getSets(w.id))[0].reps).toBe(4);
    expect(await dst.repo.getRests(w.id)).toHaveLength(1);
  });

  it('rechaza archivos inválidos sin tocar los datos', async () => {
    expect(() => parseBackup('no json')).toThrow(/JSON/);
    expect(() => parseBackup('{"app":"otra"}')).toThrow(/copia/);
    const { repo, driver } = await freshRepo();
    await repo.startWorkout('dia1', 2, '2026-12-01');
    const bad = { app: 'calistenia-tracker', format: 1, data: { set_logs: [{ id: 1, session_id: 999, exercise_id: 'x', round: 1, reps: 1, seconds: null, created_at: 'x' }] } };
    await expect(importBackup(driver, parseBackup(JSON.stringify(bad)))).rejects.toThrow();
    expect(await repo.listWorkouts()).toHaveLength(1); // rollback
  });

  it('borrar todo', async () => {
    const { repo, driver } = await freshRepo();
    await repo.startWorkout('dia1', 2, '2026-12-01');
    await wipeAll(driver);
    expect(await repo.listWorkouts()).toHaveLength(0);
  });
});

describe('estadísticas', () => {
  it('sesiones por semana (lunes a domingo)', () => {
    const today = new Date(2026, 11, 2); // miércoles 2/12/2026
    const r = sessionsPerWeek(['2026-11-30', '2026-12-02', '2026-11-27'], ['2026-11-30', '2026-12-01'], 2, today);
    expect(r).toEqual([
      { weekStart: '2026-11-23', workouts: 1, warmups: 0 },
      { weekStart: '2026-11-30', workouts: 2, warmups: 2 },
    ]);
  });
});
