/** Inicio: actividad de hoy, semana actual y próximo entrenamiento. */
import { useApp, useData } from '../app/context';
import { ROUTINES, WARMUP_EXERCISES, WEEK_PLAN, getRoutine, planForDate } from '../data/routines';
import { addDays, formatLong, startOfWeek, toDateKey, todayKey } from '../lib/dates';
import { IconChevron, IconPlay } from '../components/Icons';
import { ProgressBar, Ring } from '../components/ui';

export default function Home() {
  const { repo, push, goTab, setWarmupDate, settings } = useApp();
  const today = todayKey();
  const now = new Date();
  const plan = planForDate(now);
  const monday = startOfWeek(now);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(monday, i));

  const { data } = useData(async () => {
    const [activity, active, warmupToday, workouts] = await Promise.all([
      repo.activityByDate(),
      repo.getActiveWorkout(),
      repo.getWarmup(today),
      repo.listWorkouts(),
    ]);
    return { activity, active, warmupToday, workouts };
  }, [today]);

  if (!data) return null;
  const { activity, active, warmupToday, workouts } = data;
  const warmDone = warmupToday?.entries.filter((e) => e.done).length ?? 0;
  const routineToday = plan.routine ? getRoutine(plan.routine) : null;
  const routineDoneToday = !!routineToday && (activity[today]?.workouts ?? []).includes(routineToday.id);

  const weekKeys = weekDays.map(toDateKey);
  const weekWorkouts = weekKeys.reduce((n, k) => n + (activity[k]?.workouts.length ?? 0), 0);
  const weekWarmups = weekKeys.filter((k) => (activity[k]?.warmupDone ?? 0) === WARMUP_EXERCISES.length).length;

  // Próximo entrenamiento: el primer día de rutina desde hoy que no esté hecho.
  let next: { date: Date; dayId: (typeof ROUTINES)[number]['id'] } | null = null;
  for (let i = 0; i < 14 && !next; i++) {
    const d = addDays(now, i);
    const p = planForDate(d);
    if (p.routine && !(activity[toDateKey(d)]?.workouts ?? []).includes(p.routine)) next = { date: d, dayId: p.routine };
  }
  const lastOf = (dayId: string) => workouts.find((w) => w.dayId === dayId && w.finishedAt);

  const openDay = (d: Date) => {
    const p = planForDate(d);
    if (p.routine) push({ name: 'routine', dayId: p.routine });
    else {
      setWarmupDate(toDateKey(d));
      goTab('calor');
    }
  };

  return (
    <div className="stack-lg">
      <header>
        <div className="eyebrow">{formatLong(today)}</div>
        <h1 style={{ fontSize: 34, marginTop: 4 }}>
          {routineToday ? `Hoy: ${routineToday.title}` : plan.warmup ? 'Hoy: entrada en calor' : 'Hoy: descanso'}
        </h1>
        <p className="muted small" style={{ marginTop: 4 }}>
          {routineToday
            ? `${routineToday.weekday} · ${routineToday.type} · Entrada en calor + ${routineToday.title}`
            : plan.warmup
              ? `${plan.label} · Sólo entrada en calor`
              : 'Fin de semana sin actividad programada'}
        </p>
      </header>

      {active && (
        <div className="card inverse click row" onClick={() => push({ name: 'workout', sessionId: active.id })}>
          <div className="grow">
            <div className="eyebrow">Entrenamiento en curso</div>
            <h2>{getRoutine(active.dayId).title} · {active.rounds} rondas</h2>
          </div>
          <span className="btn primary sm" style={{ background: 'var(--bg)', color: 'var(--text)' }}>Continuar</span>
        </div>
      )}

      {plan.warmup && (
        <div className="card click row" onClick={() => { setWarmupDate(today); goTab('calor'); }}>
          <Ring value={warmDone / WARMUP_EXERCISES.length} label={`${Math.round((warmDone / WARMUP_EXERCISES.length) * 100)}%`} />
          <div className="grow">
            <div className="eyebrow">Entrada en calor</div>
            <h2>{warmDone === WARMUP_EXERCISES.length ? 'Completada' : `${warmDone} de ${WARMUP_EXERCISES.length} ejercicios`}</h2>
            <p className="muted small">Ocho ejercicios · lunes a viernes</p>
          </div>
          <IconChevron className="chev" />
        </div>
      )}

      {routineToday && (
        <div className="card stack">
          <div className="row between">
            <div>
              <div className="eyebrow">Entrenamiento principal</div>
              <h2>{routineToday.title} · {routineToday.type}</h2>
            </div>
            {routineDoneToday && <span className="badge solid">Hecho</span>}
          </div>
          <p className="muted small">7 ejercicios · {settings.defaultRounds} rondas por defecto (2 a 4)</p>
          {active?.dayId === routineToday.id ? (
            <button className="btn primary block" onClick={() => push({ name: 'workout', sessionId: active.id })}>Continuar entrenamiento</button>
          ) : (
            <button className="btn primary block" onClick={() => push({ name: 'routine', dayId: routineToday.id })}>
              <IconPlay width={18} height={18} /> {routineDoneToday ? 'Ver rutina' : `Empezar ${routineToday.title}`}
            </button>
          )}
        </div>
      )}

      <section className="stack">
        <div className="section-title"><h2>Esta semana</h2><span className="muted small">Lun–Dom</span></div>
        <div className="week">
          {weekDays.map((d) => {
            const key = toDateKey(d);
            const p = WEEK_PLAN.find((x) => x.weekdayIndex === d.getDay())!;
            const a = activity[key];
            const wu = a?.warmupDone ?? 0;
            const done = !!p.routine && (a?.workouts ?? []).includes(p.routine);
            return (
              <button key={key} className={`day ${key === today ? 'today' : ''} ${!p.warmup ? 'off' : ''}`} onClick={() => openDay(d)}>
                <span className="wd">{p.short}</span>
                <span className="dn">{d.getDate()}</span>
                {p.routine ? (
                  <span className={`tag ${done ? 'done' : ''}`}>D{p.routine.slice(-1)}</span>
                ) : (
                  <span className="tag" style={{ borderColor: 'transparent' }}>{p.warmup ? 'EC' : '—'}</span>
                )}
                {p.warmup && (
                  <span className="dots" title="Entrada en calor">
                    <span className={`dot ${wu === WARMUP_EXERCISES.length ? 'on' : wu > 0 ? 'half' : ''}`} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <p className="tiny muted">D1/D2/D3 = entrenamiento principal · EC = sólo entrada en calor · ● entrada en calor completa</p>
      </section>

      <section className="kpis">
        <div className="kpi"><div className="v">{weekWorkouts}<span className="muted" style={{ fontSize: 18 }}>/3</span></div><div className="l">Entrenamientos</div></div>
        <div className="kpi"><div className="v">{weekWarmups}<span className="muted" style={{ fontSize: 18 }}>/5</span></div><div className="l">Entradas en calor</div></div>
        <div className="kpi"><div className="v">{weekWorkouts + weekWarmups}</div><div className="l">Sesiones</div></div>
      </section>
      <ProgressBar value={(weekWorkouts + weekWarmups) / 8} />

      {next && (
        <section className="stack">
          <div className="section-title"><h2>Próximo entrenamiento</h2></div>
          <div className="card click row" onClick={() => push({ name: 'routine', dayId: next!.dayId })}>
            <div className="grow">
              <div className="eyebrow">{toDateKey(next.date) === today ? 'Hoy' : formatLong(toDateKey(next.date))}</div>
              <h2>{getRoutine(next.dayId).title} · {getRoutine(next.dayId).weekday}</h2>
              <p className="muted small">
                {lastOf(next.dayId) ? `Último: ${formatLong(lastOf(next.dayId)!.date)}` : 'Todavía sin registros'}
              </p>
            </div>
            <IconChevron className="chev" />
          </div>
        </section>
      )}
    </div>
  );
}
