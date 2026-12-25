/** The strong questions: real situations worked out from the menu, how the five of a day are put together, and the quality they keep. */
import { describe, it, expect } from 'vitest';
import { MENU_CATEGORIES, MENU_ITEMS } from '../../shared/data/menu2026';
import { KNOWLEDGE, TOPICS } from '../../shared/data/knowledgeBank';
import { dishSituations, SITUATION_FAMILIES, SITUATION_POSITIONS } from '../../shared/dishSituations';
import { allFacts, askOf, factsIn, looksClear, norm, reasonOf, SAYS, WORDS, type Fact } from '../../shared/foodFacts';
import { ALL_LADDERS, ladderQuestions } from '../../shared/captainLadder';
import { factoryQuestions, knowledgeQuestions } from '../../shared/questionFactory';
import { ingredientQuestions } from '../../shared/ingredients';
import { dayTopic } from '../../shared/dayTopic';
import { positionBank, practiceDeck } from '../../shared/promotion';
import { focusMenuIds } from '../../shared/positionFocus';
import { familyOfPosition } from '../../shared/roles';
import { findKnowledge, staffAnswer } from '../../shared/staffHelper';
import { EASY_READ_EXTRA_SECONDS, MAX_QUESTION_SECONDS, MIN_QUESTION_SECONDS, pickDaily, questionSeconds } from '../../shared/daily';
import { mulberry32, type Question } from '../../shared/exam';

const right = (q: Question) => q.choices![q.correct as number];
const isLongest = (choices: string[], r: string) => choices.every((c) => c === r || c.length < r.length);
const share = <T>(list: T[], ok: (x: T) => boolean) => list.filter(ok).length / list.length;
const textOf = (q: Question) => [q.prompt, ...q.choices!, q.explanation, q.say ?? ''].join(' | ');

/** A small opening-night menu of a branch: seven dishes, no prices. */
const OPENING: [id: string, cat: string, ar: string, en: string, desc: string][] = [
  ['tartare', 'starters', 'تارتار سلمون', 'Salmon tartare', 'سلمون، أفوكادو، صويا، سمسم'],
  ['burrata', 'starters', 'سلطة بوراتا', 'Burrata salad', 'جبنة بوراتا، طماطم، ريحان، بيستو'],
  ['risotto', 'mains', 'ريزوتو مشروم', 'Mushroom risotto', 'رز إيطالي، مشروم، جبنة بارميزان، كريمة'],
  ['fillet', 'mains', 'فيليه بصوص الفلفل', 'Beef fillet', 'فيليه بقري، صوص فلفل بالكريمة، بطاطس'],
  ['seabass', 'mains', 'سي باس مشوي', 'Grilled sea bass', 'سمك سي باس، زبدة، ليمون، خضار سوتيه'],
  ['fondant', 'sweets', 'فوندان شوكولاتة', 'Chocolate fondant', 'شوكولاتة، بيض، زبدة، دقيق، آيس كريم فانيليا'],
  ['sorbet', 'sweets', 'سوربيه مانجو', 'Mango sorbet', 'مانجو، مية، سكر'],
];
function withOpening<T>(fn: () => T): T {
  const items = MENU_ITEMS.slice(), cats = MENU_CATEGORIES.slice();
  MENU_CATEGORIES.splice(0, cats.length, ...[['starters', 'المقبلات', 'Starters'], ['mains', 'الأطباق الرئيسية', 'Mains'], ['sweets', 'الحلو', 'Desserts']].map(([id, nameAr, nameEn]) => ({ id, nameAr, nameEn, group: 'food' as const, page: 1 })));
  MENU_ITEMS.splice(0, items.length, ...OPENING.map(([id, categoryId, nameAr, nameEn, descAr]) => ({ id, categoryId, nameAr, nameEn, price: 0, currency: 'EGP' as const, page: 1, descAr })));
  try { return fn(); } finally {
    MENU_ITEMS.splice(0, MENU_ITEMS.length, ...items); MENU_CATEGORIES.splice(0, MENU_CATEGORIES.length, ...cats);
  }
}

