import { useNavExtra } from '@/lib/duties';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, BookOpen, FileText, GraduationCap, UserRound } from 'lucide-react';
import { MENU_ITEMS, categoryById } from '@shared/data/menu2026';
import { LEARNING_PATHS } from '@shared/academy';
import { PRO_TRACKS } from '@shared/proKnowledge';
import { JOB_DESCRIPTIONS } from '@shared/roles';
import { scoreMatch } from '@shared/arabic';
import { priceText } from '@shared/menuInsights';
import { useAuth } from '@/lib/auth';
import { fetchAll } from '@/lib/hooks';
import { ALL, useBranch } from '@/lib/branch';
import { navFor } from './Layout';
import { cx } from './ui';

interface Hit { key: string; title: string; sub: string; to: string; kind: 'page' | 'menu' | 'lesson' | 'job' | 'employee'; score: number }

export function SearchPalette({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const [emps, setEmps] = useState<{ id: string; fullName: string; employeeCode: string; branchId?: string }[]>([]);
  const { multi, selected, nameOf } = useBranch();
  const several = multi && selected === ALL; // the same code can be in two branches
  const { can, employee } = useAuth();
  const navX = useNavExtra();
  const nav = useNavigate();
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  useEffect(() => { if (can('manager')) fetchAll<{ fullName: string; employeeCode: string; branchId?: string }>('employees').then(setEmps).catch(() => undefined); }, [can]);

  const hits = useMemo<Hit[]>(() => {
    if (!q.trim()) return navFor(can, employee?.positionId, navX).slice(0, 8).map((n) => ({ key: n.to, title: n.label, sub: 'صفحة', to: n.to, kind: 'page', score: 1 }));
    const out: Hit[] = [];
    for (const n of navFor(can, employee?.positionId, navX)) { const s = scoreMatch(n.label, q); if (s) out.push({ key: 'p' + n.to, title: n.label, sub: 'صفحة', to: n.to, kind: 'page', score: s + 5 }); }
    for (const i of MENU_ITEMS) {
      const s = Math.max(scoreMatch(i.nameAr, q), scoreMatch(i.nameEn, q), scoreMatch(i.descAr ?? '', q) / 3);
      if (s) out.push({ key: 'm' + i.id, title: `${i.nameAr} · ${i.nameEn}`, sub: `${categoryById(i.categoryId)?.nameAr} · ${priceText(i.price)}`, to: `/menu/reference?item=${i.id}`, kind: 'menu', score: s });
    }
    for (const p of [...LEARNING_PATHS, ...PRO_TRACKS]) for (const l of p.lessons) {
      const s = scoreMatch(l.titleAr, q);
      if (s) out.push({ key: 'l' + l.id, title: l.titleAr, sub: p.titleAr, to: `/academy/${p.id}/${l.id}`, kind: 'lesson', score: s });
    }
    for (const j of JOB_DESCRIPTIONS) { const s = Math.max(scoreMatch(j.titleAr, q), scoreMatch(j.titleEn, q)); if (s) out.push({ key: 'j' + j.id, title: j.titleAr, sub: `الوصف الوظيفي · ${j.titleEn}`, to: `/academy/jobs/${j.id}`, kind: 'job', score: s }); }
    for (const e of emps) { const s = Math.max(scoreMatch(e.fullName, q), scoreMatch(e.employeeCode ?? '', q)); if (s) out.push({ key: 'e' + e.id, title: e.fullName, sub: `موظف · ${e.employeeCode}${several ? ` · ${nameOf(e.branchId)}` : ''}`, to: `/employees/${e.id}`, kind: 'employee', score: s }); }
    return out.sort((a, b) => b.score - a.score).slice(0, 30);
  }, [q, can, emps, several, JSON.stringify(navX)]);

  useEffect(() => setSel(0), [q]);
  const go = (h?: Hit) => { if (!h) return; onClose(); nav(h.to); };
  const icon = { page: <FileText className="size-4" />, menu: <BookOpen className="size-4" />, lesson: <GraduationCap className="size-4" />, job: <FileText className="size-4" />, employee: <UserRound className="size-4" /> };

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center bg-black/40 p-3 pt-[10vh]" onMouseDown={onClose}>
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 border-b border-line px-4">
          <Search className="size-5 text-muted" />
          <input ref={ref} value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث: أم علي، شوربه، شيش، الكاشير، LAST…" aria-label="بحث"
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(hits.length - 1, s + 1)); }
              if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
              if (e.key === 'Enter') go(hits[sel]);
            }}
            className="h-14 flex-1 bg-transparent text-base outline-none" />
          <kbd className="rounded border border-line px-1.5 text-[11px] text-muted">Esc</kbd>
        </div>
        <ul className="max-h-[60vh] overflow-y-auto p-2">
          {hits.length === 0 && <li className="p-6 text-center text-sm text-muted">لا توجد نتائج</li>}
          {hits.map((h, i) => (
            <li key={h.key}>
              <button onMouseEnter={() => setSel(i)} onClick={() => go(h)} className={cx('flex w-full items-center gap-3 rounded-lg px-3 py-2 text-start', i === sel ? 'bg-teal-soft' : '')}>
                <span className="text-teal">{icon[h.kind]}</span>
                <span className="min-w-0"><span className="block truncate text-sm font-semibold">{h.title}</span><span className="block truncate text-xs text-muted">{h.sub}</span></span>
              </button>
            </li>
          ))}
        </ul>
        <p className="border-t border-line px-4 py-2 text-[11px] text-muted">البحث يدعم تطبيع العربية: أ/إ/آ → ا، ة → ه، ى → ي، ڤ → ف</p>
      </div>
    </div>
  );
}
