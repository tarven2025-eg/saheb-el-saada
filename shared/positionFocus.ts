import { STYLE_POSITIONS } from './serviceStyleContent';
import { diningOfTrack, diningPositions } from './diningContent';
/**
 * What each position sees first: its own part of the menu and its own academy paths.
 * A bartender sees the drinks and bar desserts, a chef sees the food, a steward sees
 * hygiene and equipment. The full menu is always one tap away.
 */
import { MENU_CATEGORIES, MENU_ITEMS, type MenuCategory, type MenuItem } from './data/menu2026';
import { LEARNING_PATHS, type LearningPath } from './academy';
import { jobTrack } from './jobTrack';
import { proDeptsFor, proTrack, PRO_TRACKS } from './proKnowledge';
import { positionById, basePos, areaOf } from './roles';

export type FocusGroup = 'floor' | 'cashier' | 'bar' | 'barista' | 'kitchen' | 'pastry' | 'steward' | 'support' | 'shisha';

const DRINKS = ['winter_drinks', 'coffee', 'herbal', 'fresh_juices', 'smoothies', 'cocktails', 'iced_coffee', 'milkshakes', 'mocktails', 'soft_drinks'];
const FOOD = ['breakfast', 'breakfast_sides', 'omelette', 'soups', 'appetizers', 'salads', 'tajins', 'traditional_oven', 'grills', 'chicken', 'meat', 'pizza', 'savory_feteer', 'sweet_feteer', 'sweet_feteer_addons', 'meshaltet', 'meshaltet_addons', 'desserts'];

const GROUP_BY_POSITION: Record<string, FocusGroup> = {
  bartender: 'bar', head_bartender: 'bar', bar_back: 'bar', bar_manager: 'bar',
  barista: 'barista', head_barista: 'barista',
  executive_chef: 'kitchen', kitchen_manager: 'kitchen', sous_chef: 'kitchen', chef_de_partie: 'kitchen', commis_chef: 'kitchen',
  pastry_chef: 'pastry', feteer_maker: 'pastry',
  steward: 'steward', chief_steward: 'steward', housekeeping: 'steward',
  storekeeper: 'support', security: 'support', purchasing_officer: 'support', food_safety_officer: 'support',
  cashier: 'cashier', control: 'cashier',
  kitchen: 'kitchen',
  shisha: 'shisha',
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
  shisha: { labelAr: 'الشيشة', menuLabelAr: '', categories: [], generalPaths: ['path_guest', 'path_haccp'] },
};

export function focusGroup(positionId?: string | null): FocusGroup {
  const p = basePos(positionId);
  return (p && GROUP_BY_POSITION[p]) || 'floor';
}

/**
 * What each section is trained and tested on (daily drill, skills map). null = everything (the floor).
 * Each section sees only its own work: a barista gets coffee and drinks, a feteer maker his feteer and hygiene,
 * never the waiter's service steps or the captain's sales.
 */
const SECTION_COMPETENCIES: Record<FocusGroup, string[] | null> = {
  floor: null,
  cashier: ['menu', 'pos', 'guest_last', 'operations', 'role'],
  bar: ['menu', 'bar', 'haccp', 'operations', 'role'],
  barista: ['menu', 'bar', 'haccp', 'operations', 'role'],
  kitchen: ['menu', 'kitchen', 'haccp', 'operations', 'role'],
  pastry: ['menu', 'kitchen', 'haccp', 'operations', 'role'],
  steward: ['haccp', 'operations', 'role'],
  support: ['haccp', 'operations', 'role'],
  shisha: ['haccp', 'operations', 'role'],
};
export const sectionCompetencies = (positionId?: string | null): string[] | null => SECTION_COMPETENCIES[focusGroup(positionId)];

