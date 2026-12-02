import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Cronómetro ascendente basado en marcas de tiempo (sigue siendo exacto si
 * la pantalla se apaga o la app pasa a segundo plano).
 */
export function useStopwatch(initialSeconds = 0) {
  const [running, setRunning] = useState(false);
  const [base, setBase] = useState(initialSeconds); // segundos acumulados antes de iniciar
  const startRef = useRef<number | null>(null);
  const [, force] = useState(0);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => force((x) => x + 1), 200);
    return () => window.clearInterval(id);
  }, [running]);

  const elapsed = running && startRef.current !== null ? base + (Date.now() - startRef.current) / 1000 : base;

  const start = useCallback(() => {
    startRef.current = Date.now();
    setRunning(true);
  }, []);
  const pause = useCallback(() => {
    const started = startRef.current;
    if (started !== null) {
      const delta = (Date.now() - started) / 1000;
      setBase((b) => b + delta);
    }
    startRef.current = null;
    setRunning(false);
  }, []);
  const reset = useCallback((to = 0) => {
    startRef.current = running ? Date.now() : null;
    setBase(to);
  }, [running]);
  const set = useCallback((to: number) => {
    startRef.current = running ? Date.now() : null;
    setBase(Math.max(0, to));
  }, [running]);

  return { seconds: Math.floor(elapsed), running, start, pause, reset, set };
}

/** Cuenta regresiva con callback al llegar a cero. */
export function useCountdown(totalSeconds: number, onDone?: () => void) {
  const [endAt, setEndAt] = useState<number | null>(null);
  const [remainingPaused, setRemainingPaused] = useState(totalSeconds);
  const [, force] = useState(0);
  const doneRef = useRef(false);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    if (endAt === null) return;
    const id = window.setInterval(() => force((x) => x + 1), 200);
    return () => window.clearInterval(id);
  }, [endAt]);

  const remaining = endAt !== null ? Math.max(0, (endAt - Date.now()) / 1000) : remainingPaused;

  useEffect(() => {
    if (endAt !== null && remaining <= 0 && !doneRef.current) {
      doneRef.current = true;
      setEndAt(null);
      setRemainingPaused(0);
      onDoneRef.current?.();
    }
  }, [remaining, endAt]);

  const start = useCallback(() => {
    doneRef.current = false;
    setEndAt(Date.now() + remainingPaused * 1000);
  }, [remainingPaused]);
  const pause = useCallback(() => {
    if (endAt !== null) setRemainingPaused(Math.max(0, (endAt - Date.now()) / 1000));
    setEndAt(null);
  }, [endAt]);
  const add = useCallback((s: number) => {
    doneRef.current = false;
    if (endAt !== null) setEndAt(endAt + s * 1000);
    else setRemainingPaused((r) => Math.max(0, r + s));
  }, [endAt]);

  return { remaining: Math.ceil(remaining), running: endAt !== null, finished: remaining <= 0, start, pause, add };
}
