import { useEffect, useState } from 'react';

/**
 * «الناظر»: original cartoon headmaster tapping a cane on his palm. Saheb El Saada staff only
 * (not managers), never on the first visit (the official look comes first), then once per visit.
 */
const SVG = '<svg viewBox="0 0 240 300" xmlns="http://www.w3.org/2000/svg"><ellipse cx="120" cy="290" rx="70" ry="7" fill="#000" opacity=".12"/><path d="M58 300c0-70 20-110 62-110s62 40 62 110z" fill="#0b4720"/><path d="M106 190h28l-14 40z" fill="#fff"/><path d="M116 196h8l4 50-8 10-8-10z" fill="#b3261e"/><g class="palm"><path d="M70 230q-6-30 20-26l10 2-6 30z" fill="#0b4720"/><ellipse cx="92" cy="214" rx="15" ry="9" fill="#e8b98f"/></g><circle cx="120" cy="112" r="58" fill="#e8b98f"/><path d="M64 104q4-56 56-58q52 2 56 58q-8-30-56-32q-48 2-56 32z" fill="#3a3a3a" opacity=".25"/><ellipse cx="62" cy="116" rx="8" ry="12" fill="#e0a982"/><ellipse cx="178" cy="116" rx="8" ry="12" fill="#e0a982"/><g fill="none" stroke="#222" stroke-width="5"><circle cx="98" cy="110" r="16"/><circle cx="142" cy="110" r="16"/><path d="M114 110h12"/></g><circle cx="100" cy="112" r="4.5" fill="#222"/><circle cx="144" cy="112" r="4.5" fill="#222"/><path d="M84 88q14-8 28-2" stroke="#333" stroke-width="5" fill="none" stroke-linecap="round"/><path class="brow" d="M130 86q14-8 28 2" stroke="#333" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M92 140q28-14 56 0q-6 10-28 8q-22 2-28-8z" fill="#8a8a8a"/><path d="M110 156q10 4 20 0" stroke="#7a3b2e" stroke-width="3" fill="none" stroke-linecap="round"/><g class="arm"><path d="M150 214q26-2 30-26l-12-6q-4 16-22 20z" fill="#0b4720"/><line x1="178" y1="186" x2="80" y2="214" stroke="#7a4a21" stroke-width="7" stroke-linecap="round"/><circle cx="176" cy="186" r="11" fill="#e8b98f"/></g></svg>';

export function Nazer({ on }: { on: boolean }) {
  const [state, setState] = useState<'off' | 'in' | 'out'>('off');
  useEffect(() => {
    if (!on) return;
    try {
      if (!localStorage.getItem('nazer.met')) { localStorage.setItem('nazer.met', '1'); return; }
      if (sessionStorage.getItem('nazer.seen')) return;
      sessionStorage.setItem('nazer.seen', '1');
    } catch { return; }
    setState('in');
    const t = setTimeout(() => setState('out'), 1900);
    return () => clearTimeout(t);
  }, [on]);
  useEffect(() => {
    if (state !== 'out') return;
    const t = setTimeout(() => setState('off'), 500);
    return () => clearTimeout(t);
  }, [state]);
  if (state === 'off') return null;
  return (
    <div id="nazer" className={state === 'out' ? 'out' : ''} role="img" aria-label="الناظر بيخبط بالعصاية" onClick={() => setState('out')}>
      <span dangerouslySetInnerHTML={{ __html: SVG }} style={{ display: 'contents' }} />
      <p>اتأخرت ليه؟ 😏</p>
    </div>
  );
}
