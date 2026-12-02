/**
 * What each position sees first: its own part of the menu and its own academy paths.
 * A bartender sees the drinks and bar desserts, a chef sees the food, a steward sees
 * hygiene and equipment. The full menu is always one tap away.
 */
import { MENU_ITEMS, type MenuItem } from './data/menu2026';
import { LEARNING_PATHS, type LearningPath } from './academy';
import { jobTrack } from './jobTrack';
import { proDeptsFor, proTrack } from './proKnowledge';

export type FocusGroup = 'floor' | 'cashier' | 'bar' | 'barista' | 'kitchen' | 'pastry' | 'steward' | 'support';

const DRINKS = ['winter_drinks', 'coffee', 'herbal', 'fresh_juices', 'smoothies', 'cocktails', 'iced_coffee', 'milkshakes', 'mocktails', 'soft_drinks'];
const FOOD = ['breakfast', 'breakfast_sides', 'omelette', 'soups', 'appetizers', 'salads', 'tajins', 'traditional_oven', 'grills', 'chicken', 'meat', 'pizza', 'savory_feteer', 'sweet_feteer', 'sweet_feteer_addons', 'meshaltet', 'meshaltet_addons', 'desserts'];

const GROUP_BY_POSITION: Record<string, FocusGroup> = {
  bartender: 'bar', head_bartender: 'bar', bar_back: 'bar', bar_manager: 'bar',
  barista: 'barista', head_barista: 'barista',
  executive_chef: 'kitchen', kitchen_manager: 'kitchen', sous_chef: 'kitchen', chef_de_partie: 'kitchen', commis_chef: 'kitchen',
  pastry_chef: 'pastry',
  steward: 'steward', chief_steward: 'steward', housekeeping: 'steward',
  storekeeper: 'support', purchasing_officer: 'support', food_safety_officer: 'support',
  cashier: 'cashier',
};

interface FocusDef { labelAr: string; menuLabelAr: string; categories: string[] | null; generalPaths: string[] }
const ALL_PATHS = LEARNING_PATHS.map((p) => p.id);
const FOCUS: Record<FocusGroup, FocusDef> = {
  floor: { labelAr: 'الصالة', menuLabelAr: 'المنيو كله', categories: null, generalPaths: ALL_PATHS },
  cashier: { labelAr: 'الكاشير', menuLabelAr: 'المنيو كله', categories: null, generalPaths: ALL_PATHS },
  bar: { labelAr: 'البار', menuLabelAr: 'مشروبات وحلو البار', categories: [...DRINKS, 'desserts'], generalPaths: ['path_guest', 'path_sales', 'path_haccp'] },
  barista: { labelAr: 'الباريستا', menuLabelAr: 'القهوة والمشروبات السخنة والساقعة', categories: ['coffee', 'iced_coffee', 'winter_drinks', 'herbal', 'milkshakes', 'desserts'], generalPaths: ['path_guest', 'path_sales', 'path_haccp'] },
  kitchen: { labelAr: 'المطبخ', menuLabelAr: 'أكل المنيو', categories: FOOD, generalPaths: ['path_haccp'] },
  pastry: { labelAr: 'الحلويات', menuLabelAr: 'الحلويات والفطير', categories: ['desserts', 'sweet_feteer', 'sweet_feteer_addons', 'meshaltet', 'meshaltet_addons', 'savory_feteer'], generalPaths: ['path_haccp'] },
  steward: { labelAr: 'الستيوارد والنضافة', menuLabelAr: '', categories: [], generalPaths: ['path_haccp'] },
  support: { labelAr: 'المخازن والجودة', menuLabelAr: '', categories: [], generalPaths: ['path_haccp'] },
};

export function focusGroup(positionId?: string | null): FocusGroup {
  return (positionId && GROUP_BY_POSITION[positionId]) || 'floor';
}

export function focusOf(positionId?: string | null) {
  const group = focusGroup(positionId);
  return { group, ...FOCUS[group] };
}

/** Menu items this position should learn (all items for floor/cashier/management, none for steward/stores). */
export function focusMenuItems(positionId?: string | null, opts: { addons?: boolean } = {}): MenuItem[] {
  const { categories } = focusOf(positionId);
  return MENU_ITEMS.filter((i) => (opts.addons || !i.isAddon) && (categories === null || categories.includes(i.categoryId)));
}

/** Menu-item ids for the daily-training filter (undefined = whole menu). */
export function focusMenuIds(positionId?: string | null): Set<string> | undefined {
  const { categories } = focusOf(positionId);
  return categories === null ? undefined : new Set(MENU_ITEMS.filter((i) => categories.includes(i.categoryId)).map((i) => i.id));
}

/** Academy paths for this position: his job path, his department's pro path(s), then the general paths that matter to him. */
export function myPaths(positionId?: string | null): { mine: LearningPath[]; general: LearningPath[]; other: LearningPath[] } {
  const job = jobTrack(positionId);
  const pro = proDeptsFor(positionId).map(proTrack);
  const { generalPaths } = focusOf(positionId);
  return {
    mine: [...(job ? [job] : []), ...pro],
    general: LEARNING_PATHS.filter((p) => generalPaths.includes(p.id)),
    other: LEARNING_PATHS.filter((p) => !generalPaths.includes(p.id)),
  };
}

/** Lessons that count for this position (his own paths + the relevant general ones). */
export function myLessons(positionId?: string | null) {
  const { mine, general } = myPaths(positionId);
  return [...mine, ...general].flatMap((p) => p.lessons.map((l) => ({ ...l, pathId: p.id })));
}