/** Weekly-mission topics per section (null = the team's rotation through every topic). */
const SECTION_TOPICS: Record<FocusGroup, string[] | null> = {
  floor: null,
  cashier: ['cashier', 'guest', 'haccp', 'team'],
  bar: ['drinks', 'coffee', 'haccp', 'safety', 'team'],
  barista: ['coffee', 'drinks', 'haccp', 'safety', 'team'],
  kitchen: ['kitchen', 'egyptian', 'haccp', 'safety', 'team'],
  pastry: ['kitchen', 'egyptian', 'haccp', 'safety', 'team'],
  steward: ['steward', 'haccp', 'safety', 'team'],
  support: ['haccp', 'safety', 'team'],
  shisha: ['guest', 'haccp', 'safety', 'team'],
};
export function sectionTopics(positionId?: string | null): string[] | null {
  const t = SECTION_TOPICS[focusGroup(positionId)];
  const a = areaOf(positionId);
  return t && a ? [`steward_${a}`, ...t] : t;
}
/** Floor-only practice (captain challenge, rush hour, listen-to-order, guest scenarios): waiters, captains, hosts, cashiers. */
export const usesFloorPractice = (positionId?: string | null) => ['floor', 'cashier'].includes(focusGroup(positionId));

/** The built-in menu's sections: their place is fixed in the lists above. */
const BUILT_IN = new Set([...DRINKS, ...FOOD]);
export const SWEETS = /حلو|ديسرت|ديزرت|تارت(?!ار)|كيك|جاتوه|مخبوز|معجنات|فطير|[اآ]يس كريم|dessert|sweet|pastr|patisserie|cake|bakery|ice cream|feteer/i;
const CUPS = /قهو|كوفي|[اإ]سبريسو|لاتيه|شاي|[اأ]عشاب|سخن|ساخن|ميلك|coffee|espresso|latte|\btea|\bhot\b|iced|herbal|milkshake/i;
export const sectionWords = (c: MenuCategory) => `${c.id.replace(/_/g, ' ')} ${c.nameAr} ${c.nameEn}`;

/**
 * Another restaurant's menu (or a branch's own one) names its sections its own way, so they are not in the lists above.
 * They go to the kitchen, the bar… by what they are (food or drinks) and by their name; before this, the chef or the
 * bartender of any other restaurant found nothing to learn in the menu.
 */
function ownSections(group: FocusGroup): string[] {
  const own = MENU_CATEGORIES.filter((c) => !BUILT_IN.has(c.id) && c.group !== 'addons');
  if (!own.length) return [];
  const food = own.filter((c) => c.group === 'food'), drinks = own.filter((c) => c.group === 'drinks');
  const sweets = food.filter((c) => SWEETS.test(sectionWords(c))), cups = drinks.filter((c) => CUPS.test(sectionWords(c)));
  const listed = (g: MenuCategory['group']) => MENU_CATEGORIES.some((c) => c.group === g && FOCUS[group].categories?.includes(c.id));
  const pick = group === 'kitchen' ? food
    : group === 'bar' ? [...drinks, ...sweets]
    // One «مشروبات» section or no sweets section at all: better the whole of it than nothing.
    : group === 'barista' ? [...(cups.length || listed('drinks') ? cups : drinks), ...sweets]
    : group === 'pastry' ? (sweets.length || listed('food') ? sweets : food)
    : [];
  return pick.map((c) => c.id);
}

