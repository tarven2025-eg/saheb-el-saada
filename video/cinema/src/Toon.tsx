import React from 'react';

/* A code-drawn comic character (no generated images). Upper body, 600×800 viewBox, overflow visible so
   arms can reach outside. Arms are a 3-joint rig (shoulder → elbow → hand) so poses blend smoothly. */

export type Hand = 'open' | 'point' | 'fist' | 'thumb';
export type Arm = { a1: number; a2: number; a3: number; hand: Hand };
export const POSES: Record<string, Arm> = {
  rest: { a1: 6, a2: 4, a3: 0, hand: 'fist' },
  talk: { a1: 24, a2: -128, a3: -20, hand: 'open' },
  talk2: { a1: 30, a2: -112, a3: 10, hand: 'open' },
  point: { a1: 72, a2: 14, a3: 0, hand: 'point' },
  pointUp: { a1: 140, a2: 22, a3: 0, hand: 'point' },
  pointIn: { a1: 22, a2: -118, a3: -78, hand: 'point' },
  shrug: { a1: 38, a2: 96, a3: 30, hand: 'open' },
  wave: { a1: 122, a2: 38, a3: 0, hand: 'open' },
  thumb: { a1: 26, a2: -120, a3: -10, hand: 'thumb' },
  note: { a1: 18, a2: -122, a3: -30, hand: 'fist' },
};

export type Look = {
  skin: string;
  skinShade: string;
  hair: 'curly' | 'short' | 'hijab' | 'kid' | 'slick';
  hairColor: string;
  top: string; // jacket / main garment
  topShade: string;
  inner: string; // t-shirt / shirt
  zip?: boolean;
  apron?: string;
  bow?: string;
  pin?: boolean;
  hijab?: string;
  /** Iris colour (default dark brown). */
  eyeColor?: string;
  /** A faint moustache and chin stubble. */
  stache?: boolean;
  /** A crew-neck t-shirt with a zig-zag print (the owner's own shirt). */
  tee?: { print: string; print2: string };
  /** Smart service uniform: white shirt (top), fitted waistcoat, tie or bow, IVRA name badge. */
  uniform?: { vest: string; vestShade: string; tie: string; bow?: boolean; badge?: string };
  /** Softer, richer face shading (cheeks, highlights). */
  rich?: boolean;
  /** Tailored suit (top = jacket): notch lapels, open-collar shirt, pocket square, watch on the left wrist. */
  suit?: { shirt: string; shirtShade: string; square?: string; watch?: boolean; tie?: string; tieShade?: string };
  /** Refined face: defined jaw and chin, thicker arched brows, fuller lips. */
  sharp?: boolean;
  /** Crisp shirt (top = shirt) with a long tie and a gold tie clip, chest pocket. */
  shirtTie?: { tie: string; tieShade: string; vest?: string; vestShade?: string };
  /** Silver watch on the left wrist (any outfit). */
  watch?: boolean;
  /** A full, thick moustache in this colour. */
  mustache?: string;
  /** Thin rectangular glasses. */
  glasses?: boolean;
  /** Brow colour (default near-black). */
  browColor?: string;
  /** Adult series look: smaller head, longer face, smaller almond eyes with lids, soft side light. age adds lines. */
  mature?: { age?: boolean };
  /** Name badge on a shirtTie outfit (e.g. «محمد — كابتن»). */
  badge?: string;
};