describe('dish situations', () => {
  const qs = dishSituations();
  it('thousands of them from the menu, each with one right answer and choices short enough for a phone', () => {
    expect(qs.length).toBeGreaterThan(3000);
    expect(new Set(qs.map((q) => q.id)).size).toBe(qs.length);
    expect(new Set(qs.map((q) => q.topic!.slice(4)))).toEqual(new Set(Object.keys(SITUATION_FAMILIES)));
    const bad = qs.filter((q) => q.choices!.length < 3 || new Set(q.choices).size !== q.choices!.length || typeof right(q) !== 'string' || q.prompt.length > 160 || q.choices!.some((c) => c.length > 110)
      || q.explanation.length < 10 || !q.positions?.length || q.positions.some((p) => !SITUATION_POSITIONS.includes(p)) || /undefined|null|NaN/.test(textOf(q)));
    expect(bad.map((q) => q.id)).toEqual([]);
  });
  it('the answer is not given away by its length', () => {
    expect(share(qs, (q) => isLongest(q.choices!, right(q)))).toBeLessThan(0.35);
    expect(share(qs, (q) => q.choices!.every((c) => c === right(q) || c.length > right(q).length))).toBeLessThan(0.45);
  });
  it('never a price, never a promise that a dish is safe, and it is the captain who talks to the guest', () => {
    expect(qs.filter((q) => /ج\.م|جنيه|بكام/.test(textOf(q))).map((q) => q.id)).toEqual([]);
    expect(qs.filter((q) => /مضمون|أمان تمام|100%/.test(right(q))).map((q) => q.id)).toEqual([]);
    expect(qs.filter((q) => /ويتر/.test(textOf(q))).map((q) => q.id)).toEqual([]);
  });
  it('a lady guest is spoken about as a lady', () => {
    const her = qs.filter((q) => /ضيفة/.test(q.prompt) && !/ضيف(?!ة)/.test(q.prompt));
    expect(her.length).toBeGreaterThan(500);
    expect(her.filter((q) => q.choices!.some((c) => /يقوله(?!ا)|يطمّنه(?!ا)|يسيبه يقرر|لو حس بحاجة/.test(c))).map((q) => q.id)).toEqual([]);
  });
  it('what a dish has is never its own name: «حواوشي لحمة» has gluten, not «حواوشي»', () => {
    const words = (t: string) => norm(t).split(' ').map((w) => w.replace(/^(?:وال|بال|ال)/, '')).filter(Boolean);
    const itself = (name: string, thing: string) => { const own = new Set(words(name)); return words(thing).every((w) => own.has(w)); };
    const bad = qs.filter((q) => {
      const warned = /«([^»]+)»، والكابتن نبّه إن فيه ([^.،]+)/.exec(q.prompt);
      return (warned && itself(warned[1], warned[2])) || [...(q.say ?? '').matchAll(/«([^»]+)» (?:فيه|فيها) ([^.،]+)\. (?:أرشحلك|أتأكدلك)/g)].some((m) => itself(m[1], m[2]));
    });
    expect(bad.map((q) => q.id)).toEqual([]);
  });
  it('the cooks get the food and the bar gets the drinks, as tickets and not as guests', () => {
    const drink = new Set(MENU_CATEGORIES.filter((c) => c.group === 'drinks').map((c) => c.id));
    const isDrink = (q: Question) => drink.has(MENU_ITEMS.find((i) => i.id === q.menuItemId)!.categoryId);
    const cooks = qs.filter((q) => q.positions!.includes('commis_chef')), bar = qs.filter((q) => q.positions!.includes('barista'));
    expect(cooks.length).toBeGreaterThan(700);
    expect(bar.length).toBeGreaterThan(400);
    expect([cooks.some(isDrink), bar.every(isDrink)]).toEqual([false, true]);
    expect([...cooks, ...bar].filter((q) => /الكابتن (?:يعمل|يرشح|يقول|يقترح|يبدأ)/.test(q.prompt)).map((q) => q.id)).toEqual([]);
    // «من غير سكر» on a fresh juice is made, not stopped
    expect(bar.filter((q) => q.id.startsWith('sit_tkt_juice') && q.id.endsWith('_sug')).map((q) => q.id)).toEqual([]);
  });
  it('a branch with a menu of its own gets its own, and nothing of the other menu', () => {
    const printed = MENU_ITEMS.map((i) => i.nameAr).filter((x) => x.length > 5);
    withOpening(() => {
      const own = dishSituations();
      expect(own.length).toBeGreaterThan(40);
      const ids = new Set(OPENING.map((d) => d[0]));
      expect(own.every((q) => ids.has(q.menuItemId!))).toBe(true);
      const names = new Set(OPENING.map((d) => d[2]));
      expect(own.filter((q) => printed.some((p) => !names.has(p) && textOf(q).includes(`«${p}»`))).map((q) => q.id)).toEqual([]);
      // each allergy is asked about the dishes of this menu that really have it
      const asked = (re: RegExp) => new Set(own.filter((q) => q.id.startsWith('sit_alg_') && re.test(q.prompt)).map((q) => q.menuItemId));
      expect(asked(/حساسية سمسم/)).toEqual(new Set(['tartare']));
      expect(asked(/حساسية بيض/)).toEqual(new Set(['fondant']));
      expect(asked(/حساسية ألبان/)).toEqual(new Set(['burrata', 'risotto', 'fillet', 'seabass', 'fondant']));
    });
  });
  it('an approved recipe wins over the printed one', () => {
    const before = withOpening(() => dishSituations().some((q) => q.menuItemId === 'sorbet' && /مكسرات/.test(q.prompt) && q.id.startsWith('sit_alg_')));
    const now = withOpening(() => dishSituations({ sorbet: 'مانجو، سكر، فستق' }).filter((q) => q.menuItemId === 'sorbet' && /مكسرات/.test(q.prompt)));
    expect([before, now.length > 0]).toEqual([false, true]);
    // «سوربيه» ends like a feminine word and is not one
    expect(now.find((q) => q.id.startsWith('sit_clm_'))!.prompt).toContain('مفيهوش مكسرات');
  });
});

