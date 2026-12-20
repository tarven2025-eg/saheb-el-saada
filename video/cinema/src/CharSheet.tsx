import React from 'react';
import { AbsoluteFill } from 'remotion';
import { font } from './components';
import { GM, ME_TIE, POSES, SERIES_CAPTAIN, SERIES_GM, Toon, type Arm, type Face, type Look } from './Toon';

/* Reference sheet for the IVRA series cast: the old look on the left, then four expressions of the mature look. */
type Pose = { label: string; face: Face; L: Arm; R: Arm; tilt?: number };
const SETS: Record<'gm' | 'cap', { name: string; old: Look; look: Look; poses: Pose[] }> = {
  gm: {
    name: 'المدير', old: GM, look: SERIES_GM,
    poses: [
      { label: 'جاد', face: { mouth: 0, blink: 0, brow: 'neutral' }, L: POSES.rest, R: POSES.rest },
      { label: 'متضايق', face: { mouth: 0.18, blink: 0.25, brow: 'angry' }, L: POSES.talk, R: POSES.rest, tilt: -3 },
      { label: 'مهتم / شاكك', face: { mouth: 0, blink: 0, brow: 'up', lookX: 0.6 }, L: POSES.rest, R: POSES.note, tilt: 4 },
      { label: 'مرتاح', face: { mouth: 0, blink: 0.35, brow: 'neutral', smile: 1 }, L: POSES.rest, R: POSES.thumb },
    ],
  },
  cap: {
    name: 'الكابتن محمد', old: ME_TIE, look: SERIES_CAPTAIN,
    poses: [
      { label: 'ابتسامة جانبية', face: { mouth: 0, blink: 0, brow: 'up', smile: 0.8, lookX: -0.5 }, L: POSES.rest, R: POSES.rest, tilt: 3 },
      { label: 'بيتكلم', face: { mouth: 0.5, blink: 0, brow: 'neutral', smile: 0.3 }, L: POSES.talk, R: POSES.rest },
      { label: 'جاد', face: { mouth: 0, blink: 0, brow: 'concern' }, L: POSES.rest, R: POSES.rest },
      { label: 'نصيحة', face: { mouth: 0.35, blink: 0, brow: 'up', smile: 0.4 }, L: POSES.pointUp, R: POSES.rest },
    ],
  },
};

const Sheet: React.FC<{ who: 'gm' | 'cap' }> = ({ who }) => {
  const s = SETS[who];
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(120% 90% at 50% 40%, #12302d, #071413 70%)', fontFamily: font, direction: 'rtl' }}>
      <div style={{ position: 'absolute', top: 36, right: 60, fontSize: 56, fontWeight: 900, color: '#f4eee8' }}>{s.name} <span style={{ color: '#F5A623', fontSize: 36 }}>· شكل السلسلة الجديد</span></div>
      <div style={{ position: 'absolute', left: 40, right: 40, top: 150, bottom: 30, display: 'flex', flexDirection: 'row-reverse', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        {s.poses.map((p, i) => (
          <div key={i} style={{ width: 380, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div style={{ height: 760, display: 'flex', alignItems: 'flex-end', overflow: 'hidden' }}>
              <Toon look={s.look} face={p.face} L={p.L} R={p.R} tilt={p.tilt} w={560} style={{ marginBottom: -40 }} />
            </div>
            <div style={{ marginTop: 10, padding: '6px 22px', borderRadius: 14, background: '#F5A623', color: '#1b1204', fontSize: 30, fontWeight: 900 }}>{p.label}</div>
          </div>
        ))}
        <div style={{ width: 300, display: 'flex', flexDirection: 'column', alignItems: 'center', opacity: 0.75 }}>
          <div style={{ height: 560, display: 'flex', alignItems: 'flex-end', overflow: 'hidden' }}>
            <Toon look={s.old} face={{ mouth: 0, blink: 0, brow: 'neutral' }} L={POSES.rest} R={POSES.rest} w={380} style={{ marginBottom: -30 }} />
          </div>
          <div style={{ marginTop: 10, padding: '6px 22px', borderRadius: 14, background: 'rgba(255,255,255,.15)', color: '#f4eee8', fontSize: 28, fontWeight: 800 }}>قبل</div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
export const SheetGM: React.FC = () => <Sheet who="gm" />;
export const SheetCap: React.FC = () => <Sheet who="cap" />;
