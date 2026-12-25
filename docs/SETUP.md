# الإعداد والنشر

## 1) إنشاء مشروع Firebase
1. من [Firebase Console](https://console.firebase.google.com) أنشئ مشروعًا جديدًا.
2. **الخطة:** Cloud Functions والمهام المجدولة تتطلب خطة **Blaze** (الدفع حسب الاستخدام).
3. **Authentication → Sign-in method:** فعّل **Google** فقط. أضف نطاق الاستضافة إلى Authorized domains.
4. **Firestore Database:** أنشئها في وضع Production. اختر موقعًا قريبًا (مثل `eur3` أو `europe-west1`). الموقع لا يتغير بعد الإنشاء.
5. **Storage:** فعّله (لصور الملفات الشخصية).
6. **Project settings → Your apps → Web app:** انسخ قيم الإعداد.

## 2) إعداد الواجهة
```bash
cp .env.example .env.local
```
املأ قيم `VITE_FIREBASE_*`. المنطقة الافتراضية للدوال `europe-west1` (غيّرها في `functions/src/common.ts` و `VITE_FUNCTIONS_REGION` و `firebase.json` معًا إذا لزم).

## 3) إعداد الخادم
```bash
cp functions/.env.example functions/.env
```
مفتاح المساعد (Claude) يُخزَّن كسر وليس في الملفات:
```bash
firebase functions:secrets:set ANTHROPIC_API_KEY
```

## 4) ربط المشروع والنشر
```bash
firebase login
```
```bash
firebase use --add
```
```bash
npm run build
```
```bash
firebase deploy --only firestore:rules,firestore:indexes,storage,functions,hosting
```
يتم تجميع الدوال تلقائيًا قبل النشر (`functions/build.mjs`).

الدوال كتير، ونشرها كلها مرة واحدة بيقف عند الحد المسموح. السكريبت ده بينشرها على دفعات وبيتأكد في الآخر إن كل دالة شغالة على النسخة الجديدة:
```bash
node scripts/deploy-functions.mjs
```
للتأكد بس من غير نشر:
```bash
node scripts/deploy-functions.mjs --check
```

## 5) أول دخول
1. افتح الموقع وسجّل الدخول بـ Google بالبريد **tarven1900@gmail.com**.
2. دالة `syncAccount` تتحقق على الخادم من أن البريد موثّق ومسجّل عبر Google، فتنشئ سجل المدير العام وتمنحه صلاحية `gm` عبر Custom Claims، وتنشئ الفرع الافتراضي بكود **SAADA2026**.
3. لا يمكن لأي مستخدم آخر الحصول على صلاحية إلا بدعوة أو بموافقة مدير.

## 6) قائمة الإعداد الأولي (بالترتيب)
1. **الإعدادات → الفوترة:** أكّد ترتيب حساب الخدمة/الضريبة وقيمة رسوم الحفلة ثم فعّل "معتمدة".
2. **الإعدادات → اعتماد الأكاديمية:** راجع محتوى المسارات الأربعة واعتمده.
3. **بنك الأسئلة:** "توليد مسودات من المنيو" و "مسودات الأكاديمية" ← راجع واعتمد.
4. **إدارة الاختبارات:** أنشئ الاختبار الشهري، تحدي الذروة الرسمي، والاختبار النهائي (يوجد قوالب جاهزة).
5. **الحضور → الورديات:** أضف الورديات الفعلية.
6. **الموظفون:** أضف الموظفين ودعوتهم (يدخل كل موظف بنفس بريد Google في الدعوة)، وحدد المشرف ورقم البصمة.
7. **الحضور:** استورد الموظفين من Excel (الموظفين ← استيراد من Excel)، وبعدين المشرف يرفع ملف الحضور كل يوم (راجع ATTENDANCE.md).
8. **App Check (موصى به):** أنشئ مفتاح reCAPTCHA Enterprise، ضعه في `VITE_APPCHECK_SITE_KEY`، فعّل App Check في الكونسول، ثم `ENFORCE_APP_CHECK=true` في `functions/.env` وأعد النشر.

## 7) المهام المجدولة (Cloud Scheduler)
| الدالة | التوقيت (القاهرة) | الوظيفة |
|---|---|---|
| `expireExamSessions` | كل 5 دقائق | تسليم تلقائي للجلسات المنتهية بإجاباتها المحفوظة |
| `dailyAttendanceClose` | 06:30 يوميًا | حساب يوم أمس لكل الموظفين (تسجيل الغياب) |
| `weeklyMicroTraining` | السبت 07:00 | توليد أنشطة التدريب الأسبوعية |

## 8) النسخ الاحتياطي
- فعّل **Point-in-time recovery** و **Scheduled backups** لـ Firestore من الكونسول، أو:
```bash
gcloud firestore backups schedules create --database='(default)' --recurrence=daily --retention=14w
```
- قبل أي ترحيل بيانات: `gcloud firestore export gs://<bucket>/backups/<date>`.

## 9) التطوير المحلي
انظر قسم "التشغيل السريع" في README. المحاكيات: Auth 9099، Firestore 8080، Functions 5001، Storage 9199، الواجهة 4000.
