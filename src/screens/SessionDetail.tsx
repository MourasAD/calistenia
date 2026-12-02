/** Detalle de un entrenamiento registrado. */
import { useApp, useData } from '../app/context';
import { getRoutine } from '../data/routines';
import { formatDuration, formatLong } from '../lib/dates';
import { IconEdit, IconTrash } from '../components/Icons';
import { TopBar } from '../components/ui';

export default function SessionDetail({ sessionId }: { sessionId: number }) {
  const { repo, back, push, confirm, bump, toast } = useApp();
  const { data } = useData(async () => ({
    session: await repo.getWorkout(sessionId),
    sets: await repo.getSets(sessionId),
    rests: await repo.getRests(sessionId),
  }), [sessionId]);
  if (!data) return null;
  const { session, sets, rests } = data;
  if (!session) {
    return (<div className="stack"><TopBar onBack={back} title="Sesión" /><p className="muted">Esta sesión fue eliminada.</p></div>);
  }
  const routine = getRoutine(session.dayId);
  const duration = session.finishedAt ? (new Date(session.finishedAt).getTime() - new Date(session.startedAt).getTime()) / 1000 : null;
  const restTotal = rests.reduce((a, r) => a + r.seconds, 0);

  return (
    <div className="stack-lg">
      <TopBar onBack={back} eyebrow={formatLong(session.date)} title={`${routine.title} · ${routine.type}`} />
      <div className="kpis">
        <div className="kpi"><div className="v">{session.rounds}</div><div className="l">Rondas</div></div>
        <div className="kpi"><div className="v">{sets.length}<span className="muted" style={{ fontSize: 16 }}>/{session.rounds * 7}</span></div><div className="l">Registros</div></div>
        <div className="kpi"><div className="v">{duration !== null ? formatDuration(duration) : '—'}</div><div className="l">Duración</div></div>
      </div>

      <div className="card tight table-scroll">
        <table className="data-table">
          <thead>
            <tr><th>Ejercicio</th>{Array.from({ length: session.rounds }, (_, i) => <th key={i}>R{i + 1}</th>)}</tr>
          </thead>
          <tbody>
            {routine.exercises.map((e) => (
              <tr key={e.id} onClick={() => push({ name: 'exercise', exerciseId: e.id })}>
                <td style={{ whiteSpace: 'normal' }}>
                  <b>{e.number}. {e.name}</b>
                  <div className="tiny muted">{e.range}</div>
                </td>
                {Array.from({ length: session.rounds }, (_, i) => {
                  const s = sets.find((x) => x.exerciseId === e.id && x.round === i + 1);
                  return <td key={i} className="num" style={{ fontSize: 17 }}>{!s ? '—' : e.measure === 'time' ? formatDuration(s.seconds ?? 0) : s.reps}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card stack" style={{ gap: 6 }}>
        <div className="row between small"><span className="muted">Descansos registrados</span><b>{rests.length}</b></div>
        <div className="row between small"><span className="muted">Entre ejercicios</span><b>{formatDuration(rests.filter((r) => r.kind === 'exercise').reduce((a, r) => a + r.seconds, 0))}</b></div>
        <div className="row between small"><span className="muted">Entre rondas</span><b>{formatDuration(rests.filter((r) => r.kind === 'round').reduce((a, r) => a + r.seconds, 0))}</b></div>
        <div className="row between small"><span className="muted">Total descanso</span><b>{formatDuration(restTotal)}</b></div>
      </div>

      <div className="btn-grid">
        <button className="btn" onClick={() => push({ name: 'workout', sessionId })}><IconEdit width={18} height={18} /> Editar</button>
        <button className="btn danger" onClick={async () => {
          if (!(await confirm({ title: 'Eliminar sesión', message: 'Se borrarán todos los registros de este entrenamiento. No se puede deshacer.', confirmText: 'Eliminar', danger: true }))) return;
          await repo.deleteWorkout(sessionId);
          bump();
          toast('Sesión eliminada');
          back();
        }}><IconTrash width={18} height={18} /> Eliminar</button>
      </div>
    </div>
  );
}
