import { applyBranchContent } from './tenantMenu';
/**
 * Branch switcher: the GM / managers of all branches pick which branch they are looking at, and every list, report and
 * sheet follows it (lists read here are filtered in hooks.ts; the server answers about it, see VIEW_CALLS).
 * The choice is remembered per restaurant on this device. "all" = every branch together.
 */
import { useMemo, useSyncExternalStore, useEffect } from 'react';
import { GitBranch } from 'lucide-react';
import { useAuth } from './auth';
import { useCollection } from './hooks';
import { DEFAULT_BRANCH } from '@shared/roles';
import type { LogoTone } from '@shared/brand';

export type Branch = { id: string; nameAr: string; code?: string; active?: boolean; /** set up on its own (menu, service, billing) */ content?: 'own' | 'main'; /** its own logo: its people see its name and logo, not the restaurant's */ logo?: string | null; logoTone?: LogoTone; setup?: { status?: string; profile?: { summaryAr?: string }; menuItems?: number } };
export const ALL = 'all';
export const MAIN_BRANCH = DEFAULT_BRANCH.id;

const listeners = new Set<() => void>();
const keyOf = (rid: string | null) => `ivra_branch_${rid ?? '-'}`;
const read = (rid: string | null) => { try { return localStorage.getItem(keyOf(rid)) || ALL; } catch { return ALL; } };
export function setSelectedBranch(rid: string | null, id: string) {
  try { localStorage.setItem(keyOf(rid), id); } catch { /* private mode */ }
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/** Is this employee in branch `sel`? Employees whose branch no longer exists count in the main branch. */
export function inBranchOf(sel: string, ids: Set<string>) {
  return (e: { branchId?: string | null }) => {
    if (sel === ALL) return true;
    const b = e.branchId && ids.has(e.branchId) ? e.branchId : MAIN_BRANCH;
    return b === sel;
  };
}

/** Active branches, the selected one, and a filter for employee lists. */
export function useBranch() {
  const { rid, can, branchScope } = useAuth();
  const isMgr = can('manager');
  const q = useCollection<Branch>(isMgr ? 'branches' : null, [], 'branch-switch');
  const branches = useMemo(() => {
    const list = q.data.filter((b) => b.active !== false);
    // Older restaurants may have no document for their main branch.
    if (!list.some((b) => b.id === MAIN_BRANCH)) list.unshift({ id: MAIN_BRANCH, nameAr: 'الفرع الرئيسي' });
    return list.sort((a, b) => (a.id === MAIN_BRANCH ? -1 : b.id === MAIN_BRANCH ? 1 : a.nameAr.localeCompare(b.nameAr, 'ar')));
  }, [q.data]);
  const stored = useSyncExternalStore(subscribe, () => read(rid), () => ALL);
  // A manager the GM tied to one branch always sees that branch only (no switcher).
  const multi = isMgr && !branchScope && branches.length > 1;
  // A branch is picked but the list isn't here yet: it counts as picked, so the other branches never flash on screen.
  const pending = isMgr && q.loading && !q.data.length && (!!branchScope || stored !== ALL);
  const selected = branchScope ?? (pending || (multi && branches.some((b) => b.id === stored)) ? stored : ALL);
  const ids = useMemo(() => new Set(branches.map((b) => b.id)), [branches]);
  const inBranch = useMemo(() => inBranchOf(selected, ids), [selected, ids]);
  const nameOf = (id?: string | null) => branches.find((b) => b.id === (id && ids.has(id) ? id : MAIN_BRANCH))?.nameAr ?? 'الفرع الرئيسي';
  return { branches, selected, multi, inBranch, nameOf, pending, current: branches.find((b) => b.id === selected) ?? null, select: (id: string) => setSelectedBranch(rid, id) };
}

/** Header control: shown only to managers of a restaurant with more than one branch. */
export function BranchSwitcher({ compact = false }: { compact?: boolean }) {
  const { branches, selected, multi, select } = useBranch();
  if (!multi) return null;
  return (
    <label className={`flex min-w-0 items-center gap-1 rounded-xl border border-line bg-surface px-2 py-1 text-xs font-bold ${compact ? '' : 'max-w-[11rem]'}`} title="اختار الفرع اللي عايز تشوفه">
      <GitBranch className="size-4 shrink-0 text-gold" aria-hidden />
      <span className="sr-only">الفرع</span>
      <select className="min-w-0 flex-1 truncate bg-transparent outline-none" value={selected} onChange={(e) => select(e.target.value)} aria-label="الفرع">
        <option value={ALL}>كل الفروع</option>
        {branches.map((b) => <option key={b.id} value={b.id}>{b.nameAr}</option>)}
      </select>
    </label>
  );
}

/** One line under a page title so it's always clear which branch the numbers are for. */
export function BranchNote() {
  const { multi, current } = useBranch();
  if (!multi) return null;
  return <p className="mb-3 inline-flex items-center gap-1 rounded-lg bg-gold/10 px-2 py-1 text-xs font-bold text-gold"><GitBranch className="size-3.5" aria-hidden />{current ? `فرع: ${current.nameAr}` : 'كل الفروع'}</p>;
}

/** The branch whose boards (champions, section cup) this person sees: a manager the one he picked (null = all), everyone else his own. */
export function useMyBranch(): string | null {
  const { can, employee } = useAuth();
  const { selected } = useBranch();
  if (can('manager')) return selected === ALL ? null : selected;
  return employee?.branchId || MAIN_BRANCH;
}
/** A board's rows for that branch (rows saved before branches were kept on them are the main branch's). */
export const ofBranch = <T extends { branchId?: string }>(rows: T[] | undefined, branch: string | null): T[] => (rows ?? []).filter((r) => !branch || (r.branchId || MAIN_BRANCH) === branch);

/** On forms that save for one branch: with «كل الفروع» on screen the save goes to the main branch, so say it. */
export function SavesToMainNote({ className = '' }: { className?: string }) {
  const { multi, selected } = useBranch();
  if (!multi || selected !== ALL) return null;
  return <p className={`text-xs font-bold text-gold ${className}`}>الحفظ هنا للفرع الرئيسي. عشان تظبط فرع تاني، اختاره من فوق الأول.</p>;
}

/** Pages whose lists follow the selected branch. */
export const BRANCH_PAGES = ['/', '/employees', '/attendance', '/payroll', '/kpi', '/manager', '/reports', '/evaluate'];

/** Slim bar at the top of the pages that follow the branch. */
export function BranchBar() {
  const { multi, current } = useBranch();
  const { branchScope } = useAuth();
  if (branchScope) return (
    <div className="mb-3 flex items-center gap-2 text-xs font-bold text-muted no-print">
      <GitBranch className="size-4 shrink-0 text-gold" aria-hidden />
      <span>إنت مدير {current?.nameAr ?? 'الفرع'} — بتشوف موظفين فرعك بس.</span>
    </div>
  );
  if (!multi) return null;
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2 no-print">
      <BranchSwitcher />
      <span className="text-[11px] text-muted">كل حاجة بتتعرض للفرع اللي مختاره: الموظفين والحضور والمرتبات، والمنيو وطريقة الخدمة لو الفرع متجهّز لوحده</span>
    </div>
  );
}

/** Puts the chosen branch's content on screen: managers follow the switcher, everyone else his own branch. */
export function BranchContentSync() {
  const { rid, can, employee, branchScope, status } = useAuth();
  const { selected } = useBranch();
  const isMgr = can('manager');
  const want = isMgr ? (selected !== ALL ? selected : branchScope ?? MAIN_BRANCH) : employee?.branchId || MAIN_BRANCH;
  const view = isMgr && selected !== ALL ? selected : null;
  useEffect(() => { if (status === 'active' && rid && (isMgr || employee)) void applyBranchContent(rid, want, isMgr, view); }, [rid, want, isMgr, status, employee, view]);
  return null;
}
