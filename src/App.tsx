import { useEffect, type ReactNode } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { useApp, type Route, type Tab } from './app/context';
import { IconChart, IconDumbbell, IconFlame, IconGear, IconHome } from './components/Icons';
import Home from './screens/Home';
import Warmup from './screens/Warmup';
import { RoutineDetail, RoutineList } from './screens/Routines';
import Workout from './screens/Workout';
import Progress from './screens/Progress';
import ExerciseHistory from './screens/ExerciseHistory';
import SessionDetail from './screens/SessionDetail';
import Settings from './screens/Settings';

const TABS: { id: Tab; label: string; icon: ReactNode }[] = [
  { id: 'inicio', label: 'Inicio', icon: <IconHome /> },
  { id: 'calor', label: 'Entrada en calor', icon: <IconFlame /> },
  { id: 'rutinas', label: 'Rutinas', icon: <IconDumbbell /> },
  { id: 'progreso', label: 'Progreso', icon: <IconChart /> },
  { id: 'ajustes', label: 'Config.', icon: <IconGear /> },
];

function renderRoute(r: Route) {
  switch (r.name) {
    case 'routine':
      return <RoutineDetail dayId={r.dayId} />;
    case 'workout':
      return <Workout key={r.sessionId} sessionId={r.sessionId} />;
    case 'session':
      return <SessionDetail sessionId={r.sessionId} />;
    case 'exercise':
      return <ExerciseHistory exerciseId={r.exerciseId} />;
  }
}

function renderTab(t: Tab) {
  switch (t) {
    case 'inicio':
      return <Home />;
    case 'calor':
      return <Warmup />;
    case 'rutinas':
      return <RoutineList />;
    case 'progreso':
      return <Progress />;
    case 'ajustes':
      return <Settings />;
  }
}

export default function App() {
  const { tab, stack, goTab, back } = useApp();
  const top = stack[stack.length - 1];
  const inWorkout = top?.name === 'workout';

  // Botón "atrás" de Android: navega hacia atrás; en la raíz, minimiza la app.
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const h = CapApp.addListener('backButton', () => {
      if (!back()) CapApp.minimizeApp();
    });
    return () => void h.then((x) => x.remove());
  }, [back]);

  // Volver arriba al cambiar de pantalla.
  useEffect(() => {
    document.querySelector('.screen')?.scrollTo({ top: 0 });
  }, [tab, stack.length, top]);

  return (
    <div className="app">
      <main className={`screen ${inWorkout ? 'full' : ''}`}>{top ? renderRoute(top) : renderTab(tab)}</main>
      {!inWorkout && (
        <nav className="bottom-nav" aria-label="Navegación principal">
          {TABS.map((t) => (
            <button key={t.id} className={tab === t.id ? 'active' : ''} onClick={() => goTab(t.id)} aria-current={tab === t.id ? 'page' : undefined}>
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </nav>
      )}
    </div>
  );
}
