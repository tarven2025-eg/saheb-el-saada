/**
 * Hiring: candidates (not employees yet) take a timed job test from a private link (no account needed),
 * and HR records a structured interview. Grading and the timer are enforced here, never in the browser.
 */
import { randomBytes, randomInt } from 'node:crypto';
import { callable, callerOf, callerBranch, contentBranch, db, gdb, withTenant, tenantRoot, FieldValue, HttpsError, assertRecordInBranch, audit, branchOfData, notifyRole, str, req, assertRate } from './common';
import { brandFor } from './brand';
import { positionById } from '../../shared/roles';
import { gradeOne, mulberry32, type Answer, type SessionKeyEntry, type SessionQuestion } from '../../shared/exam';
import { knowledgeQuestions } from '../../shared/questionFactory';
import { proQuestions } from '../../shared/proKnowledge';
import { scenarioQuestions } from '../../shared/scenarios';
import { normPhone } from '../../shared/phone';
import { COMPETENCIES } from '../../shared/exam';
import {
  pickCandidateTest, interviewFor, interviewPercent, overallPercent, DECISIONS, CANDIDATE_SECONDS, CANDIDATE_GRACE_SECONDS, CANDIDATE_LINK_DAYS,
  type CandidateStatus, type Decision,
} from '../../shared/hiring';

const cands = () => db.collection('candidates');
const keys = () => db.collection('candidateKeys');
const tokens = () => gdb.collection('candidateTokens');
const newToken = () => randomBytes(18).toString('base64url');

interface TestResult { qid: string; correct: boolean; late: boolean; answer: Answer; competency: string }

let pool: ReturnType<typeof knowledgeQuestions> | null = null;
const bank = () => (pool ??= [...knowledgeQuestions(), ...proQuestions(), ...scenarioQuestions()]);

async function issueToken(cid: string): Promise<string> {
  const token = newToken();
  const rid = tenantRoot().id;
  await tokens().doc(token).set({ rid, cid, expiresAtMs: Date.now() + CANDIDATE_LINK_DAYS * 86400000, createdAt: FieldValue.serverTimestamp() });
  return token;
}

export const createCandidate = callable<{ fullName: string; phone?: string; positionId: string; note?: string }, { id: string; token: string }>(async (r) => {
  const c = callerOf(r, 'manager');
  const fullName = str(r.data.fullName, 80);
  if (fullName.length < 3) throw new HttpsError('invalid-argument', 'اكتب اسم المتقدم.');
  const pos = positionById(r.data.positionId);
  if (!pos) throw new HttpsError('invalid-argument', 'اختار الوظيفة.');
  const phone = r.data.phone ? normPhone(r.data.phone) : null;
  const ref = cands().doc();
  await ref.set({
    fullName, phone: phone || null, positionId: pos.id, branchId: callerBranch() ?? contentBranch(), note: str(r.data.note, 300) || null, status: 'new' as CandidateStatus,
    test: null, interview: null, decision: null, createdBy: c.uid, createdByName: c.name, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(),
  });
  const token = await issueToken(ref.id);
  await ref.update({ token });
  await audit(c, 'candidate.create', 'candidate', ref.id, { fullName, positionId: pos.id });
  return { id: ref.id, token };
});

export const renewCandidateLink = callable<{ id: string }, { token: string }>(async (r) => {
  const c = callerOf(r, 'manager');
  const ref = cands().doc(req(r.data.id, 'المتقدم مطلوب'));
  const s = await ref.get();
  if (!s.exists) throw new HttpsError('not-found', 'المتقدم غير موجود.');
  assertRecordInBranch(s.data());
  if (s.get('token')) await tokens().doc(s.get('token')).delete().catch(() => undefined);
  const token = await issueToken(ref.id);
  await ref.update({ token, updatedAt: FieldValue.serverTimestamp() });
  await audit(c, 'candidate.link', 'candidate', ref.id, { branchId: branchOfData(s.data()) });
  return { token };
});

const ts = (v: unknown) => (v && typeof (v as { toMillis?: () => number }).toMillis === 'function' ? (v as { toMillis: () => number }).toMillis() : null);

export const listCandidates = callable<Record<string, never>, { rows: unknown[] }>(async (r) => {
  callerOf(r, 'manager');
  const s = await cands().orderBy('createdAt', 'desc').limit(callerBranch() ? 1000 : 200).get(); // the branch is picked after reading
  return {
    rows: s.docs.slice(0, 200).map((d) => {
      const t = d.get('test'); const iv = d.get('interview');
      return {
        id: d.id, fullName: d.get('fullName'), phone: d.get('phone'), positionId: d.get('positionId'), status: d.get('status'), decision: d.get('decision'), branchId: branchOfData(d.data()),
        testPercent: t?.percent ?? null, interviewPercent: iv?.percent ?? null, overall: overallPercent(t?.percent ?? null, iv?.percent ?? null), createdAtMs: ts(d.get('createdAt')),
      };
    }),
  };
});

