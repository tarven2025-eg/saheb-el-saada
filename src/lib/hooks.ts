import { setRecipeNotes } from '@shared/ingredients';
import { useEffect, useMemo, useRef, useState } from 'react';
import { doc, onSnapshot, collection, query, where, type QueryConstraint, getDocs, setDoc, serverTimestamp } from 'firebase/firestore';
import { db, errorMessage, tp, getCurrentBranch } from './firebase';
import { BRANCH_FILTERED } from '@shared/branchScope';
import { branchSettingPath, contentState, useContentVersion, getViewBranch } from './tenantMenu';
import { bankOf, type ExamTemplate, type Question } from '@shared/exam';
import { branchShifts, type ShiftDef } from '@shared/attendance';
import { MENU_ITEMS } from '@shared/data/menu2026';
import { DEFAULT_BRANCH } from '@shared/roles';
const MAIN_BRANCH_ID = DEFAULT_BRANCH.id;
import { useAuth } from './auth';
import { mergeMenu, type MenuOverride, type MergedMenuItem } from '@shared/menuInsights';
import { DEFAULT_BILLING_POLICY, type BillingPolicy } from '@shared/billing';
import { withKpiDefaults, type KpiConfig } from '@shared/kpi';
import { DEFAULT_PROFILE, withProfileDefaults, type RestaurantProfile } from '@shared/profile';
import { useFeaturesOff } from './platformConfig';
import type { TrainingProgressDoc } from '@shared/types';
import { applyXp } from '@shared/gamification';
import { localDate, monthKey } from '@shared/dates';
import { nextStreak } from '@shared/nudges';
import { addDays } from '@shared/srs';

export type WithId<T> = T & { id: string };

/** A branch manager may only list his branch's people and records (the database rules check this filter). */
function scoped(path: string, constraints: QueryConstraint[]) {
  const br = getCurrentBranch();
  return br && BRANCH_FILTERED.includes(path) ? [where('branchId', '==', br), ...constraints] : constraints;
}

/** A manager looking at one branch sees only that branch's people and records (no branch = the main one). */
function onScreen(path: string) {
  const vb = BRANCH_FILTERED.includes(path) ? getViewBranch() : null;
  return (d: object) => { const b = (d as { branchId?: unknown }).branchId; return !vb || ((typeof b === 'string' && b) || MAIN_BRANCH_ID) === vb; };
}

export function useDocData<T>(path: string | null) {
  const [data, setData] = useState<WithId<T> | null>(null);
  const [loading, setLoading] = useState(!!path);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!path) { setData(null); setLoading(false); return; }
    setLoading(true);
    return onSnapshot(doc(db, tp(path)), (s) => { setData(s.exists() ? ({ id: s.id, ...(s.data() as T) }) : null); setLoading(false); setError(null); },
      (e) => { setError(errorMessage(e)); setLoading(false); });
  }, [path]);
  return { data, loading, error };
}

/** Live collection query. `key` must change whenever constraints change. */
export function useCollection<T>(path: string | null, constraints: QueryConstraint[], key: string) {
  const contentV = useContentVersion();
  const [data, setData] = useState<WithId<T>[]>([]);
  const [loading, setLoading] = useState(!!path);
  const [error, setError] = useState<string | null>(null);
  const cRef = useRef(constraints);
  cRef.current = constraints;
  useEffect(() => {
    if (!path) { setData([]); setLoading(false); return; }
    setLoading(true);
    const keep = onScreen(path);
    return onSnapshot(query(collection(db, tp(path)), ...scoped(path, cRef.current)), (s) => { setData(s.docs.map((d) => ({ id: d.id, ...(d.data() as T) })).filter(keep)); setLoading(false); setError(null); },
      (e) => { setError(errorMessage(e)); setLoading(false); });
  }, [path, key, contentV]);
  return { data, loading, error };
}

export async function fetchAll<T>(path: string, constraints: QueryConstraint[] = []): Promise<WithId<T>[]> {
  const keep = onScreen(path);
  const s = await getDocs(query(collection(db, tp(path)), ...scoped(path, constraints)));
  return s.docs.map((d) => ({ id: d.id, ...(d.data() as T) })).filter(keep);
}

export function useMenu(): { items: MergedMenuItem[]; overrides: Record<string, MenuOverride>; loading: boolean } {
  const { data, loading } = useCollection<MenuOverride>('menuOverrides', [], 'all');
  const overrides = useMemo(() => Object.fromEntries(data.map((d) => [d.id, d])), [data]);
  const items = useMemo(() => mergeMenu(overrides), [overrides]);
  // Approved recipes feed every ingredient question and card on this device.
  useMemo(() => setRecipeNotes(Object.fromEntries(data.map((d) => [d.id, d.ingredientsNoteAr]))), [data]);
  return { items, overrides, loading };
}

