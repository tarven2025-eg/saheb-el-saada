import React from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { ME2_HOODIE, ME_SUIT, POSES, Toon } from './Toon';
import { font } from './components';
export const ToonTest: React.FC = () => (
  <AbsoluteFill style={{ background: 'radial-gradient(circle at 50% 40%, #0e4a47, #031a19)', fontFamily: font, color: '#fff' }}>
    <div style={{ display: 'flex', justifyContent: 'space-around', alignItems: 'flex-end', paddingTop: 70 }}>
      {[['قبل', ME2_HOODIE], ['بالبدلة', ME_SUIT]].map(([t, l], i) => (
        <div key={i} style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 44, fontWeight: 900, marginBottom: 10, color: i ? '#e9c27a' : '#fff' }}>{t as string}</div>
          <Toon look={l as never} w={380} face={{ mouth: 0, blink: 0, brow: 'neutral', smile: 0.25 }} L={POSES.rest} R={POSES.rest} />
        </div>
      ))}
    </div>
    <div style={{ position: 'absolute', left: 0, right: 0, top: 860, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 30 }}>
      <Img src={staticFile('host/host.jpg')} style={{ width: 400, borderRadius: 30, border: '6px solid #e9c27a' }} />
      <Toon look={ME_SUIT} w={560} face={{ mouth: 0.45, blink: 0, brow: 'up', smile: 0.6 }} L={POSES.talk} R={POSES.point} />
    </div>
  </AbsoluteFill>
);
