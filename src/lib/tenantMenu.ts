import { useSyncExternalStore } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { MENU_ITEMS, MENU_CATEGORIES, type MenuItem, type MenuCategory } from '@shared/data/menu2026';
import { db, setCurrentContentBranch, setCurrentViewBranch } from './firebase';

/** Restaurants whose menu is the built-in printed dataset. Every other restaurant uses its own (from the AI setup). */
const BUILT_IN = new Set(['saada', 'demo']);
const MAIN = 'saada-main';
const BUILT_ITEMS = MENU_ITEMS.slice();
const BUILT_CATS = MENU_CATEGORIES.slice();

let builtIn = true;
/** True while the signed-in restaurant uses the built-in printed menu (Saheb El Saada / demo). */
export const usesBuiltInMenu = () => builtIn;

/* The branch whose menu, service style and billing are on screen. A branch the GM set up on its own
 * (branches/{id}.content == 'own') has its own; every other branch shows the restaurant's main content. */
let content = { rid: null as string | null, branch: MAIN, own: false, version: 0 };
const subs = new Set<() => void>();
const bump = () => { content = { ...content, version: content.version + 1 }; subs.forEach((f) => f()); };
export const contentState = () => content;
/** The branch the manager is looking at (null = all branches): lists on screen show only its records. */
let viewBranch: string | null = null;
export const getViewBranch = () => viewBranch;
/** Changes whenever the menu on screen is swapped (pages remount so they read the new menu). */
export const useContentVersion = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => content.version);
/** systemSettings path for a setting a branch can have on its own (profile, billing). */
export const branchSettingPath = (key: 'profile' | 'billing') => (content.own ? `systemSettings/${key}_${content.branch}` : `systemSettings/${key}`);

async function readMenu(path: string) {
  try {
    const s = await getDoc(doc(db, path));
    if (s.exists()) return { items: (s.get('items') as MenuItem[]) ?? [], cats: (s.get('categories') as MenuCategory[]) ?? [] };
  } catch { /* no menu yet */ }
  return { items: [] as MenuItem[], cats: [] as MenuCategory[] };
}
function put(items: MenuItem[], cats: MenuCategory[]) {
  MENU_ITEMS.splice(0, MENU_ITEMS.length, ...items);
  MENU_CATEGORIES.splice(0, MENU_CATEGORIES.length, ...cats);
}

export async function loadTenantMenu(rid: string | null) {
  content = { ...content, rid, branch: MAIN, own: false };
  setCurrentContentBranch(null);
  builtIn = !rid || BUILT_IN.has(rid);
  if (builtIn) { put(BUILT_ITEMS, BUILT_CATS); return; }
  const m = await readMenu(`restaurants/${rid}/menu/current`);
  put(m.items, m.cats);
}

/** Show this branch's content (its own menu if the GM set it up on its own). `manager` sends it with every call. */
export async function applyBranchContent(rid: string | null, branch: string | null, manager: boolean, view: string | null = null) {
  const b = branch || MAIN;
  const viewChanged = viewBranch !== view;
  viewBranch = view;
  setCurrentViewBranch(view);
  if (!rid || (content.rid === rid && content.branch === b)) { if (viewChanged) bump(); return; }
  // Every branch other than the main one has its own content and starts empty until it is set up.
  let own = false;
  if (b !== MAIN) { try { const s = await getDoc(doc(db, `restaurants/${rid}/branches/${b}`)); own = s.exists() && s.get('content') !== 'main'; } catch { /* main content */ } }
  setCurrentContentBranch(manager ? b : null);
  const m = own ? await readMenu(`restaurants/${rid}/menu/${b}`) : null;
  if (m) {
    builtIn = false;
    put(m.items, m.cats); // empty until the branch is set up — never another branch's menu
  } else if (content.own || content.rid !== rid) {
    await loadTenantMenu(rid);
    setCurrentContentBranch(manager ? b : null);
  }
  content = { ...content, rid, branch: b, own };
  bump();
}
