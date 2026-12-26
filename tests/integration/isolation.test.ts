/**
 * Every restaurant's data is its own. The whole database is photographed before and after each piece of work (files, menu,
 * salaries, settings, people…): whatever changed has to belong to the restaurant that did it, and, with one branch on
 * screen, to that branch. Then one restaurant's manager tries every server action with the other's ids in his hands.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { login, type Client } from './client';
import { gdb } from '../../functions/src/common';
import { localDate, monthKey } from '../../shared/dates';
import { saturdayOf, weekDates } from '../../shared/offSchedule';
import { payOf } from '../../shared/pay';
import { seedSharedContent } from '../../functions/src/seed';

const MAIN = 'saada-main', A = 'saada';
const today = localDate(), month = monthKey(today), week = saturdayOf(today);
const MENU_FILE = [{ mimeType: 'application/pdf', data: Buffer.from('%PDF-1.4\n%%EOF').toString('base64'), name: 'menu.pdf' }];
/** Words that only one of them ever writes. */
const WORD = { main: 'القلعاوي', two: 'المسرحي', other: 'البحراوي' };

type Photo = Map<string, string>;
const plain = (v: unknown): unknown => JSON.stringify(v, (_, x) => x);
async function photo(): Promise<Photo> {
  const out: Photo = new Map();
  const col = async (c: FirebaseFirestore.CollectionReference): Promise<void> => {
    const docs = await c.get();
    await Promise.all(docs.docs.map(async (d) => {
      out.set(d.ref.path, plain(d.data()) as string);
      if (/^(restaurants\/[^/]+|servioMeta\/[^/]+|restaurants\/[^/]+\/employees\/[^/]+)$/.test(d.ref.path)) await Promise.all((await d.ref.listCollections()).map(col));
    }));
  };
  await Promise.all((await gdb.listCollections()).map(col));
  return out;
}
const changed = (a: Photo, b: Photo) => [...new Set([...a.keys(), ...b.keys()])].filter((k) => a.get(k) !== b.get(k)).sort();
/** The record triggers (branch stamping) run a moment after the call. */
const settle = async () => { let p = await photo(); for (let i = 0; i < 8; i++) { await new Promise((r) => setTimeout(r, 700)); const q = await photo(); if (!changed(p, q).length) return q; p = q; } return p; };

