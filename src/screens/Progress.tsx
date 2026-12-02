/** Mi progreso: resumen, calendario, historial por ejercicio y sesiones. */
import { useState } from 'react';
import { useApp, useData } from '../app/context';
import { ROUTINES, WARMUP_EXERCISES, getRoutine } from '../data/routines';
import { sessionsPerWeek } from '../domain/stats';
import { addDays, capitalize, formatDuration, formatLong, fromDateKey, monthName, startOfWeek, toDateKey, todayKey } from '../lib/dates';
import { BarChart } from '../components/charts';
import { IconChevron, IconLeft, IconRight } from '../components/Icons';
import { Empty, Segmented, TopBar } from '../components/ui';

type View = 'resumen' | 'calendario' | 'ejercicios' | 'historial';

export default function Progress() {
  const [view, setView] = useState<View>('resumen');
  return (
    <div className="stack-lg">
      <TopBar eyebrow="Historial y estadísticas" title="Mi progreso" />
      <Segmented
        label="Sección"
        value={view}
        onChange={setView}
        options={[
          { value: 'resumen', label: 'Resumen' },
          { value: 'calendario', label: 'Calend.' },
          { value: 'ejercicios', label: 'Ejerc.' },
          { value: 'historial', label: 'Sesiones' },
        ]}
      />
      {view === 'resumen' && <Summary />}
      {view === 'calendario' && <Calendar />}
      {view === 'ejercicios' && <ExerciseList />}
      {view === 'historial' && <History />}
    </div>
  );
}

function useProgressData() {
  const { repo } = useApp();
  return useData(async () => {
    const [workouts, warmups, activity, counts] = await Promise.all([repo.listWorkouts(), repo.listWarmups(), repo.activityByDate(), repo.exerciseLogCounts()]);
    return { workouts, warmups, activity, counts };
  }).data;
}

function Summary() {
  const d = useProgressData();
  if (!d) return null;
  const finished = d.workouts.filter((w) => w.finishedAt);
  const fullWarmups = d.warmups.filter((w) => w.done === w.total);
  const weeks = sessionsPerWeek(finished.map((w) => w.date), fullWarmups.map((w) => w.date), 8);
  const thisWeek = weeks[weeks.length - 1];
  const totalSets = d.workouts.reduce((a, w) => a + w.setCount, 0);
  const byDay = ROUTINES.map((r) => ({ r, n: finished.filter((w) => w.dayId === r.id).length }));

  if (finished.length === 0 && d.warmups.length === 0) {
    return <Empty>Todavía no hay registros. Cuando completes una entrada en calor o un entrenamiento, vas a ver tu progreso acá.</Empty>;
  }

  return (
    <div className="stack-lg">
      <div className="kpis">
        <div className="kpi"><div className="v">{finished.length}</div><div className="l">Entrenamientos completados</div></div>
        <div className="kpi"><div className="v">{fullWarmups.length}</div><div className="l">Entradas en calor completas</div></div>
        <div className="kpi"><div className="v">{totalSets}</div><div className="l">Series registradas</div></div>
      </div>
      <div className="kpis">
        {byDay.map(({ r, n }) => (
          <div key={r.id} className="kpi"><div className="v">{n}</div><div className="l">{r.title} · {r.weekday}</div></div>
        ))}
      </div>
      <div className="card stack">
        <div className="row between">
          <h3>Sesiones por semana</h3>
          <span className="tiny muted">Esta semana: {thisWeek.workouts + thisWeek.warmups}</span>
        </div>
        <BarChart
          labels={weeks.map((w) => { const d0 = fromDateKey(w.weekStart); return `${d0.getDate()}/${d0.getMonth() + 1}`; })}
          series={[
            { name: 'Entrenamientos', values: weeks.map((w) => w.workouts), color: 'var(--text)' },
            { name: 'Entradas en calor', values: weeks.map((w) => w.warmups), color: 'var(--dim)' },
          ]}
        />
        <div className="legend">
          <span><i style={{ background: 'var(--text)' }} />Entrenamientos</span>
          <span><i style={{ background: 'var(--dim)' }} />Entradas en calor (8/8)</span>
        </div>
      </div>
    </div>
  );
}