export function focusOf(positionId?: string | null) {
  const group = focusGroup(positionId);
  const def = FOCUS[group];
  return { group, ...def, categories: def.categories && [...def.categories, ...ownSections(group)] };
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

/**
 * Each section learns its own things. On top of that he can open the section of his
 * next step (his promotion), so a steward who wants to become a barista can study for it.
 * Management sees everything.
 */
const GROWTH: Record<string, string[]> = {
  // A steward's next step depends on where he works.
  'steward:floor': ['waiter'], 'steward:kitchen': ['commis_chef'], 'steward:bar': ['barista'],
  steward: ['barista'], housekeeping: ['waiter'],
  busser: ['food_runner', 'waiter'], food_runner: ['waiter'], waiter: ['captain'], host: ['captain'], captain: ['supervisor'], supervisor: ['assistant_manager'],
  bar_back: ['bartender'], bartender: ['head_bartender'], head_bartender: ['bar_manager'], barista: ['head_barista'], head_barista: ['bar_manager'],
  commis_chef: ['chef_de_partie'], chef_de_partie: ['sous_chef'], sous_chef: ['kitchen_manager'], pastry_chef: ['sous_chef'], feteer_maker: ['pastry_chef'],
  storekeeper: ['purchasing_officer'], security: ['host'], control: ['captain'],
};
export function growthPositions(positionId?: string | null): string[] {
  if (!positionId) return [];
  return GROWTH[positionId] ?? GROWTH[basePos(positionId)!] ?? [];
}
export function growthLabel(positionId?: string | null): string {
  return growthPositions(positionId).map((g) => positionById(g)?.titleAr ?? g).join(' / ');
}

/** Menu categories he may open: null = whole menu. */
export function allowedCategories(positionId: string | null | undefined, isManager = false): string[] | null {
  if (isManager) return null;
  const own = focusOf(positionId).categories;
  if (own === null) return null;
  const set = new Set(own);
  for (const g of growthPositions(positionId)) {
    const c = focusOf(g).categories;
    if (c === null) return null;
    c.forEach((x) => set.add(x));
  }
  return [...set];
}

/** Extra categories that come only from his promotion target (shown as "منيو ترقيتك"). */
export function growthCategories(positionId?: string | null): string[] | null {
  const own = focusOf(positionId).categories;
  const all = allowedCategories(positionId);
  if (own === null) return [];
  if (all === null) return null;
  return all.filter((c) => !own.includes(c));
}

/** Academy paths for this position: his job path and his department's pro path(s), the general paths that matter, and his promotion paths. */
export function myPaths(positionId?: string | null, isManager = false): { mine: LearningPath[]; general: LearningPath[]; growth: LearningPath[]; all: LearningPath[] } {
  const job = jobTrack(basePos(positionId));
  const ownDepts = proDeptsFor(basePos(positionId));
  const mine = [...(job ? [job] : []), ...ownDepts.map(proTrack)];
  const { generalPaths } = focusOf(positionId);
  const general = LEARNING_PATHS.filter((p) => isManager || generalPaths.includes(p.id));
  const growth: LearningPath[] = [];
  const add = (p: LearningPath | null) => { if (p && ![...mine, ...general, ...growth].some((x) => x.id === p.id)) growth.push(p); };
  const steward = focusGroup(positionId) === 'steward';
  for (const g of growthPositions(positionId)) {
    add(jobTrack(g));
    proDeptsFor(g).forEach((d) => add(proTrack(d)));
    // A steward studying for barista gets the barista craft, not the floor's guest/sales paths.
    if (!steward) LEARNING_PATHS.filter((p) => focusOf(g).generalPaths.includes(p.id)).forEach(add);
  }
  const all = isManager ? PRO_TRACKS.filter((p) => !mine.some((m) => m.id === p.id)) : [];
  return { mine, general, growth, all };
}

/** Can he open this academy path? (his own, his promotion, or everything for management) */
export function canOpenPath(positionId: string | null | undefined, pathId: string, isManager = false): boolean {
  if (isManager) return true;
  // Service-style tracks: open to the whole floor (posKey may carry a steward area suffix, so compare the base).
  if (pathId.startsWith('style_')) { const b = basePos(positionId); return !!b && STYLE_POSITIONS.includes(b); }
  if (pathId.startsWith('bbstyle_')) return basePos(positionId) === 'busser';
  const dining = diningOfTrack(pathId);
  if (dining) { const b = basePos(positionId); return !!b && diningPositions(dining).includes(b); }
  const { mine, general, growth } = myPaths(positionId);
  return [...mine, ...general, ...growth].some((p) => p.id === pathId);
}

/** Job descriptions he can read: his own and his next step's (management: all). */
export function canReadJob(positionId: string | null | undefined, jobId: string, isManager = false): boolean {
  return isManager || jobId === basePos(positionId) || growthPositions(positionId).includes(jobId);
}

/** Lessons that count for this position (his own paths + the relevant general ones). */
export function myLessons(positionId?: string | null) {
  const { mine, general } = myPaths(positionId);
  return [...mine, ...general].flatMap((p) => p.lessons.map((l) => ({ ...l, pathId: p.id })));
}

/** Does he have any menu to learn (his own or his promotion's)? Shisha, stewards and stores don't. */
export const hasMenuToLearn = (positionId?: string | null, isManager = false): boolean => {
  const c = allowedCategories(positionId, isManager);
  return c === null || c.length > 0;
};

export const groupLabel = (g: FocusGroup) => FOCUS[g].labelAr;