describe('what is in the food', () => {
  it('what is often there but not on the menu is a doubt, not a «clear» dish', () => {
    const doubts: [text: string, fact: Fact][] = [['عجينة فطير، تفاح، قرفة', 'dairy'], ['رقاق، لحمة مفرومة', 'dairy'], ['فول مدمس، زيت', 'sesame'], ['بسبوسة', 'sesame'], ['عدس، جزر، شوربة', 'meat'], ['شاورما فراخ', 'sesame'], ['بيستو', 'dairy']];
    for (const [text, fact] of doubts) { const f = factsIn(text); expect([text, f.has.has(fact), f.maybe.has(fact)]).toEqual([text, false, true]); }
    // beans that never see tahini stay out of it
    expect(['فول مدشوش، كزبرة', 'فول صويا', 'فول حراتي'].map((t) => factsIn(t).maybe.has('sesame'))).toEqual([false, false, false]);
    expect(allFacts().filter((d) => /فطير|رقاق/.test(d.item.nameAr) && looksClear(d, ['dairy'])).map((d) => d.item.nameAr)).toEqual([]);
  });
  it('the question to the kitchen settles the very thing the guest asked about, and says why', () => {
    const same: Partial<Record<Fact, RegExp>> = { sesame: /طحينة/, dairy: /بارميزان/ };
    const left = WORDS.flatMap((w) => w.maybe.filter((f) => f !== 'caffeine' && f !== 'sugar').filter((f) => {
      const ask = askOf(w, f);
      return !reasonOf(w, f) || !(/إيه/.test(ask) || SAYS[f].test(ask) || same[f]?.test(ask));
    }).map((f) => `${w.label}: ${f}`));
    expect(left).toEqual([]);
  });
});

describe('the time of a question follows its length', () => {
  const q = (prompt: string, choices: string[] = []) => ({ prompt, choices });
  it('short ones get the least, long ones more, and never over the most', () => {
    expect(questionSeconds(q('صح ولا غلط؟'))).toBe(MIN_QUESTION_SECONDS);
    expect(questionSeconds(q('س'.repeat(200), ['ج'.repeat(40), 'ج'.repeat(40)]))).toBe(34);
    expect(questionSeconds(q('س'.repeat(2000)))).toBe(MAX_QUESTION_SECONDS);
    expect(questionSeconds(q('صح ولا غلط؟'), true)).toBe(MIN_QUESTION_SECONDS + EASY_READ_EXTRA_SECONDS);
  });
  it('the five of a day are about two minutes of answering', () => {
    const bank = [...ladderQuestions(), ...dishSituations(), ...knowledgeQuestions()];
    for (let s = 1; s <= 20; s++) {
      const { questions } = pickDaily(bank, 'captain', new Set(), mulberry32(s), 5, { positionId: 'captain', ladderLevel: 1 + (s % 5) });
      expect(questions.reduce((n, x) => n + x.seconds!, 0)).toBeLessThanOrEqual(180);
    }
  });
});

