/**
 * Weekly mission ("مهمة الأسبوع"): study a topic, then a short timed quiz (best of 2 attempts counts in the KPI).
 * Like the daily drill, the server serves one question at a time and keeps the answer key.
 */
import { randomInt } from 'node:crypto';
import { callable, callerOf, db, FieldValue, HttpsError, getEmployee, today } from './common';
import { gradeOne, mulberry32, shuffle, type Answer, type SessionKeyEntry, type SessionQuestion } from '../../shared/exam';
import { knowledgeQuestions } from '../../shared/questionFactory';
import { correctText } from '../../shared/daily';
import { monthKey } from '../../shared/dates';
import { themeOf, withChallengeDefaults } from '../../shared/challenge';
import { topicById } from '../../shared/data/knowledgeBank';
import { posKey } from '../../shared/roles';
import { MISSION_ATTEMPTS, MISSION_QUESTIONS, MISSION_SECONDS, missionMonth, missionTopic, missionWeek, weekEnd } from '../../shared/mission';

const GRACE_MS = 4000;
interface Result { qid: string; correct: boolean; timedOut: boolean }

async function topicFor(week: string, positionId?: string | null) {
  const challenge = withChallengeDefaults((await db.collection('systemSettings').doc('challenge').get()).data());
  return missionTopic(week, themeOf(monthKey(week), challenge).id, positionId);
}

function view(d: FirebaseFirestore.DocumentData | undefined) {
  if (!d) return null;
  const served = (d.served ?? []) as SessionQuestion[];
  const results = (d.results ?? []) as Result[];
  const waiting = d.status === 'in_progress' && served.length > results.length;
  return {
    status: d.status as 'in_progress' | 'done', attempt: d.attempt as number, best: (d.best ?? null) as number | null,
    attempts: (d.attemptsUsed ?? 0) as number, index: results.length, total: (d.total ?? MISSION_QUESTIONS) as number,
    question: waiting ? served[served.length - 1] : null,
    deadlineMs: waiting ? (d.servedAtMs as number) + MISSION_SECONDS * 1000 : null, serverNowMs: Date.now(), seconds: MISSION_SECONDS,
    correct: results.filter((r) => r.correct).length, lastPercent: (d.lastPercent ?? null) as number | null,
  };
}

/** The mission of this week (topic + my status). `start` begins an attempt; otherwise it serves the next question of the open attempt. */
export const getMission = callable<{ start?: boolean; next?: boolean }, unknown>(async (r) => {
  const c = callerOf(r, 'staff');
  const date = today();
  const week = missionWeek(date);
  const id = `${c.eid}_${week}`;
  const ref = db.collection('missions').doc(id);
  const keyRef = db.collection('missionKeys').doc(id);
  // A mission already started this week keeps its topic.
  const [me, existing] = await Promise.all([getEmployee(c.eid), ref.get()]);
  const topic = topicById(existing.get('topic')) ?? await topicFor(week, posKey(me.positionId, (me as { stewardArea?: string }).stewardArea));

  if (r.data?.start) {
    const emp = await getEmployee(c.eid);
    const rand = mulberry32(randomInt(2 ** 31));
    const pool = shuffle(knowledgeQuestions().filter((q) => (q as { topic?: string }).topic === topic.id), rand).slice(0, MISSION_QUESTIONS);
    if (pool.length < 4) throw new HttpsError('failed-precondition', 'مفيش أسئلة كفاية للمهمة دي.');
    const questions: SessionQuestion[] = [];
    const key: SessionKeyEntry[] = [];
    for (const q of pool) {
      const order = shuffle(q.choices!.map((_, i) => i), rand);
      questions.push({ qid: q.id, type: q.type, prompt: q.prompt, imageUrl: null, choices: order.map((i) => q.choices![i]), competency: q.competency, difficulty: q.difficulty });
      key.push({ qid: q.id, correct: q.correct, choiceOrder: order, type: q.type, explanation: q.explanation, say: q.say ?? null, reference: q.reference });
    }
    await db.runTransaction(async (tx) => {
      const d = await tx.get(ref);
      const used = (d.get('attemptsUsed') as number) ?? 0;
      if (d.get('status') === 'in_progress') return; // resume the open attempt
      if (used >= MISSION_ATTEMPTS) throw new HttpsError('failed-precondition', 'خلّصت محاولاتك للأسبوع ده. استنى مهمة الأسبوع الجاي.');
      tx.set(keyRef, { employeeId: c.eid, week, questions, key });
      tx.set(ref, {
        employeeId: c.eid, employeeName: emp.fullName, supervisorId: emp.supervisorId ?? null, uid: c.uid,
        week, month: missionMonth(week), topic: topic.id, status: 'in_progress', attempt: used + 1, attemptsUsed: used + 1,
        total: questions.length, served: [], results: [], servedAtMs: null, best: d.get('best') ?? null, updatedAt: FieldValue.serverTimestamp(),
      }, { merge: true });
    });
  }

  if (r.data?.start || r.data?.next) {
    await db.runTransaction(async (tx) => {
      const [d, k] = await Promise.all([tx.get(ref), tx.get(keyRef)]);
      if (d.get('status') !== 'in_progress') return;
      const served = (d.get('served') ?? []) as SessionQuestion[];
      const results = (d.get('results') ?? []) as Result[];
      if (served.length > results.length) {
        if (Date.now() <= (d.get('servedAtMs') as number) + MISSION_SECONDS * 1000 + GRACE_MS) return;
        results.push({ qid: served[served.length - 1].qid, correct: false, timedOut: true });
        tx.update(ref, { results });
        return;
      }
      if (results.length >= (d.get('total') as number)) return;
      tx.update(ref, { served: [...served, (k.get('questions') as SessionQuestion[])[served.length]], servedAtMs: Date.now() });
    });
    await closeIfDone(ref);
  }
  const snap = await ref.get();
  return { week, weekEnd: weekEnd(week), topic: { id: topic.id, nameAr: topic.nameAr, icon: topic.icon }, maxAttempts: MISSION_ATTEMPTS, questions: MISSION_QUESTIONS, seconds: MISSION_SECONDS, mine: view(snap.data()) };
});

