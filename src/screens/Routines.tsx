/** Rutinas: acceso a Día 1, 2 y 3, y ficha de cada rutina. */
import { useState } from 'react';
import { useApp, useData } from '../app/context';
import { ROUTINES, ROUTINE_RULES, getRoutine } from '../data/routines';
import type { DayId } from '../domain/types';
import { capitalize, formatLong, todayKey } from '../lib/dates';
import { IconChevron, IconPlay } from '../components/Icons';
import { Segmented, TopBar } from '../components/ui';

export function RoutineList() {
  const { push, repo } = useApp();
  const { data: workouts } = useData(() => repo.listWorkouts());
  return (
    <div className="stack-lg">
      <TopBar eyebrow="Entrenamiento principal" title="Rutinas" />
      {ROUTINES.map((r) => {
        const last = workouts?.find((w) => w.dayId === r.id && w.finishedAt);
        const count = workouts?.filter((w) => w.dayId === r.id && w.finishedAt).length ?? 0;
        return (
          <div key={r.id} className="card click" onClick={() => push({ name: 'routine', dayId: r.id })}>
            <div className="row between">
              <div>
                <div className="eyebrow">{r.weekday} · {r.type}</div>
                <h1 style={{ fontSize: 32 }}>{r.title}</h1>
              </div>
              <IconChevron className="chev" />
            </div>
            <div className="stack" style={{ gap: 4, marginTop: 10 }}>
              {r.exercises.map((e) => (
                <div key={e.id} className="row small" style={{ gap: 8 }}>
                  <span className="num muted" style={{ width: 14, fontWeight: 700 }}>{e.number}</span>
                  <span className="grow">{e.name}</span>
                  <span className="num muted">{e.range}</span>
                </div>
              ))}
            </div>
            <div className="tiny muted" style={{ marginTop: 10 }}>
              {count ? `${count} ${count === 1 ? 'sesión' : 'sesiones'} · última: ${formatLong(last!.date)}` : 'Sin sesiones registradas'}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function RoutineDetail({ dayId }: { dayId: DayId }) {
  const { repo, settings, push, back, confirm, bump } = useApp();
  const routine = getRoutine(dayId);
  const [rounds, setRounds] = useState(settings.defaultRounds);
  const { data } = useData(async () => ({ active: await repo.getActiveWorkout(), workouts: await repo.listWorkouts() }), [dayId]);
  const recent = data?.workouts.filter((w) => w.dayId === dayId).slice(0, 5) ?? [];
  const active = data?.active;

  const start = async () => {
    if (active) {
      const ok = await confirm({
        title: 'Hay un entrenamiento en curso',
        message: `${getRoutine(active.dayId).title} del ${formatLong(active.date)} no fue finalizado. ¿Finalizarlo y empezar ${routine.title}?`,
        confirmText: 'Sí, empezar',
      });
      if (!ok) return;
      await repo.finishWorkout(active.id);
    }
    const w = await repo.startWorkout(dayId, rounds, todayKey());
    bump();
    push({ name: 'workout', sessionId: w.id });
  };

  return (
    <div className="stack-lg">
      <TopBar onBack={back} eyebrow={`${routine.weekday} · ${routine.type}`} title={routine.title} />

      <div className="card tight">
        <table className="ficha">
          <thead>
            <tr><th>Nº</th><th>Ejercicio</th><th>Patrón</th><th className="r">Repeticiones</th></tr>
          </thead>
          <tbody>
            {routine.exercises.map((e) => (
              <tr key={e.id}>
                <td className="n">{e.number}</td>
                <td className="ex">{e.name}<span className="sub">{e.intensity}</span></td>
                <td className="muted">{e.pattern}</td>
                <td className="r">{e.range}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card stack" style={{ gap: 6 }}>
        <div className="row between small"><span className="muted">Rondas</span><b className="num" style={{ fontSize: 18 }}>{ROUTINE_RULES.roundsMin} a {ROUTINE_RULES.roundsMax}</b></div>
        <div className="row between small"><span className="muted">Entre ejercicios</span><b>Descanso mínimo</b></div>
        <div className="row between small"><span className="muted">Entre rondas</span><b className="num" style={{ fontSize: 18 }}>2 a 4 min</b></div>
      </div>

      {active?.dayId === dayId ? (
        <button className="btn primary xl block" onClick={() => push({ name: 'workout', sessionId: active.id })}>Continuar entrenamiento</button>
      ) : (
        <div className="stack">
          <div className="field">
            <label>Cantidad de rondas</label>
            <Segmented label="Rondas" options={[2, 3, 4].map((n) => ({ value: n, label: `${n} rondas` }))} value={rounds} onChange={setRounds} />
          </div>
          <button className="btn primary xl block" onClick={start}><IconPlay width={20} height={20} /> Empezar {routine.title}</button>
        </div>
      )}

      {recent.length > 0 && (
        <section className="stack">
          <div className="section-title"><h2>Sesiones recientes</h2></div>
          <div className="card tight">
            {recent.map((w) => (
              <div key={w.id} className="list-item" onClick={() => push({ name: w.finishedAt ? 'session' : 'workout', sessionId: w.id })}>
                <div className="grow">
                  <div style={{ fontWeight: 600 }}>{capitalize(formatLong(w.date))}</div>
                  <div className="tiny muted">{w.rounds} rondas · {w.setCount} registros {w.finishedAt ? '' : '· en curso'}</div>
                </div>
                <IconChevron className="chev" />
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
