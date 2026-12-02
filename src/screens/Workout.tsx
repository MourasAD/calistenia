/**
 * Pantalla de entrenamiento: cada ejercicio con su registro por ronda,
 * cronómetro para ejercicios por tiempo, descansos y finalización.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useApp, useData } from '../app/context';
import { getRoutine } from '../data/routines';
import type { RoutineExercise } from '../domain/types';
import { formatDuration, formatShort } from '../lib/dates';
import { useCountdown, useStopwatch } from '../hooks/useTimer';
import { beep, setKeepAwake, tap, vibrate } from '../lib/device';
import { IconPause, IconPlay, IconReset, IconTimer, IconTrash } from '../components/Icons';
import { ProgressBar, Segmented, Stepper, TopBar } from '../components/ui';

export default function Workout({ sessionId }: { sessionId: number }) {
  const { repo, settings, back, replace, confirm, toast, bump } = useApp();
  const { data, reload } = useData(async () => {
    const session = await repo.getWorkout(sessionId);
    const sets = await repo.getSets(sessionId);
    return { session, sets };
  }, [sessionId]);

  const [exIndex, setExIndex] = useState(0);
  const [round, setRound] = useState(1);
  const [reps, setReps] = useState<number | null>(null);
  const [rest, setRest] = useState<null | { kind: 'exercise' | 'round' }>(null);
  const [roundsSheet, setRoundsSheet] = useState(false);
  const [initialized, setInitialized] = useState(false);
  const sw = useStopwatch(0);

  const session = data?.session ?? null;
  const sets = useMemo(() => data?.sets ?? [], [data]);
  const routine = session ? getRoutine(session.dayId) : null;
  const ex: RoutineExercise | null = routine ? routine.exercises[exIndex] : null;
  const N = session?.rounds ?? 0;

  // Resultados de la sesión anterior del mismo ejercicio (para comparar).
  const { data: previous } = useData(async () => {
    if (!ex) return null;
    const h = await repo.exerciseHistory(ex.id);
    const prev = h.filter((g) => g.session.id !== sessionId && g.session.startedAt < (session?.startedAt ?? '9')).pop();
    return prev ?? null;
  }, [ex?.id, sessionId]);

  const saved = useCallback((exerciseId: string, r: number) => sets.find((s) => s.exerciseId === exerciseId && s.round === r), [sets]);

  // Mantener pantalla encendida durante el entrenamiento.
  useEffect(() => {
    if (settings.keepAwake) setKeepAwake(true);
    return () => void setKeepAwake(false);
  }, [settings.keepAwake]);

  // Posición inicial: primer ejercicio/ronda sin registrar (orden circuito).
  useEffect(() => {
    if (!routine || !session || initialized) return;
    outer: for (let r = 1; r <= session.rounds; r++) {
      for (let i = 0; i < routine.exercises.length; i++) {
        if (!sets.some((s) => s.exerciseId === routine.exercises[i].id && s.round === r)) {
          setExIndex(i);
          setRound(r);
          break outer;
        }
      }
    }
    setInitialized(true);
  }, [routine, session, sets, initialized]);

  // Cargar el valor guardado al cambiar de ejercicio o ronda.
  useEffect(() => {
    if (!ex) return;
    const s = saved(ex.id, round);
    setReps(s?.reps ?? null);
    sw.pause();
    sw.reset(s?.seconds ?? 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ex?.id, round, initialized]);

  if (!data) return null;
  if (!session || !routine || !ex) {
    return (
      <div className="stack">
        <TopBar onBack={back} title="Entrenamiento" />
        <p className="muted">Este entrenamiento ya no existe.</p>
      </div>
    );
  }

  const current = saved(ex.id, round);
  const totalSaved = sets.length;
  const totalSlots = routine.exercises.length * N;
  const isLastExercise = exIndex === routine.exercises.length - 1;
  const isTime = ex.measure === 'time';
  const value = isTime ? sw.seconds : reps;

  const nextPosition = () => {
    if (!isLastExercise) return { i: exIndex + 1, r: round };
    if (round < N) return { i: 0, r: round + 1 };
    return null;
  };
  const nxt = nextPosition();

  const goTo = (i: number, r: number) => {
    setExIndex(i);
    setRound(r);
  };

  const saveRound = async () => {
    if (sw.running) sw.pause();
    const v = isTime ? sw.seconds : reps;
    if (v === null || v === undefined || (isTime && v === 0)) {
      toast(isTime ? 'Usá el cronómetro o ajustá el tiempo' : 'Ingresá las repeticiones realizadas');
      return;
    }
    try {
      await repo.saveSet(session.id, ex.id, round, isTime ? null : v, isTime ? v : null);
      tap();
      toast(`Ronda ${round} guardada: ${isTime ? formatDuration(v) : `${v} reps`}`);
      reload();
      bump();
    } catch (e) {
      toast((e as Error).message);
    }
  };

  const goNext = () => {
    if (nxt) goTo(nxt.i, nxt.r);
    else finish();
  };

  const finish = async () => {
    if (totalSaved === 0) {
      const discard = await confirm({
        title: 'Sin registros',
        message: 'No guardaste ningún resultado. ¿Descartar este entrenamiento?',
        confirmText: 'Descartar',
        danger: true,
      });
      if (discard) {
        await repo.deleteWorkout(session.id);
        bump();
        back();
      }
      return;
    }
    const pending = totalSlots - totalSaved;
    const ok = await confirm({
      title: session.finishedAt ? 'Guardar cambios' : 'Finalizar entrenamiento',
      message: pending > 0 ? `Quedan ${pending} registros sin completar. Se guardará lo realizado.` : `Completaste las ${N} rondas de los ${routine.exercises.length} ejercicios.`,
      confirmText: session.finishedAt ? 'Listo' : 'Finalizar',
    });
    if (!ok) return;
    if (!session.finishedAt) await repo.finishWorkout(session.id);
    bump();
    replace({ name: 'session', sessionId: session.id });
  };

  const prevVal = (r: number) => {
    const s = previous?.sets.find((x) => x.round === r);
    if (!s) return null;
    return isTime ? (s.seconds !== null ? formatDuration(s.seconds) : null) : s.reps;
  };

  return (
    <div className="stack">
      <TopBar
        onBack={back}
        eyebrow={`${routine.title} · ${routine.type}`}
        title={`Ronda ${round} de ${N}`}
        right={<button className="btn sm primary" onClick={finish}>{session.finishedAt ? 'Listo' : 'Finalizar'}</button>}
      />

      <div className="row small">
        <div className="grow"><ProgressBar value={totalSaved / totalSlots} /></div>
        <span className="muted num" style={{ fontSize: 15 }}>{totalSaved}/{totalSlots}</span>
        <button className="badge" style={{ background: 'none', cursor: 'pointer' }} onClick={() => setRoundsSheet(true)}>{N} rondas ▾</button>
      </div>

      <div className="chips" role="tablist" aria-label="Ejercicios">
        {routine.exercises.map((e, i) => {
          const n = sets.filter((s) => s.exerciseId === e.id).length;
          return (
            <button key={e.id} role="tab" aria-selected={i === exIndex} className={`chip ${i === exIndex ? 'active' : ''} ${n >= N ? 'complete' : ''}`} onClick={() => setExIndex(i)}>
              <span className="cn">{e.number}</span>
              <span className="cs">{n}/{N}</span>
            </button>
          );
        })}
      </div>

      <div className="card stack" style={{ gap: 14 }}>
        <div>
          <div className="eyebrow">Ejercicio {ex.number} de {routine.exercises.length}</div>
          <h1 style={{ fontSize: 36, marginTop: 4 }}>{ex.name}</h1>
          <div className="row wrap" style={{ gap: 6, marginTop: 10 }}>
            <span className="badge">{ex.pattern}</span>
            {ex.intensity !== '—' && <span className="badge">{ex.intensity}</span>}
            <span className="badge solid">Rango: {ex.range}</span>
          </div>
        </div>

        <div className="field">
          <label>Ronda</label>
          <div className="rounds">
            {Array.from({ length: N }, (_, k) => k + 1).map((r) => {
              const s = saved(ex.id, r);
              return (
                <button key={r} className={`${r === round ? 'on' : ''} ${s ? 'saved' : ''}`} onClick={() => setRound(r)} aria-label={`Ronda ${r}`}>
                  <span className="rl">R{r}{s ? ' ✓' : ''}</span>
                  <span className="rv">{s ? (isTime ? formatDuration(s.seconds ?? 0) : s.reps) : '—'}</span>
                </button>
              );
            })}
          </div>
        </div>

        {isTime ? (
          <div className={`timer ${sw.running ? 'running' : ''}`}>
            <div className="eyebrow">Tiempo · objetivo {ex.range}</div>
            <div className="digits huge" aria-live="polite">{formatDuration(sw.seconds)}</div>
            <div className="tiny muted">{sw.seconds < ex.min ? `Mínimo del rango: ${ex.min} s` : sw.seconds <= ex.max ? 'Dentro del rango' : 'Por encima del rango'}</div>
            <div className="controls">
              {sw.running ? (
                <button className="btn primary xl" onClick={() => { tap(); sw.pause(); }}><IconPause width={22} height={22} /> Parar</button>
              ) : (
                <button className="btn primary xl" onClick={() => { tap(); sw.start(); }}><IconPlay width={22} height={22} /> {sw.seconds ? 'Seguir' : 'Iniciar'}</button>
              )}
              <button className="btn xl" onClick={() => sw.reset(0)}><IconReset width={22} height={22} /> Cero</button>
            </div>
            <div className="row" style={{ gap: 8, width: '100%' }}>
              <button className="btn sm grow" onClick={() => sw.set(sw.seconds - 5)}>−5 s</button>
              <button className="btn sm grow" onClick={() => sw.set(sw.seconds - 1)}>−1 s</button>
              <button className="btn sm grow" onClick={() => sw.set(sw.seconds + 1)}>+1 s</button>
              <button className="btn sm grow" onClick={() => sw.set(sw.seconds + 5)}>+5 s</button>
            </div>
          </div>
        ) : (
          <div className="field">
            <label>Repeticiones realizadas{ex.perSide ? ' (por lado)' : ''}</label>
            <Stepper ariaLabel="Repeticiones realizadas" value={reps} onChange={setReps} />
            <div className="tiny muted center">Rango recomendado: {ex.range}. Registrá lo que realmente hiciste.</div>
          </div>
        )}

        {previous && (
          <div className="banner">
            Sesión anterior ({formatShort(previous.session.date)}):{' '}
            {Array.from({ length: previous.session.rounds }, (_, k) => k + 1)
              .map((r) => `R${r} ${prevVal(r) ?? '—'}`)
              .join(' · ')}
          </div>
        )}

        <button className="btn primary xl block" onClick={saveRound} disabled={value === null || (isTime && value === 0)}>
          {current ? `Actualizar ronda ${round}` : `Guardar ronda ${round}`}
        </button>
        {current && (
          <button className="btn danger sm" onClick={async () => { await repo.deleteSet(session.id, ex.id, round); reload(); bump(); toast('Registro borrado'); }}>
            <IconTrash width={16} height={16} /> Borrar registro de la ronda {round}
          </button>
        )}
      </div>

      <div className="btn-grid">
        <button className="btn xl" onClick={() => { tap(); setRest({ kind: isLastExercise ? 'round' : 'exercise' }); }}>
          <IconTimer width={20} height={20} /> Descanso
        </button>
        <button className="btn xl" onClick={goNext}>{nxt ? 'Siguiente' : 'Terminar'}</button>
      </div>
      <p className="tiny muted center">
        {nxt
          ? `Siguiente: ${routine.exercises[nxt.i].number}. ${routine.exercises[nxt.i].name} · Ronda ${nxt.r}`
          : 'Último ejercicio de la última ronda'}
      </p>

      {rest && (
        <RestOverlay
          kind={rest.kind}
          seconds={rest.kind === 'round' ? settings.roundRestSeconds : settings.exerciseRestSeconds}
          vibrateOnEnd={settings.vibrate}
          nextLabel={nxt ? `${routine.exercises[nxt.i].number}. ${routine.exercises[nxt.i].name} · Ronda ${nxt.r}` : 'Finalizar entrenamiento'}
          onClose={async (elapsed, continueNext) => {
            setRest(null);
            await repo.logRest(session.id, rest.kind, elapsed);
            if (continueNext) goNext();
          }}
        />
      )}

      {roundsSheet && (
        <RoundsSheet
          current={N}
          onClose={() => setRoundsSheet(false)}
          onPick={async (n) => {
            const lost = sets.filter((s) => s.round > n).length;
            if (lost && !(await confirm({ title: `Cambiar a ${n} rondas`, message: `Se borrarán ${lost} registros de rondas superiores a ${n}.`, confirmText: 'Cambiar', danger: true }))) return;
            await repo.setWorkoutRounds(session.id, n);
            if (round > n) setRound(n);
            setRoundsSheet(false);
            reload();
            bump();
          }}
        />
      )}
    </div>
  );
}

function RoundsSheet({ current, onPick, onClose }: { current: number; onPick: (n: number) => void; onClose: () => void }) {
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet stack" onClick={(e) => e.stopPropagation()}>
        <h2>Cantidad de rondas</h2>
        <p className="muted small">La ficha indica de 2 a 4 rondas.</p>
        <Segmented label="Rondas" options={[2, 3, 4].map((n) => ({ value: n, label: `${n}` }))} value={current} onChange={(n) => n !== current && onPick(n)} />
        <button className="btn" onClick={onClose}>Cerrar</button>
      </div>
    </div>
  );
}

/**
 * Descanso: cuenta regresiva si hay un tiempo configurado; si no
 * ("descanso mínimo" sin valor fijo), cronómetro ascendente.
 */
