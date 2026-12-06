import { getDoc, listDocs, setDocData, subscribe, loadStore, newId } from './store';

type Data = Record<string, any>;
export type Firestore = { demo: true };
export type QueryConstraint = { kind: 'where' | 'orderBy' | 'limit'; field?: string; op?: string; value?: any; dir?: string; n?: number };
interface DocRef { type: 'doc'; path: string; id: string }
interface ColRef { type: 'col'; path: string; constraints: QueryConstraint[] }
const DOC_ID = '__name__';

export const getFirestore = (): Firestore => ({ demo: true });
export const connectFirestoreEmulator = () => undefined;
export const serverTimestamp = () => ({ seconds: Math.floor(Date.now() / 1000), nanoseconds: 0 });
export const documentId = () => DOC_ID;
// The demo keeps one restaurant locally: drop the tenant prefix restaurants/{rid}/.
const strip = (p: string) => p.replace(/^restaurants\/[^/]+\//, '');
export function doc(_db: unknown, ...segs: string[]): DocRef { const path = strip(segs.join('/')); return { type: 'doc', path, id: path.split('/').pop()! }; }
export function collection(_db: unknown, ...segs: string[]): ColRef { return { type: 'col', path: strip(segs.join('/')), constraints: [] }; }
export const where = (field: string, op: string, value: any): QueryConstraint => ({ kind: 'where', field, op, value });
export const orderBy = (field: string, dir = 'asc'): QueryConstraint => ({ kind: 'orderBy', field, dir });
export const limit = (n: number): QueryConstraint => ({ kind: 'limit', n });
export function query(c: ColRef, ...cs: QueryConstraint[]): ColRef { return { ...c, constraints: [...c.constraints, ...cs] }; }

const getPath = (d: Data, f: string) => f.split('.').reduce<any>((o, k) => (o == null ? undefined : o[k]), d);
const cmpVal = (v: any) => (v && typeof v === 'object' && 'seconds' in v ? v.seconds : v);
function snapDoc(path: string) {
  const data = getDoc(path);
  const id = path.split('/').pop()!;
  return { id, ref: { path, id }, exists: () => data !== undefined, data: () => (data ? JSON.parse(JSON.stringify(data)) : undefined), get: (f: string) => (data ? getPath(data, f) : undefined) };
}
function runQuery(c: ColRef) {
  let rows = listDocs(c.path).map(([p, d]) => ({ p, d, id: p.split('/').pop()! }));
  for (const k of c.constraints) {
    if (k.kind !== 'where') continue;
    rows = rows.filter(({ d, id }) => {
      const v = k.field === DOC_ID ? id : getPath(d, k.field!);
      switch (k.op) {
        case '==': return v === k.value;
        case '!=': return v !== k.value && v !== undefined;
        case 'in': return (k.value as any[]).includes(v);
        case 'array-contains': return Array.isArray(v) && v.includes(k.value);
        case '<': return cmpVal(v) < cmpVal(k.value);
        case '<=': return cmpVal(v) <= cmpVal(k.value);
        case '>': return cmpVal(v) > cmpVal(k.value);
        case '>=': return cmpVal(v) >= cmpVal(k.value);
        default: return true;
      }
    });
  }
  for (const k of c.constraints.filter((x) => x.kind === 'orderBy').reverse()) rows.sort((a, b) => { const x = cmpVal(getPath(a.d, k.field!)), y = cmpVal(getPath(b.d, k.field!)); const r = x < y ? -1 : x > y ? 1 : 0; return k.dir === 'desc' ? -r : r; });
  const lim = c.constraints.find((x) => x.kind === 'limit');
  if (lim) rows = rows.slice(0, lim.n);
  const docs = rows.map((r) => snapDoc(r.p));
  return { docs, size: docs.length, empty: !docs.length };
}

export function onSnapshot(ref: DocRef | ColRef, next: (s: any) => void, _err?: (e: unknown) => void) {
  let alive = true;
  const emit = () => { if (alive) next(ref.type === 'doc' ? snapDoc(ref.path) : runQuery(ref)); };
  loadStore().then(emit);
  const un = subscribe(emit);
  return () => { alive = false; un(); };
}
export async function getDocs(c: ColRef) { await loadStore(); return runQuery(c); }
export async function getDocFn(r: DocRef) { await loadStore(); return snapDoc(r.path); }
export async function setDoc(r: DocRef, data: Data, opts?: { merge?: boolean }) { await loadStore(); setDocData(r.path, data, !!opts?.merge); }
export async function addDoc(c: ColRef, data: Data) { const id = newId(); setDocData(`${c.path}/${id}`, data); return { id }; }
export { getDocFn as getDoc };