async function closeIfDone(ref: FirebaseFirestore.DocumentReference) {
  await db.runTransaction(async (tx) => {
    const d = await tx.get(ref);
    if (d.get('status') !== 'in_progress') return;
    const results = (d.get('results') ?? []) as Result[];
    const total = d.get('total') as number;
    if (results.length < total) return;
    const pct = Math.round((results.filter((x) => x.correct).length / total) * 1000) / 10;
    const best = Math.max(pct, (d.get('best') as number | null) ?? 0);
    tx.update(ref, { status: 'done', lastPercent: pct, best, finishedAt: FieldValue.serverTimestamp() });
  });
}

/** Grades the open question. Late answers count as wrong. */
export const answerMissionQuestion = callable<{ index: number; answer: Answer }, unknown>(async (r) => {
  const c = callerOf(r, 'staff');
  const week = missionWeek(today());
  const id = `${c.eid}_${week}`;
  const ref = db.collection('missions').doc(id);
  const keyRef = db.collection('missionKeys').doc(id);
  const out = await db.runTransaction(async (tx) => {
    const [d, k] = await Promise.all([tx.get(ref), tx.get(keyRef)]);
    if (!d.exists || d.get('status') !== 'in_progress') throw new HttpsError('failed-precondition', 'مفيش مهمة مفتوحة.');
    const served = d.get('served') as SessionQuestion[];
    const results = (d.get('results') ?? []) as Result[];
    if (served.length <= results.length || r.data?.index !== results.length) throw new HttpsError('failed-precondition', 'السؤال ده اتجاوب عليه.');
    const q = served[served.length - 1];
    const kk = (k.get('key') as SessionKeyEntry[]).find((x) => x.qid === q.qid)!;
    const timedOut = Date.now() > (d.get('servedAtMs') as number) + MISSION_SECONDS * 1000 + GRACE_MS;
    const raw = r.data.answer;
    const answer: Answer = timedOut ? null : (typeof raw === 'number' && Number.isInteger(raw) && raw >= 0 && raw < (q.choices?.length ?? 0) ? raw : null);
    const g = gradeOne(q, kk, answer);
    results.push({ qid: q.qid, correct: g.correct === true, timedOut });
    tx.update(ref, { results });
    return { correct: g.correct === true, timedOut, correctText: correctText(q, kk), explanation: kk.explanation ?? '', say: kk.say ?? null, done: results.length >= (d.get('total') as number) };
  });
  if (out.done) await closeIfDone(ref);
  return out;
});
