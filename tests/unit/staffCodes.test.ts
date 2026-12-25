import { describe, expect, it } from 'vitest';
import { codeHolder, findJoiner, isFullName, nameFit, sheetFinder, NOT_ON_SITE, type CodedPerson } from '../../shared/staffCodes';

const p = (id: string, name: string, branchId: string, codes: string[], more: Partial<CodedPerson> = {}): CodedPerson => ({ id, name, branchId, codes, ...more });
const MAIN = 'saada-main', B2 = 'b2';

/** Two branches that both number their staff from 101. */
const staff = [
  p('m101', 'أحمد محمد علي', MAIN, ['101']),
  p('m102', 'كريم حسن سالم', MAIN, ['102', '7']),
  p('b101', 'مصطفى عادل جابر', B2, ['101']),
  p('b102', 'سارة إبراهيم فؤاد', B2, ['102']),
];

describe('one owner for a code inside a branch', () => {
  it('finds who has it in that branch only, by his code or his fingerprint number', () => {
    expect(codeHolder(staff, '101', MAIN)?.id).toBe('m101');
    expect(codeHolder(staff, '١٠١', B2)?.id).toBe('b101');
    expect(codeHolder(staff, '7', MAIN)?.id).toBe('m102');
    expect(codeHolder(staff, '7', B2)).toBeUndefined();
  });
  it('a person keeps his own code, and an empty code is nobody\'s', () => {
    expect(codeHolder(staff, '101', MAIN, 'm101')).toBeUndefined();
    expect(codeHolder(staff, '', MAIN)).toBeUndefined();
    expect(codeHolder([p('x', 'من غير كود', MAIN, [])], null, MAIN)).toBeUndefined();
  });
});

describe('the full name', () => {
  it('is more than a first name', () => {
    expect(isFullName('أحمد')).toBe(false);
    expect(isFullName('  ')).toBe(false);
    expect(isFullName('عبد الله')).toBe(false); // one name written in two words
    expect(isFullName('أحمد محمد')).toBe(true);
    expect(isFullName('عبد الله سمير')).toBe(true);
  });
  it('fits fully, partly, or not at all', () => {
    expect(nameFit('أحمد محمد', 'أحمد محمد علي')).toBe(2);
    expect(nameFit('احمد محمد على', 'أحمد محمد علي')).toBe(2);
    expect(nameFit('أحمد محمد سيد', 'أحمد محمد علي')).toBe(1);
    expect(nameFit('مصطفى عادل', 'أحمد محمد علي')).toBe(0);
  });
});

describe('joining with a code that two branches use', () => {
  it('the name says which one, whatever link he opened', () => {
    expect(findJoiner(staff, '101', 'أحمد محمد علي', MAIN)).toMatchObject({ person: { id: 'm101' }, ambiguous: false, viaAlt: false });
    expect(findJoiner(staff, '101', 'مصطفى عادل جابر', B2)).toMatchObject({ person: { id: 'b101' }, ambiguous: false });
    expect(findJoiner(staff, '101', 'مصطفى عادل جابر', MAIN)).toMatchObject({ person: { id: 'b101' }, ambiguous: false });
  });
  it('a name that is nobody\'s gets the owner in the branch he is joining, for the caller to refuse', () => {
    const hit = findJoiner(staff, '101', 'حد تاني خالص', B2)!;
    expect(hit.person.id).toBe('b101');
    expect(nameFit('حد تاني خالص', hit.person.name)).toBe(0);
    expect(findJoiner(staff, '999', 'أحمد محمد علي', MAIN)).toBeUndefined();
    expect(findJoiner(staff, '', 'أحمد محمد علي', MAIN)).toBeUndefined();
  });
  it('the same name and code in both branches: the branch he is joining', () => {
    const twice = [p('a', 'محمود سامي', MAIN, ['5']), p('b', 'محمود سامي', B2, ['5'])];
    expect(findJoiner(twice, '5', 'محمود سامي', B2)).toMatchObject({ person: { id: 'b' }, ambiguous: false });
    expect(findJoiner(twice, '5', 'محمود سامي', MAIN)).toMatchObject({ person: { id: 'a' }, ambiguous: false });
    // His record there is taken: still that one (the caller says so), never the other branch's.
    expect(findJoiner([twice[0], { ...twice[1], linked: true }], '5', 'محمود سامي', B2)?.person.id).toBe('b');
  });
  it('the closer name wins over the branch', () => {
    const near = [p('a', 'محمود سامي فهمي', MAIN, ['5']), p('b', 'محمود سامي راضي', B2, ['5'])];
    expect(findJoiner(near, '5', 'محمود سامي فهمي', B2)).toMatchObject({ person: { id: 'a' }, ambiguous: false });
  });
  it('"possible codes": the name picks the person, and two who fit equally go to a manager', () => {
    const maybe = [p('a', 'هاني فتحي', MAIN, ['E-1'], { alt: ['30', '31'] }), p('b', 'رامي سعد', MAIN, ['E-2'], { alt: ['30', '31'] })];
    expect(findJoiner(maybe, '30', 'رامي سعد', MAIN)).toMatchObject({ person: { id: 'b' }, ambiguous: false, viaAlt: true });
    const same = maybe.map((x) => ({ ...x, name: 'هاني فتحي' }));
    expect(findJoiner(same, '30', 'هاني فتحي', MAIN)).toMatchObject({ ambiguous: true, viaAlt: true });
    // One of them took his account already: the other is meant.
    expect(findJoiner([{ ...same[0], linked: true }, same[1]], '30', 'هاني فتحي', MAIN)).toMatchObject({ person: { id: 'b' }, ambiguous: false });
    // And whoever really owns the code comes before a possible owner.
    expect(findJoiner([same[0], p('c', 'هاني فتحي', MAIN, ['30'])], '30', 'هاني فتحي', MAIN)).toMatchObject({ person: { id: 'c' }, ambiguous: false, viaAlt: false });
  });
});