export const ME: Look = { skin: '#e9b993', skinShade: '#cf9772', hair: 'curly', hairColor: '#24150f', top: '#1d2226', topShade: '#13171a', inner: '#0c0d0f', zip: true, pin: true };
/** The owner as he looks now (photo of 16 Dec): curly top with short sides, hazel-brown eyes, faint moustache, printed white tee. */
export const ME2: Look = { skin: '#e6b28f', skinShade: '#c88f6b', hair: 'curly', hairColor: '#1d120d', top: '#efeeea', topShade: '#d3d1ca', inner: '#efeeea', pin: true, eyeColor: '#7a5030', stache: true, tee: { print: '#1f2b3a', print2: '#2f7fa8' } };
/** The host as a smart waiter: crisp white shirt, charcoal waistcoat, teal tie, IVRA name badge. */
export const ME_WAITER: Look = { skin: '#e6b28f', skinShade: '#c88f6b', hair: 'curly', hairColor: '#1d120d', top: '#fbfaf7', topShade: '#dcdad4', inner: '#fbfaf7', eyeColor: '#7a5030', stache: true, rich: true, uniform: { vest: '#23272d', vestShade: '#15181c', tie: '#00524F', badge: 'IVRA' } };
/** The host in his black suit and black shirt with a silver watch (photo of 16 Dec, restaurant). */
export const ME_SUIT: Look = { skin: '#e8b691', skinShade: '#c98f6a', hair: 'curly', hairColor: '#1a0f0b', top: '#2c3038', topShade: '#191b20', inner: '#0e0f12', eyeColor: '#6e4526', rich: true, sharp: true, suit: { shirt: '#101114', shirtShade: '#26282d', square: '#e9c27a', watch: true } };
/** The host in a crisp white shirt and tie (the "new look"). */
export const ME_TIE: Look = { skin: '#e8b691', skinShade: '#c98f6a', hair: 'curly', hairColor: '#1a0f0b', top: '#fbfbf9', topShade: '#dcdcd6', inner: '#fbfbf9', eyeColor: '#6e4526', rich: true, sharp: true, watch: true, shirtTie: { tie: '#0f3d5c', tieShade: '#0a2a40', vest: '#353b44', vestShade: '#22272e' } };
/** The general manager: navy three-button suit, white shirt, burgundy tie, slicked grey hair, moustache, glasses. */
export const GM: Look = { skin: '#d9a47d', skinShade: '#b9835d', hair: 'slick', hairColor: '#8f8b86', top: '#1f2a44', topShade: '#141c30', inner: '#ffffff', eyeColor: '#4a2e1c', rich: true, sharp: true, mustache: '#5d5853', glasses: true, browColor: '#4e4844', suit: { shirt: '#ffffff', shirtShade: '#d6d6d0', square: '#f2f2f2', watch: true, tie: '#7a1f2b', tieShade: '#55141d' } };
/* IVRA series cast (Sunday episodes): the same two people, drawn more mature. */
export const SERIES_GM: Look = { ...GM, mature: { age: true } };
export const SERIES_CAPTAIN: Look = { ...ME_TIE, mature: {}, badge: 'محمد — كابتن' };
export const ME2_HOODIE: Look = { ...ME, eyeColor: '#7a5030', stache: true, skin: '#e6b28f', skinShade: '#c88f6b' };
export const WAITER: Look = { skin: '#c98e66', skinShade: '#a8724f', hair: 'short', hairColor: '#1a1210', top: '#f2efe9', topShade: '#d6d0c6', inner: '#f2efe9', apron: '#0f3e3b', bow: '#14302e' };
export const MOM: Look = { skin: '#e2ad88', skinShade: '#c48b66', hair: 'hijab', hairColor: '#000', hijab: '#8a3f55', top: '#3f4f6e', topShade: '#2f3c56', inner: '#3f4f6e' };
export const KID: Look = { skin: '#eab995', skinShade: '#cf9874', hair: 'kid', hairColor: '#3a2416', top: '#f5a623', topShade: '#d48a12', inner: '#f5a623' };

export type Face = { mouth: number; blink: number; brow: 'neutral' | 'concern' | 'up' | 'angry'; lookX?: number; smile?: number; sweat?: number };

const OUT = '#120c0a';
const SW = 5;

