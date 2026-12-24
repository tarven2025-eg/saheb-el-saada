/** Each restaurant's menu: Saheb El Saada uses the built-in printed menu; every other restaurant its own (from the AI setup). */
import { MENU_ITEMS, MENU_CATEGORIES, type MenuItem, type MenuCategory } from '../../shared/data/menu2026';
import { currentRid, db, ownContentBranch } from './common';

const BUILT_IN = new Set(['saada', 'demo']);
const cache = new Map<string, { at: number; items: MenuItem[]; categories: MenuCategory[] }>();

export interface TenantMenu { items: MenuItem[]; categories: MenuCategory[]; currency: string }

export async function tenantMenu(): Promise<TenantMenu> {
  const rid = currentRid();
  // A branch with its own setup has its own menu (even in a restaurant whose main menu is built in).
  const own = rid ? await ownContentBranch() : null;
  if (!rid || (!own && BUILT_IN.has(rid))) return { items: MENU_ITEMS, categories: MENU_CATEGORIES, currency: 'ج.م' };
  const k = own ? `${rid}/${own}` : rid;
  const c = cache.get(k);
  if (c && Date.now() - c.at < 5 * 60000) return { items: c.items, categories: c.categories, currency: currencyOf(c.items) };
  let s = await db.collection('menu').doc(own ?? 'current').get();
  // A branch whose service style was set on its own but whose menu wasn't uploaded yet keeps the main menu.
  if (own && !s.exists) {
    if (BUILT_IN.has(rid)) return { items: MENU_ITEMS, categories: MENU_CATEGORIES, currency: 'ج.م' };
    s = await db.collection('menu').doc('current').get();
  }
  const items = ((s.get('items') as MenuItem[] | undefined) ?? []);
  const categories = ((s.get('categories') as MenuCategory[] | undefined) ?? []);
  cache.set(k, { at: Date.now(), items, categories });
  return { items, categories, currency: currencyOf(items) };
}
const currencyOf = (items: MenuItem[]) => String((items[0] as MenuItem & { currency?: string } | undefined)?.currency ?? 'ج.م');

/**
 * The shared question generators read the built-in menu arrays. For another restaurant, swap its menu in,
 * run the (synchronous) generator, and put the built-in menu back — nothing can interleave with sync code.
 */
export function withMenuSync<T>(m: TenantMenu, fn: () => T): T {
  if (m.items === MENU_ITEMS) return fn();
  const keepI = MENU_ITEMS.slice(), keepC = MENU_CATEGORIES.slice();
  MENU_ITEMS.splice(0, MENU_ITEMS.length, ...m.items);
  MENU_CATEGORIES.splice(0, MENU_CATEGORIES.length, ...m.categories);
  try { return fn(); } finally {
    MENU_ITEMS.splice(0, MENU_ITEMS.length, ...keepI);
    MENU_CATEGORIES.splice(0, MENU_CATEGORIES.length, ...keepC);
  }
}
export const isBuiltInMenu = (m: TenantMenu) => m.items === MENU_ITEMS;
/** After a branch's menu changes. */
export const forgetMenu = (key: string) => cache.delete(key);
