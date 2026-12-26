import { Fri2, FRI2_DURATION } from './week/Fri2';
import { Fri3, FRI3_DURATION } from './week/Fri3';
import { Thu4, THU4_DURATION } from './week/Thu4';
import { Thu3, THU3_DURATION } from './week/Thu3';
import { Tue2, TUE2_DURATION } from './week/Tue2';
import { Bday, BDAY_DURATION } from './week/Bday';
import { Roster, ROSTER_DURATION } from './week/Roster';
import { Thief, THIEF_DURATION } from './week/Thief';
import { Leave, LEAVE_DURATION } from './week/Leave';
import { Guest, GUEST_DURATION } from './week/Guest';
import { Years, YEARS_DURATION } from './week/Years';
import { Cousin, COUSIN_DURATION } from './week/Cousin';
import { Freezer, FREEZER_DURATION } from './week/Freezer';
import { Tue3, TUE3_DURATION } from './week/Tue3';
import { Wed2, WED2_DURATION } from './week/Wed2';
import { Wed3, WED3_DURATION } from './week/Wed3';
import React from 'react';
import { JoinTutorial, JT_DURATION, JT_FPS } from './JoinTutorial';
import { JoinShort, JS_DURATION, JS_FPS } from './JoinShort';
import { BobineJoin, BJ_DURATION, BJ_FPS } from './BobineJoin';
import { IvraCommercial, IC_DURATION, IC_FPS } from './IvraCommercial';
import { Composition, continueRender, delayRender, staticFile } from 'remotion';
import { DURATION, FPS, Promo } from './Video';
import { STAFF_DURATION, STAFF_FPS, StaffFilm } from './Staff';
import { OWNER_DURATION, OWNER_FPS, OwnerFilm } from './Owner';
import { BZ_DURATION, BZ_FPS, BrigenzaAd } from './Brigenza';
import { BS_DURATION, BS_FPS, BrigenzaStory } from './BrigenzaStory';
import { NT_DURATION, NT_FPS, Night } from './Night';
import { PD_DURATION, PD_FPS, Payday } from './Payday';
import { FT_DURATION, FT_FPS, Features } from './Features';
import { EP_DURATION, EP_FPS, Ep1 } from './Ep1';
import { ToonTest } from './ToonTest';
import { EP2_DURATION, EP2_FPS, Ep2 } from './Ep2';
import { WI_FPS, WhatIfA, WhatIfQ, aDuration, qDuration } from './WhatIf';
import { WHATIF_1 } from './data/whatif1';
import { MS_FPS, Mistake, msDuration } from './Mistake';
import { PT_DURATION, PT_FPS, Painted } from './Painted';
import { SAT_DURATION, SAT_FPS, Sat1 } from './Sat';
import { THU_DURATION, THU_FPS, Thu1 } from './Thu';
import { FUN_DURATION, FUN_FPS, Fun1 } from './Fun';
import { FUN2_DURATION, FUN2_FPS, Fun2 } from './Fun2';
import { SheetCap, SheetGM } from './CharSheet';
import { IB_DURATION, IB_FPS, IvraBrandH, IvraDesk, BRAND_LEN } from './IvraBrand';
import { MISTAKE_1 } from './data/mistake1';
import { SUN1_DURATION, SUN1_FPS, Sun1 } from './Sun1';
import { MON1_DURATION, MON1_FPS, Mon1 } from './Mon1';
import { SAT2_DURATION, SAT2_FPS, Sat2 } from './week/Sat2';
import { TUE1_DURATION, TUE1_FPS, Tue1 } from './week/Tue1';
import { WED1_DURATION, WED1_FPS, Wed1 } from './week/Wed1';
import { THU2_DURATION, THU2_FPS, Thu2 } from './week/Thu2';
import { FRI1_DURATION, FRI1_FPS, Fri1 } from './week/Fri1';
import { ST2_DURATION, ST2_FPS, Story2 } from './week/Story2';

const MS1: React.FC = () => <Mistake d={MISTAKE_1} />;

const WI1Q: React.FC = () => <WhatIfQ d={WHATIF_1} />;
const WI1A: React.FC = () => <WhatIfA d={WHATIF_1} />;