describe('the five questions of a day', () => {
  const general = [...dishSituations(), ...factoryQuestions(), ...ingredientQuestions()];
  const bank = [...ladderQuestions(), ...general];
  const byId = new Map(bank.map((q) => [q.id, q]));
  const day = (positionId: string, seed: number, more: Parameters<typeof pickDaily>[5] = {}, recent = new Set<string>()) =>
    pickDaily(bank, familyOfPosition(positionId), recent, mulberry32(seed), 5, { positionId, ladderLevel: 2, ...more }).key.map((k) => byId.get(k.qid)!);

  it('the floor: three from his ladder, one real situation with a dish, and the topic of the day', () => {
    const dayQid = dayTopic('2026-12-26', 'service')!.qid;
    for (const p of ['captain', 'waiter', 'supervisor', 'host']) for (let s = 1; s <= 15; s++) {
      const qs = day(p, s, { dayQid });
      expect(qs).toHaveLength(5);
      expect(qs.filter((q) => q.source === 'ladder')).toHaveLength(3);
      expect(qs.filter((q) => q.source === 'situation')).toHaveLength(1);
      expect(qs.filter((q) => q.id === dayQid)).toHaveLength(1);
      expect(qs.every((q) => !q.positions?.length || q.positions.includes(p))).toBe(true);
    }
  });
  it('the kitchen and the bar: three from their ladder and a ticket from their own part of the menu, never the guest\'s side', () => {
    const dayQid = dayTopic('2026-12-26', 'haccp')!.qid;
    for (const [p, ladder] of [['commis_chef', 'k'], ['feteer_maker', 'p'], ['barista', 'b'], ['bartender', 'm']] as const) for (let s = 1; s <= 10; s++) {
      const qs = day(p, s, { dayQid, menuIds: focusMenuIds(p) });
      expect(qs.filter((q) => q.id.startsWith(`lad_${ladder}`))).toHaveLength(3);
      const [sit] = qs.filter((q) => q.source === 'situation');
      expect(/ضيف قال|الكابتن يعمل إيه|الكابتن يرشح/.test(sit.prompt)).toBe(false);
      expect(MENU_CATEGORIES.find((c) => c.id === MENU_ITEMS.find((i) => i.id === sit.menuItemId)!.categoryId)!.group === 'drinks').toBe(p === 'barista' || p === 'bartender');
    }
  });
  it('a month brings a new situation every day, of a different kind each time', () => {
    const seen: string[] = [];
    for (let d = 1; d <= 30; d++) seen.push(day('captain', 100 + d, {}, new Set(seen.slice(-14))).find((q) => q.source === 'situation')!.id);
    expect(new Set(seen).size).toBe(30);
    const kind = (id: string) => id.split('_')[1];
    for (let i = 7; i <= 30; i++) expect(new Set(seen.slice(i - 7, i).map(kind)).size).toBe(7);
  });
  it('one he got wrong comes back, and only then', () => {
    const wrong = dishSituations().find((q) => q.positions!.includes('captain'))!.id;
    const recent = new Set([wrong]);
    for (let s = 1; s <= 20; s++) {
      expect(day('captain', s, { retry: [wrong] }, recent).map((q) => q.id)).toContain(wrong);
      expect(day('captain', s, {}, recent).map((q) => q.id)).not.toContain(wrong);
    }
  });
  it('a beginner gets the easy ones first, the top level never does', () => {
    const levels = (ladderLevel: number) => Array.from({ length: 80 }, (_, s) => day('captain', s + 1, { ladderLevel }).find((q) => q.source === 'situation')!.difficulty);
    expect(share(levels(1), (d) => d === 3)).toBeLessThan(0.3);
    const top = levels(5);
    expect(share(top, (d) => d === 1)).toBe(0);
    expect(share(top, (d) => d === 3)).toBeGreaterThan(0.5);
  });
});

describe('practice and promotion follow the branch on screen', () => {
  it('another menu builds its own bank, and coming back gives the first one again', () => {
    const dishes = (qs: Question[]) => new Set(qs.map((q) => q.menuItemId).filter(Boolean));
    const main = dishes(positionBank('captain'));
    expect(main.has('tartare')).toBe(false);
    const own = withOpening(() => ({ bank: dishes(positionBank('captain')), factory: dishes(factoryQuestions()) }));
    expect([...own.bank].every((id) => OPENING.some((d) => d[0] === id))).toBe(true);
    expect([...own.factory].every((id) => OPENING.some((d) => d[0] === id))).toBe(true);
    expect(own.bank.size).toBeGreaterThan(4);
    expect(dishes(positionBank('captain'))).toEqual(main);
  });
  it('half of the practice is real situations, for the floor, the kitchen and the bar', () => {
    for (let s = 1; s <= 10; s++) for (const p of ['captain', 'commis_chef', 'barista']) {
      const deck = practiceDeck(positionBank(p), mulberry32(s));
      expect([deck.length, deck.filter((q) => q.source === 'situation').length], p).toEqual([10, 5]);
    }
  });
});

