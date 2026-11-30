/**
 * Spaced repetition (SM-2 variant) for menu flashcards — PRACTICE data only.
 * Never used for official KPI scores.
 */
export type Grade = 0 | 1 | 2 | 3; // 0 again, 1 hard, 2 good, 3 easy

export interface CardState {
  ease: number;
  intervalDays: number;
  reps: number;
  lapses: number;
  due: string; // YYYY-MM-DD
  seen: number;
  correct: number;
  lastGrade?: Grade;
  lastReviewed?: string;
  /** Rolling window of last outcomes (1 = correct). */
  recent: number[];
}

export const newCard = (today: string): CardState => ({
  ease: 2.5, intervalDays: 0, reps: 0, lapses: 0, due: today, seen: 0, correct: 0, recent: [],
});

export function addDays(date: string, days: number): string {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function review(card: CardState, grade: Grade, today: string): CardState {
  const c: CardState = { ...card, recent: [...(card.recent ?? []), grade >= 2 ? 1 : 0].slice(-8) };
  c.seen += 1;
  c.lastGrade = grade;
  c.lastReviewed = today;
  if (grade >= 2) c.correct += 1;
  if (grade === 0) {
    c.lapses += 1;
    c.reps = 0;
    c.intervalDays = 0; // see again today
    c.ease = Math.max(1.3, c.ease - 0.2);
  } else {
    c.reps += 1;
    if (grade === 1) c.ease = Math.max(1.3, c.ease - 0.15);
    if (grade === 3) c.ease = Math.min(3.0, c.ease + 0.15);
    if (c.reps === 1) c.intervalDays = grade === 1 ? 1 : grade === 3 ? 3 : 1;
    else if (c.reps === 2) c.intervalDays = grade === 1 ? 2 : grade === 3 ? 7 : 4;
    else c.intervalDays = Math.round(c.intervalDays * (grade === 1 ? 1.2 : c.ease) * (grade === 3 ? 1.3 : 1));
  }
  c.due = addDays(today, c.intervalDays);
  return c;
}

/** An item is "weak" when it was repeatedly answered incorrectly. */
export function isWeak(card?: CardState): boolean {
  if (!card || card.seen < 2) return false;
  const recent = card.recent ?? [];
  const recentAcc = recent.length ? recent.reduce((a, b) => a + b, 0) / recent.length : 1;
  return card.lapses >= 2 || recentAcc < 0.6;
}

export function isMastered(card?: CardState): boolean {
  if (!card) return false;
  const recent = card.recent ?? [];
  return card.reps >= 3 && card.intervalDays >= 7 && recent.slice(-3).every((x) => x === 1);
}

export function masteryPercent(cards: Record<string, CardState>, itemIds: string[]): number {
  if (!itemIds.length) return 0;
  const m = itemIds.filter((id) => isMastered(cards[id])).length;
  return Math.round((m / itemIds.length) * 100);
}

/**
 * Builds a review queue: due weak items first, then other due items, then new items,
 * shuffled within each bucket (randomized review).
 */
export function buildQueue(
  itemIds: string[],
  cards: Record<string, CardState>,
  today: string,
  opts: { limit?: number; newLimit?: number; rand?: () => number } = {},
): string[] {
  const rand = opts.rand ?? Math.random;
  const shuffle = <T,>(a: T[]) => {
    const x = [...a];
    for (let i = x.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [x[i], x[j]] = [x[j], x[i]];
    }
    return x;
  };
  const dueWeak: string[] = [], due: string[] = [], fresh: string[] = [];
  for (const id of itemIds) {
    const c = cards[id];
    if (!c) fresh.push(id);
    else if (c.due <= today) (isWeak(c) ? dueWeak : due).push(id);
  }
  const queue = [...shuffle(dueWeak), ...shuffle(due), ...shuffle(fresh).slice(0, opts.newLimit ?? 10)];
  return queue.slice(0, opts.limit ?? 30);
}
