import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ChevronLeft, Inbox } from 'lucide-react';
import { call } from '@/lib/firebase';

type Item = { key: string; count: number; labelAr: string; to: string; people?: { id: string; name: string }[] };

/** "Waiting for you": the few things only the manager can clear, each one tap away. */
export function ManagerToDo() {
  const [items, setItems] = useState<Item[] | null>(null);
  useEffect(() => { call<{ items: Item[] }>('managerToDo', {}).then((r) => setItems(r.items)).catch(() => setItems([])); }, []);
  if (!items) return null;
  const open = items.filter((i) => i.count > 0);
  return (
    <section className="glass mb-4 rounded-3xl p-4" aria-label="محتاج منك">
      <h2 className="flex items-center gap-2 font-extrabold"><Inbox className="size-5 text-gold" />محتاج منك دلوقتي</h2>
      {!open.length ? (
        <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-ok"><CheckCircle2 className="size-4" />مفيش حاجة مستنياك — كله تمام.</p>
      ) : (
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {open.map((i) => (
            <li key={i.key}>
              <Link to={i.to} className="press flex items-center gap-3 rounded-2xl border border-gold/40 bg-gold-soft/60 p-3 hover:border-gold">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gold text-lg font-black text-white num">{i.count}</span>
                <span className="flex-1 text-sm font-bold">{i.labelAr}</span>
                <ChevronLeft className="size-4 text-muted" />
              </Link>
              {i.people && i.people.length > 1 && (
                <div className="mt-1 flex flex-wrap gap-1 ps-2">
                  {i.people.map((p) => <Link key={p.id} to={`/employees/${p.id}`} className="rounded-lg bg-surface-2 px-2 py-0.5 text-xs font-semibold text-teal">{p.name}</Link>)}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