function RestOverlay({ kind, seconds, vibrateOnEnd, nextLabel, onClose }: {
  kind: 'exercise' | 'round';
  seconds: number | null;
  vibrateOnEnd: boolean;
  nextLabel: string;
  onClose: (elapsed: number, continueNext: boolean) => void;
}) {
  const countdown = seconds !== null && seconds > 0;
  const [startedAt] = useState(Date.now());
  const cd = useCountdown(seconds ?? 0, () => {
    beep(3);
    if (vibrateOnEnd) vibrate();
  });
  const sw = useStopwatch(0);
  useEffect(() => {
    if (countdown) cd.start();
    else sw.start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const elapsed = () => Math.round((Date.now() - startedAt) / 1000);
  const running = countdown ? cd.running : sw.running;

  return (
    <div className="fullscreen" role="dialog" aria-label="Descanso">
      <div className="stack-lg" style={{ flex: 1, justifyContent: 'center' }}>
        <div className="center">
          <div className="eyebrow">{kind === 'round' ? 'Descanso entre rondas' : 'Descanso entre ejercicios'}</div>
          <p className="muted small" style={{ marginTop: 4 }}>
            {kind === 'round' ? 'Ficha: 2 a 4 minutos' : 'Ficha: descanso mínimo'}
            {countdown ? ` · configurado: ${formatDuration(seconds!)}` : ' · cronómetro libre'}
          </p>
        </div>
        <div className={`timer ${running ? 'running' : ''}`} style={{ border: 0 }}>
          <div className="digits huge" style={{ fontSize: 150 }} aria-live="polite">
            {formatDuration(countdown ? cd.remaining : sw.seconds)}
          </div>
          {countdown && cd.finished && <div className="badge solid" style={{ fontSize: 14 }}>¡Tiempo!</div>}
        </div>
        <div className="row" style={{ gap: 8 }}>
          {countdown ? (
            <>
              <button className="btn grow" onClick={() => cd.add(-15)}>−15 s</button>
              <button className="btn grow" onClick={() => (cd.running ? cd.pause() : cd.start())}>{cd.running ? <IconPause width={20} height={20} /> : <IconPlay width={20} height={20} />}</button>
              <button className="btn grow" onClick={() => cd.add(15)}>+15 s</button>
            </>
          ) : (
            <button className="btn grow" onClick={() => (sw.running ? sw.pause() : sw.start())}>{sw.running ? 'Pausar' : 'Reanudar'}</button>
          )}
        </div>
        <div className="card tight center">
          <div className="eyebrow">A continuación</div>
          <div style={{ fontWeight: 600, marginTop: 4 }}>{nextLabel}</div>
        </div>
      </div>
      <div className="stack">
        <button className="btn primary xl block" onClick={() => onClose(elapsed(), true)}>Continuar</button>
        <button className="btn ghost block" onClick={() => onClose(elapsed(), false)}>Cerrar descanso</button>
      </div>
    </div>
  );
}
