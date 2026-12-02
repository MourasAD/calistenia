/** Integraciones nativas opcionales (vibración, pantalla encendida, sonido). */
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { KeepAwake } from '@capacitor-community/keep-awake';

export async function vibrate(): Promise<void> {
  try {
    if (Capacitor.isNativePlatform()) await Haptics.vibrate({ duration: 600 });
    else navigator.vibrate?.(600);
  } catch {
    /* sin vibración disponible */
  }
}

export async function tap(): Promise<void> {
  try {
    if (Capacitor.isNativePlatform()) await Haptics.impact({ style: ImpactStyle.Light });
  } catch {
    /* ignorar */
  }
}

let audioCtx: AudioContext | null = null;
/** Pitido corto generado localmente (no requiere archivos ni Internet). */
export function beep(times = 2): void {
  try {
    audioCtx ??= new AudioContext();
    const ctx = audioCtx;
    for (let i = 0; i < times; i++) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = 880;
      osc.connect(gain);
      gain.connect(ctx.destination);
      const t = ctx.currentTime + i * 0.3;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.4, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      osc.start(t);
      osc.stop(t + 0.22);
    }
  } catch {
    /* audio no disponible */
  }
}

export async function setKeepAwake(on: boolean): Promise<void> {
  try {
    if (!Capacitor.isNativePlatform()) return;
    if (on) await KeepAwake.keepAwake();
    else await KeepAwake.allowSleep();
  } catch {
    /* ignorar */
  }
}
