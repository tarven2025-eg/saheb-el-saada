import { describe, it, expect } from 'vitest';
import { ladderQuestions, nextLadder, startLevel, LADDER_LEVELS, ALL_LADDERS, ladderOf } from '../../shared/captainLadder';
import { pickDaily } from '../../shared/daily';
import { generateMenuQuestions } from '../../shared/menuQuestions';

const rand = (seed = 7) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

describe('captain ladder', () => {
  it('every ladder has at least 8 distinct questions per level, 4 different choices each', () => {
    const qs = ladderQuestions();
    expect(new Set(qs.map((q) => q.id)).size).toBe(qs.length);
    for (const t of ALL_LADDERS) for (const l of LADDER_LEVELS) expect(t.q.filter((q) => q[1] === l.level).length, `${t.id} L${l.level}`).toBeGreaterThanOrEqual(8);
    expect(qs.every((q) => q.choices?.length === 4 && new Set(q.choices).size === 4)).toBe(true);
    // a position belongs to one ladder only
    const ps = ALL_LADDERS.flatMap((t) => t.positions);
    expect(new Set(ps).size).toBe(ps.length);
  });
  it('each main position gets its own ladder', () => {
    for (const [pos, id] of [['waiter', 'waiter'], ['steward', 'steward'], ['shisha', 'shisha'], ['barista', 'bar'], ['feteer_maker', 'pastry'], ['commis_chef', 'kitchen'], ['bartender', 'mix'], ['cashier', 'cashier'], ['host', 'host'], ['supervisor', 'supervisor'], ['captain', 'captain']])
      expect(ladderOf(pos)?.id).toBe(id);
    const bank = [...generateMenuQuestions(), ...ladderQuestions()];
    const s = pickDaily(bank, 'support', new Set(), rand(3), 5, { positionId: 'steward', ladderLevel: 1 });
    expect(s.key.filter((k) => k.qid.startsWith('lad_st')).length).toBe(3);
    expect(s.key.some((k) => k.qid.startsWith('lad_c'))).toBe(false);
  });
  it('moves up after 3 strong days, down after 3 weak ones, stays otherwise', () => {
    let s = { level: 2 as const, hist: [] as number[] };
    let n = nextLadder(s.level, s.hist, 100); n = nextLadder(n.level, n.hist, 67); n = nextLadder(n.level, n.hist, 100);
    expect(n).toMatchObject({ level: 3, moved: 1, hist: [] });
    n = nextLadder(3, [], 33); n = nextLadder(n.level, n.hist, 0); n = nextLadder(n.level, n.hist, 33);
    expect(n).toMatchObject({ level: 2, moved: -1 });
    expect(nextLadder(1, [0, 0], 0).level).toBe(1);
    expect(nextLadder(5, [100, 100], 100).level).toBe(5);
    expect(nextLadder(3, [70], 60).moved).toBe(0);
  });
  it('start level follows past training', () => {
    expect(startLevel(0, 0, 0)).toBe(1);
    expect(startLevel(6, 75, 100)).toBe(2);
    expect(startLevel(12, 90, 100)).toBe(3);
  });
  it('a captain gets 2 questions at his level and 1 above; others get none', () => {
    const bank = [...generateMenuQuestions(), ...ladderQuestions()];
    const { key } = pickDaily(bank, 'captain', new Set(), rand(), 5, { positionId: 'captain', ladderLevel: 2 });
    const lad = key.map((k) => bank.find((q) => q.id === k.qid)!).filter((q) => q.source === 'ladder');
    expect(lad.map((q) => q.level).sort()).toEqual([2, 2, 3]);
    const w = pickDaily(bank, 'waiter', new Set(), rand(), 5, { positionId: 'waiter', ladderLevel: 2 });
    expect(w.key.some((k) => /^lad_c\d/.test(k.qid))).toBe(false);
  });
});
