/**
 * Captain ladder («سلّم الكابتن»): hotel-standard situations in 5 levels, from the first week on the floor to the
 * captain who runs a whole section. Each captain trains at his own level; good days move him up, bad ones move
 * him down. No memorising prices: every question is a real moment with the guest, and the wrong choices are the
 * mistakes people really make. The captain (الكابتن) is the one who talks to the guest and takes the order.
 * Written from common hotel F&B service standards (sequence of service, guest recovery, allergen handling,
 * section management); not an official certification of any body.
 */
import type { Question } from './exam';
import { LADDER_TRACKS, type LadderTrack } from './ladderTracks';
import { CAPTAIN_Q } from './ladderCaptain';

export const LADDER_LEVELS = [
  { level: 1, ar: 'مبتدئ', hint: 'أساسيات الخدمة الصح' },
  { level: 2, ar: 'أساسي', hint: 'الطلب والحساسية والاقتراح' },
  { level: 3, ar: 'محترف', hint: 'الشكاوى وقراية الضيف' },
  { level: 4, ar: 'متقدم', hint: 'الزحمة والمطبخ والمواقف الصعبة' },
  { level: 5, ar: 'خبير', hint: 'قرارات القائد على الفلور' },
] as const;
export type LadderLevel = 1 | 2 | 3 | 4 | 5;
/** Ladder questions in each daily training (the rest stays menu, scenarios and his weak skills). */
export const LADDER_PER_DAY = 3;
/** Situations take longer to read than a menu question: captains get these extra seconds per question. */
export const LADDER_EXTRA_SECONDS = 8;
const LADDER_WINDOW = 3;
const UP_AT = 80;
const DOWN_BELOW = 50;

const CAPTAIN: LadderTrack = { id: 'captain', titleAr: 'سلّم الكابتن', positions: ['captain'], hints: LADDER_LEVELS.map((l) => l.hint) as LadderTrack['hints'], q: CAPTAIN_Q };
/** Every position's ladder: the captain's questions are in ladderCaptain.ts, the rest of the floor in ladderFloorTeam.ts, the others in ladderTracks.ts. */
export const ALL_LADDERS: LadderTrack[] = [CAPTAIN, ...LADDER_TRACKS];
export const LADDER_POSITIONS = ALL_LADDERS.flatMap((t) => t.positions);
export const ladderOf = (positionId?: string | null) => (positionId ? ALL_LADDERS.find((t) => t.positions.includes(positionId)) ?? null : null);

/** The skill each ladder counts toward on the skill map. */
const TRACK_SKILL: Record<string, string> = { supervisor: 'leadership', bar: 'bar', kitchen: 'kitchen', steward: 'haccp', cashier: 'pos', shisha: 'operations' };

export const ladderQuestions = (): Question[] => ALL_LADDERS.flatMap((t) => t.q.map(([id, level, prompt, choices, explanation, say]): Question => ({
  id, type: 'mcq', roles: ['all'], positions: t.positions, competency: TRACK_SKILL[t.id] ?? 'service', difficulty: level <= 1 ? 1 : level <= 3 ? 2 : 3, level,
  prompt, choices, correct: 0, explanation, ...(say ? { say } : {}), reference: `${t.titleAr} – المستوى ${level} (${LADDER_LEVELS[level - 1].ar}: ${t.hints[level - 1]})`,
  status: 'draft', author: `system:ladder-${t.id}`, lastReviewedAt: null, source: 'ladder',
  stats: { attempts: 0, correct: 0, choiceCounts: choices.map(() => 0) },
})));

export const isLadderQid = (qid: string) => qid.startsWith('lad_');
export const ladderName = (lv: number) => LADDER_LEVELS[Math.min(5, Math.max(1, lv)) - 1].ar;

/** Where a captain starts: from his training so far (new = level 1). */
export function startLevel(days: number, correct: number, total: number): LadderLevel {
  const acc = total ? (correct / total) * 100 : 0;
  if (days >= 10 && acc >= 85) return 3;
  if (days >= 5 && acc >= 70) return 2;
  return 1;
}

/** After a day: his ladder answers of the last days decide if he moves up or down one level. */
export function nextLadder(level: LadderLevel, hist: number[], todayPct: number | null): { level: LadderLevel; hist: number[]; moved: -1 | 0 | 1 } {
  if (todayPct == null) return { level, hist, moved: 0 };
  const h = [...hist, todayPct].slice(-LADDER_WINDOW);
  if (h.length < LADDER_WINDOW) return { level, hist: h, moved: 0 };
  const avg = h.reduce((a, b) => a + b, 0) / h.length;
  if (avg >= UP_AT && level < 5) return { level: (level + 1) as LadderLevel, hist: [], moved: 1 };
  if (avg < DOWN_BELOW && level > 1) return { level: (level - 1) as LadderLevel, hist: [], moved: -1 };
  return { level, hist: h, moved: 0 };
}
