/** Historial de un ejercicio: gráfico de evolución y comparación de sesiones. */
import { useState } from 'react';
import { useApp, useData } from '../app/context';
import { findExercise } from '../data/routines';
import { summarizeSessions } from '../domain/stats';
import { formatDuration, formatShort } from '../lib/dates';
import { LineChart } from '../components/charts';
import { Empty, TopBar } from '../components/ui';

export default function ExerciseHistory({ exerciseId }: { exerciseId: string }) {
  const { repo, back } = useApp();
  const found = findExercise(exerciseId);
  const { data } = useData(() => repo.exerciseHistory(exerciseId), [exerciseId]);
  const [compare, setCompare] = useState<number[]>([]);
  if (!found) return null;
  const { routine, exercise: ex } = found;
  const isTime = ex.measure === 'time';
  const fmt = (v: number | null) => (v === null ? '—' : isTime ? formatDuration(v) : String(v));
  const unit = isTime ? 'tiempo' : ex.perSide ? 'reps por lado' : 'reps';

  const rows = data ? summarizeSessions(ex, data) : [];
  const maxRounds = Math.max(0, ...rows.map((r) => r.values.length));
  const bestEver = Math.max(0, ...rows.map((r) => r.best));

  const toggle = (id: number) =>
    setCompare((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c.slice(-1), id]));
  const cmp = rows.filter((r) => compare.includes(r.sessionId));

  return (
    <div className="stack-lg">
      <TopBar onBack={back} eyebrow={`${routine.title} · Ejercicio ${ex.number}`} title={ex.name} />
      <div className="row wrap" style={{ gap: 6, marginTop: -8 }}>
        <span className="badge">{ex.pattern}</span>
        {ex.intensity !== '—' && <span className="badge">{ex.intensity}</span>}
        <span className="badge solid">Rango: {ex.range}</span>
      </div>

      {!data ? null : rows.length === 0 ? (
        <Empty>Sin registros de este ejercicio todavía.</Empty>
      ) : (
        <>
          <div className="kpis">
            <div className="kpi"><div className="v">{rows.length}</div><div className="l">Sesiones</div></div>
            <div className="kpi"><div className="v">{fmt(bestEver)}</div><div className="l">Mejor ronda</div></div>
            <div className="kpi"><div className="v">{fmt(rows[rows.length - 1].best)}</div><div className="l">Última sesión</div></div>
          </div>

          <div className="card stack">
            <h3>Evolución ({unit})</h3>
            <LineChart
              isTime={isTime}
              labels={rows.map((r) => formatShort(r.date).slice(0, 5))}
              series={[
                { name: 'Mejor ronda', values: rows.map((r) => r.best), color: 'var(--text)' },
                { name: 'Promedio', values: rows.map((r) => { const v = r.values.filter((x): x is number => x !== null); return v.length ? Math.round(r.total / v.length) : null; }), color: 'var(--muted)', dashed: true },
              ]}
            />
            <div className="legend">
              <span><i style={{ background: 'var(--text)' }} />Mejor ronda</span>
              <span><i style={{ background: 'var(--muted)' }} />Promedio por ronda</span>
            </div>
          </div>

          {cmp.length === 2 && (
            <div className="card stack">
              <h3>Comparación</h3>
              <div className="table-scroll">
                <table className="data-table">
                  <thead><tr><th>Ronda</th>{cmp.map((r) => <th key={r.sessionId}>{formatShort(r.date)}</th>)}<th>Dif.</th></tr></thead>
                  <tbody>
                    {Array.from({ length: maxRounds }, (_, i) => {
                      const a = cmp[0].values[i] ?? null;
                      const b = cmp[1].values[i] ?? null;
                      const diff = a !== null && b !== null ? b - a : null;
                      return (
                        <tr key={i}>
                          <td>R{i + 1}</td><td>{fmt(a)}</td><td>{fmt(b)}</td>
                          <td className={diff === null ? '' : diff > 0 ? 'up' : diff < 0 ? 'down' : ''}>{diff === null ? '—' : `${diff > 0 ? '+' : ''}${isTime ? `${diff}s` : diff}`}</td>
                        </tr>
                      );
                    })}
                    <tr><td><b>Mejor</b></td><td>{fmt(cmp[0].best)}</td><td>{fmt(cmp[1].best)}</td><td>{cmp[1].best - cmp[0].best > 0 ? '+' : ''}{cmp[1].best - cmp[0].best}</td></tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="card stack">
            <div className="row between"><h3>Todas las sesiones</h3><span className="tiny muted">Tocá 2 filas para comparar</span></div>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    {Array.from({ length: maxRounds }, (_, i) => <th key={i}>R{i + 1}</th>)}
                    <th>Mejor</th>
                    <th>Total</th>
                    <th>Δ</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, idx) => {
                    const prev = rows[idx - 1];
                    const delta = prev ? r.best - prev.best : null;
                    return (
                      <tr key={r.sessionId} className={compare.includes(r.sessionId) ? 'sel' : ''} onClick={() => toggle(r.sessionId)}>
                        <td>{formatShort(r.date)}</td>
                        {Array.from({ length: maxRounds }, (_, i) => <td key={i}>{fmt(r.values[i] ?? null)}</td>)}
                        <td className={r.best === bestEver ? 'up' : ''}>{fmt(r.best)}</td>
                        <td>{fmt(r.total)}</td>
                        <td className={delta === null ? 'dim' : delta > 0 ? 'up' : delta < 0 ? 'down' : ''}>{delta === null ? '—' : `${delta > 0 ? '+' : ''}${delta}`}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="tiny muted">Orden cronológico. Δ = diferencia de la mejor ronda respecto de la sesión anterior.</p>
          </div>
        </>
      )}
    </div>
  );
}
