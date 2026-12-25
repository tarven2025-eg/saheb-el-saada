import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BellRing } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useDocData, useProgress } from '@/lib/hooks';
import { ofBranch, useMyBranch } from '@/lib/branch';
import { enablePush, pushPermission } from '@/lib/push';
import { errorMessage } from '@/lib/firebase';
import { Button, useToast } from './ui';
import { pickNudge, MASCOT } from '@shared/nudges';
import { buildQueue } from '@shared/srs';
import { MENU_ITEMS } from '@shared/data/menu2026';
import { localDate, monthKey } from '@shared/dates';


/** Friendly mascot avatar. */
export function KotaAvatar({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden className="shrink-0">
      <circle cx="32" cy="36" r="24" fill="#0b4720" />
      <path d="M14 22c0-8 8-12 18-12s18 4 18 12v4H14z" fill="#fbfaf7" stroke="#c98c4b" strokeWidth="2" />
      <circle cx="24" cy="36" r="4" fill="#fbfaf7" /><circle cx="40" cy="36" r="4" fill="#fbfaf7" />
      <circle cx="25" cy="37" r="2" fill="#1f2725" /><circle cx="41" cy="37" r="2" fill="#1f2725" />
      <path d="M24 47c4 4 12 4 16 0" stroke="#fbfaf7" strokeWidth="3" fill="none" strokeLinecap="round" />
      <circle cx="18" cy="44" r="3" fill="#e0666d" opacity=".6" /><circle cx="46" cy="44" r="3" fill="#e0666d" opacity=".6" />
    </svg>
  );
}

export function KotaCard({ weekLeft }: { weekLeft: number }) {
  const { employee, eid } = useAuth();
  const { progress } = useProgress();
  const toast = useToast();
  const day = localDate();
  const lb = useDocData<{ rows: { eid: string; branchId?: string; name: string }[] }>(`leaderboard/${monthKey(day)}`);
  const board = ofBranch(lb.data?.rows, useMyBranch());
  const idx = board.findIndex((r) => r.eid === eid);
  const main = MENU_ITEMS.filter((i) => !i.isAddon);
  const seed = Number(day.replace(/-/g, '')) + (eid?.charCodeAt(0) ?? 0);
  const nudge = pickNudge({
    firstName: (employee?.fullName ?? '').split(/\s+/)[0],
    streak: progress.streak ?? 0,
    studiedToday: progress.lastActiveDay === day,
    dueCards: buildQueue(main.map((i) => i.id), progress.cards ?? {}, day, { limit: 999, newLimit: 0 }).length,
    weekLeft,
    rankAhead: idx > 0 ? board[idx - 1].name : null,
    itemName: main.length ? main[seed % main.length].nameAr : null,
    itemPriced: !main.length || main[seed % main.length].price > 0,
  }, seed);
  const [perm, setPerm] = useState(pushPermission());
  const [busy, setBusy] = useState(false);
  return (
    <section className="flex items-start gap-3 rounded-2xl border border-teal/30 bg-teal-soft/40 p-4">
      <KotaAvatar />
      <div className="flex-1 min-w-0">
        <p className="text-xs font-bold text-teal">{MASCOT} 👋</p>
        <p className="font-bold">{nudge.title}</p>
        <p className="text-sm leading-6">{nudge.body}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Link to={nudge.link}><Button size="sm">يلا بينا</Button></Link>
          {(progress.streak ?? 0) > 0 && <span className="rounded-full bg-gold-soft px-3 py-1 text-xs font-bold text-gold">🔥 {progress.streak} يوم ورا بعض</span>}
          {perm !== 'granted' && perm !== 'unsupported' && (
            <Button size="sm" variant="secondary" loading={busy} onClick={async () => { setBusy(true); try { await enablePush(); setPerm('granted'); toast('ok', 'تمام! هنفكرك كل يوم 😄'); } catch (e) { toast('error', errorMessage(e)); } setBusy(false); }}>
              <BellRing className="size-4" />فكّرني كل يوم على الموبايل
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}