export const getCandidate = callable<{ id: string }, unknown>(async (r) => {
  callerOf(r, 'manager');
  const s = await cands().doc(req(r.data.id, 'المتقدم مطلوب')).get();
  if (!s.exists) throw new HttpsError('not-found', 'المتقدم غير موجود.');
  assertRecordInBranch(s.data());
  const t = s.get('test') as { questions?: SessionQuestion[]; results?: TestResult[]; percent?: number; finishedAtMs?: number; byCompetency?: Record<string, { n: number; correct: number }> } | null;
  // Review: each question with his answer and the right one
  let review: { prompt: string; chosen: string | null; right: string; correct: boolean; late: boolean }[] = [];
  if (t?.results?.length) {
    const k = await keys().doc(s.id).get();
    const key = (k.get('key') ?? []) as SessionKeyEntry[];
    review = t.results.map((res, i) => {
      const q = t.questions![i]; const kk = key[i];
      const pos = typeof kk?.correct === 'number' && kk.choiceOrder ? kk.choiceOrder.indexOf(kk.correct) : -1;
      return { prompt: q.prompt, chosen: typeof res.answer === 'number' ? q.choices?.[res.answer] ?? null : null, right: q.choices?.[pos] ?? '', correct: res.correct, late: res.late };
    });
  }
  return {
    id: s.id, fullName: s.get('fullName'), phone: s.get('phone'), positionId: s.get('positionId'), note: s.get('note'), status: s.get('status'), token: s.get('token'),
    decision: s.get('decision'), decisionNote: s.get('decisionNote') ?? null, restaurantName: (await brandFor(s.get('branchId'))).name,
    test: t ? { percent: t.percent ?? null, total: t.questions?.length ?? 0, answered: t.results?.length ?? 0, finishedAtMs: t.finishedAtMs ?? null,
      byCompetency: Object.entries(t.byCompetency ?? {}).map(([k, v]) => ({ competency: k, labelAr: COMPETENCIES[k] ?? k, ...v })), review } : null,
    interview: s.get('interview') ?? null,
  };
});

export const saveInterview = callable<{ id: string; scores: Record<string, number>; notes?: string }, { percent: number | null }>(async (r) => {
  const c = callerOf(r, 'manager');
  const ref = cands().doc(req(r.data.id, 'المتقدم مطلوب'));
  const s = await ref.get();
  if (!s.exists) throw new HttpsError('not-found', 'المتقدم غير موجود.');
  assertRecordInBranch(s.data());
  const allowed = new Set(interviewFor(s.get('positionId')).map((q) => q.id));
  const scores: Record<string, number> = {};
  for (const [k, v] of Object.entries(r.data.scores ?? {})) { const n = Math.round(Number(v)); if (allowed.has(k) && n >= 1 && n <= 5) scores[k] = n; }
  const notes: Record<string, string> = {};
  const percent = interviewPercent(scores);
  const status: CandidateStatus = s.get('decision') ? s.get('status') : 'interviewed';
  await ref.update({ interview: { scores, notes: str(r.data.notes, 2000) || null, percent, byName: c.name, byUid: c.uid, atMs: Date.now(), ...notes }, status, updatedAt: FieldValue.serverTimestamp() });
  await audit(c, 'candidate.interview', 'candidate', ref.id, { branchId: branchOfData(s.data()), percent });
  return { percent };
});

export const decideCandidate = callable<{ id: string; decision: Decision; note?: string }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'manager');
  if (!DECISIONS.includes(r.data.decision)) throw new HttpsError('invalid-argument', 'القرار غير صحيح.');
  const ref = cands().doc(req(r.data.id, 'المتقدم مطلوب'));
  const s = await ref.get();
  if (!s.exists) throw new HttpsError('not-found', 'المتقدم غير موجود.');
  assertRecordInBranch(s.data());
  await ref.update({ decision: r.data.decision, status: r.data.decision, decisionNote: str(r.data.note, 300) || null, decidedBy: c.name, decidedAtMs: Date.now(), updatedAt: FieldValue.serverTimestamp() });
  await audit(c, 'candidate.decision', 'candidate', ref.id, { branchId: branchOfData(s.data()), decision: r.data.decision });
  return { ok: true };
});

/* ───────────── The candidate's own test (public link, no account) ───────────── */

type View =
  | { state: 'intro'; restaurantName: string; candidateName: string; positionAr: string; total: number; seconds: number }
  | { state: 'question'; restaurantName: string; index: number; total: number; question: SessionQuestion; deadlineMs: number; serverNowMs: number; seconds: number }
  | { state: 'done'; restaurantName: string; candidateName: string };

