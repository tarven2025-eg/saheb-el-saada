/**
 * Monthly challenge ("تحدي الشهر"): a fresh goal every month so the team keeps training after
 * finishing the academy. Each month has a theme topic from the knowledge bank (one question of it
 * comes every day), a target of training days and a minimum accuracy, and a prize the manager sets.
 */
import { TOPICS, topicById, type TopicId } from './data/knowledgeBank';

export interface ChallengeConfig { targetDays: number; minAccuracy: number; prizeAr: string; topic: TopicId | 'auto' }
export const DEFAULT_CHALLENGE: ChallengeConfig = { targetDays: 20, minAccuracy: 80, prizeAr: '', topic: 'auto' };

export function withChallengeDefaults(v?: Partial<ChallengeConfig> | null): ChallengeConfig {
  const c = { ...DEFAULT_CHALLENGE, ...(v ?? {}) };
  return {
    targetDays: Math.min(31, Math.max(1, Math.round(Number(c.targetDays) || DEFAULT_CHALLENGE.targetDays))),
    minAccuracy: Math.min(100, Math.max(0, Math.round(Number(c.minAccuracy) || 0))),
    prizeAr: String(c.prizeAr ?? '').slice(0, 200),
    topic: c.topic === 'auto' || topicById(c.topic) ? c.topic : 'auto',
  };
}

/** The month's theme: the manager's pick, or the next topic in turn (changes every month by itself). */
export function themeOf(month: string, cfg: ChallengeConfig) {
  if (cfg.topic !== 'auto') return topicById(cfg.topic)!;
  const [y, m] = month.split('-').map(Number);
  return TOPICS[(y * 12 + (m - 1)) % TOPICS.length];
}

export interface ChallengeProgress { days: number; correct: number; total: number; accuracy: number; won: boolean; pct: number }
export function challengeProgress(days: number, correct: number, total: number, cfg: ChallengeConfig): ChallengeProgress {
  const accuracy = total ? Math.round((correct / total) * 100) : 0;
  const won = days >= cfg.targetDays && accuracy >= cfg.minAccuracy;
  return { days, correct, total, accuracy, won, pct: Math.min(100, Math.round((days / cfg.targetDays) * 100)) };
}
