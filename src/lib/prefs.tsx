import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';

const read = (k: string, d: string) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } };

export type Mood = 'day' | 'dusk' | 'night';
export const MOODS: Mood[] = ['day', 'dusk', 'night'];
interface Prefs { mood: Mood; setMood: (m: Mood, from?: { x: number; y: number }) => void; dark: boolean; toggleDark: () => void; sound: boolean; toggleSound: () => void; play: (kind: 'ok' | 'bad' | 'tick' | 'done') => void }
import { celebrateBig, celebrateSmall } from './fx';

const Ctx = createContext<Prefs>(null as never);

let ac: AudioContext | null = null;
function tone(freq: number, ms: number, type: OscillatorType = 'sine', gain = 0.05) {
  try {
    ac ??= new AudioContext();
    const o = ac.createOscillator(); const g = ac.createGain();
    o.type = type; o.frequency.value = freq; g.gain.value = gain;
    o.connect(g); g.connect(ac.destination); o.start();
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + ms / 1000);
    o.stop(ac.currentTime + ms / 1000);
  } catch { /* audio unavailable */ }
}

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [mood, setMoodState] = useState<Mood>(() => { const c = document.documentElement.classList; return c.contains('dark') ? 'night' : c.contains('dusk') ? 'dusk' : 'day'; });
  const [sound, setSound] = useState(() => read('saada.sound', 'on') === 'on');
  const dark = mood === 'night';
  // Three moods: day (ivory), dusk (warm and dimmed, less blue light) and night (deep IVRA green). The switch
  // blends smoothly: a circle grows from the toggle (View Transitions) or, without it, every color fades.
  const setMood = useCallback((m: Mood, from?: { x: number; y: number }) => {
    const root = document.documentElement;
    const apply = () => { root.classList.toggle('dark', m === 'night'); root.classList.toggle('dusk', m === 'dusk'); setMoodState(m); write('saada.theme', m === 'night' ? 'dark' : m === 'dusk' ? 'dusk' : 'light'); };
    if (m === mood) return;
    if (sound) { const f = m === 'day' ? 784 : m === 'dusk' ? 587 : 440; tone(f, 160, 'sine', 0.035); setTimeout(() => tone(f * 1.5, 220, 'sine', 0.025), 70); }
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const vt = (document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } }).startViewTransition;
    if (!reduce && vt) {
      const x = from?.x ?? innerWidth / 2, y = from?.y ?? 0;
      root.style.setProperty('--mood-x', `${x}px`); root.style.setProperty('--mood-y', `${y}px`);
      root.style.setProperty('--mood-r', `${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))}px`);
      vt.call(document, () => flushSync(apply));
      return;
    }
    if (!reduce) { root.classList.add('mood-fade'); setTimeout(() => root.classList.remove('mood-fade'), 700); }
    apply();
  }, [mood, sound]);
  useEffect(() => write('saada.sound', sound ? 'on' : 'off'), [sound]);
  const play = useCallback((kind: 'ok' | 'bad' | 'tick' | 'done') => {
    // Visual celebration happens even with sound off.
    if (kind === 'ok') celebrateSmall();
    else if (kind === 'done') celebrateBig();
    if (!sound) return;
    if (kind === 'ok') { tone(660, 120); setTimeout(() => tone(880, 140), 90); }
    else if (kind === 'bad') tone(200, 220, 'triangle');
    else if (kind === 'tick') tone(1000, 40, 'square', 0.02);
    else { tone(523, 120); setTimeout(() => tone(659, 120), 120); setTimeout(() => tone(784, 200), 240); }
  }, [sound]);
  return <Ctx.Provider value={{ mood, setMood, dark, toggleDark: () => setMood(MOODS[(MOODS.indexOf(mood) + 1) % 3]), sound, toggleSound: () => setSound((s) => !s), play }}>{children}</Ctx.Provider>;
}
export const usePrefs = () => useContext(Ctx);
