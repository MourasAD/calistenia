import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import './styles/global.css';
import App from './App';
import { AppProvider } from './app/context';
import { openDatabase, type Database } from './db';
import type { Settings } from './domain/types';

function Boot() {
  const [state, setState] = useState<{ db: Database; settings: Settings } | { error: string } | null>(null);
  useEffect(() => {
    openDatabase()
      .then(async (db) => setState({ db, settings: await db.repo.getSettings() }))
      .catch((e) => setState({ error: String(e?.message ?? e) }));
  }, []);

  if (!state) return <div className="splash"><h1>Calistenia</h1><span className="muted small">Abriendo base de datos…</span></div>;
  if ('error' in state) {
    return (
      <div className="splash" style={{ padding: 24, textAlign: 'center' }}>
        <h2>No se pudo abrir la base de datos</h2>
        <p className="muted small">{state.error}</p>
        <button className="btn" onClick={() => location.reload()}>Reintentar</button>
      </div>
    );
  }
  return (
    <AppProvider repo={state.db.repo} driver={state.db.driver} initialSettings={state.settings}>
      <App />
    </AppProvider>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Boot />
  </StrictMode>,
);
