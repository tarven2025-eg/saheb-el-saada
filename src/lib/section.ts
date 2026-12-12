import { useMemo } from 'react';
import { posKey } from '@shared/roles';
import { useAuth } from '@/lib/auth';
import { MENU_CATEGORIES, MENU_ITEMS } from '@shared/data/menu2026';
import { allowedCategories, focusOf, growthCategories, growthLabel } from '@shared/positionFocus';

/**
 * What the signed-in employee may study: his own section, plus his promotion section.
 * Management sees the whole menu.
 */
export function useSection() {
  const { employee, can } = useAuth();
  const pid = posKey(employee?.positionId, employee?.stewardArea);
  const isManager = can('manager');
  return useMemo(() => {
    const focus = focusOf(pid);
    const own = isManager ? null : focus.categories;
    const allowed = allowedCategories(pid, isManager);
    const growth = isManager ? [] : growthCategories(pid);
    const inSet = (cats: string[] | null) => (id: string) => cats === null || cats.includes(id);
    const hasMine = !!own?.length;
    const hasGrowth = growth === null || !!growth?.length;
    const options: { value: string; label: string }[] = [
      ...(hasMine ? [{ value: 'mine', label: `أصناف قسمي (${focus.menuLabelAr})` }] : []),
      ...(hasGrowth ? [{ value: 'growth', label: growth === null ? `منيو ترقيتك (${growthLabel(pid)}) — المنيو كله` : `منيو ترقيتك (${growthLabel(pid)})` }] : []),
      ...((!own?.length && !hasGrowth) || (allowed === null && growth !== null) ? [{ value: 'all', label: 'كل الأقسام' }] : []),
      ...MENU_CATEGORIES.filter((c) => c.group !== 'addons' && inSet(allowed)(c.id)).map((c) => ({ value: c.id, label: c.nameAr })),
    ];
    return {
      pid, isManager, options, defaultValue: options[0]?.value ?? 'all', hasMine, hasGrowth, focus, own, allowed, growth, growthLabel: growthLabel(pid),
      /** Category filter for a select value: 'mine' | 'growth' | 'all' | a category id. */
      matches: (value: string, categoryId: string) =>
        value === 'mine' ? inSet(own)(categoryId) : value === 'growth' ? growth === null || growth.includes(categoryId) : value === 'all' ? inSet(allowed)(categoryId) : categoryId === value && inSet(allowed)(categoryId),
      allowedItems: MENU_ITEMS.filter((i) => !i.isAddon && inSet(allowed)(i.categoryId)),
      isAllowedCategory: inSet(allowed),
    };
  }, [pid, isManager]);
}
