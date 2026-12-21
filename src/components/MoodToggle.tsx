import type React from 'react';
import type { KeyboardEvent, MouseEvent } from 'react';
import { MOODS, usePrefs, type Mood } from '../lib/prefs';

/* The three-mood switch (day · dusk · night). The knob slides with a little bounce and its icon morphs: a sun
   with slowly turning rays, a sun sinking at the horizon, a moon with twinkling stars. Arrow keys move it too. */
const LABEL: Record<Mood, string> = { day: 'نهار', dusk: 'مغرب (مريح للعين)', night: 'ليل' };
const ICON: Record<Mood, React.ReactNode> = {
  day: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="3.6" />{[0, 60, 120, 180, 240, 300].map((a) => <line key={a} x1="12" y1="3.5" x2="12" y2="5.3" transform={`rotate(${a} 12 12)`} />)}</svg>,
  dusk: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M7 15a5 5 0 0 1 10 0" /><line x1="4" y1="15.5" x2="20" y2="15.5" /><line x1="8" y1="19" x2="16" y2="19" opacity="0.6" /></svg>,
  night: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M18.5 14.5A7 7 0 0 1 9.5 5.5a7 7 0 1 0 9 9Z" /></svg>,
};

export function MoodToggle({ className = '' }: { className?: string }) {
  const { mood, setMood } = usePrefs();
  const pick = (m: Mood, e?: MouseEvent<HTMLElement>) => {
    const r = (e?.currentTarget ?? document.querySelector('.mood-toggle'))?.getBoundingClientRect();
    setMood(m, r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : undefined);
  };
  const onKey = (e: KeyboardEvent) => {
    const i = MOODS.indexOf(mood);
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const m = MOODS[(i + d + 3) % 3];
    pick(m);
    (e.currentTarget.querySelector(`[data-m="${m}"]`) as HTMLElement | null)?.focus();
  };
  return (
    <div role="radiogroup" aria-label="مود الموقع" className={`mood-toggle shrink-0 ${className}`} data-mood={mood} onKeyDown={onKey}>
      <span className="mood-knob" aria-hidden>
        <svg className="k-sun" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="12" cy="12" r="4.2" fill="currentColor" />
          <g className="rays">{[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <line key={a} x1="12" y1="2.6" x2="12" y2="4.6" transform={`rotate(${a} 12 12)`} />)}</g>
        </svg>
        <svg className="k-dusk" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <defs><clipPath id="mood-horizon"><rect x="0" y="0" width="24" height="15" /></clipPath></defs>
          <g clipPath="url(#mood-horizon)"><circle className="disc" cx="12" cy="15" r="5.5" fill="currentColor" stroke="none" /></g>
          <line x1="4" y1="15.5" x2="20" y2="15.5" />
          <line x1="7.5" y1="18.5" x2="16.5" y2="18.5" opacity="0.6" />
        </svg>
        <svg className="k-moon" width="20" height="20" viewBox="0 0 24 24" fill="none">
          <path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5Z" fill="currentColor" />
          <circle className="star" cx="17.5" cy="5.5" r="1" fill="currentColor" />
          <circle className="star" cx="20.5" cy="9" r="0.7" fill="currentColor" />
        </svg>
      </span>
      {/* phones: the pill folds to its knob; one tap moves to the next mood */}
      <button type="button" className="mood-cycle" aria-label={`المود: ${LABEL[mood]} — اضغط للتغيير`} title={LABEL[mood]} onClick={(e) => pick(MOODS[(MOODS.indexOf(mood) + 1) % 3], e)} />
      {MOODS.map((m) => {
        return (
          <button key={m} type="button" role="radio" data-m={m} aria-checked={mood === m} tabIndex={mood === m ? 0 : -1} aria-label={LABEL[m]} title={LABEL[m]} onClick={(e) => pick(m, e)}>
            <span className="size-4 block">{ICON[m]}</span>
          </button>
        );
      })}
    </div>
  );
}