const amiri: [string, number][] = [['amiri-arabic-400-normal', 400], ['amiri-arabic-700-normal', 700]];
const faces: [string, number][] = [
  ['cairo-arabic-700-normal', 700], ['cairo-arabic-800-normal', 800], ['cairo-arabic-900-normal', 900],
  ['cairo-latin-700-normal', 700], ['cairo-latin-900-normal', 900], ['cairo-arabic-400-normal', 400],
];
const handle = delayRender('fonts');
Promise.all(
  [...faces.map(([f, w]) => ['Cairo', f, w] as const), ...amiri.map(([f, w]) => ['Amiri', f, w] as const)].map(([fam, f, w]) => {
    const ff = new FontFace(fam, `url(${staticFile(`fonts/${f}.woff2`)}) format('woff2')`, { weight: String(w) });
    return ff.load().then((l) => (document.fonts as any).add(l));
  }),
).then(() => continueRender(handle));

export const Root: React.FC = () => (
  <>
    <Composition id="Promo" component={Promo} durationInFrames={DURATION} fps={FPS} width={1920} height={1080} />
    <Composition id="Staff" component={StaffFilm} durationInFrames={STAFF_DURATION} fps={STAFF_FPS} width={1920} height={1080} />
    <Composition id="JoinShortV" component={JoinShort} durationInFrames={JS_DURATION} fps={JS_FPS} width={1080} height={1920} />
    <Composition id="BobineJoinV" component={BobineJoin} durationInFrames={BJ_DURATION} fps={BJ_FPS} width={1080} height={1920} />
    <Composition id="JoinV" component={JoinTutorial} durationInFrames={JT_DURATION} fps={JT_FPS} width={1080} height={1920} />
      <Composition id="BrigenzaV" component={BrigenzaAd} durationInFrames={BZ_DURATION} fps={BZ_FPS} width={1080} height={1920} />
    <Composition id="BrigenzaH" component={BrigenzaAd} durationInFrames={BZ_DURATION} fps={BZ_FPS} width={1920} height={1080} />
    <Composition id="BrigenzaStoryV" component={BrigenzaStory} durationInFrames={BS_DURATION} fps={BS_FPS} width={1080} height={1920} />
    <Composition id="PaydayV" component={Payday} durationInFrames={PD_DURATION} fps={PD_FPS} width={1080} height={1920} />
    <Composition id="Painted1" component={Painted} durationInFrames={PT_DURATION} fps={PT_FPS} width={1080} height={1920} />
    <Composition id="Fun1" component={Fun1} durationInFrames={FUN_DURATION} fps={FUN_FPS} width={1080} height={1920} />
    <Composition id="SheetGM" component={SheetGM} durationInFrames={1} fps={30} width={1920} height={1080} />
    <Composition id="SheetCap" component={SheetCap} durationInFrames={1} fps={30} width={1920} height={1080} />
    <Composition id="IvraDesk" component={IvraDesk} durationInFrames={IB_DURATION} fps={IB_FPS} width={1080} height={1920} />
    <Composition id="Sun1" component={Sun1} durationInFrames={SUN1_DURATION} fps={SUN1_FPS} width={1080} height={1920} />
    <Composition id="Sat2" component={Sat2} durationInFrames={SAT2_DURATION} fps={SAT2_FPS} width={1080} height={1920} />
    <Composition id="Tue1" component={Tue1} durationInFrames={TUE1_DURATION} fps={TUE1_FPS} width={1080} height={1920} />
      <Composition id="Tue2" component={Tue2} durationInFrames={TUE2_DURATION} fps={30} width={1080} height={1920} />
      <Composition id="Bday" component={Bday} durationInFrames={BDAY_DURATION} fps={30} width={1080} height={1920} />
      <Composition id="Roster" component={Roster} durationInFrames={ROSTER_DURATION} fps={30} width={1080} height={1920} />
      <Composition id="Thief" component={Thief} durationInFrames={THIEF_DURATION} fps={30} width={1080} height={1920} />
      <Composition id="Leave" component={Leave} durationInFrames={LEAVE_DURATION} fps={30} width={1080} height={1920} />
      <Composition id="Guest" component={Guest} durationInFrames={GUEST_DURATION} fps={30} width={1080} height={1920} />
      <Composition id="Years" component={Years} durationInFrames={YEARS_DURATION} fps={30} width={1080} height={1920} />
      <Composition id="Cousin" component={Cousin} durationInFrames={COUSIN_DURATION} fps={30} width={1080} height={1920} />
      <Composition id="Freezer" component={Freezer} durationInFrames={FREEZER_DURATION} fps={30} width={1080} height={1920} />
      <Composition id="Thu4" component={Thu4} durationInFrames={THU4_DURATION} fps={30} width={1080} height={1920} />
      <Composition id="Fri2" component={Fri2} durationInFrames={FRI2_DURATION} fps={30} width={1080} height={1920} />
      <Composition id="Fri3" component={Fri3} durationInFrames={FRI3_DURATION} fps={30} width={1080} height={1920} />
      <Composition id="Thu3" component={Thu3} durationInFrames={THU3_DURATION} fps={30} width={1080} height={1920} />
      <Composition id="Tue3" component={Tue3} durationInFrames={TUE3_DURATION} fps={30} width={1080} height={1920} />
      <Composition id="Wed2" component={Wed2} durationInFrames={WED2_DURATION} fps={30} width={1080} height={1920} />
      <Composition id="Wed3" component={Wed3} durationInFrames={WED3_DURATION} fps={30} width={1080} height={1920} />
    <Composition id="Wed1" component={Wed1} durationInFrames={WED1_DURATION} fps={WED1_FPS} width={1080} height={1920} />
    <Composition id="Thu2" component={Thu2} durationInFrames={THU2_DURATION} fps={THU2_FPS} width={1080} height={1920} />
    <Composition id="Fri1" component={Fri1} durationInFrames={FRI1_DURATION} fps={FRI1_FPS} width={1080} height={1920} />
    <Composition id="Story2" component={Story2} durationInFrames={ST2_DURATION} fps={ST2_FPS} width={1080} height={1920} />
    <Composition id="Mon1" component={Mon1} durationInFrames={MON1_DURATION} fps={MON1_FPS} width={1080} height={1920} />
    <Composition id="IvraBrandH" component={IvraBrandH} durationInFrames={Math.round(BRAND_LEN * IB_FPS)} fps={IB_FPS} width={1440} height={1050} />
    <Composition id="Fun2" component={Fun2} durationInFrames={FUN2_DURATION} fps={FUN2_FPS} width={1080} height={1920} />
    <Composition id="Thu1" component={Thu1} durationInFrames={THU_DURATION} fps={THU_FPS} width={1080} height={1920} />
    <Composition id="Sat1" component={Sat1} durationInFrames={SAT_DURATION} fps={SAT_FPS} width={1080} height={1920} />
    <Composition id="Mistake1" component={MS1} durationInFrames={msDuration(MISTAKE_1)} fps={MS_FPS} width={1080} height={1920} />
    <Composition id="WhatIf1Q" component={WI1Q} durationInFrames={qDuration(WHATIF_1)} fps={WI_FPS} width={1080} height={1920} />
    <Composition id="WhatIf1A" component={WI1A} durationInFrames={aDuration(WHATIF_1)} fps={WI_FPS} width={1080} height={1920} />
    <Composition id="Ep2" component={Ep2} durationInFrames={EP2_DURATION} fps={EP2_FPS} width={1080} height={1920} />
    <Composition id="ToonTest" component={ToonTest} durationInFrames={30} fps={30} width={1080} height={1920} />
    <Composition id="Ep1" component={Ep1} durationInFrames={EP_DURATION} fps={EP_FPS} width={1080} height={1920} />
    <Composition id="IvraCommercial" component={IvraCommercial} durationInFrames={IC_DURATION} fps={IC_FPS} width={1080} height={1920} />
    <Composition id="FeaturesV" component={Features} durationInFrames={FT_DURATION} fps={FT_FPS} width={1080} height={1920} />
    <Composition id="NightV" component={Night} durationInFrames={NT_DURATION} fps={NT_FPS} width={1080} height={1920} />
    <Composition id="Owner" component={OwnerFilm} durationInFrames={OWNER_DURATION} fps={OWNER_FPS} width={1920} height={1080} />
  </>
);