describe('the ladders of the floor, the kitchen and the bar', () => {
  it('have enough for months, and the answer is not the longest one', () => {
    for (const [id, n] of [['captain', 160], ['waiter', 100], ['supervisor', 80], ['host', 80], ['kitchen', 100], ['pastry', 80], ['bar', 100], ['mix', 80]] as const) {
      const rows = ALL_LADDERS.find((t) => t.id === id)!.q;
      expect(rows).toHaveLength(n);
      for (const l of [1, 2, 3, 4, 5]) expect(rows.filter((r) => r[1] === l)).toHaveLength(n / 5);
      expect(share(rows, (r) => isLongest(r[3], r[3][0])), id).toBeLessThan(0.4);
    }
  });
});

describe('the topics of the day', () => {
  const main = TOPICS.filter((t) => !t.id.startsWith('steward')).map((t) => t.id);
  it('32 situations a topic, with an answer that length does not give away', () => {
    for (const t of main) {
      expect(KNOWLEDGE[t], t).toHaveLength(32);
      expect(share(KNOWLEDGE[t], (r) => isLongest([r[2], ...r[3]], r[2])), t).toBeLessThan(0.5);
    }
    expect(share(main.flatMap((t) => KNOWLEDGE[t]), (r) => isLongest([r[2], ...r[3]], r[2]))).toBeLessThan(0.3);
  });
  it('many end with a sentence he can say, and it reaches the question and the shift topic', () => {
    expect(main.flatMap((t) => KNOWLEDGE[t]).filter((r) => r[5]).length).toBeGreaterThan(150);
    const qs = knowledgeQuestions();
    expect(qs.filter((q) => q.say).length).toBeGreaterThan(150);
    const days = Array.from({ length: 31 }, (_, i) => dayTopic(`2026-12-${String(i + 1).padStart(2, '0')}`, 'english')!);
    expect(days.every((d) => !!d.say)).toBe(true);
  });
  it('the captain is the one with the guest, food comes from the left and drinks from the right', () => {
    const rows = TOPICS.flatMap((t) => KNOWLEDGE[t.id]);
    expect(rows.filter((r) => /ويتر/.test(r.flat().join(' '))).map((r) => r[1])).toEqual([]);
    const sides = rows.filter((r) => /ناحية|يمين|شمال/.test(r[1]) && /بتقدّم|بيتقدّم|بتنزّل|تقديم/.test(r[1]));
    expect(sides.filter((r) => /مشروب|كوباية|مية|شاي|قهوة/.test(r[1]) && !/يمين/.test(r[2])).map((r) => r[1])).toEqual([]);
    expect(sides.filter((r) => /طبق|أكل/.test(r[1]) && !/مشروب/.test(r[1]) && !/شمال/.test(r[2])).map((r) => r[1])).toEqual([]);
  });
});

describe('the staff assistant finds them in his own words', () => {
  const first = (q: string) => findKnowledge(q)[0];
  it('by the word that matters, not by the common ones', () => {
    expect(first('حرق زيت').correct).toMatch(/مية جارية/);
    expect(first('fifo').explanation).toContain('FIFO');
    expect(first('درجة حرارة التلاجة كام').explanation).toContain('5 درجات');
    expect(first('المشروب من اليمين ولا الشمال').correct).toContain('يمينه');
    expect(findKnowledge('ضيف')).toEqual([]);
    expect(findKnowledge('عندي امتحان بكرة')).toEqual([]);
  });
  it('an emergency number is the first thing he reads', () => {
    const a = staffAnswer('رقم المطافي كام؟', { firstName: 'سيد' } as never).text;
    expect(a).toMatch(/الإسعاف 123[^]*المطافي 180[^]*النجدة 122[^]*الغاز 129/);
    expect(a).not.toContain('❓');
  });
  it('ends with the sentence to say when there is one', () => {
    expect(staffAnswer('الاكل اتاخر على ضيف', { firstName: 'سيد' } as never).text).toContain('💬 قول كده:');
  });
});
