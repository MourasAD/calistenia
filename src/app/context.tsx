/** Estado global: base de datos, ajustes, navegación, diálogos y avisos. */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Repository } from '../db/repository';
import type { SqlDriver } from '../db/driver';
import type { DayId, Settings } from '../domain/types';
import { todayKey } from '../lib/dates';

export type Tab = 'inicio' | 'calor' | 'rutinas' | 'progreso' | 'ajustes';

export type Route =
  | { name: 'routine'; dayId: DayId }
  | { name: 'workout'; sessionId: number }
  | { name: 'session'; sessionId: number }
  | { name: 'exercise'; exerciseId: string };

interface ConfirmOpts {
  title: string;
  message?: ReactNode;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
}

interface AppState {
  repo: Repository;
  driver: SqlDriver;
  settings: Settings;
  updateSettings: (p: Partial<Settings>) => Promise<void>;
  reloadSettings: () => Promise<void>;
  /** Cambia cada vez que se modifican datos; las pantallas lo usan para recargar. */
  dataVersion: number;
  bump: () => void;
  tab: Tab;
  stack: Route[];
  goTab: (t: Tab) => void;
  push: (r: Route) => void;
  replace: (r: Route) => void;
  back: () => boolean;
  /** Fecha seleccionada en la pantalla de entrada en calor. */
  warmupDate: string;
  setWarmupDate: (d: string) => void;
  toast: (msg: string) => void;
  confirm: (o: ConfirmOpts) => Promise<boolean>;
}

const Ctx = createContext<AppState | null>(null);

export function useApp(): AppState {
  const c = useContext(Ctx);
  if (!c) throw new Error('useApp fuera de AppProvider');
  return c;
}

/** Ejecuta una carga asíncrona dependiente de dataVersion. */
export function useData<T>(load: () => Promise<T>, deps: unknown[] = []): { data: T | undefined; reload: () => void } {
  const { dataVersion } = useApp();
  const [data, setData] = useState<T>();
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true;
    load().then((d) => alive && setData(d)).catch((e) => console.error(e));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataVersion, n, ...deps]);
  return { data, reload: () => setN((x) => x + 1) };
}

export function AppProvider({ repo, driver, initialSettings, children }: { repo: Repository; driver: SqlDriver; initialSettings: Settings; children: ReactNode }) {
  const [settings, setSettings] = useState(initialSettings);
  const [dataVersion, setDataVersion] = useState(0);
  const [tab, setTab] = useState<Tab>('inicio');
  const [stacks, setStacks] = useState<Record<Tab, Route[]>>({ inicio: [], calor: [], rutinas: [], progreso: [], ajustes: [] });
  const [warmupDate, setWarmupDate] = useState(todayKey);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimer = useRef<number>(undefined);
  const [dialog, setDialog] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null);

  const bump = useCallback(() => setDataVersion((v) => v + 1), []);
  const toast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMsg(null), 2400);
  }, []);
  const confirm = useCallback((o: ConfirmOpts) => new Promise<boolean>((resolve) => setDialog({ ...o, resolve })), []);

  const updateSettings = useCallback(async (p: Partial<Settings>) => {
    setSettings(await repo.saveSettings(p));
  }, [repo]);
  const reloadSettings = useCallback(async () => setSettings(await repo.getSettings()), [repo]);

  const stack = stacks[tab];
  const value = useMemo<AppState>(() => ({
    repo,
    driver,
    settings,
    updateSettings,
    reloadSettings,
    dataVersion,
    bump,
    tab,
    stack,
    goTab: (t) => {
      // Tocar la pestaña activa vuelve a su pantalla raíz.
      if (t === tab) setStacks((s) => ({ ...s, [t]: [] }));
      setTab(t);
    },
    push: (r) => setStacks((s) => ({ ...s, [tab]: [...s[tab], r] })),
    replace: (r) => setStacks((s) => ({ ...s, [tab]: [...s[tab].slice(0, -1), r] })),
    back: () => {
      if (dialog) {
        dialog.resolve(false);
        setDialog(null);
        return true;
      }
      if (stack.length) {
        setStacks((s) => ({ ...s, [tab]: s[tab].slice(0, -1) }));
        return true;
      }
      if (tab !== 'inicio') {
        setTab('inicio');
        return true;
      }
      return false;
    },
    warmupDate,
    setWarmupDate,
    toast,
    confirm,
  }), [repo, driver, settings, updateSettings, reloadSettings, dataVersion, bump, tab, stack, warmupDate, toast, confirm, dialog]);

  return (
    <Ctx.Provider value={value}>
      {children}
      {toastMsg && <div className="toast" role="status">{toastMsg}</div>}
      {dialog && (
        <div className="overlay" onClick={() => { dialog.resolve(false); setDialog(null); }}>
          <div className="sheet stack" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <h2>{dialog.title}</h2>
            {dialog.message && <div className="muted">{dialog.message}</div>}
            <div className="btn-grid" style={{ marginTop: 8 }}>
              <button className="btn" onClick={() => { dialog.resolve(false); setDialog(null); }}>{dialog.cancelText ?? 'Cancelar'}</button>
              <button className={`btn ${dialog.danger ? 'danger' : 'primary'}`} onClick={() => { dialog.resolve(true); setDialog(null); }}>
                {dialog.confirmText ?? 'Aceptar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}
