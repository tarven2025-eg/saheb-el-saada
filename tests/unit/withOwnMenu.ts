/** Runs a test with another restaurant's menu in place of the printed one (as at sign-in), three dishes a section, no prices. */
import { MENU_CATEGORIES, MENU_ITEMS } from '../../shared/data/menu2026';

export type OwnSection = [id: string, nameAr: string, nameEn: string, group: 'food' | 'drinks' | 'addons'];
export async function withOwnMenu<T>(cats: OwnSection[], fn: () => T | Promise<T>): Promise<T> {
  const keepI = MENU_ITEMS.slice(), keepC = MENU_CATEGORIES.slice();
  MENU_CATEGORIES.splice(0, MENU_CATEGORIES.length, ...cats.map(([id, nameAr, nameEn, group]) => ({ id, nameAr, nameEn, group, page: 1 })));
  MENU_ITEMS.splice(0, MENU_ITEMS.length, ...cats.flatMap(([id, nameAr, , group]) => [1, 2, 3].map((n) => ({
    id: `${id}_${n}`, categoryId: id, nameAr: `${nameAr} ${n}`, nameEn: `${id} ${n}`, price: 0, currency: 'EGP' as const, page: 1, descAr: `وصف ${id} ${n}`, isAddon: group === 'addons',
  }))));
  try { return await fn(); } finally {
    MENU_ITEMS.splice(0, MENU_ITEMS.length, ...keepI); MENU_CATEGORIES.splice(0, MENU_CATEGORIES.length, ...keepC);
  }
}