function Calendar() {
  const { push, goTab, setWarmupDate } = useApp();
  const d = useProgressData();
  const now = new Date();
  const [cursor, setCursor] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const [sel, setSel] = useState<string | null>(todayKey());
  if (!d) return null;

  const first = new Date(cursor.y, cursor.m, 1);
  const gridStart = startOfWeek(first);
  const cells = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const lastRow = cells.findLastIndex((c) => c.getMonth() === cursor.m);
  const visible = cells.slice(0, Math.ceil((lastRow + 1) / 7) * 7);
  const today = todayKey();

  const move = (delta: number) => {
    const m = new Date(cursor.y, cursor.m + delta, 1);
    setCursor({ y: m.getFullYear(), m: m.getMonth() });
  };

  const selWorkouts = sel ? d.workouts.filter((w) => w.date === sel) : [];
  const selWarm = sel ? d.warmups.find((w) => w.date === sel) : undefined;
  const monthKeyPrefix = `${cursor.y}-${String(cursor.m + 1).padStart(2, '0')}`;
  const monthWorkouts = d.workouts.filter((w) => w.finishedAt && w.date.startsWith(monthKeyPrefix)).length;
  const monthWarm = d.warmups.filter((w) => w.done === w.total && w.date.startsWith(monthKeyPrefix)).length;

  return (
    <div className="stack-lg">
      <div className="row">
        <button className="icon-btn" aria-label="Mes anterior" onClick={() => move(-1)}><IconLeft /></button>
        <div className="grow center">
          <h2>{monthName(cursor.m)} {cursor.y}</h2>
          <div className="tiny muted">{monthWorkouts} entrenamientos · {monthWarm} entradas en calor</div>
        </div>
        <button className="icon-btn" aria-label="Mes siguiente" onClick={() => move(1)}><IconRight /></button>
      </div>
      <div className="month">
        {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((w, i) => <div key={i} className="wh">{w}</div>)}
        {visible.map((c) => {
          const key = toDateKey(c);
          if (c.getMonth() !== cursor.m) return <div key={key} className="cell empty" />;
          const a = d.activity[key];
          const trained = (a?.workouts.length ?? 0) > 0;
          return (
            <button key={key} className={`cell ${key === today ? 'today' : ''} ${trained ? 'trained' : ''} ${sel === key ? 'sel' : ''}`} onClick={() => setSel(key)}>
              <span>{c.getDate()}</span>
              {trained ? <span className="mk">{a!.workouts.map((x) => `D${x.slice(-1)}`).join(' ')}</span> : null}
              {a && a.warmupDone > 0 && <span className={`dot ${a.warmupDone === WARMUP_EXERCISES.length ? 'on' : 'half'}`} />}
            </button>
          );
        })}
      </div>
      <p className="tiny muted">Días en blanco: entrenamiento principal finalizado · ● entrada en calor completa · ◐ parcial</p>

      {sel && (
        <div className="card stack">
          <div className="eyebrow">{capitalize(formatLong(sel))}</div>
          {selWorkouts.length === 0 && !selWarm && <p className="muted small">Sin registros este día.</p>}
          {selWorkouts.map((w) => (
            <div key={w.id} className="list-item" onClick={() => push({ name: w.finishedAt ? 'session' : 'workout', sessionId: w.id })}>
              <div className="grow"><b>{getRoutine(w.dayId).title}</b><div className="tiny muted">{w.rounds} rondas · {w.setCount} registros{w.finishedAt ? '' : ' · en curso'}</div></div>
              <IconChevron className="chev" />
            </div>
          ))}
          {selWarm && (
            <div className="list-item" onClick={() => { setWarmupDate(sel); goTab('calor'); }}>
              <div className="grow"><b>Entrada en calor</b><div className="tiny muted">{selWarm.done}/{selWarm.total} ejercicios · {formatDuration(selWarm.seconds)}</div></div>
              <IconChevron className="chev" />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ExerciseList() {
  const { push } = useApp();
  const d = useProgressData();
  if (!d) return null;
  return (
    <div className="stack-lg">
      {ROUTINES.map((r) => (
        <section key={r.id} className="stack">
          <div className="section-title"><h2>{r.title} · {r.weekday}</h2></div>
          <div className="card tight">
            {r.exercises.map((e) => {
              const n = d.counts[e.id] ?? 0;
              return (
                <div key={e.id} className="list-item" onClick={() => push({ name: 'exercise', exerciseId: e.id })}>
                  <span className="num muted" style={{ width: 16, fontWeight: 700, fontSize: 18 }}>{e.number}</span>
                  <div className="grow">
                    <div style={{ fontWeight: 600 }}>{e.name}</div>
                    <div className="tiny muted">{e.intensity !== '—' ? `${e.intensity} · ` : ''}{e.range}</div>
                  </div>
                  <span className={`badge ${n ? 'solid' : ''}`}>{n} {n === 1 ? 'sesión' : 'ses.'}</span>
                  <IconChevron className="chev" />
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

function History() {
  const { push, goTab, setWarmupDate } = useApp();
  const d = useProgressData();
  if (!d) return null;
  type Item = { date: string; kind: 'w'; w: (typeof d.workouts)[number] } | { date: string; kind: 'wu'; wu: (typeof d.warmups)[number] };
  const items: Item[] = [
    ...d.workouts.map((w) => ({ date: w.date, kind: 'w' as const, w })),
    ...d.warmups.map((wu) => ({ date: wu.date, kind: 'wu' as const, wu })),
  ].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.kind === 'w' ? -1 : 1));

  if (!items.length) return <Empty>Sin sesiones registradas todavía.</Empty>;
  return (
    <div className="card tight">
      {items.map((it) =>
        it.kind === 'w' ? (
          <div key={`w${it.w.id}`} className="list-item" onClick={() => push({ name: it.w.finishedAt ? 'session' : 'workout', sessionId: it.w.id })}>
            <div className="grow">
              <div style={{ fontWeight: 600 }}>{getRoutine(it.w.dayId).title} · {getRoutine(it.w.dayId).type}</div>
              <div className="tiny muted">{capitalize(formatLong(it.date))}</div>
              <div className="tiny muted">{it.w.rounds} rondas · {it.w.setCount} registros{it.w.finishedAt ? '' : ' · en curso'}</div>
            </div>
            <span className={`badge ${it.w.finishedAt ? 'solid' : ''}`}>{it.w.finishedAt ? 'Completo' : 'En curso'}</span>
            <IconChevron className="chev" />
          </div>
        ) : (
          <div key={`wu${it.date}`} className="list-item" onClick={() => { setWarmupDate(it.date); goTab('calor'); }}>
            <div className="grow">
              <div style={{ fontWeight: 600 }}>Entrada en calor</div>
              <div className="tiny muted">{capitalize(formatLong(it.date))}</div>
              <div className="tiny muted">{it.wu.done}/{it.wu.total} ejercicios · {formatDuration(it.wu.seconds)}</div>
            </div>
            <span className={`badge ${it.wu.done === it.wu.total ? 'solid' : ''}`}>{Math.round((it.wu.done / it.wu.total) * 100)}%</span>
            <IconChevron className="chev" />
          </div>
        ),
      )}
    </div>
  );
}
