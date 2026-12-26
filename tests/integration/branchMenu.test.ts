/**
 * A branch with a menu of its own, from the uploaded file to the questions its staff get:
 * nothing of it may reach the main branch, and nothing of the main branch may reach it.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { doc, getDoc } from 'firebase/firestore';
import { PROJECT, login, errCode, type Client } from './client';
import { localDate, monthKey } from '../../shared/dates';
import { gdb } from '../../functions/src/common';
import { dailyNudges } from '../../functions/src/engagement';

const DOCS = `http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents`;
const KEYS = `${DOCS}/servioMeta/keys`;
const asOwner = { Authorization: 'Bearer owner', 'content-type': 'application/json' };
const MENU_FILE = [{ mimeType: 'application/pdf', data: Buffer.from('%PDF-1.4\n%%EOF').toString('base64'), name: 'menu.pdf' }];
const MAIN = ['كشري الرئيسي', 'ملوخية الرئيسي', 'فتة الرئيسي', 'سوبيا الرئيسي'];
const OPENING = ['محار الافتتاح', 'بط الافتتاح', 'سوفليه الافتتاح', 'كوكتيل الافتتاح'];

describe('a branch with its own menu (emulators, stand-in AI)', () => {
  let boss: Client, rid = '', joinCode = '', branch: { branchId: string; joinCode: string };
  const staff: Record<string, Client> = {};
  const at = async (p: string) => (await getDoc(doc(boss.db, `restaurants/${rid}${p && `/${p}`}`))).data() as any;
  const all = async (name: string) => (await gdb.collection(`restaurants/${rid}/${name}`).get()).docs;
  const mainBranch = async () => ({ menu: await at('menu/current'), billing: await at('systemSettings/billing'), profile: await at('systemSettings/profile'), setup: (await at('')).setup });

  beforeAll(async () => {
    await fetch(KEYS, { method: 'PATCH', headers: asOwner, body: JSON.stringify({ fields: { geminiKey: { stringValue: 'stand-in' } } }) });
    boss = await login('branch.menu.owner@example.com', 'صاحب المطعم');
    ({ rid, joinCode } = await boss.call('createRestaurant', {
      name: 'مطعم الفرعين', managerName: 'صاحب المطعم', phone: '01001234567', city: 'القاهرة', address: 'شارع الهرم، الجيزة',
      ownerRole: 'owner', venueType: 'restaurant', staffCount: '10_30', branches: '1', whatsapp: true, agreedToPolicies: true, staffCodes: false,
    }));
    await boss.auth.currentUser!.getIdToken(true);
    await boss.call('setupRestaurantAI', { files: MENU_FILE, description: 'MENU-MAIN مطعم مصري كبير في وسط البلد' });
    branch = await boss.call('addBranch', { nameAr: 'فرع الافتتاح', sameAsMain: false, staffCodes: false });
  }, 60000);
  afterAll(() => fetch(KEYS, { method: 'DELETE', headers: asOwner }));

  it('its menu is read into the branch only; items without a printed price stay; what the owner typed wins', async () => {
    const b = branch.branchId;
    await boss.call('updateSettings', { key: 'billing', value: { serviceRatePercent: 10, taxRatePercent: 14 }, branchId: b });
    const before = await mainBranch();
    expect(before.menu.items.map((i: any) => i.nameAr)).toEqual(MAIN);
    const r = await boss.call('setupRestaurantAI', { files: MENU_FILE, description: 'MENU-OPENING منيو افتتاح من غير أسعار', branchId: b });
    expect(r.items).toBe(4);
    const own = await at(`menu/${b}`);
    expect(own.items.map((i: any) => [i.nameAr, i.price])).toEqual(OPENING.map((x) => [x, 0]));
    expect(await at(`systemSettings/billing_${b}`)).toMatchObject({ serviceRatePercent: 10, taxRatePercent: 14 }); // the file said 20 and 5
    expect((await at(`branches/${b}`)).setup).toMatchObject({ status: 'done', menuItems: 4, profile: { summaryAr: 'ملخص فرع الافتتاح' } }); // its own name, not the restaurant's
    expect(before.setup.profile.summaryAr).toBe('ملخص مطعم الفرعين');
    // Changing the description alone, or a file nothing could be read from, leaves the branch's menu in place.
    await boss.call('setupRestaurantAI', { files: [], description: 'وصف جديد للفرع من غير ملف منيو', branchId: b });
    expect((await boss.call('setupRestaurantAI', { files: MENU_FILE, description: 'صورة مهزوزة مفيهاش حاجة تتقري', branchId: b })).items).toBe(0);
    expect((await at(`branches/${b}`)).setup).toMatchObject({ status: 'done', menuItems: 4 });
    expect((await at(`menu/${b}`)).items).toHaveLength(4);
    expect(await mainBranch()).toEqual(before);
  }, 60000);

  it('its question bank is written from its dishes, and is not the main branch\'s', async () => {
    const b = branch.branchId, about = (d: any, dishes: string[]) => dishes.some((x) => JSON.stringify(d.data()).includes(x));
    const starter = (await all('questionBank')).filter((d) => d.get('seededFrom') === 'ivra'), own = (await all('questionBank')).filter((d) => d.get('seededFrom') !== 'ivra');
    expect(starter.every((d) => !d.get('branchId') && !d.get('menuItemId'))).toBe(true); // the restaurant's own starting questions, about no dish
    expect(own.length).toBeGreaterThan(3);
    for (const d of own) { expect(d.get('branchId')).toBe(b); expect(about(d, OPENING)).toBe(true); expect(about(d, MAIN)).toBe(false); }
    // The same questions about service can be drafted in both banks.
    const menuHere = await boss.call('generateQuestionDrafts', { source: 'menu' }), here = await boss.call('generateQuestionDrafts', { source: 'academy' });
    expect(menuHere).toMatchObject({ skipped: 0 }); expect(here.skipped).toBeLessThanOrEqual(starter.length);
    expect(await boss.call('generateQuestionDrafts', { source: 'academy', _cb: b })).toEqual({ created: here.created + here.skipped, skipped: 0 });
    expect(await boss.call('generateQuestionDrafts', { source: 'menu', _cb: b })).toEqual({ created: 0, skipped: own.length });
    // Approving is for the branch on screen only.
    const dishes = (await all('questionBank')).filter((d) => d.get('competency') === 'menu');
    const of = (branchId: string | null) => dishes.filter((d) => (d.get('branchId') ?? null) === branchId).map((d) => d.id);
    expect(of(null)).toHaveLength(menuHere.created); expect(of(b)).toHaveLength(own.length);
    expect(await boss.call('setQuestionStatus', { ids: of(b), status: 'approved' })).toEqual({ updated: 0 });
    expect(await boss.call('setQuestionStatus', { ids: of(null), status: 'approved', _cb: b })).toEqual({ updated: 0 });
    expect(await boss.call('setQuestionStatus', { ids: of(b), status: 'approved', _cb: b })).toEqual({ updated: own.length });
    expect(await boss.call('setQuestionStatus', { ids: of(null), status: 'approved' })).toEqual({ updated: menuHere.created });
    const mine = await boss.call('upsertQuestion', { question: { type: 'tf', roles: ['all'], competency: 'menu', difficulty: 1, prompt: 'سؤال كتبه المدير عن الفرع', correct: true, explanation: 'شرح', reference: 'المدير' }, _cb: b });
    expect((await gdb.doc(`restaurants/${rid}/questionBank/${mine.id}`).get()).get('branchId')).toBe(b);
    expect(await errCode(boss.call('upsertQuestion', { question: { id: mine.id, type: 'tf', roles: ['all'], competency: 'menu', difficulty: 1, prompt: 'تعديل من فرع تاني', correct: true, explanation: 'شرح', reference: 'المدير' } }))).toContain('failed-precondition');
  }, 60000);

  it('its staff are asked about its dishes every day, never about the main branch, and the other way round', async () => {
    const dayOf = async (email: string, code: string, positionId: string) => {
      const u = await login(email, 'موظف جديد');
      await u.call('requestAccess', { restaurantCode: code, fullName: `موظف ${email.split('@')[0]}`, phone: '01001234568', shiftId: 'morning', positionId });
      await boss.call('reviewAccessRequest', { uid: u.auth.currentUser!.uid, approve: true });
      await u.auth.currentUser!.getIdToken(true);
      staff[email.split('@')[0]] = u;
      const asked: string[] = [];
      let v = await u.call('getDailyDrill', {});
      for (let i = 0; i < v.total; i++) {
        asked.push(JSON.stringify(v.question));
        const a = await u.call('answerDailyQuestion', { drillId: v.drillId, index: i, answer: v.question.type === 'tf' ? true : 0 });
        if (!a.done) v = await u.call('getDailyDrill', {});
      }
      expect(asked).toHaveLength(5);
      return asked;
    };
    const about = (asked: string[], dishes: string[]) => asked.filter((q) => dishes.some((d) => q.includes(d))).length;
    const [captain, chef, main] = await Promise.all([
      dayOf('opening.captain@example.com', branch.joinCode, 'captain'), dayOf('opening.chef@example.com', branch.joinCode, 'commis_chef'), dayOf('main.captain@example.com', joinCode, 'captain'),
    ]);
    for (const day of [captain, chef]) { expect(about(day, OPENING)).toBeGreaterThanOrEqual(1); expect(about(day, MAIN)).toBe(0); }
    expect(about(main, OPENING)).toBe(0);
    // A written exam about the menu, one for all the staff: each branch gets its own dishes.
    const { id: templateId } = await boss.call('upsertExamTemplate', { template: { titleAr: 'المنيو', kind: 'monthly', mode: 'official', roleFamilies: ['all'], pools: [{ competency: 'menu', count: 3 }], durationSeconds: 600, maxAttempts: 1 } });
    for (const [who, dishes, others] of [['opening.captain', OPENING, MAIN], ['main.captain', MAIN, OPENING]] as const) {
      const { sessionId } = await staff[who].call('startExam', { templateId });
      const qs = ((await gdb.doc(`restaurants/${rid}/examSessions/${sessionId}`).get()).get('questions') as unknown[]).map((q) => JSON.stringify(q));
      expect(qs).toHaveLength(3); expect(about(qs, [...others])).toBe(0);
      expect(about(qs, [...dishes]) + qs.filter((q) => q.includes('سؤال كتبه المدير')).length).toBe(3);
    }
    // An exam made while the manager is on the branch is that branch's; the one above stays the restaurant's.
    const exam = await boss.call('upsertExamTemplate', { template: { titleAr: 'منيو الافتتاح', kind: 'monthly', mode: 'official', roleFamilies: ['all'], pools: [{ competency: 'menu', count: 3 }], durationSeconds: 600, maxAttempts: 1 }, _cb: branch.branchId });
    expect([(await at(`examTemplates/${templateId}`)).branchId, (await at(`examTemplates/${exam.id}`)).branchId]).toEqual([undefined, branch.branchId]);
  }, 60000);

  it('work done for the whole team follows each employee\'s branch: weekly plan, surprise test, KPI and pay', async () => {
    const b = branch.branchId, month = monthKey(localDate());
    // The service style and evaluation step is on for this restaurant; the branch chooses to work without a KPI.
    await fetch(`${DOCS}/restaurants/${rid}?updateMask.fieldPaths=platformFeatures`, { method: 'PATCH', headers: asOwner, body: JSON.stringify({ fields: { platformFeatures: { mapValue: { fields: { restaurantProfile: { booleanValue: true } } } } } }) });
    await boss.call('updateSettings', { key: 'profile', value: { diningType: 'fine', primaryStyle: 'french', otherStyles: [], evalMode: 'none' }, branchId: b });
    const staff = await all('employees'); // the people who joined above
    const idOf = (name: string) => staff.find((d) => d.get('fullName') === `موظف ${name}`)!.id;
    const there = idOf('opening.captain'), chef = idOf('opening.chef'), here = idOf('main.captain');

    await boss.call('runWeeklyTrainingNow');
    const plan = (await all('trainingAssignments')).map((d) => d.data());
    const titles = (eid: string) => plan.filter((x) => x.employeeId === eid).map((x) => x.titleAr).join(' | ');
    for (const e of [there, chef]) { expect(titles(e)).toContain('الافتتاح'); expect(titles(e)).not.toContain('الرئيسي'); }
    expect(titles(here)).toContain('الرئيسي'); expect(titles(here)).not.toContain('الافتتاح');

    // The manager is looking at the main branch; the dish is still one of the employee's own branch, and no «0» price.
    const { promptAr } = await boss.call('assignSurpriseAssessment', { employeeId: there, kind: 'menu_item' });
    expect(OPENING.some((d) => promptAr.includes(d))).toBe(true);
    expect(promptAr).not.toContain('السعر');

    await boss.call('updateSettings', { key: 'pay', value: { enabled: true, rates: { captain: { base: 7000, kpiBonus: 900 }, waiter: { base: 5000, kpiBonus: 600 } } } });
    expect(await errCode(boss.call('computeMonthlyKpi', { month, employeeId: there }))).toContain('failed-precondition');
    await boss.call('computeMonthlyKpi', { month });
    const sheet = (await boss.call('paySheet', { month })).rows as { employeeId: string; evalMode: string; kpiBonusMax: number; lines: { key: string }[] }[];
    const row = (eid: string) => sheet.find((x) => x.employeeId === eid)!;
    expect(row(here)).toMatchObject({ evalMode: 'kpi_bonus' }); expect(row(here).kpiBonusMax).toBeGreaterThan(0);
    expect(row(there)).toMatchObject({ evalMode: 'none', kpiBonusMax: 0 }); expect(row(there).lines.some((l) => l.key === 'kpi')).toBe(false);
    // Looking at the branch changes nothing: each person still follows his own.
    const same = (await boss.call('paySheet', { month, _cb: b })).rows as typeof sheet;
    expect(same.map((x) => [x.employeeId, x.evalMode, x.kpiBonusMax])).toEqual(sheet.map((x) => [x.employeeId, x.evalMode, x.kpiBonusMax]));
    const other = await boss.call('assignSurpriseAssessment', { employeeId: here, kind: 'menu_item', _cb: b });
    expect(MAIN.some((d) => other.promptAr.includes(d))).toBe(true);
    expect(other.promptAr).toContain('السعر');
    expect((await boss.call('updateSettings', { key: 'pay', value: { enabled: true } })).ok).toBe(true);
    expect((await boss.call('myPay', { employeeId: there, month })).evalMode).toBe('none');
    expect((await boss.call('myPay', { employeeId: here, month })).evalMode).toBe('kpi_bonus');
  }, 60000);

  it('an order mistake is billed with the employee\'s own menu, prices, service and tax', async () => {
    const b = branch.branchId, people = await all('employees');
    const idOf = (name: string) => people.find((d) => d.get('fullName') === `موظف ${name}`)!.id;
    const there = idOf('opening.captain'), here = idOf('main.captain');
    const duck = (await at(`menu/${b}`)).items.find((i: any) => i.nameAr === 'بط الافتتاح').id, koshary = (await at('menu/current')).items[0].id;
    const bill = (employeeId: string, itemId: string, _cb?: string) => boss.call('addDeduction', { employeeId, type: 'menu_item', items: [{ itemId, qty: 1 }], ...(_cb ? { _cb } : {}) });
    expect(await errCode(bill(there, koshary))).toContain('failed-precondition'); // a dish of the main branch
    expect(await errCode(bill(there, duck, b))).toContain('failed-precondition'); // no price yet
    await boss.call('setMenuOverride', { itemId: duck, patch: { price: 200 }, reason: 'سعر بعد الافتتاح', _cb: b });
    expect((await bill(there, duck, b)).amount).toBe(251); // 200 + 10% service = 220, + 14% tax
    await boss.call('updateSettings', { key: 'billing', value: { serviceRatePercent: 0, taxRatePercent: 14 } });
    expect((await bill(here, koshary)).amount).toBe(103); // 90 + 14% tax, no service
    expect((await all('payAdjustments')).map((d) => d.get('reasonAr')).sort()).toEqual(['صنف من المنيو: 1 × بط الافتتاح (بالخدمة والضريبة)', 'صنف من المنيو: 1 × كشري الرئيسي (بالضريبة)'].sort());
  }, 60000);

  it('the daily reminders joke about dishes of each person\'s own branch only', async () => {
    // The joke of the day depends on the first letter of the record's id: with every letter, every joke is sent.
    const rest = gdb.collection('restaurants').doc(rid), uids = { here: new Set<string>(), there: new Set<string>() };
    const w = gdb.batch();
    for (const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz') for (const [side, branchId] of [['here', 'saada-main'], ['there', branch.branchId]] as const) {
      const id = `${c}${c}_${side}`; uids[side].add(`uid_${id}`);
      w.set(rest.collection('employees').doc(id), { uid: `uid_${id}`, fullName: 'سيد', status: 'active', accessRole: 'staff', positionId: 'waiter', branchId });
    }
    await w.commit();
    await dailyNudges.run({} as never);
    const sent = (await all('notifications')).map((d) => d.data());
    const text = (side: 'here' | 'there') => sent.filter((d) => uids[side].has(d.uid)).map((d) => JSON.stringify(d)).join('\n');
    expect(text('there')).toContain('الافتتاح'); expect(text('there')).not.toContain('الرئيسي'); expect(text('there')).not.toContain('سعر');
    expect(text('here')).toContain('الرئيسي'); expect(text('here')).not.toContain('الافتتاح');
  }, 60000);
});
