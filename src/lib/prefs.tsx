import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

const read = (k: string, d: string) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } };

interface Prefs { dark: boolean; toggleDark: () => void; sound: boolean; toggleSound: () => void; play: (kind: 'ok' | 'bad' | 'tick' | 'done') => void }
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
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  const [sound, setSound] = useState(() => read('saada.sound', 'on') === 'on');
  useEffect(() => { document.documentElement.classList.toggle('dark', dark); write('saada.theme', dark ? 'dark' : 'light'); }, [dark]);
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
  return <Ctx.Provider value={{ dark, toggleDark: () => setDark((d) => !d), sound, toggleSound: () => setSound((s) => !s), play }}>{children}</Ctx.Provider>;
}
export const usePrefs = () => useContext(Ctx);
