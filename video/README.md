# فيديو شرح الموقع — المصادر

- `source/script.json`: نص الفيديو (مشهد مشهد).
- `source/audio/`: صوت كل مشهد من ElevenLabs (صوت Sattar).
- `source/stage/index.html`: الشرايح وإطارات الموبايل والكمبيوتر.
- `source/record.cjs`: بيسجّل كل مشهد من النسخة التجريبية للموقع ويركّب عليه الصوت.

التشغيل: ابني النسخة التجريبية (`npx vite build --mode demo --outDir <dir>`) وشغّلها على المنفذ 4173،
وشغّل `python3 -m http.server 4180` جوه `source/stage`، وبعدين `node source/record.cjs <مجلد العمل>`.
كل المشاهد (17) ليها صوت. ترتيب الفيديو: s01–s15 ثم s17 ثم s16.

## النسخة المختصرة (حوالي 2:47)
`CLIPDIR=<dir>/clips_fx NOFADE=1 node source/record.cjs <dir> s01,s02,s04,s05,s08,s10,s16,s17`
وبعدين `python3 source/assemble_short.py <dir> out.mp4` (انتقالات + موسيقى خلفية `audio/music.mp3` بتوطى تحت الصوت).