export const candidateTest = callable<{ token: string; action: 'state' | 'start' | 'answer'; index?: number; answer?: Answer }, View>(async (r) => {
  assertRate(r, 'candidateTest', 60, 60_000);
  const token = str(r.data.token, 80);
  const t = token.length >= 16 ? await tokens().doc(token).get() : null;
  if (!t?.exists) throw new HttpsError('not-found', 'اللينك ده مش صحيح. اطلب لينك جديد من المطعم.');
  if ((t.get('expiresAtMs') as number) < Date.now()) throw new HttpsError('failed-precondition', 'اللينك ده انتهى. اطلب لينك جديد من المطعم.');
  return withTenant(t.get('rid') as string, async () => {
    const cid = t.get('cid') as string;
    const ref = cands().doc(cid);
    const kref = keys().doc(cid);
    const branchId = branchOfData((await ref.get()).data()); // the branch he is applying to
    const restaurantName = (await brandFor(branchId)).name;
    const now = () => Date.now();
    let finished: { name: string; pos: string; percent: number } | null = null;
    const view = await db.runTransaction(async (tx) => {
      finished = null;
      const s = await tx.get(ref);
      if (!s.exists) throw new HttpsError('not-found', 'الطلب ده اتلغى.');
      const name = s.get('fullName') as string;
      const pos = positionById(s.get('positionId'))?.titleAr ?? '';
      let test = s.get('test') as { questions: SessionQuestion[]; results: TestResult[]; index: number; deadlineMs: number; percent?: number; finishedAtMs?: number } | null;
      if (test?.finishedAtMs) return { state: 'done', restaurantName, candidateName: name } as View;
      if (!test) {
        if (r.data.action !== 'start') return { state: 'intro', restaurantName, candidateName: name, positionAr: pos, total: 15, seconds: CANDIDATE_SECONDS } as View;
        const { questions, key } = pickCandidateTest(bank(), s.get('positionId'), mulberry32(randomInt(2 ** 31)));
        if (questions.length < 5) throw new HttpsError('failed-precondition', 'الامتحان لسه مش جاهز للوظيفة دي. كلّم المطعم.');
        test = { questions, results: [], index: 0, deadlineMs: now() + CANDIDATE_SECONDS * 1000 };
        tx.set(kref, { key });
        tx.update(ref, { test, status: 'testing', updatedAt: FieldValue.serverTimestamp() });
        return { state: 'question', restaurantName, index: 0, total: questions.length, question: questions[0], deadlineMs: test.deadlineMs, serverNowMs: now(), seconds: CANDIDATE_SECONDS } as View;
      }
      const k = await tx.get(kref);
      const key = (k.get('key') ?? []) as SessionKeyEntry[];
      const grace = CANDIDATE_GRACE_SECONDS * 1000;
      const record = (answer: Answer, late: boolean) => {
        const i = test!.index;
        const g = gradeOne(test!.questions[i], key[i], late ? null : answer);
        test!.results.push({ qid: test!.questions[i].qid, correct: !!g.correct, late, answer: late ? null : answer ?? null, competency: test!.questions[i].competency });
        test!.index = i + 1;
        test!.deadlineMs = now() + CANDIDATE_SECONDS * 1000;
      };
      if (r.data.action === 'answer' && r.data.index === test.index && test.index < test.questions.length) {
        record(r.data.answer ?? null, now() > test.deadlineMs + grace);
      }
      // Questions whose time ran out while he was away count as unanswered.
      while (test.index < test.questions.length && now() > test.deadlineMs + grace) record(null, true);
      if (test.index >= test.questions.length) {
        const correct = test.results.filter((x) => x.correct).length;
        const percent = Math.round((correct / test.questions.length) * 100);
        const byCompetency: Record<string, { n: number; correct: number }> = {};
        for (const x of test.results) { const b = (byCompetency[x.competency] ??= { n: 0, correct: 0 }); b.n++; if (x.correct) b.correct++; }
        tx.update(ref, { test: { ...test, percent, byCompetency, finishedAtMs: now() }, status: s.get('decision') ? s.get('status') : 'tested', updatedAt: FieldValue.serverTimestamp() });
        tx.update(t.ref, { expiresAtMs: now() });
        finished = { name, pos, percent };
        return { state: 'done', restaurantName, candidateName: name } as View;
      }
      tx.update(ref, { test, updatedAt: FieldValue.serverTimestamp() });
      return { state: 'question', restaurantName, index: test.index, total: test.questions.length, question: test.questions[test.index], deadlineMs: test.deadlineMs, serverNowMs: now(), seconds: CANDIDATE_SECONDS } as View;
    });
    const f = finished as { name: string; pos: string; percent: number } | null;
    if (f) await notifyRole('manager', 'متقدم خلّص امتحان الشغل', `${f.name} (${f.pos}) جاب ${f.percent}% — افتح التوظيف وكمّل الإنترفيو.`, `/hiring/${cid}`, 'info', branchId).catch(() => undefined);
    return view;
  });
});