const HandShape: React.FC<{ kind: Hand; skin: string; shade: string }> = ({ kind, skin, shade }) => {
  const st = { stroke: OUT, strokeWidth: SW, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  if (kind === 'open')
    return (
      <g>
        {[-15, -5, 5, 15].map((x, i) => (
          <rect key={i} x={x - 6} y={18} width={12} height={i === 0 || i === 3 ? 30 : 38} rx={6} fill={skin} {...st} />
        ))}
        <ellipse cx={-22} cy={20} rx={8} ry={16} transform="rotate(35 -22 20)" fill={skin} {...st} />
        <rect x={-24} y={-6} width={48} height={42} rx={16} fill={skin} {...st} />
        <path d="M-12,14 Q0,20 12,14" fill="none" stroke={shade} strokeWidth={3} />
      </g>
    );
  if (kind === 'point')
    return (
      <g>
        <rect x={-6} y={18} width={13} height={52} rx={6.5} fill={skin} {...st} />
        <rect x={-22} y={-4} width={44} height={40} rx={17} fill={skin} {...st} />
        <path d="M-14,20 Q-10,28 -4,22" fill="none" stroke={shade} strokeWidth={3} />
        <ellipse cx={-21} cy={14} rx={7} ry={12} transform="rotate(20 -21 14)" fill={skin} {...st} />
      </g>
    );
  if (kind === 'thumb')
    return (
      <g>
        <rect x={-22} y={-4} width={44} height={40} rx={17} fill={skin} {...st} />
        <rect x={-28} y={-30} width={13} height={34} rx={6.5} fill={skin} {...st} />
        <path d="M-14,10 H14 M-14,20 H14" stroke={shade} strokeWidth={3} />
      </g>
    );
  return (
    <g>
      <rect x={-22} y={-4} width={44} height={42} rx={18} fill={skin} {...st} />
      <path d="M-12,14 H12 M-12,24 H12" stroke={shade} strokeWidth={3} />
    </g>
  );
};

const ArmRig: React.FC<{ arm: Arm; look: Look; sx: number; sy: number; mirror?: boolean; prop?: React.ReactNode }> = ({ arm, look, sx, sy, mirror, prop }) => {
  const L1 = 140;
  const L2 = 128;
  const sleeve = look.top;
  const st = { stroke: OUT, strokeWidth: SW, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  return (
    <g transform={`translate(${sx} ${sy}) scale(${mirror ? -1 : 1} 1)`}>
      <circle r={34} fill={sleeve} {...st} />
      <g transform={`rotate(${arm.a1})`}>
        <path d={`M-32,-6 Q-34,${L1 / 2} -27,${L1 + 6} L27,${L1 + 6} Q34,${L1 / 2} 32,-6 Z`} fill={sleeve} {...st} />
        <path d={`M14,10 Q20,${L1 / 2} 16,${L1}`} fill="none" stroke={look.topShade} strokeWidth={8} opacity={0.8} />
        <g transform={`translate(0 ${L1}) rotate(${arm.a2})`}>
          <circle r={28} fill={sleeve} {...st} />
          <path d={`M-28,0 Q-30,${L2 / 2} -24,${L2 - 4} L24,${L2 - 4} Q30,${L2 / 2} 28,0 Z`} fill={sleeve} {...st} />
          <circle r={24} fill={sleeve} />
          <rect x={-27} y={L2 - 18} width={54} height={20} rx={8} fill={look.topShade} {...st} />
          {look.suit && <rect x={-25} y={L2 - 2} width={50} height={12} rx={5} fill={look.suit.shirt} {...st} />}
          {(look.suit?.watch || look.watch) && !mirror && (
            <g transform={`translate(0 ${L2 - 34})`}>
              <rect x={-26} y={-8} width={52} height={16} rx={5} fill="#c8ccd2" stroke={OUT} strokeWidth={3.5} />
              <path d="M-16,-8 V8 M-6,-8 V8 M6,-8 V8 M16,-8 V8" stroke="#8d939b" strokeWidth={2} />
              <circle cx={0} cy={0} r={15} fill="#16181c" stroke="#c8ccd2" strokeWidth={5} />
              <circle cx={0} cy={0} r={15} fill="none" stroke={OUT} strokeWidth={2} />
              <path d="M0,0 L0,-9 M0,0 L6,3" stroke="#e8eaee" strokeWidth={2.2} strokeLinecap="round" />
            </g>
          )}
          <g transform={`translate(0 ${L2}) rotate(${arm.a3})`}>
            <g transform="scale(1.35)"><HandShape kind={arm.hand} skin={look.skin} shade={look.skinShade} /></g>
            {prop}
          </g>
        </g>
      </g>
    </g>
  );
};

/* curly top: a deterministic cluster of curls */
const CURLS = (() => {
  const out: { x: number; y: number; r: number; a: number }[] = [];
  const R = (i: number) => { const x = Math.sin(i * 91.7 + 13.1) * 43758.5453; return x - Math.floor(x); };
  for (let i = 0; i < 70; i++) {
    const u = R(i) * 2 - 1; // -1..1 across the head
    const v = R(i + 200); // 0 top .. 1 bottom of the hair mass
    const x = 300 + u * 104 * (0.75 + 0.25 * v);
    const top = 104 + Math.abs(u) ** 2 * 60;
    const y = top + v * (196 - top) * (Math.abs(u) > 0.8 ? 1.25 : 1);
    out.push({ x, y, r: 13 + R(i + 400) * 8, a: R(i + 600) * 360 });
  }
  return out.sort((p, q) => p.y - q.y);
})();

export const Toon: React.FC<{
  look: Look;
  face: Face;
  L: Arm;
  R: Arm;
  tilt?: number;
  bob?: number;
  w?: number;
  propR?: React.ReactNode;
  propL?: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ look, face, L, R, tilt = 0, bob = 0, w = 600, propL, propR, style }) => {
  const st = { stroke: OUT, strokeWidth: SW, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  const m = Math.max(0, Math.min(1, face.mouth));
  const blink = Math.max(0.08, 1 - face.blink);
  const lx = face.lookX ?? 0;
  const smile = face.smile ?? 0;
  const browRot = face.brow === 'concern' ? 12 : face.brow === 'angry' ? -14 : 0;
  const browY = face.brow === 'up' ? -12 : face.brow === 'concern' ? -4 : 0;
  const kid = look.hair === 'kid';
  const hijab = look.hair === 'hijab';
  const mat = !!look.mature;
  const clip = React.useId().replace(/:/g, '');
  const FACE = kid ? 'M222,250 C222,160 378,160 378,250 C378,320 345,362 300,366 C255,362 222,320 222,250 Z'
    : mat ? 'M216,230 C214,136 386,136 384,230 C388,300 374,344 340,370 Q300,390 260,370 C226,344 212,300 216,230 Z'
    : look.sharp ? 'M214,232 C214,140 386,140 386,232 C388,292 370,330 336,354 Q300,374 264,354 C230,330 212,292 214,232 Z' : 'M214,232 C214,140 386,140 386,232 C388,304 352,356 300,364 C248,356 212,304 214,232 Z';
  return (
    <svg viewBox="0 0 600 800" width={w} height={(w * 800) / 600} style={{ overflow: 'visible', ...style }}>
      <g transform={`translate(0 ${bob})`}>
        {/* torso */}
        <g>
          {hijab && <path d="M175,470 C170,360 430,360 425,470 L445,560 L155,560 Z" fill={look.hijab} {...st} />}
          <path d="M120,820 C116,560 160,448 300,432 C440,448 484,560 480,820 Z" fill={look.top} {...st} />
          {look.zip && (
            <>
              <path d="M250,436 L262,820 L338,820 L350,436 Z" fill={look.inner} />
              <path d="M250,436 L262,820 M350,436 L338,820" stroke="#8d949a" strokeWidth={4} />
              <path d="M200,440 C215,395 385,395 400,440 C380,428 220,428 200,440 Z" fill={look.topShade} {...st} />
              <path d="M150,620 C170,560 190,520 214,500" fill="none" stroke={look.topShade} strokeWidth={10} opacity={0.7} />
              <path d="M450,620 C430,560 410,520 386,500" fill="none" stroke={look.topShade} strokeWidth={10} opacity={0.7} />
            </>
          )}
          {look.tee && (
            <g>
              {/* zig-zag print like the owner's shirt */}
              {[[150, 520], [200, 600], [380, 520], [330, 640], [170, 700], [400, 690], [270, 560]].map(([x, y], i) => (
                <path key={i} d={`M${x},${y} l18,-22 l10,26 l16,-24 l12,22 l16,-20`} fill="none" stroke={i % 3 === 1 ? look.tee!.print2 : look.tee!.print} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" opacity={0.9} />
              ))}
              <path d="M246,440 C262,470 338,470 354,440" fill="none" stroke={look.topShade} strokeWidth={12} strokeLinecap="round" />
              <path d="M246,440 C262,470 338,470 354,440" fill="none" stroke={OUT} strokeWidth={4} strokeLinecap="round" />
            </g>
          )}
          {look.shirtTie && (() => {
            const t = look.shirtTie!;
            return (
              <g>
                {/* shirt folds and placket */}
                <path d="M190,560 C205,640 200,720 206,820 M410,560 C395,640 400,720 394,820" fill="none" stroke={look.topShade} strokeWidth={7} opacity={0.7} />
                <path d="M300,470 L300,820" stroke={look.topShade} strokeWidth={4} />
                {[700, 750, 800].map((y) => <circle key={y} cx={300} cy={y} r={4.5} fill={look.topShade} />)}
                {/* chest pocket */}
                {!t.vest && <path d="M356,560 L414,560 L412,618 Q385,628 358,618 Z" fill={look.top} stroke={look.topShade} strokeWidth={4} strokeLinejoin="round" />}
                {/* collar */}
                <path d="M256,430 L300,474 L272,494 L240,446 Z M344,430 L300,474 L328,494 L360,446 Z" fill={look.top} {...st} />
                {/* tie: knot, blade, stripe, gold clip */}
                <path d="M286,466 L314,466 L308,492 L292,492 Z" fill={t.tie} {...st} />
                <path d="M292,492 L308,492 L324,664 L300,694 L276,664 Z" fill={t.tie} {...st} />
                <path d="M296,520 L318,560 M290,570 L320,620" stroke={t.tieShade} strokeWidth={6} opacity={0.8} />
                <rect x={266} y={596} width={68} height={9} rx={3} fill="#d9b25c" stroke={OUT} strokeWidth={2.5} />
                {t.vest && (
                  <g>
                    {/* fitted waistcoat over the shirt: two panels, gold buttons, welt pockets */}
                    <path d="M150,560 C150,500 190,462 240,454 L294,590 L294,820 L132,820 C130,700 140,620 150,560 Z" fill={t.vest} {...st} />
                    <path d="M450,560 C450,500 410,462 360,454 L306,590 L306,820 L468,820 C470,700 460,620 450,560 Z" fill={t.vest} {...st} />
                    <path d="M190,610 C200,670 200,745 196,820 M410,610 C400,670 400,745 404,820" fill="none" stroke={t.vestShade ?? t.vest} strokeWidth={10} opacity={0.8} />
                    <path d="M240,454 L294,590 M360,454 L306,590" stroke="rgba(255,255,255,.12)" strokeWidth={5} />
                    {[630, 680, 730, 780].map((y) => <circle key={y} cx={300} cy={y} r={7} fill="#c9a24a" stroke={OUT} strokeWidth={2.5} />)}
                    <path d="M188,700 L250,694 M350,694 L412,700" stroke={t.vestShade ?? t.vest} strokeWidth={6} strokeLinecap="round" />
                  </g>
                )}
                {look.badge && (() => {
                  const [nm, role] = look.badge!.split(' — ');
                  return (
                    <g transform="translate(354 640) rotate(-3)">
                      <rect x={-46} y={-24} width={92} height={48} rx={7} fill="#f4eee8" stroke={OUT} strokeWidth={3} />
                      <rect x={-46} y={-24} width={10} height={48} rx={3} fill="#00524F" />
                      <text x={6} y={-1} textAnchor="middle" fontFamily="Cairo, sans-serif" fontWeight={900} fontSize={20} fill="#14302e">{nm}</text>
                      {role && <text x={6} y={18} textAnchor="middle" fontFamily="Cairo, sans-serif" fontWeight={800} fontSize={14} fill="#00524F">{role}</text>}
                    </g>
                  );
                })()}
              </g>
            );
          })()}
          {look.suit && (() => {
            const u = look.suit!;
            return (
              <g>
                {/* shirt V and open collar */}
                <path d="M244,438 L300,612 L356,438 C340,430 260,430 244,438 Z" fill={u.shirt} {...st} />
                {[500, 548, 596].map((y) => <circle key={y} cx={300} cy={y} r={4.5} fill={u.shirtShade} />)}
                <path d="M300,470 L300,612" stroke={u.shirtShade} strokeWidth={3} />
                {u.tie ? (
                  <g>
                    <path d="M256,430 L300,474 L272,494 L240,446 Z M344,430 L300,474 L328,494 L360,446 Z" fill={u.shirt} {...st} />
                    <path d="M286,466 L314,466 L308,492 L292,492 Z" fill={u.tie} {...st} />
                    <path d="M292,492 L308,492 L322,612 L300,640 L278,612 Z" fill={u.tie} {...st} />
                    <path d="M296,520 L316,556 M290,566 L318,606" stroke={u.tieShade ?? u.tie} strokeWidth={6} opacity={0.8} />
                  </g>
                ) : (
                  <>
                    <path d="M254,432 L282,486 L298,452 L272,428 Z M346,432 L318,486 L302,452 L328,428 Z" fill={u.shirt} {...st} />
                    <path d="M282,486 L298,452 M318,486 L302,452" stroke={u.shirtShade} strokeWidth={3} />
                  </>
                )}
                {/* lapels */}
                <path d="M244,440 L300,616 L278,640 L214,520 L240,500 L206,474 C214,456 228,444 244,440 Z" fill={look.top} {...st} />
                <path d="M356,440 L300,616 L322,640 L386,520 L360,500 L394,474 C386,456 372,444 356,440 Z" fill={look.top} {...st} />
                <path d="M236,500 L282,612 M364,500 L318,612" stroke={look.topShade} strokeWidth={6} opacity={0.9} />
                <path d="M226,470 C232,486 240,500 250,510 M374,470 C368,486 360,500 350,510" stroke="rgba(255,255,255,.10)" strokeWidth={5} fill="none" strokeLinecap="round" />
                {/* jacket front, button, pockets */}
                <path d="M300,640 L300,820" stroke={OUT} strokeWidth={4} />
                <circle cx={300} cy={690} r={9} fill="#0c0d10" stroke={OUT} strokeWidth={3} />
                <path d="M372,566 L432,560" stroke={look.topShade} strokeWidth={7} strokeLinecap="round" />
                {u.square && <path d="M380,566 L388,548 L398,560 L408,546 L416,562 Z" fill={u.square} stroke={OUT} strokeWidth={3} strokeLinejoin="round" />}
                <path d="M176,740 L246,736 M354,736 L424,740" stroke={look.topShade} strokeWidth={7} strokeLinecap="round" />
                <path d="M160,600 C176,660 180,740 176,820 M440,600 C424,660 420,740 424,820" fill="none" stroke="rgba(255,255,255,.07)" strokeWidth={10} />
              </g>
            );
          })()}
          {look.uniform && (() => {
            const u = look.uniform!;
            return (
              <g>
                {/* shirt folds */}
                <path d="M200,560 C215,620 210,700 220,800 M400,560 C385,620 390,700 380,800" fill="none" stroke={look.topShade} strokeWidth={6} opacity={0.6} />
                {/* collar */}
                <path d="M258,430 L300,470 L276,486 L246,446 Z M342,430 L300,470 L324,486 L354,446 Z" fill={look.top} {...st} />
                {/* tie or bow */}
                {u.bow ? (
                  <g transform="translate(300 478)">
                    <path d="M0,0 L-30,-15 L-30,15 Z M0,0 L30,-15 L30,15 Z" fill={u.tie} {...st} />
                    <circle r={8} fill={u.tie} {...st} />
                  </g>
                ) : (
                  <g>
                    <path d="M288,470 L312,470 L306,488 L294,488 Z" fill={u.tie} {...st} />
                    <path d="M294,488 L306,488 L320,640 L300,668 L280,640 Z" fill={u.tie} {...st} />
                    <path d="M298,500 L300,650" stroke="#00342f" strokeWidth={3} opacity={0.6} />
                  </g>
                )}
                {/* waistcoat */}
                <path d="M150,560 C150,500 190,460 240,452 L292,560 L292,820 L132,820 C130,700 140,620 150,560 Z" fill={u.vest} {...st} />
                <path d="M450,560 C450,500 410,460 360,452 L308,560 L308,820 L468,820 C470,700 460,620 450,560 Z" fill={u.vest} {...st} />
                <path d="M190,600 C200,660 200,740 196,820 M410,600 C400,660 400,740 404,820" fill="none" stroke={u.vestShade} strokeWidth={10} opacity={0.8} />
                {[610, 660, 710, 760].map((y) => <circle key={y} cx={300} cy={y} r={7} fill="#c9a24a" stroke={OUT} strokeWidth={2.5} />)}
                {/* pocket welts */}
                <path d="M190,700 L250,694 M350,694 L410,700" stroke={u.vestShade} strokeWidth={6} strokeLinecap="round" />
                {/* name badge */}
                {u.badge && (
                  <g transform="translate(372 610) rotate(-4)">
                    <rect x={-44} y={-16} width={88} height={32} rx={6} fill="#f4eee8" stroke={OUT} strokeWidth={3} />
                    <circle cx={-28} cy={0} r={6} fill="#00524F" />
                    <circle cx={-28} cy={0} r={2.6} fill="#F5A623" />
                    <text x={6} y={8} textAnchor="middle" fontFamily="Montserrat, Cairo, sans-serif" fontWeight={800} fontSize={20} fill="#00524F">{u.badge}</text>
                  </g>
                )}
              </g>
            );
          })()}
          {look.apron && (
            <>
              <path d="M262,436 L300,520 L338,436" fill={look.inner} {...st} />
              <path d="M196,560 L404,560 L420,820 L180,820 Z" fill={look.apron} {...st} />
              <path d="M196,560 L230,470 M404,560 L370,470" stroke={look.apron} strokeWidth={14} />
            </>
          )}
          {look.bow && (
            <g transform="translate(300 446)">
              <path d="M0,0 L-26,-14 L-26,14 Z M0,0 L26,-14 L26,14 Z" fill={look.bow} {...st} />
              <circle r={7} fill={look.bow} {...st} />
            </g>
          )}
          {look.pin && (
            <g transform="translate(408 540)">
              <circle r={15} fill="#00524F" stroke={OUT} strokeWidth={3} />
              <circle r={8} fill="#F5A623" />
            </g>
          )}
        </g>
        {/* neck */}
        {!hijab && <path d="M262,350 L262,422 Q300,448 338,422 L338,350 Z" fill={look.skinShade} {...st} />}

        {/* head */}
        <g transform={`translate(300 ${mat ? 386 : 392}) scale(${mat ? 1.14 : 1.3}) translate(-300 -372) rotate(${tilt} 300 330)`}>
          {!hijab && (
            <>
              <ellipse cx={212} cy={268} rx={17} ry={28} fill={look.skin} {...st} />
              <ellipse cx={388} cy={268} rx={17} ry={28} fill={look.skin} {...st} />
            </>
          )}
          {hijab && <path d="M198,250 C190,120 410,120 402,250 C404,330 372,392 300,400 C228,392 196,330 198,250 Z" fill={look.hijab} {...st} />}
          <path d={FACE} fill={look.skin} {...st} />
          {mat && (
            <g>
              <defs><clipPath id={`f${clip}`}><path d={FACE} /></clipPath></defs>
              <g clipPath={`url(#f${clip})`}>
                {/* soft key light from the left: shadow side on the right */}
                <path d="M330,120 C380,180 404,260 380,330 C364,370 330,392 300,396 L420,396 L420,120 Z" fill={look.skinShade} opacity={0.42} />
                <path d="M238,300 C246,330 262,352 284,366" fill="none" stroke={look.skinShade} strokeWidth={6} opacity={0.45} strokeLinecap="round" />
                {/* cheekbone shade (soft, filled) */}
                <ellipse cx={356} cy={300} rx={26} ry={12} fill={look.skinShade} opacity={0.22} />
                {look.mature!.age && (
                  <g fill="none" stroke={look.skinShade} strokeLinecap="round" opacity={0.6}>
                    <path d="M256,196 Q300,188 344,196 M266,182 Q300,176 334,182" strokeWidth={3.5} />
                    <path d="M282,318 C272,330 268,344 272,356 M318,318 C328,330 332,344 328,356" strokeWidth={4} />
                    <path d="M232,262 l-10,-4 M232,270 l-10,4 M368,262 l10,-4 M368,270 l10,4" strokeWidth={3} />
                  </g>
                )}
              </g>
            </g>
          )}
          {mat ? null : look.sharp ? (
            <>
              <path d="M232,300 C244,330 258,344 276,356" fill="none" stroke={look.skinShade} strokeWidth={7} opacity={0.55} strokeLinecap="round" />
              <path d="M286,356 Q300,362 314,356" fill="none" stroke={look.skinShade} strokeWidth={5} opacity={0.5} strokeLinecap="round" />
            </>
          ) : (
            <path d="M226,300 C240,340 270,358 300,362" fill="none" stroke={look.skinShade} strokeWidth={8} opacity={0.6} />
          )}
          {look.rich && !mat && (
            <g>
              <ellipse cx={244} cy={300} rx={20} ry={11} fill="#e8897a" opacity={0.22} />
              <ellipse cx={356} cy={300} rx={20} ry={11} fill="#e8897a" opacity={0.22} />
              <path d="M262,198 C280,190 320,190 338,198" fill="none" stroke="#fff" strokeWidth={6} opacity={0.18} strokeLinecap="round" />
              <path d="M372,240 C378,270 372,300 360,322" fill="none" stroke={look.skinShade} strokeWidth={6} opacity={0.45} strokeLinecap="round" />
            </g>
          )}

          {/* hair */}
          {look.hair === 'curly' && (
            <g>
              <path d="M214,232 C210,196 218,176 230,166 L370,166 C384,176 392,198 386,232 C378,206 372,200 362,196 L240,196 C228,200 222,206 214,232 Z" fill="#6b4c3d" opacity={0.55} />
              <path d="M206,214 C196,120 404,120 394,214 C380,190 360,182 300,182 C240,182 220,190 206,214 Z" fill={look.hairColor} {...st} />
              <path d="M196,206 C186,96 414,96 404,206 C392,186 372,178 300,178 C228,178 208,186 196,206 Z" fill={look.hairColor} stroke={OUT} strokeWidth={9} strokeLinejoin="round" />
              {CURLS.map((c, i) => (
                <g key={i} transform={`rotate(${c.a} ${c.x} ${c.y})`}>
                  <circle cx={c.x} cy={c.y} r={c.r} fill={look.hairColor} />
                  <path d={`M${c.x - c.r * 0.55},${c.y} a${c.r * 0.55},${c.r * 0.55} 0 1 1 ${c.r * 0.7},${c.r * 0.45}`} fill="none" stroke="#56372a" strokeWidth={3.2} strokeLinecap="round" />
                </g>
              ))}
              {[226, 256, 288, 318, 348].map((x, i) => (
                <path key={i} d={`M${x},190 q8,${12 + (i % 2) * 6} 20,2`} fill={look.hairColor} stroke={look.hairColor} strokeWidth={6} strokeLinecap="round" />
              ))}
              <path d="M214,214 C214,240 216,250 218,262 M386,214 C386,240 384,250 382,262" stroke="#3a2a22" strokeWidth={10} opacity={0.35} strokeLinecap="round" />
            </g>
          )}
          {look.hair === 'slick' && (
            <g>
              <path d="M204,246 C184,96 416,96 396,246 C392,222 384,206 372,198 C340,186 300,196 262,192 C236,192 214,208 204,246 Z" fill={look.hairColor} {...st} />
              <path d="M262,192 C276,170 300,150 340,138" fill="none" stroke="#5f5b57" strokeWidth={5} strokeLinecap="round" />
              <path d="M286,170 C320,146 360,150 384,186 M240,180 C252,150 280,130 320,124" fill="none" stroke="#c9c5bf" strokeWidth={5} opacity={0.75} strokeLinecap="round" />
              <path d="M210,226 L212,264 M390,226 L388,264" stroke={look.hairColor} strokeWidth={12} strokeLinecap="round" />
            </g>
          )}
          {look.hair === 'short' && <path d="M210,236 C196,128 404,128 390,236 C380,196 360,178 300,180 C250,178 222,196 210,236 Z" fill={look.hairColor} {...st} />}
          {kid && (
            <path d="M218,236 C206,150 394,150 382,236 C370,206 350,196 330,200 L318,186 L304,202 L288,186 L276,202 C250,198 228,208 218,236 Z" fill={look.hairColor} {...st} />
          )}
          {hijab && <path d="M214,214 C228,150 372,150 386,214 C360,196 240,196 214,214 Z" fill={look.hijab} {...st} />}

          {/* brows */}
          <g transform={`translate(0 ${browY + (mat ? 6 : 0)})${mat ? ' translate(300 230) scale(0.92 0.8) translate(-300 -230)' : ''}`}>
            {look.sharp ? (
              <>
                <path d="M232,234 C246,218 270,214 294,222 L292,232 C272,228 252,230 236,240 Z" fill={look.browColor ?? '#160d09'} stroke={look.browColor ?? '#160d09'} strokeWidth={3} strokeLinejoin="round" transform={`rotate(${browRot} 294 230)`} />
                <path d="M368,234 C354,218 330,214 306,222 L308,232 C328,228 348,230 364,240 Z" fill={look.browColor ?? '#160d09'} stroke={look.browColor ?? '#160d09'} strokeWidth={3} strokeLinejoin="round" transform={`rotate(${-browRot} 306 230)`} />
              </>
            ) : (
              <>
                <rect x={232} y={222} width={62} height={hijab ? 9 : 15} rx={7} fill={look.hair === 'curly' ? '#1c110c' : '#24170f'} transform={`rotate(${browRot} 294 230)`} />
                <rect x={306} y={222} width={62} height={hijab ? 9 : 15} rx={7} fill={look.hair === 'curly' ? '#1c110c' : '#24170f'} transform={`rotate(${-browRot} 306 230)`} />
              </>
            )}
          </g>

          {/* eyes */}
          {mat ? [264, 336].map((cx, i) => (
            <g key={i} transform={`translate(${cx} 264) scale(1 ${blink}) translate(${-cx} -264)`}>
              <path d={`M${cx - 21},265 Q${cx - 2},249 ${cx + 21},263 Q${cx},277 ${cx - 21},265 Z`} fill="#f7f3ee" stroke={OUT} strokeWidth={3} />
              <circle cx={cx + lx * 6} cy={265} r={8.6} fill={look.eyeColor ?? '#3a2214'} />
              <circle cx={cx + lx * 6} cy={265} r={4.2} fill="#0b0605" />
              <circle cx={cx + lx * 6 + 3} cy={261.5} r={2.3} fill="#fff" />
              {/* heavy upper lid, crease, lower lid */}
              <path d={`M${cx - 23},264 Q${cx - 2},246 ${cx + 23},262`} fill="none" stroke={OUT} strokeWidth={5.5} strokeLinecap="round" />
              <path d={`M${cx - 18},252 Q${cx},243 ${cx + 19},251`} fill="none" stroke={look.skinShade} strokeWidth={3} strokeLinecap="round" />
              <path d={`M${cx - 15},274 Q${cx},279 ${cx + 15},272`} fill="none" stroke={look.skinShade} strokeWidth={2.5} strokeLinecap="round" opacity={0.8} />
            </g>
          )) : [262, 338].map((cx, i) => (
            <g key={i} transform={`translate(${cx} 262) scale(1 ${blink}) translate(${-cx} -262)`}>
              <path d={`M${cx - 26},262 Q${cx},238 ${cx + 26},262 Q${cx},280 ${cx - 26},262 Z`} fill="#fff" stroke={OUT} strokeWidth={4} />
              <circle cx={cx + lx * 8} cy={262} r={11.5} fill={look.eyeColor ?? '#3a2214'} />
              <circle cx={cx + lx * 8} cy={262} r={5.5} fill="#0b0605" />
              <circle cx={cx + lx * 8 + 4} cy={257} r={3.4} fill="#fff" />
              <path d={`M${cx - 28},261 Q${cx},234 ${cx + 28},261`} fill="none" stroke={OUT} strokeWidth={6} strokeLinecap="round" />
            </g>
          ))}

          {look.glasses && (
            <g fill="rgba(200,225,240,.12)" stroke="#2a2420" strokeWidth={5} strokeLinejoin="round">
              <rect x={226} y={240} width={70} height={46} rx={12} />
              <rect x={304} y={240} width={70} height={46} rx={12} />
              <path d="M296,256 Q300,250 304,256 M226,254 L212,250 M374,254 L388,250" fill="none" />
            </g>
          )}
          {/* nose */}
          <path d="M300,268 C296,290 286,302 294,308 C300,312 308,310 314,304" fill="none" stroke={look.skinShade} strokeWidth={6} strokeLinecap="round" />

          {look.stache && (
            <g opacity={0.32}>
              <path d="M276,318 Q300,310 324,318" fill="none" stroke={look.hairColor} strokeWidth={5} strokeLinecap="round" />
              {[-10, -3, 4, 11].map((x, i) => <circle key={i} cx={300 + x} cy={356 + (i % 2) * 3} r={2.4} fill={look.hairColor} />)}
            </g>
          )}
          {look.mustache && <path d="M262,322 C272,304 292,304 300,312 C308,304 328,304 338,322 C324,318 312,320 300,324 C288,320 276,318 262,322 Z" fill={look.mustache} stroke={OUT} strokeWidth={3} strokeLinejoin="round" />}
          {/* mouth */}
          <g transform={`translate(300 ${mat ? 336 : 330})${mat ? ' scale(0.86)' : ''}`}>
            {m < 0.08 ? (
              <>
                {look.sharp && <path d={`M-24,${-2 - smile * 4} Q-10,-10 0,-6 Q10,-10 24,${-2 - smile * 4} Q0,${16 + smile * 10} -24,${-2 - smile * 4} Z`} fill="#c97c74" opacity={0.75} />}
                <path d={`M-26,${-2 - smile * 4} Q0,${6 + smile * 14} 26,${-2 - smile * 4}`} fill="none" stroke="#7a3a36" strokeWidth={6} strokeLinecap="round" />
                <path d="M-16,8 Q0,14 16,8" fill="none" stroke="#c98078" strokeWidth={4} strokeLinecap="round" opacity={0.7} />
              </>
            ) : (
              <>
                <path d={`M${-22 - m * 6},-4 Q0,${-10 + smile * 6} ${22 + m * 6},-4 Q${16},${6 + m * 30} 0,${8 + m * 32} Q${-16},${6 + m * 30} ${-22 - m * 6},-4 Z`} fill="#4a1414" stroke={OUT} strokeWidth={4} strokeLinejoin="round" />
                <path d={`M${-16 - m * 3},-3 Q0,-7 ${16 + m * 3},-3 L${12 + m * 2},${2 + m * 5} Q0,${3 + m * 4} ${-12 - m * 2},${2 + m * 5} Z`} fill="#fff" />
                {m > 0.35 && <ellipse cx={0} cy={4 + m * 24} rx={12 + m * 4} ry={5 + m * 4} fill="#c8545a" />}
              </>
            )}
          </g>
          {face.sweat ? (
            <path d="M392,206 q-14,24 0,30 q14,-6 0,-30 Z" fill="#9fe3ff" stroke={OUT} strokeWidth={3} opacity={face.sweat} transform={`translate(0 ${face.sweat * 18})`} />
          ) : null}
        </g>

        {/* arms on top */}
        <ArmRig arm={L} look={look} sx={170} sy={486} prop={propL} />
        <ArmRig arm={R} look={look} sx={430} sy={486} mirror prop={propR} />
      </g>
    </svg>
  );
};

/* blend two arm poses */
export const mixArm = (a: Arm, b: Arm, k: number): Arm => ({
  a1: a.a1 + (b.a1 - a.a1) * k,
  a2: a.a2 + (b.a2 - a.a2) * k,
  a3: a.a3 + (b.a3 - a.a3) * k,
  hand: k < 0.5 ? a.hand : b.hand,
});

/** pose track: [{at, L, R}] → arms at time t, eased 0.32 s blends */
export const armsAt = (t: number, keys: { at: number; L: string; R: string }[]) => {
  let i = 0;
  while (i + 1 < keys.length && keys[i + 1].at <= t) i++;
  const cur = keys[i];
  const prev = keys[Math.max(0, i - 1)];
  const raw = Math.min(1, Math.max(0, (t - cur.at) / 0.32));
  const k = raw * raw * (3 - 2 * raw);
  return { L: mixArm(POSES[prev.L], POSES[cur.L], i === 0 ? 1 : k), R: mixArm(POSES[prev.R], POSES[cur.R], i === 0 ? 1 : k) };
};

/** natural blinking: short closes every ~3.4 s with jitter */
export const blinkAt = (t: number, seed = 0) => {
  const period = 3.4;
  const ph = (t + seed * 1.3) % period;
  const j = ((Math.sin(Math.floor((t + seed) / period) * 12.9898) * 43758.5) % 1 + 1) % 1;
  const at = 0.6 + j * 2.2;
  const d = Math.abs(ph - at);
  return d < 0.07 ? 1 - d / 0.07 : 0;
};