const sheetRow = (line: number, name: string, more: object = {}) => ({ line, code: '', name, time: '08:05', status: 'normal', note: '', ...more });
/** What a manager uploads and saves in a normal month, for the people of one place. */
const work = (word: string, id: Record<string, string>, menuMark: string, tag: string): [string, string, object][] => [
  ['مرتبات الوظايف', 'updateSettings', { key: 'pay', value: { enabled: true, rates: { waiter: { base: 5100, kpiBonus: 510 }, captain: { base: 6100, kpiBonus: 610 } }, visiblePositions: ['waiter', 'captain'] } }],
  ['قايمة موظفين', 'importEmployees', { rows: [{ code: `7${tag}1`, name: `مستورد ${word}`, position: 'ويتر' }] }],
  ['حضور يوم', 'uploadDailyAttendance', { date: today, rows: [sheetRow(2, `ويتر ${word}`)], fileName: 'day.xlsx' }],
  ['حضور شهر', 'uploadMonthAttendance', { rows: [sheetRow(2, `كابتن ${word}`, { date: today })], fileName: 'month.xlsx' }],
  ['جدول الإجازات', 'saveOffSchedule', { weekStart: week, rows: [{ name: `ويتر ${word}`, dates: [weekDates(week)[1]] }] }],
  ['كشف السلف', 'saveAdvances', { rows: [{ employeeId: id.waiter, amount: 400 }] }],
  ['المنيو', 'setupRestaurantAI', { files: MENU_FILE, description: `${menuMark} مطعم ${word}` }],
  ['الشيفت', 'upsertShift', { shift: { id: 'morning', nameAr: 'الشيفت الصباحي', start: '11:00', end: '20:00', graceMinutes: 10, earlyLeaveGraceMinutes: 5, breakMinutes: 0, overtimeAfterMinutes: 15 } }],
  ['سؤال', 'upsertQuestion', { question: { type: 'mcq', roles: ['all'], competency: 'service', difficulty: 1, prompt: `سؤال خاص ${word}؟`, choices: ['أ', 'ب', 'ج', 'د'], correct: 0, explanation: 'شرح', reference: 'x' } }],
  ['اختبار', 'upsertExamTemplate', { template: { titleAr: `اختبار ${word}`, kind: 'monthly', mode: 'official', pools: [{ competency: 'service', count: 2 }], durationSeconds: 600, passingPercent: 60 } }],
  ['جزاء', 'addPenalty', { employeeId: id.waiter, days: 1, reasonAr: `سبب ${word}` }],
  ['خصم', 'addDeduction', { employeeId: id.waiter, type: 'other', amount: 50, note: `خصم ${word}` }],
  ['مكافأة', 'addPayAdjustment', { employeeId: id.waiter, month, kind: 'bonus', amount: 200, reasonAr: `شغل حلو ${word}` }],
  ['إجازة', 'grantLeave', { employeeId: id.captain, from: today, to: today, reason: 'sick' }],
  ['رسالة', 'sendTeamMessage', { employeeIds: [id.waiter], titleAr: 'تنبيه', bodyAr: `رسالة ${word}` }],
  ['تقييم يومي', 'saveDailyRating', { employeeId: id.waiter, scores: { speed: 5, guest: 5, menu: 5, look: 5, team: 5 } }],
  ['متقدم لوظيفة', 'createCandidate', { fullName: `متقدم ${word}`, positionId: 'captain' }],
  ['أرقام التشغيل', 'saveOpsMetrics', { month, orders: 100, orderErrors: 2, complaints: 1 }],
  ['حساب التقييم', 'computeMonthlyKpi', { month }],
  ['لوحة الأبطال', 'refreshLeaderboardNow', {}],
  ['تدريب مخصص', 'assignTraining', { employeeIds: [id.waiter], kind: 'custom', refId: 'x', titleAr: `تدريب ${word}` }],
  ['مسودة المساعد', 'saveAiDraft', { kind: 'material', titleAr: `مسودة ${word}`, content: 'نص' }],
  ['تعديل موظف', 'updateEmployee', { id: id.waiter, patch: { phone: '01001234599' } }],
  // exactly as the settings page sends them: the branch is the one on screen
  ['سياسة الفواتير', 'updateSettings', { key: 'billing', value: { serviceRatePercent: 11, taxRatePercent: 13 } }],
];