/** The question bank of the branch on screen: its own when it has a menu of its own (see bankOf). */
export function useQuestionBank(constraints: QueryConstraint[], key: string) {
  const { data, loading } = useCollection<Question>('questionBank', constraints, key);
  const { own, branch, version } = contentState();
  return { loading, data: useMemo(() => bankOf(data, own ? branch : null, MENU_ITEMS), [data, version]) }; // eslint-disable-line react-hooks/exhaustive-deps
}

/** The exams made for that question bank. */
export function useExamTemplates(constraints: QueryConstraint[], key: string) {
  const { data, loading } = useCollection<ExamTemplate & { branchId?: string }>('examTemplates', constraints, key);
  const { own, branch, version } = contentState();
  return { loading, data: useMemo(() => data.filter((t) => (t.branchId || null) === (own ? branch : null)), [data, version]) }; // eslint-disable-line react-hooks/exhaustive-deps
}

/** The shift times of a branch (none given = the branch on screen). */
export function useShifts(branch?: string | null) {
  const { data, loading } = useCollection<ShiftDef>('shifts', [], 'sh');
  const b = branch || getViewBranch() || MAIN_BRANCH_ID;
  return { loading, data: useMemo(() => branchShifts(data, b), [data, b]) };
}

export function useBillingPolicy(): BillingPolicy {
  useContentVersion();
  const { data } = useDocData<BillingPolicy>(branchSettingPath('billing'));
  return { ...DEFAULT_BILLING_POLICY, ...(data ?? {}) };
}
/**
 * «ظبّط إيفرا على مطعمك»: the restaurant's profile while the feature is on for it, else the defaults
 * (American service, KPI linked to the bonus). `needsSetup` = on but the manager never saved it.
 */
export function useRestaurantProfile(): { on: boolean; profile: RestaurantProfile; needsSetup: boolean; loading: boolean } {
  const on = !useFeaturesOff().includes('restaurantProfile');
  useContentVersion(); // a branch with its own setup has its own service style
  const { data, loading } = useDocData<Partial<RestaurantProfile>>(on ? branchSettingPath('profile') : null);
  return { on, profile: on ? withProfileDefaults(data) : DEFAULT_PROFILE, needsSetup: on && !loading && !data?.setAtMs, loading: on && loading };
}

/** Does this restaurant work with a monthly KPI at all? (ظبّط إيفرا على مطعمك → «من غير تقييم» = no) */
export function useKpiOn(): boolean {
  return useRestaurantProfile().profile.evalMode !== 'none';
}

export function useKpiConfig(): KpiConfig {
  const { data } = useDocData<KpiConfig>('systemSettings/kpi');
  return withKpiDefaults(data);
}

const EMPTY: TrainingProgressDoc = { xp: 0, badges: [], cards: {}, lessonsDone: {}, exercisesDone: {} };

/** Practice progress for the signed-in employee (motivational data only). */
export function useProgress() {
  const { eid } = useAuth();
  const { data, loading } = useDocData<TrainingProgressDoc>(eid ? `trainingProgress/${eid}` : null);
  const progress: TrainingProgressDoc = { ...EMPTY, ...(data ?? {}) };
  const latest = useRef(progress);
  latest.current = progress;
  async function update(mut: (p: TrainingProgressDoc) => Partial<TrainingProgressDoc>, xp = 0) {
    if (!eid) return { granted: 0 };
    const cur = latest.current;
    const patch = mut(cur);
    const today = localDate();
    const x = applyXp({ xp: cur.xp ?? 0, xpDay: cur.xpDay, xpToday: cur.xpToday }, xp, today);
    const month = monthKey(today);
    const st = nextStreak(cur, today, addDays(today, -1));
    const next = { ...cur, ...patch, xp: x.xp, xpDay: x.xpDay, xpToday: x.xpToday, ...st, xpMonth: month, xpThisMonth: (cur.xpMonth === month ? cur.xpThisMonth ?? 0 : 0) + x.granted, updatedAt: serverTimestamp() } as Record<string, unknown>;
    delete next.id;
    latest.current = next as unknown as TrainingProgressDoc;
    await setDoc(doc(db, tp('trainingProgress'), eid), next);
    return { granted: x.granted };
  }
  return { progress, loading, update };
}
