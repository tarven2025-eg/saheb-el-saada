import { doc, getDoc } from 'firebase/firestore';
import { MENU_ITEMS, MENU_CATEGORIES, type MenuItem, type MenuCategory } from '@shared/data/menu2026';
import { db } from './firebase';

/** Restaurants whose menu is the built-in printed dataset. Every other restaurant uses its own (from the AI setup). */
const BUILT_IN = new Set(['saada', 'demo']);

let builtIn = true;
/** True while the signed-in restaurant uses the built-in printed menu (Saheb El Saada / demo). */
export const usesBuiltInMenu = () => builtIn;

export async function loadTenantMenu(rid: string | null) {
  builtIn = !rid || BUILT_IN.has(rid);
  if (builtIn) return;
  let items: MenuItem[] = [], cats: MenuCategory[] = [];
  try {
    const s = await getDoc(doc(db, `restaurants/${rid}/menu/current`));
    if (s.exists()) { items = (s.get('items') as MenuItem[]) ?? []; cats = (s.get('categories') as MenuCategory[]) ?? []; }
  } catch { /* no menu yet */ }
  MENU_ITEMS.splice(0, MENU_ITEMS.length, ...items);
  MENU_CATEGORIES.splice(0, MENU_CATEGORIES.length, ...cats);
}