describe('every restaurant is on its own (emulators)', () => {
  let boss: Client, owner: Client, X = '', two = '', xTwo = '';
  const main: Record<string, string> = {}, second: Record<string, string> = {}, other: Record<string, string> = {}, otherTwo: Record<string, string> = {};
  const staff: Record<string, Client> = {};

  beforeAll(async () => {
    await gdb.doc('servioMeta/keys').set({ geminiKey: 'stand-in' }, { merge: true });
    await login('iso.first@example.com', 'زائر');
    const gm = (await gdb.collection(`restaurants/${A}/employees`).where('accessRole', '==', 'gm').limit(1).get()).docs[0];
    boss = await login(gm.get('email'), 'المدير العام');
    await gdb.doc(`restaurants/${A}`).set({ plan: { freeBranches: 9 } }, { merge: true });
    two = (await boss.call<{ branchId: string }>('addBranch', { nameAr: `فرع ${WORD.two}`, sameAsMain: false, staffCodes: false })).branchId;
    owner = await login('iso.owner@example.com', `صاحب ${WORD.other}`);
    ({ rid: X } = await owner.call('createRestaurant', {
      name: `مطعم ${WORD.other}`, managerName: `صاحب ${WORD.other}`, phone: '01001234567', city: 'القاهرة', address: 'شارع البحر، المنصورة', ownerRole: 'owner', venueType: 'restaurant', staffCount: '10_30', branches: '1', whatsapp: true, agreedToPolicies: true,
    }));
    await owner.auth.currentUser!.getIdToken(true);
    xTwo = (await owner.call<{ branchId: string }>('addBranch', { nameAr: `فرع تاني ${WORD.other}`, sameAsMain: true })).branchId;
    const hire = async (c: Client, into: Record<string, string>, word: string, branchId: string, tag: string) => {
      for (const [k, job, positionId] of [['waiter', 'ويتر', 'waiter'], ['captain', 'كابتن', 'captain'], ['bar', 'بارمان', 'bartender']] as const) {
        const email = `iso.${tag}.${k}@example.com`;
        into[k] = (await c.call<{ id: string }>('createEmployee', { fullName: `${job} ${word}`, positionId, branchId, shiftId: 'morning', email, invite: true })).id;
        staff[`${tag}.${k}`] = await login(email, `${job} ${word}`);
      }
    };
    await hire(boss, main, WORD.main, MAIN, 'a'); await hire(boss, second, WORD.two, two, 'b');
    await hire(owner, other, WORD.other, MAIN, 'x'); await hire(owner, otherTwo, `${WORD.other} التاني`, xTwo, 'y');
  }, 180000);

  /** Runs each piece of work and says which records it touched that it had no business with. */
  async function run(who: Client, rid: string, list: [string, string, object][], branch: string | null, mine: Record<string, string>, uids: () => Set<string>) {
    const strays: Record<string, string[]> = {}, failed: string[] = [];
    let before = await settle();
    for (const [title, name, data] of list) {
      try { await who.call(name, branch ? { ...data, _vb: branch, _cb: branch, ...(name === 'setupRestaurantAI' ? { branchId: branch } : {}) } : data); } catch (e: any) { failed.push(`${title}: ${e.code} ${e.message}`); }
      const after = await settle();
      const bad = changed(before, after).filter((p) => {
        const d = JSON.parse(after.get(p) ?? before.get(p)!) as Record<string, unknown>, parts = p.split('/');
        if (parts[0] === 'memberships') return !uids().has(parts[1]);
        if (parts[0] === 'servioMeta' || parts[0] === 'ttsCache' || parts[0] === 'candidateTokens') return parts[0] === 'candidateTokens' && d.rid !== rid;
        if (parts[0] !== 'restaurants' || parts[1] !== rid) return true;
        if (!branch || parts.length === 2) return false;
        // The salary settings are one record: only the lines of this branch's people may differ in it.
        if (p.endsWith('/systemSettings/pay')) {
          const others = (x: Photo) => {
            const v = JSON.parse(x.get(p) ?? '{}'), rates = { ...v.employeeRates }; Object.values(mine).forEach((i) => delete rates[i]);
            return JSON.stringify([rates, ...[MAIN, two].filter((b) => b !== branch).map((b) => payOf(v, b, true)).map((c) => ({ ...c, employeeRates: {} }))]);
          };
          return others(before) !== others(after);
        }
        if (p.endsWith('/systemSettings/payPublic')) return false; // the same change, without the numbers
        if (['auditLogs', 'counters', 'leaderboard'].includes(parts[2])) return parts[2] === 'auditLogs' && d.branchId !== branch;
        const ids = Object.values(mine);
        return !(d.branchId === branch || p.includes(branch) || ids.some((i) => p.includes(i)) || (typeof d.employeeId === 'string' && ids.includes(d.employeeId)) || (typeof d.uid === 'string' && uids().has(d.uid)));
      });
      if (bad.length) strays[title] = bad;
      before = after;
    }
    return { strays, failed };
  }
  const uidsOf = (...tags: string[]) => () => new Set([boss.auth.currentUser!.uid, ...Object.entries(staff).filter(([k]) => tags.includes(k.split('.')[0])).map(([, c]) => c.auth.currentUser!.uid)]);

  it('work on one branch of Saheb El Saada touches that branch only, and no other customer', async () => {
    const r = await run(boss, A, [...work(WORD.two, second, 'MENU-OPENING', '2'), ['ملف المرتبات', 'uploadPayslips', { month, columns: [{ label: 'المرتب', kind: 'base' }, { label: 'الصافي', kind: 'net' }], rows: [{ name: `ويتر ${WORD.two}`, code: '', job: '', values: [6000, 5800] }], setBase: true, fileName: 'pay.xlsx' }]], two, second, uidsOf('b'));
    expect(r.failed).toEqual([]);
    expect(r.strays).toEqual({});
  }, 300000);

  it('the same work by another customer touches nothing of Saheb El Saada, and the other way round', async () => {
    const x = await run(owner, X, work(WORD.other, other, 'MENU-MAIN', '3'), null, other, () => new Set([owner.auth.currentUser!.uid, ...Object.entries(staff).filter(([k]) => /^[xy]/.test(k)).map(([, c]) => c.auth.currentUser!.uid)]));
    expect(x).toEqual({ strays: {}, failed: [] });
    const a = await run(boss, A, work(WORD.main, main, 'MENU-MAIN', '4').filter(([, n]) => n !== 'setupRestaurantAI'), MAIN, main, uidsOf('a'));
    expect(a.failed).toEqual([]);
    expect(Object.fromEntries(Object.entries(a.strays).map(([k, l]) => [k, l.filter((p) => !p.startsWith(`restaurants/${A}/`) || p.includes(two) || Object.values(second).some((i) => p.includes(i)))]).filter(([, l]) => l.length))).toEqual({});
  }, 300000);

  it('nothing one of them wrote can be found in the other', async () => {
    const p = await photo(), text = (rid: string) => [...p].filter(([k]) => k.startsWith(`restaurants/${rid}/`)).map(([k, v]) => `${k} ${v}`);
    expect(text(X).filter((t) => t.includes(WORD.main) || t.includes(WORD.two) || t.includes('السعادة')).map((t) => t.slice(0, 160))).toEqual([]);
    expect(text(A).filter((t) => t.includes(WORD.other)).map((t) => t.slice(0, 160))).toEqual([]);
  }, 60000);

  it('each branch has its own salaries: a new one starts with none, and who moves keeps his', async () => {
    const pay = async (rid: string, b: string) => payOf((await gdb.doc(`restaurants/${rid}/systemSettings/pay`).get()).data(), b, rid === A).rates;
    const save = (b: string, base: number) => boss.call('updateSettings', { key: 'pay', value: { enabled: true, accrueDaily: false, rates: { waiter: { base, kpiBonus: 100 }, captain: { base: base + 1000, kpiBonus: 100 } } }, _cb: b });
    const fresh = (await boss.call<{ branchId: string }>('addBranch', { nameAr: 'فرع بمرتباته', sameAsMain: false, staffCodes: false })).branchId;
    expect(await pay(A, fresh)).toEqual({});
    await save(MAIN, 7000); await save(two, 4000);
    expect([(await pay(A, MAIN)).waiter.base, (await pay(A, two)).waiter.base, await pay(A, fresh)]).toEqual([7000, 4000, {}]);
    const salary = async (id: string, c = boss) => (await c.call<{ lines: { key: string; amount: number }[] }>('myPay', { employeeId: id })).lines.find((l) => l.key === 'base')?.amount;
    expect([await salary(main.captain), await salary(second.captain)]).toEqual([8000, 5000]);
    // a customer who typed no salary shows none: never the numbers of another restaurant
    const c = await login('iso.nopay@example.com', 'عميل بدون مرتبات');
    const { rid } = await c.call<{ rid: string }>('createRestaurant', { name: 'مطعم بدون مرتبات', managerName: 'عميل', phone: '01001234569', city: 'طنطا', address: 'شارع النحاس، طنطا', ownerRole: 'owner', venueType: 'restaurant', staffCount: '10_30', branches: '1', whatsapp: true, agreedToPolicies: true });
    expect(await pay(rid, MAIN)).toEqual({});
    // moved with his job: same salary there
    await boss.call('transferEmployee', { id: main.captain, branchId: two, reason: 'نقل' });
    expect(await salary(main.captain)).toBe(8000);
    await boss.call('transferEmployee', { id: main.captain, branchId: MAIN, reason: 'رجوع' });
    // the billing form of a branch never lands on the main branch
    const bill = async (key: string) => (await gdb.doc(`restaurants/${A}/systemSettings/${key}`).get()).get('serviceRatePercent');
    const mainBill = await bill('billing');
    await boss.call('updateSettings', { key: 'billing', value: { serviceRatePercent: 17, taxRatePercent: 14 }, _cb: two });
    expect([await bill('billing'), await bill(`billing_${two}`)]).toEqual([mainBill, 17]);
  }, 60000);

  it('a new customer starts with IVRA\'s own lessons, exams and questions, never with what another customer wrote', async () => {
    await boss.call('approveLearningModule', { pathId: 'path_guest', approved: true, notes: `ملاحظة ${WORD.main}`, _cb: MAIN });
    const c = await login('iso.new@example.com', 'عميل جديد');
    const { rid } = await c.call<{ rid: string }>('createRestaurant', { name: 'مطعم جديد خالص', managerName: 'عميل جديد', phone: '01001234568', city: 'طنطا', address: 'شارع البحر، طنطا', ownerRole: 'owner', venueType: 'restaurant', staffCount: '10_30', branches: '1', whatsapp: true, agreedToPolicies: true });
    const docs = async (col: string) => (await gdb.collection(`restaurants/${rid}/${col}`).get()).docs;
    const [q, e, l] = [await docs('questionBank'), await docs('examTemplates'), await docs('learningModules')];
    expect([q.length > 100, e.length, l.length > 3]).toEqual([true, 3, true]);
    expect(q.every((d) => String(d.get('author')).startsWith('system:') && d.get('status') === 'approved' && !d.get('menuItemId'))).toBe(true);
    expect(JSON.stringify([...q, ...e, ...l].map((d) => d.data()))).not.toMatch(new RegExp(`${WORD.main}|${WORD.two}|السعادة`));
    // copies an older version made: what the other customer typed goes, what this one changed stays
    const at = (p: string) => gdb.doc(`restaurants/${rid}/${p}`);
    await at('questionBank/old1').set({ prompt: `سؤال ${WORD.main}`, author: 'مدير هناك', authorUid: 'someone', status: 'approved', seededFrom: 'saada' });
    await at('questionBank/old2').set({ prompt: 'عدّلته هنا', author: 'system:academy-seed', updatedBy: c.auth.currentUser!.uid, status: 'draft', seededFrom: 'saada' });
    await at('learningModules/path_guest').set({ approved: true, notes: `ملاحظة ${WORD.main}`, reviewedBy: (await gdb.doc(`restaurants/${A}/learningModules/path_guest`).get()).get('reviewedBy'), seededFrom: 'saada' });
    await seedSharedContent(rid);
    expect([(await at('questionBank/old1').get()).exists, (await at('questionBank/old2').get()).get('prompt'), (await at('learningModules/path_guest').get()).get('notes'), (await at('learningModules/path_guest').get()).get('reviewedBy')]).toEqual([false, 'عدّلته هنا', '', 'IVRA']);
  }, 120000);

  it('with the other restaurant\'s ids in hand, no server action reads or changes anything there', async () => {
    const fns = await import('../../functions/src/index') as unknown as Record<string, { run?: (r: unknown) => Promise<unknown>; __endpoint?: { callableTrigger?: unknown } }>;
    const names = Object.keys(fns).filter((n) => fns[n].__endpoint?.callableTrigger);
    expect(names.length).toBeGreaterThan(150);
    const p = await photo();
    const first = (col: string) => [...p.keys()].filter((k) => k.startsWith(`restaurants/${A}/${col}/`) && k.split('/').length === 4).map((k) => k.split('/')[3])[0];
    const things = ['penalties', 'deductions', 'payAdjustments', 'leavePermits', 'candidates', 'questionBank', 'examTemplates', 'trainingAssignments', 'aiDrafts', 'attendanceDays', 'notifications', 'monthlyKPI', 'dailyRatings', 'offDays'].map(first).filter(Boolean);
    expect(things.length).toBeGreaterThan(8);
    const base = { employeeId: second.waiter, employeeIds: [second.waiter, main.waiter], branchId: two, sessionId: 'x', eventId: 'x', pathId: 'path_guest', dayId: first('attendanceDays'), itemId: 'x', withEmployeeId: main.waiter, linkEmployeeId: main.waiter, supervisorId: main.captain, uid: staff['a.waiter'].auth.currentUser!.uid,
      month, date: today, from: today, to: today, weekStart: week, reason: 'تجربة', reasonAr: 'تجربة', titleAr: 'تجربة', bodyAr: 'تجربة', kind: 'bonus', type: 'other', amount: 100, days: 1, approve: true, approved: true, status: 'approved', action: 'approve', decision: 'accepted', section: 'bar',
      scores: { clean: 5, self: 5, rules: 5, work: 5, team: 5, speed: 5, guest: 5, menu: 5, look: 5 }, rid: A, duties: ['attendance_upload'], positionId: 'captain', email: 'iso.steal@example.com', patch: { fullName: 'اسم متغير' }, target: 'captain', rows: [{ employeeId: second.waiter, amount: 900 }], _vb: two, _cb: two };
    // In this process, not on the emulator: a hundred and fifty actions, each with every kind of id.
    const token = (await owner.auth.currentUser!.getIdTokenResult()).claims;
    const auth = { uid: owner.auth.currentUser!.uid, token: { ...token, email: token.email } };
    // The speed limit is counted by account: the same manager comes as one account per action, so every try really runs.
    const skip = new Set(['syncAccount', 'speakText', 'transcribeSpeech', 'paypalSubscribe', 'paypalConfirm', 'paypalCancel', 'revokeMySessions', 'setupRestaurantAI']);
    const before = await settle(), leaks: string[] = [], ran = { answered: 0, refused: 0, limited: 0 };
    const crashed = new Set<string>();
    let k = 0;
    for (const n of names.filter((x) => !skip.has(x))) for (const id of [second.waiter, ...things]) {
      const data = JSON.parse(JSON.stringify({ ...base, id, ids: [id], inviteId: id, templateId: id, drillId: id }));
      const said = await fns[n].run!({ data, auth: { ...auth, uid: `${auth.uid}-${k++}` }, rawRequest: { headers: { origin: 'http://localhost' }, ip: '10.0.0.9' }, acceptsStreaming: false }).then((r) => { ran.answered++; return JSON.stringify(r ?? ''); }, (e) => { ran.refused++; if (e.code === 'resource-exhausted') ran.limited++; if (e.code === 'internal' || !e.code) crashed.add(n); return String(e.message); });
      if (said.includes(WORD.main) || said.includes(WORD.two)) leaks.push(`${n}(${id})`);
    }
    expect(leaks).toEqual([]);
    expect([...crashed]).toEqual([]); // a wrong id gets a clear answer, never a crash
    expect(ran.limited).toBeLessThan(ran.refused / 10);
    expect(ran.answered).toBeGreaterThan(300);
    const after = await settle();
    expect(changed(before, after).filter((k) => k.startsWith(`restaurants/${A}/`) || k === `restaurants/${A}`)).toEqual([]);
  }, 200000);

  it('and the database itself refuses him: no list, no record', async () => {
    const { collection, doc, getDoc, getDocs } = await import('firebase/firestore');
    const token = await owner.auth.currentUser!.getIdToken();
    expect(token.length).toBeGreaterThan(20);
    const cols = [...new Set([...(await photo()).keys()].filter((k) => k.startsWith(`restaurants/${A}/`)).map((k) => k.split('/')[2]))];
    expect(cols.length).toBeGreaterThan(25);
    for (const who of [owner, staff['x.waiter']]) for (const c of cols) {
      expect([c, await getDocs(collection(who.db, `restaurants/${A}/${c}`)).then(() => 'read', (e) => e.code)]).toEqual([c, 'permission-denied']);
    }
    expect(await getDoc(doc(owner.db, `restaurants/${A}`)).then(() => 'read', (e) => e.code)).toBe('permission-denied');
  }, 120000);
});
