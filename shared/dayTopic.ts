/**
 * "موضوع اليوم": one knowledge point the whole team learns on the same day (the hotels' daily
 * line-up idea). It is a question of the month's theme topic, the same for everyone that day:
 * it comes in every employee's daily training, and the supervisor sees it with its answer
 * to say in the shift meeting. Different every day of the month (topics have 30+ questions).
 */
import { KNOWLEDGE, topicById, type TopicId } from './data/knowledgeBank';

function hash(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

export interface DayTopic { qid: string; topicId: TopicId; topicAr: string; prompt: string; answer: string; explanation: string; /** A ready sentence to say in that moment. */ say?: string }

/** Today's shared question for a theme topic (date = YYYY-MM-DD). */
export function dayTopic(date: string, topicId: TopicId): DayTopic | null {
  const rows = KNOWLEDGE[topicId];
  const t = topicById(topicId);
  if (!rows?.length || !t) return null;
  const day = Number(date.slice(8, 10)) || 1;
  // Walk the topic in order from a month-specific start: no repeat inside one month.
  const i = (hash(`${topicId}:${date.slice(0, 7)}`) + day - 1) % rows.length;
  const [, prompt, answer, , explanation, say] = rows[i];
  return { qid: `kb_${topicId}_${i}`, topicId, topicAr: t.nameAr, prompt, answer, explanation, ...(say ? { say } : {}) };
}
