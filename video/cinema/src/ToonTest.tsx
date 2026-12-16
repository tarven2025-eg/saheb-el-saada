import React from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { ME, ME2, ME2_HOODIE, POSES, Toon } from './Toon';
import { font } from './components';
export const ToonTest: React.FC = () => (
  <AbsoluteFill style={{ background: 'radial-gradient(circle at 50% 40%, #0e4a47, #031a19)', fontFamily: font, color: '#fff' }}>
    <div style={{ display: 'flex', justifyContent: 'space-around', alignItems: 'flex-end', paddingTop: 80 }}>
      {[['قبل', ME], ['جديد · تيشيرت', ME2], ['جديد · هودي', ME2_HOODIE]].map(([t, l], i) => (
        <div key={i} style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 40, fontWeight: 900, marginBottom: 10 }}>{t as string}</div>
          <Toon look={l as never} w={330} face={{ mouth: 0, blink: 0, brow: 'neutral', smile: 0.2 }} L={POSES.rest} R={POSES.rest} />
        </div>
      ))}
    </div>
    <div style={{ position: 'absolute', left: 0, right: 0, top: 800, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 50 }}>
      <Img src={staticFile('ref85.jpg')} style={{ width: 420, borderRadius: 30, border: '6px solid #F5A623' }} />
      <Toon look={ME2} w={520} face={{ mouth: 0.5, blink: 0, brow: 'up', smile: 0.6 }} L={POSES.talk} R={POSES.point} />
    </div>
  </AbsoluteFill>
);
