/**
 * Weekly mission ("مهمة الأسبوع"): one topic for the whole team each week (Saturday → Friday).
 * The employee studies the topic's short lessons, then takes a short timed quiz (best of 2 attempts).
 * Its score is part of the monthly KPI, so learning outside the daily drill counts too.
 */
import { TOPICS, STEWARD_TOPIC, topicById, knowledgeRows, type Topic, type KnowledgeQuestion } from './data/knowledgeBank';
import { isStewardSection } from './roles';
import { weekStart } from './competition';
import { monthDays, monthKey } from './dates';
import { addDays } from './srs';

export const MISSION_QUESTIONS = 8;
export const MISSION_SECONDS = 30;
export const MISSION_ATTEMPTS = 2;
/** First week that counts in the KPI (missions launched this week). */
export const MISSION_LAUNCH_WEEK = '2026-12-05';

const weekIndex = (week: string) => Math.round((Date.parse(`${week}T12:00:00Z`) - Date.parse(`${MISSION_LAUNCH_WEEK}T12:00:00Z`)) / (7 * 86400000));

/** The topic of the week: rotates through all topics, skipping the month's challenge theme (it is already in the daily drill). */
export function missionTopic(week: string, themeTopic?: string | null, positionId?: string | null): Topic {
  // Stewards rotate through their own topics: their craft, hygiene, safety, teamwork.
  const pool = isStewardSection(positionId)
    ? [STEWARD_TOPIC, ...(['haccp', 'safety', 'team'] as const).map((id) => topicById(id)!)]
    : TOPICS.filter((t) => t.id !== themeTopic);
  const i = ((weekIndex(week) % pool.length) + pool.length) % pool.length;
  return pool[i];
}

/** The study material of a topic: every fact with its right answer and why. */
export function missionLessons(topicId: string): KnowledgeQuestion[] {
  return knowledgeRows().filter((r) => r.topic === topicId);
}

/** The week a date belongs to, and the KPI month it counts in (the month its Saturday is in). */
export const missionWeek = (date: string) => weekStart(date);
export const missionMonth = (week: string) => monthKey(week);
export const weekEnd = (week: string) => addDays(week, 6);

/** Weeks whose mission counts in this month's KPI, up to today (a week counts once it has started). */
export function expectedMissionWeeks(month: string, today: string): string[] {
  const weeks = new Set<string>();
  for (const d of monthDays(month)) {
    if (d > today) break;
    const w = weekStart(d);
    if (w >= MISSION_LAUNCH_WEEK && w <= today && monthKey(w) === month) weeks.add(w);
  }
  return [...weeks].sort();
}