describe('who a row of a file means', () => {
  const both = sheetFinder(staff);
  const mainOnly = sheetFinder(staff.filter((x) => x.branchId === MAIN), staff.filter((x) => x.branchId === B2));

  it('one owner: his code is enough, with his name, a short name or no name', () => {
    expect(mainOnly({ code: '101', name: 'أحمد محمد علي' })).toEqual({ id: 'm101' });
    expect(mainOnly({ code: '101', name: 'أحمد محمد' })).toEqual({ id: 'm101' });
    expect(mainOnly({ code: '101' })).toEqual({ id: 'm101' });
    expect(mainOnly({ code: '7', name: 'كريم حسن' })).toEqual({ id: 'm102' });
    expect(mainOnly({ name: 'كريم حسن' })).toEqual({ id: 'm102' }); // no code at all
    expect(mainOnly({ code: '888', name: 'كريم حسن' })).toEqual({ id: 'm102' }); // a code nobody has
  });
  it('every branch on screen: the name decides, and a code alone is asked about', () => {
    expect(both({ code: '101', name: 'أحمد محمد علي' })).toEqual({ id: 'm101' });
    expect(both({ code: '101', name: 'مصطفى عادل' })).toEqual({ id: 'b101' });
    const alone = both({ code: '101' });
    expect(alone.id).toBeUndefined();
    expect(alone.reason).toBe('الكود ده لاتنين: «أحمد محمد علي» و«مصطفى عادل جابر». اكتب الاسم جنب الكود');
    expect(both({ code: '101', name: 'حمادة' })).toEqual({ reason: 'الكود بتاع «أحمد محمد علي» و«مصطفى عادل جابر»، والاسم مش لحد فيهم' });
  });
  it('the code is one person\'s and the name is somebody else\'s: nobody is guessed', () => {
    expect(mainOnly({ code: '101', name: 'كريم حسن سالم' })).toEqual({ reason: 'الكود بتاع «أحمد محمد علي»، والاسم بتاع «كريم حسن سالم»' });
    expect(both({ code: '102', name: 'أحمد محمد علي' }).id).toBeUndefined();
  });
  it('another branch\'s row never lands on whoever has the same code here', () => {
    expect(mainOnly({ code: '101', name: 'مصطفى عادل جابر' })).toEqual({ reason: 'الاسم من فرع تاني، والكود هنا بتاع «أحمد محمد علي»' });
    expect(mainOnly({ name: 'مصطفى عادل جابر' })).toEqual({ reason: NOT_ON_SITE });
  });
  it('a nickname or another spelling is still him, and the site says so', () => {
    expect(mainOnly({ code: '101', name: 'حمادة' })).toEqual({ id: 'm101', warn: 'الكود بتاع «أحمد محمد علي»' });
    expect(mainOnly({ code: '102', name: 'مصطفى' }).id).toBe('m102'); // a first name alone doesn't point at another branch
    const known = sheetFinder([p('m101', 'أحمد محمد علي', MAIN, ['101'], { aliases: ['حمادة الكابتن'] })]);
    expect(known({ code: '101', name: 'حمادة الكابتن' })).toEqual({ id: 'm101' }); // a name saved for him before
  });
  it('a possible code counts only when nobody else of the branch has it', () => {
    const alt = [p('a', 'هاني فتحي', MAIN, ['E-1'], { alt: ['30'] }), p('b', 'رامي سعد', MAIN, ['E-2'], { alt: ['31', '32'] }), p('c', 'وليد عمر', MAIN, ['E-3'], { alt: ['32'] })];
    const find = sheetFinder(alt);
    expect(find({ code: '30' })).toEqual({ id: 'a' });
    expect(find({ code: '32' })).toEqual({ reason: NOT_ON_SITE });
    expect(find({ code: '32', name: 'وليد عمر' })).toEqual({ id: 'c' }); // by his name
    expect(sheetFinder([...alt, p('d', 'سمير راضي', MAIN, ['30'])])({ code: '30' })).toEqual({ id: 'd' }); // a real owner wins
  });
  it('two people with one name: the job column tells them apart, otherwise it is asked', () => {
    const two = sheetFinder([p('w', 'أحمد عماد', MAIN, ['1'], { positionId: 'waiter' }), p('s', 'أحمد عماد', B2, ['1'], { positionId: 'shisha' })]);
    expect(two({ code: '1', name: 'أحمد عماد', job: 'ويتر' })).toEqual({ id: 'w' });
    expect(two({ code: '1', name: 'أحمد عماد' }).reason).toContain('اختار الفرع من فوق');
  });
});
