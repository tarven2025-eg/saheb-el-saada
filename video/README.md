# فيديو شرح الموقع — المصادر

- `source/script.json`: نص الفيديو (مشهد مشهد).
- `source/audio/`: صوت كل مشهد من ElevenLabs (صوت Sattar).
- `source/stage/index.html`: الشرايح وإطارات الموبايل والكمبيوتر.
- `source/record.cjs`: بيسجّل كل مشهد من النسخة التجريبية للموقع ويركّب عليه الصوت.

التشغيل: ابني النسخة التجريبية (`npx vite build --mode demo --outDir <dir>`) وشغّلها على المنفذ 4173،
وشغّل `python3 -m http.server 4180` جوه `source/stage`، وبعدين `node source/record.cjs <مجلد العمل>`.
الناقص: صوت مشاهد s06 (المنيو والأكاديمية) و s11 (التقارير والمساعد الذكي)، والنص الكامل لـ s05 و s17.
