import { useEffect, useState } from 'react';
import { UI_STYLES, isUiStyle, type UiStyle } from '@shared/uiStyle';

const CHOICE = 'saada.ui.choice';
/** Last look shown, so the sign-in screen opens in the same look (read by the inline script in index.html). */
const LAST = 'saada.ui.last';
const EVT = 'uistyle';

export function readChoice(): UiStyle | 'auto' {
  try { const v = localStorage.getItem(CHOICE); return isUiStyle(v) ? v : 'auto'; } catch { return 'auto'; }
}
export function writeChoice(v: UiStyle | 'auto') {
  try { if (v === 'auto') localStorage.removeItem(CHOICE); else localStorage.setItem(CHOICE, v); } catch { /* private mode */ }
  window.dispatchEvent(new Event(EVT));
}
export function useUiChoice(): [UiStyle | 'auto', (v: UiStyle | 'auto') => void] {
  const [v, setV] = useState(readChoice);
  useEffect(() => { const h = () => setV(readChoice()); window.addEventListener(EVT, h); return () => window.removeEventListener(EVT, h); }, []);
  return [v, writeChoice];
}
export function applyStyle(s: UiStyle) {
  const el = document.documentElement;
  for (const x of UI_STYLES) el.classList.toggle(`ui-${x}`, x === s && x !== 'classic');
  try { localStorage.setItem(LAST, s); } catch { /* private mode */ }
}
