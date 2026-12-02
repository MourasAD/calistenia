/** Entrada en calor: 8 ejercicios, lunes a viernes, con cronómetro por ejercicio. */
import { useEffect, useState } from 'react';
import { useApp, useData } from '../app/context';
import { WARMUP_EXERCISES, planForDate } from '../data/routines';
import type { WarmupConfig, WarmupEntry } from '../domain/types';
import { addDays, capitalize, formatDuration, formatLong, fromDateKey, toDateKey, todayKey } from '../lib/dates';
import { useStopwatch } from '../hooks/useTimer';
import { IconCheck, IconEdit, IconLeft, IconPause, IconPlay, IconReset, IconRight } from '../components/Icons';
import { NumberInput, ProgressBar, Ring, TopBar } from '../components/ui';
import { tap } from '../lib/device';

export default function Warmup() {
  const { repo, warmupDate: date, setWarmupDate, bump, toast, confirm } = useApp();
  const { data } = useData(async () => ({ session: await repo.getWarmup(date), config: await repo.getWarmupConfig() }), [date]);
  const [entries, setEntries] = useState<WarmupEntry[]>([]);
  const [config, setConfig] = useState<WarmupConfig[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const sw = useStopwatch(0);

  useEffect(() => {
    if (data) {
      setEntries(data.session!.entries);
      setConfig(data.config);
    }
  }, [data]);

  // Al cambiar de fecha se detiene el cronómetro.
  useEffect(() => {
    setActiveId(null);
    sw.pause();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date]);

  const save = async (e: WarmupEntry) => {
    setEntries((prev) => prev.map((x) => (x.exerciseId === e.exerciseId ? e : x)));
    try {
      await repo.saveWarmupEntry(date, e);
      bump();
    } catch (err) {
      toast(`No se pudo guardar: ${(err as Error).message}`);
    }
  };

  const entryOf = (id: string) => entries.find((x) => x.exerciseId === id)!;
  const cfgOf = (id: string) => config.find((x) => x.exerciseId === id);

  const stopActive = async () => {
    if (!activeId) return;
    sw.pause();
    const e = entryOf(activeId);
    await save({ ...e, seconds: sw.seconds });
    setActiveId(null);
  };

  const toggleTimer = async (id: string) => {
    tap();
    if (activeId === id) {
      if (sw.running) await stopActive();
      return;
    }
    if (activeId) await stopActive();
    setActiveId(id);
    sw.reset(entryOf(id).seconds ?? 0);
    sw.start();
  };

  if (!data || entries.length === 0) return null;
  const done = entries.filter((e) => e.done).length;
  const pct = done / WARMUP_EXERCISES.length;
  const isToday = date === todayKey();
  const plan = planForDate(fromDateKey(date));

  return (
    <div className="stack-lg">
      <TopBar eyebrow={isToday ? 'Hoy' : 'Registro anterior'} title="Entrada en calor" />

      <div className="row">
        <button className="icon-btn" aria-label="Día anterior" onClick={() => setWarmupDate(toDateKey(addDays(fromDateKey(date), -1)))}><IconLeft /></button>
        <div className="grow center">
          <div className="small" style={{ fontWeight: 600 }}>{capitalize(formatLong(date))}</div>
          {!isToday && <button className="tiny muted" style={{ background: 'none', border: 0, textDecoration: 'underline' }} onClick={() => setWarmupDate(todayKey())}>Ir a hoy</button>}
        </div>
        <button className="icon-btn" aria-label="Día siguiente" disabled={isToday} style={{ opacity: isToday ? 0.3 : 1 }} onClick={() => !isToday && setWarmupDate(toDateKey(addDays(fromDateKey(date), 1)))}><IconRight /></button>
      </div>

      {!plan.warmup && <div className="banner">La entrada en calor está programada de lunes a viernes. Igual podés registrarla este día.</div>}

      <div className="card row">
        <Ring value={pct} label={`${Math.round(pct * 100)}%`} />
        <div className="grow stack" style={{ gap: 8 }}>
          <div>
            <div className="eyebrow">Completado</div>
            <h2>{done} de {WARMUP_EXERCISES.length} ejercicios</h2>
          </div>
          <ProgressBar value={pct} />
          <div className="tiny muted">Tiempo registrado: {formatDuration(entries.reduce((a, e) => a + (e.seconds ?? 0), 0) + (activeId && sw.running ? sw.seconds - (entryOf(activeId).seconds ?? 0) : 0))}</div>
        </div>
      </div>

      <div className="stack">
        {WARMUP_EXERCISES.map((ex) => {
          const e = entryOf(ex.id);
          const c = cfgOf(ex.id);
          const isActive = activeId === ex.id;
          const secs = isActive ? sw.seconds : e.seconds ?? 0;
          const target = [c?.targetSeconds ? `${formatDuration(c.targetSeconds)} min` : null, c?.targetReps ? `${c.targetReps} reps` : null].filter(Boolean).join(' · ');
          return (
            <div key={ex.id} className={`card tight wu-card ${e.done ? 'done' : ''}`} style={isActive ? { borderColor: 'var(--text)' } : undefined}>
              <div className="row">
                <button className={`check ${e.done ? 'on' : ''}`} aria-label={`Marcar ${ex.name}`} aria-pressed={e.done} onClick={() => { tap(); save({ ...e, done: !e.done }); }}>
                  <IconCheck />
                </button>
                <div className="grow">
                  <div className="row" style={{ gap: 8 }}>
                    <span className="num muted" style={{ fontSize: 18, fontWeight: 700 }}>{ex.number}</span>
                    <span className="wu-name" style={{ fontWeight: 600, fontSize: 16 }}>{ex.name}</span>
                  </div>
                  <div className="tiny muted" style={{ marginTop: 2 }}>
                    {target ? `Objetivo: ${target}` : 'Sin objetivo configurado'}
                    {e.reps !== null ? ` · Hechas: ${e.reps} reps` : ''}
                  </div>
                </div>
                <button className="icon-btn" aria-label={`Editar ${ex.name}`} onClick={() => setEditing(ex.id)}><IconEdit /></button>
              </div>

              <div className="row" style={{ marginTop: 10 }}>
                <span className="mini-timer grow" style={{ fontSize: isActive ? 52 : 30, color: secs ? 'var(--text)' : 'var(--dim)' }}>{formatDuration(secs)}</span>
                {isActive && sw.running ? (
                  <button className="btn primary sm" onClick={() => toggleTimer(ex.id)} aria-label="Pausar cronómetro"><IconPause width={18} height={18} /> Parar</button>
                ) : (
                  <button className="btn sm" onClick={() => toggleTimer(ex.id)} aria-label={`Iniciar cronómetro de ${ex.name}`}><IconPlay width={16} height={16} /> {secs ? 'Seguir' : 'Iniciar'}</button>
                )}
                <button className="icon-btn" aria-label="Reiniciar tiempo" onClick={async () => {
                  if (isActive) { sw.pause(); setActiveId(null); }
                  await save({ ...e, seconds: null });
                }}><IconReset /></button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="btn-grid">
        <button className="btn" onClick={async () => { for (const e of entries) if (!e.done) await save({ ...e, done: true }); toast('Entrada en calor completa'); }}>Marcar todo</button>
        <button className="btn danger" onClick={async () => {
          if (!(await confirm({ title: 'Borrar este día', message: 'Se borrarán las marcas y tiempos de la entrada en calor de esta fecha.', confirmText: 'Borrar', danger: true }))) return;
          sw.pause(); setActiveId(null);
          await repo.deleteWarmup(date);
          bump();
        }}>Borrar día</button>
      </div>

      {editing && (
        <EditSheet
          name={WARMUP_EXERCISES.find((x) => x.id === editing)!.name}
          entry={entryOf(editing)}
          config={cfgOf(editing)!}
          onClose={() => setEditing(null)}
          onSave={async (entry, cfg) => {
            if (activeId === editing) { sw.pause(); setActiveId(null); }
            await repo.saveWarmupConfig(cfg);
            setConfig((prev) => prev.map((x) => (x.exerciseId === cfg.exerciseId ? cfg : x)));
            await save(entry);
            setEditing(null);
            toast('Guardado');
          }}
        />
      )}
    </div>
  );
}

function EditSheet({ name, entry, config, onClose, onSave }: {
  name: string;
  entry: WarmupEntry;
  config: WarmupConfig;
  onClose: () => void;
  onSave: (e: WarmupEntry, c: WarmupConfig) => void;
}) {
  const [e, setE] = useState(entry);
  const [c, setC] = useState(config);
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet stack" onClick={(ev) => ev.stopPropagation()} role="dialog" aria-label={`Editar ${name}`}>
        <div className="eyebrow">Editar</div>
        <h2>{name}</h2>
        <div className="section-title"><h2>Registro del día</h2></div>
        <div className="btn-grid">
          <div className="field"><label>Tiempo (segundos)</label><NumberInput live ariaLabel="Tiempo realizado en segundos" value={e.seconds} onCommit={(v) => setE({ ...e, seconds: v })} placeholder="—" /></div>
          <div className="field"><label>Repeticiones</label><NumberInput live ariaLabel="Repeticiones realizadas" value={e.reps} onCommit={(v) => setE({ ...e, reps: v })} placeholder="—" /></div>
        </div>
        <div className="section-title"><h2>Objetivo (opcional)</h2></div>
        <div className="btn-grid">
          <div className="field"><label>Tiempo objetivo (s)</label><NumberInput live ariaLabel="Tiempo objetivo en segundos" value={c.targetSeconds} onCommit={(v) => setC({ ...c, targetSeconds: v })} placeholder="Sin definir" /></div>
          <div className="field"><label>Reps objetivo</label><NumberInput live ariaLabel="Repeticiones objetivo" value={c.targetReps} onCommit={(v) => setC({ ...c, targetReps: v })} placeholder="Sin definir" /></div>
        </div>
        <p className="tiny muted">El objetivo se aplica a todos los días. Dejalo vacío si no querés usarlo.</p>
        <div className="btn-grid" style={{ marginTop: 6 }}>
          <button className="btn" onClick={onClose}>Cancelar</button>
          <button className="btn primary" onClick={() => onSave(e, c)}>Guardar</button>
        </div>
      </div>
    </div>
  );
}
