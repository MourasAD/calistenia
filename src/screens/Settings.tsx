/** Configuración: preferencias, objetivos de entrada en calor y copias de seguridad. */
import { useState } from 'react';
import { useApp, useData } from '../app/context';
import { WARMUP_EXERCISES } from '../data/routines';
import { exportBackup, importBackup, parseBackup, wipeAll } from '../db/backup';
import { pickTextFile, saveAndShareText } from '../lib/files';
import { formatDuration, todayKey } from '../lib/dates';
import { NumberInput, Segmented, Switch, TopBar } from '../components/ui';

declare const __APP_VERSION__: string;

export default function Settings() {
  const { settings, updateSettings, repo, driver, bump, toast, confirm, reloadSettings } = useApp();
  const { data: cfg, reload } = useData(() => repo.getWarmupConfig());
  const [busy, setBusy] = useState(false);
  // El modo 'tiempo fijo' se muestra aunque todavía no se haya cargado un valor.
  const [customRest, setCustomRest] = useState(settings.exerciseRestSeconds !== null);

  const doExport = async () => {
    setBusy(true);
    try {
      const backup = await exportBackup(driver);
      const name = `calistenia-backup-${todayKey()}.json`;
      const res = await saveAndShareText(name, JSON.stringify(backup, null, 2));
      toast(res.savedTo ? `Copia guardada en ${res.savedTo}` : res.shared ? 'Copia compartida' : 'Copia generada');
    } catch (e) {
      toast(`Error al exportar: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  const doImport = async () => {
    try {
      const text = await pickTextFile();
      if (!text) return;
      const backup = parseBackup(text);
      const n = backup.data.workout_sessions?.length ?? 0;
      const w = backup.data.warmup_sessions?.length ?? 0;
      const ok = await confirm({
        title: 'Importar copia de seguridad',
        message: `La copia del ${new Date(backup.exportedAt).toLocaleString('es-AR')} contiene ${n} entrenamientos y ${w} entradas en calor. Los datos actuales se reemplazarán por los de la copia.`,
        confirmText: 'Importar',
        danger: true,
      });
      if (!ok) return;
      setBusy(true);
      const res = await importBackup(driver, backup);
      await reloadSettings();
      reload();
      bump();
      toast(`Importado: ${res.workouts} entrenamientos, ${res.warmups} entradas en calor`);
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack-lg">
      <TopBar eyebrow="Preferencias y datos" title="Configuración" />

      <section className="stack">
        <div className="section-title"><h2>Entrenamiento</h2></div>
        <div className="card stack-lg">
          <div className="field">
            <label>Rondas por defecto</label>
            <Segmented label="Rondas por defecto" value={settings.defaultRounds} onChange={(v) => updateSettings({ defaultRounds: v })} options={[2, 3, 4].map((n) => ({ value: n, label: `${n}` }))} />
            <span className="tiny muted">Ficha: 2 a 4 rondas. Se puede cambiar al iniciar cada entrenamiento.</span>
          </div>
          <div className="field">
            <label>Descanso entre rondas</label>
            <Segmented label="Descanso entre rondas" value={settings.roundRestSeconds} onChange={(v) => updateSettings({ roundRestSeconds: v })} options={[120, 150, 180, 210, 240].map((s) => ({ value: s, label: formatDuration(s) }))} />
            <span className="tiny muted">Ficha: 2 a 4 minutos. Cuenta regresiva con aviso al terminar.</span>
          </div>
          <div className="field">
            <label>Descanso entre ejercicios</label>
            <Segmented
              label="Modo de descanso entre ejercicios"
              value={customRest ? 'fijo' : 'minimo'}
              onChange={(v) => {
                setCustomRest(v === 'fijo');
                if (v === 'minimo') updateSettings({ exerciseRestSeconds: null });
              }}
              options={[{ value: 'minimo', label: 'Mínimo (libre)' }, { value: 'fijo', label: 'Tiempo fijo' }]}
            />
            {customRest && (
              <div className="row">
                <div className="grow"><NumberInput ariaLabel="Segundos de descanso entre ejercicios" value={settings.exerciseRestSeconds || null} placeholder="Segundos" onCommit={(v) => updateSettings({ exerciseRestSeconds: v })} /></div>
                <span className="muted small">segundos</span>
              </div>
            )}
            <span className="tiny muted">La ficha indica "descanso mínimo" sin un valor: por defecto se usa un cronómetro libre que mide lo que descansás.</span>
          </div>
          <div className="row between">
            <div><div style={{ fontWeight: 600 }}>Vibrar al terminar el descanso</div></div>
            <Switch label="Vibrar" on={settings.vibrate} onChange={(v) => updateSettings({ vibrate: v })} />
          </div>
          <div className="row between">
            <div><div style={{ fontWeight: 600 }}>Pantalla siempre encendida</div><div className="tiny muted">Durante el entrenamiento</div></div>
            <Switch label="Pantalla encendida" on={settings.keepAwake} onChange={(v) => updateSettings({ keepAwake: v })} />
          </div>
        </div>
      </section>

      <section className="stack">
        <div className="section-title"><h2>Objetivos de entrada en calor</h2></div>
        <div className="card tight">
          <p className="tiny muted" style={{ marginBottom: 6 }}>Opcionales. Dejá vacío lo que no quieras usar.</p>
          <div className="row tiny muted" style={{ padding: '4px 0', gap: 8 }}><span className="grow">Ejercicio</span><span style={{ width: 84 }}>Seg.</span><span style={{ width: 84 }}>Reps</span></div>
          {cfg && WARMUP_EXERCISES.map((e) => {
            const c = cfg.find((x) => x.exerciseId === e.id)!;
            return (
              <div key={e.id} className="row" style={{ gap: 8, padding: '6px 0', borderTop: '1px solid var(--line)' }}>
                <span className="grow small" style={{ fontWeight: 600 }}>{e.number}. {e.name}</span>
                <div style={{ width: 84 }}><NumberInput ariaLabel={`Segundos objetivo ${e.name}`} value={c.targetSeconds} placeholder="—" onCommit={async (v) => { await repo.saveWarmupConfig({ ...c, targetSeconds: v }); reload(); bump(); }} /></div>
                <div style={{ width: 84 }}><NumberInput ariaLabel={`Repeticiones objetivo ${e.name}`} value={c.targetReps} placeholder="—" onCommit={async (v) => { await repo.saveWarmupConfig({ ...c, targetReps: v }); reload(); bump(); }} /></div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="stack">
        <div className="section-title"><h2>Copias de seguridad</h2></div>
        <div className="card stack">
          <p className="small muted">
            Exportá todo (rutinas, historial y configuración) a un archivo JSON. Guardalo en Drive, correo o tu computadora para recuperarlo si cambiás de celular.
          </p>
          <button className="btn primary block" disabled={busy} onClick={doExport}>Exportar copia (JSON)</button>
          <button className="btn block" disabled={busy} onClick={doImport}>Importar copia</button>
        </div>
      </section>

      <section className="stack">
        <div className="section-title"><h2>Almacenamiento</h2></div>
        <div className="card stack" style={{ gap: 6 }}>
          <div className="row between small"><span className="muted">Motor</span><b>{driver.persistent ? 'SQLite nativo' : 'Vista previa (memoria)'}</b></div>
          <div className="row between small"><span className="muted">Ubicación</span><b>{driver.persistent ? 'Almacenamiento privado de la app' : 'Sin persistencia'}</b></div>
          <div className="row between small"><span className="muted">Versión</span><b>{__APP_VERSION__}</b></div>
          {!driver.persistent && <div className="banner">Estás usando la vista previa en un navegador. Los datos sólo se guardan de forma permanente en la app instalada en el celular.</div>}
          <button className="btn danger block" style={{ marginTop: 8 }} onClick={async () => {
            if (!(await confirm({ title: 'Borrar todos los datos', message: 'Se eliminará todo el historial y la configuración. Te recomendamos exportar una copia antes. No se puede deshacer.', confirmText: 'Continuar', danger: true }))) return;
            if (!(await confirm({ title: '¿Seguro?', message: 'Última confirmación: se borrará todo.', confirmText: 'Borrar todo', danger: true }))) return;
            await wipeAll(driver);
            await reloadSettings();
            reload();
            bump();
            toast('Datos borrados');
          }}>Borrar todos los datos</button>
        </div>
      </section>
    </div>
  );
}
