/**
 * What is really inside a dish, worked out from its name and its ingredients (the manager's recipe, the menu or the
 * standard recipe). The dish situations (allergies, fasting, caffeine…) are built on it.
 *
 * Three answers, never two:
 *   has    a word in the recipe proves it («سمنة» → ألبان)
 *   maybe  it depends: an option the guest picks, a shared fryer, a sauce that differs from one kitchen to another
 *   none   nothing written proves it. That is NOT «مفيهوش»: every question sends the captain to the chef first.
 */
import { MENU_ITEMS, categoryById, type MenuItem } from './data/menu2026';
import { ingredientsOf } from './ingredients';

export type Fact = 'dairy' | 'gluten' | 'nuts' | 'sesame' | 'egg' | 'fish' | 'shellfish' | 'meat' | 'poultry' | 'caffeine' | 'sugar' | 'spicy';

/** How the guest says it: «عندي حساسية ألبان». */
export const FACT_AR: Record<Fact, string> = {
  dairy: 'ألبان', gluten: 'جلوتين', nuts: 'مكسرات', sesame: 'سمسم', egg: 'بيض', fish: 'سمك', shellfish: 'جمبري وقشريات',
  meat: 'لحوم', poultry: 'فراخ', caffeine: 'كافيين', sugar: 'سكر', spicy: 'شطة',
};
const CODE: Record<string, Fact> = { d: 'dairy', g: 'gluten', n: 'nuts', s: 'sesame', e: 'egg', f: 'fish', h: 'shellfish', m: 'meat', p: 'poultry', c: 'caffeine', u: 'sugar', x: 'spicy' };

/**
 * A food word: what it surely brings, what it may bring, one simple line that explains it (one per fact, split by «|»), and
 * (for a «maybe») the exact question the captain asks the kitchen. `top` = it lies on top of the dish, so it can be left off.
 */
export interface Word { forms: string[][]; label: string; has: Fact[]; maybe: Fact[]; why: string; ask: string; top: boolean }
type Row = [forms: string, label: string, has: string, maybe: string, why: string, ask?: string, top?: 1];

// Written without hamza and with «ه» for «ة» (see `norm`). Longer names win over shorter ones: «جوز هند» before «جوز».
const ROWS: Row[] = [
  // ── plant milks and look-alikes first: they hide a word that means something else ──
  ['لبن لوز|حليب لوز|almond milk', 'لبن لوز', 'n', '', 'لبن اللوز معمول من المكسرات'],
  ['لبن شوفان|حليب شوفان|لبن صويا|حليب صويا|لبن جوز هند|حليب جوز هند|لبن نباتي|حليب نباتي|كريمه نباتي|coconut milk|oat milk|soy milk|coconut cream', 'لبن نباتي', '', '', ''],
  ['زبده الفول السوداني|زبده فول سوداني|زبده السوداني|بينت باتر|peanut butter', 'زبدة فول سوداني', 'nu', '', 'زبدة الفول السوداني من أقوى مسببات الحساسية'],
  ['زبده الكاكاو|زبده كاكاو|cocoa butter', 'زبدة كاكاو', '', '', ''],
  ['جوز هند|جوزهند|كوكونت|coconut', 'جوز هند', '', 'n', 'جوز الهند فيه ضيوف حساسية المكسرات بيتحسسوا منه', 'جوز الهند بيتطحن أو يتخزن مع المكسرات؟', 1],
  ['جوز الطيب|جوزه الطيب|nutmeg', 'جوزة الطيب', '', '', ''],
  ['زيت حار', 'زيت حار', '', '', ''],
  ['عيش الغراب', 'مشروم', '', '', ''],
  ['حمص الشام', 'حمص الشام', '', '', ''],
  ['شوربه حمص', 'شوربة الحمص', '', '', ''],
  ['تركي قهوه|قهوه تركي|بن تركي|turkish coffee', 'بن', 'c', '', 'القهوة التركي بن، والبن فيه كافيين'],
  ['ديك رومي|turkey', 'ديك رومي', 'p', '', 'الديك الرومي من الطيور'],
  ['سمنه نباتي|سمن نباتي', 'سمنة نباتي', '', 'd', 'السمنة لازم تتأكد إنها نباتي فعلًا', 'السمنة نباتي ولا بلدي؟'],

  // ── dairy ──
  ['حليب مكثف|لبن مكثف|condensed milk', 'لبن مكثف', 'du', '', 'اللبن المكثف لبن متركز وعليه سكر'],
  ['كريمه لباني|كريمه لبن|كريمه الطبخ|كريمه طبخ|cream', 'كريمة', 'd', '', 'الكريمة من اللبن'],
  ['ويبد كريم|ويبينج كريم|ويب كريم|كريمه مخفوقه|كريم شانتيه|شانتيه|whipped cream', 'ويبد كريم', 'du', '', 'الويبد كريم كريمة لباني مخفوقة|الويبد كريم بيتخفق بسكر', '', 1],
  ['كريمه تزيين', 'كريمة تزيين', 'u', 'd', 'كريمة التزيين ساعات لباني وساعات نباتي|كريمة التزيين عليها سكر', 'كريمة التزيين لباني ولا نباتي؟'],
  ['كريمه فستق|كريمه بستاشيو|صوص فستق|صوص بستاشيو|صوص كريمه فستق|pistachio cream', 'كريمة فستق', 'nu', 'd', 'كريمة الفستق مكسرات مطحونة|كريمة الفستق كتير بيبقى فيها لبن|كريمة الفستق عليها سكر', 'كريمة الفستق فيها لبن؟'],
  ['كريمه وبسكوت لوتس|لوتس كريمه وبسكوت|كريمه لوتس|لوتس صوص|صوص لوتس', 'كريمة لوتس', 'gu', '', 'كريمة اللوتس بسكوت قمح مطحون|كريمة اللوتس عليها سكر'],
  ['كريمه الثوم|كريمه توم|كريمه ثوم|توميه', 'كريمة الثوم', '', 'de', 'كريمة الثوم ساعات فيها لبن أو بيض', 'كريمة الثوم معمولة بإيه؟'],
  ['كريمه جبنه|كريم تشيز|كريمه الجبنه|جبنه كريمي|جبن كريمي|cream cheese', 'جبنة كريمي', 'd', '', 'الجبنة الكريمي من اللبن'],
  ['كريمه|كريما', 'كريمة', 'd', '', 'الكريمة من اللبن'],
  ['كريمي|كريميه|creamy', 'صوص كريمي', '', 'd', 'كلمة «كريمي» غالبًا معناها كريمة أو جبنة', 'القوام الكريمي ده كريمة لباني؟'],
  ['زبده|butter', 'زبدة', 'd', '', 'الزبدة من اللبن'],
  ['سمنه بلدي|سمن بلدي|سمنه|سمن|ghee', 'سمنة', 'd', '', 'السمنة بتتعمل من الزبدة، يعني ألبان'],
  ['قشطه', 'قشطة', 'd', '', 'القشطة هي وش اللبن', '', 1],
  ['جبنه بيضا|جبنه بيضاء|جبنه قديمه|جبنه قريش|جبنه|جبن|اجبان|تشيز|شيز|cheese|cheeses', 'جبنة', 'd', '', 'الجبنة من اللبن', '', 1],
  ['موتزاريلا|موزاريلا|موتزريلا|موزريلا|mozzarella', 'موتزاريلا', 'd', '', 'الموتزاريلا نوع جبنة', '', 1],
  ['صوص شيدر|شيدر|cheddar', 'جبنة شيدر', 'd', '', 'الشيدر نوع جبنة', '', 1],
  ['بارميزان|برميزان|بارميجيانو|parmesan', 'بارميزان', 'd', '', 'البارميزان نوع جبنة', '', 1],
  ['جبنه كيري|كيري', 'جبنة كيري', 'd', '', 'الكيري نوع جبنة'],
  ['جبنه رومي|رومي', 'جبنة رومي', 'd', '', 'الرومي نوع جبنة', '', 1],
  ['جبنه زرقا|روكفور|بلو تشيز|جبنه فيتا|فيتا|حلوم|حلومي|ريكوتا|بوراتا|براتا|جبنه حلوم|feta|halloumi|ricotta|burrata', 'جبنة', 'd', '', 'دي أنواع جبنة من اللبن', '', 1],
  ['كريمه ماسكاربوني|ماسكاربوني|مسكربوني|ماسكربوني|mascarpone', 'ماسكاربوني', 'd', '', 'الماسكاربوني جبنة كريمي'],
  ['زبادي|زبادى|يوغرت|رايب|لبن رايب|yogurt|yoghurt', 'زبادي', 'd', '', 'الزبادي لبن متخمّر'],
  ['ايس كريم|ايسكريم|جيلاتي|ice cream|gelato', 'آيس كريم', 'du', 'e', 'الآيس كريم أساسه لبن وكريمة|الآيس كريم ساعات بيدخل فيه صفار بيض|الآيس كريم عليه سكر', 'الآيس كريم فيه بيض؟'],
  ['لبن مبخر|لبن سخن|فوم لبن|لبن بودره|لبن|حليب|ميلك|milk', 'لبن', 'd', '', ''],
  ['لبنه|labneh', 'لبنة', 'd', '', 'اللبنة زبادي متصفّي'],
  ['نوتيلا|nutella', 'نوتيلا', 'dnu', 'c', 'النوتيلا فيها بندق ولبن|النوتيلا عليها سكر|النوتيلا فيها كاكاو، والكاكاو فيه كافيين بسيط'],
  ['وايت صوص|صوص وايت|صوص ابيض|بشاميل|باشميل|بيشاميل|white sauce|bechamel', 'وايت صوص', 'dg', '', 'الوايت صوص لبن وزبدة ودقيق'],
  ['الفريدو|alfredo', 'صوص ألفريدو', 'd', 'g', 'الألفريدو كريمة وجبنة|صوص الألفريدو ساعات بيتقل بدقيق', 'صوص الألفريدو متقل بدقيق؟'],
  ['صوص رانش|رانش|ranch', 'صوص رانش', 'd', 'e', 'صوص الرانش بيدخل فيه لبن رايب|صوص الرانش ساعات أساسه مايونيز، يعني بيض', 'صوص الرانش فيه مايونيز؟'],
  ['موسلين|mousseline', 'موسلين', 'd', '', 'الموسلين بطاطس مهروسة بزبدة وكريمة'],
  ['بيوريه البطاطس|بطاطس بيوريه|بطاطس مهروسه|ماشد بوتيتو|mashed potato|mashed potatoes', 'بطاطس بيوريه', '', 'd', 'البطاطس البيوريه غالبًا فيها زبدة أو لبن', 'البطاطس البيوريه فيها زبدة أو لبن؟'],
  ['فيلوتيه|فلوتيه|veloute|velouté', 'فيلوتيه', '', 'dg', 'الفيلوتيه شوربة بتتقل بدقيق وزبدة أو كريمة', 'الشوربة متقّلة بكريمة ودقيق؟'],
  ['ريزوتو|risotto', 'ريزوتو', '', 'd', 'الريزوتو غالبًا بيخلص بزبدة وبارميزان', 'الريزوتو خالص بزبدة وبارميزان؟'],
  ['ارز معمر|رز معمر|معمر', 'رز معمر', 'd', '', 'الرز المعمر بيتعمل باللبن والقشطة'],
  ['ارز ابيض|رز ابيض|ارز بسمتي|رز بسمتي|basmati rice|white rice', 'رز', '', 'd', 'الرز كتير بيتعمل بسمنة أو زبدة', 'الرز معمول بسمنة ولا بزيت؟'],
  ['تقليه|طشه|تقليه توم', 'تقلية', '', 'd', 'التقلية كتير بتتعمل بسمنة، يعني ألبان', 'التقلية بسمنة ولا بزيت؟'],
  ['سوتيه', 'خضار سوتيه', '', 'd', 'السوتيه كتير بيتشوّح في زبدة', 'السوتيه متشوّح بزبدة ولا بزيت؟'],
  ['صوص مشروم|مشروم صوص|mushroom sauce', 'صوص المشروم', '', 'dg', 'صوص المشروم غالبًا بكريمة ودقيق', 'صوص المشروم فيه كريمة أو دقيق؟'],

  // ── chocolate, sauces and sweets ──
  ['وايت شوكليت|وايت شوكولاته|وايت شوكلت|وايت شوكولا|شوكولاته بيضا|شوكولاته بيضاء|white chocolate', 'وايت شوكليت', 'du', '', 'الوايت شوكليت فيها لبن وسكر'],
  ['موس شوكولاته|موس شوكليت|موس|mousse', 'موس', 'du', 'e', 'الموس كريمة مخفوقة|الموس ساعات بيتعمل ببيض ني|الموس عليه سكر', 'الموس فيه بيض ني؟'],
  ['جاناش شوكولاته|جاناش|ganache', 'جاناش', 'du', '', 'الجاناش شوكولاتة سايحة بكريمة'],
  ['صوص شوكولاته|صوص شوكلت|صوص شوكليت|بودر شوكلت|شوكولاته|شوكليت|شوكلت|شوكلاته|شوكولا|تشوكليت|chocolate', 'شوكولاتة', 'u', 'dc', 'الشوكولاتة كتير بيبقى فيها لبن|الشوكولاتة فيها كافيين بسيط|الشوكولاتة عليها سكر', 'الشوكولاتة المستخدمة فيها لبن؟'],
  ['بودر كاكاو|كاكاو|cocoa', 'كاكاو', '', 'c', 'الكاكاو فيه كافيين بسيط'],
  ['صوص كراميل|صوص كارميل|توبينج كارمل|توبينج كراميل|كراميل|كارميل|كارمل|كرمل|توفي|caramel|toffee', 'كراميل', 'u', 'd', 'صوص الكراميل كتير بيتعمل بكريمة أو زبدة|الكراميل نفسه سكر متحمّص', 'صوص الكراميل فيه كريمة أو زبدة؟', 1],
  ['كاسترد|custard', 'كاسترد', 'du', 'e', 'الكاسترد بيتعمل باللبن|الكاسترد ساعات بيتعمل بصفار بيض|الكاسترد عليه سكر', 'الكاسترد فيه بيض؟'],
  ['مهلبيه|بودنج|رز بلبن|ارز بلبن|ارز باللبن|رز باللبن|pudding', 'رز بلبن', 'du', '', 'أساسه لبن وسكر'],
  ['ام علي', 'أم علي', 'dgu', 'n', 'أم علي عجينة مخبوزة في لبن|أم علي غالبًا بيتحط فيها مكسرات', 'أم علي عليها مكسرات؟'],
  ['كنافه|kunafa', 'كنافة', 'gu', 'dn', 'الكنافة عجينة من دقيق القمح|الكنافة كتير بتتعمل بسمنة، يعني ألبان|الكنافة كتير بيتحط عليها مكسرات', 'الكنافة فيها سمنة أو مكسرات؟'],
  ['بسبوسه|basbousa', 'بسبوسة', 'gu', 'dn', 'البسبوسة سميد، والسميد من القمح|البسبوسة كتير بيدخل فيها زبادي وسمنة|البسبوسة كتير بيتحط عليها مكسرات', 'البسبوسة فيها زبادي أو مكسرات؟'],
  ['بقلاوه|جلاش|baklava', 'بقلاوة', 'gu', 'dn', 'البقلاوة رقايق عجين من القمح|البقلاوة غالبًا محشية مكسرات|البقلاوة بتتدهن سمنة، يعني ألبان', 'البقلاوة محشية مكسرات؟'],
  ['قطايف', 'قطايف', 'gu', 'dn', 'القطايف عجينة من دقيق القمح|القطايف غالبًا محشية مكسرات|القطايف ساعات محشية قشطة', 'حشوة القطايف فيها إيه؟'],
  ['كريم بروليه|كريم كراميل|creme brulee', 'كريم كراميل', 'deu', '', 'بيتعمل من لبن وبيض'],
  ['تيراميسو|تراميسو|tiramisu', 'تيراميسو', 'dgecu', '', 'التيراميسو بسكوت من القمح متغمّس في قهوة، وعليه جبنة ماسكاربوني|التيراميسو بيدخل فيه بيض'],
  ['سان سباستيان|san sebastian cheesecake|san sebastian cheese cake|san sebastian', 'جبنة كريمي وبيض', 'deu', 'g', 'السان سباستيان جبنة كريمي وبيض', 'السان سباستيان فيه دقيق؟'],
  ['تشيز كيك|cheesecake|cheese cake', 'تشيز كيك', 'dgu', 'e', 'التشيز كيك جبنة كريمي على قاعدة بسكوت|القاعدة بسكوت من دقيق القمح|التشيز كيك كتير بيتعمل ببيض|التشيز كيك عليه سكر', 'التشيز كيك فيه بيض؟'],
  ['مولتن كيك|مولتن|لافا كيك|molten cake|lava cake', 'كيك المولتن', 'geu', 'd', 'المولتن كيك دقيق وبيض وشوكولاتة|المولتن كيك غالبًا بيتعمل بزبدة|المولتن كيك عليه سكر', 'المولتن كيك فيه زبدة؟'],
  ['كرواسون|كرواسو|croissant', 'كرواسون', 'dg', 'e', 'الكرواسون عجينة مورّقة بالزبدة', 'الكرواسون مدهون بيض؟'],
  ['بريوش|brioche', 'بريوش', 'dge', '', 'البريوش عيش فيه زبدة وبيض'],
  ['وافل|بان كيك|بانكيك|كريب|waffle|pancake|pancakes|crepe', 'عجينة الوافل والكريب', 'dge', '', 'العجينة دقيق وبيض ولبن'],
  ['ليدي فينجر|ليدي فنجر|ladyfingers|ladyfinger', 'بسكوت ليدي فينجر', 'geu', '', 'الليدي فينجر بسكوت بالبيض والدقيق'],
  ['بسكوت لوتس|لوتس|lotus', 'بسكوت لوتس', 'gu', '', 'اللوتس بسكوت من دقيق القمح|اللوتس عليه سكر', '', 1],
  ['بسكوت اوريو|اوريو|oreo', 'أوريو', 'gu', 'd', 'الأوريو بسكوت من دقيق القمح|الأوريو ساعات بيبقى فيه لبن|الأوريو عليه سكر', 'الأوريو المستخدم فيه لبن؟', 1],
  ['مالتيزر|مالتيزرز|maltesers|malteser', 'مالتيزر', 'dgu', 'c', 'المالتيزر شوكولاتة باللبن وجواها شعير|المالتيزر عليه سكر|المالتيزر شوكولاتة، وفيها كافيين بسيط', '', 1],
  ['فيريرو|ferrero', 'فيريرو', 'dngu', '', 'الفيريرو بندق وويفر وشوكولاتة'],
  ['سنيكرز|snickers', 'سنيكرز', 'dnu', '', 'السنيكرز فيه فول سوداني ولبن'],
  ['تويكس|كيت كات|كت كات|twix|kitkat', 'بسكوت بالشوكولاتة', 'dgu', '', 'ده بسكوت قمح وشوكولاتة باللبن'],
  ['كيندر|kinder', 'كيندر', 'du', 'ng', 'الكيندر شوكولاتة باللبن', 'نوع الكيندر ده فيه بندق؟'],
  ['ويفر|wafer', 'ويفر', 'gu', 'dn', 'الويفر رقايق من دقيق القمح|الويفر ساعات محشي بندق|الويفر ساعات محشي كريمة لبن|الويفر عليه سكر', 'الويفر محشي بندق أو لبن؟', 1],
  ['قاعده بسكوت|بسكوت|بسكويت|biscuit|biscuits|cookie|cookies|كوكيز|كوكي', 'بسكوت', 'gu', 'de', 'البسكوت من دقيق القمح|البسكوت ساعات بيدخل فيه لبن أو بيض|البسكوت عليه سكر', 'البسكوت فيه لبن أو بيض؟'],
  ['قاعده مقرمشه', 'قاعدة مقرمشة', '', 'gnd', 'القاعدة المقرمشة غالبًا بسكوت أو مكسرات', 'القاعدة المقرمشة معمولة من إيه؟'],
  ['كرامبل|crumble', 'كرامبل', 'gu', 'd', 'الكرامبل دقيق وزبدة وسكر', 'الكرامبل فيه زبدة؟'],
  ['كاب كيك|كاب كيب|كب كيك|كيكه|كيك|تورته|جاتوه|مافن|براونيز|براوني|دونات|دوناتس|سينابون|cake|cakes|brownie|brownies|muffin|cupcake|donut', 'كيك', 'geu', 'd', 'الكيك فيه دقيق وبيض|الكيك كتير بيتعمل بزبدة أو لبن|الكيك عليه سكر', 'الكيك فيه زبدة أو لبن؟'],
  ['تارت|tart', 'عجينة التارت', 'gu', 'de', 'قاعدة التارت عجينة من دقيق القمح|عجينة التارت غالبًا فيها زبدة وبيض', 'عجينة التارت فيها زبدة أو بيض؟'],
  ['مارشميلو|marshmallow', 'مارشميلو', 'u', '', 'المارشميلو سكر'],
  ['ميرنج|meringue', 'ميرنج', 'eu', '', 'الميرنج بياض بيض وسكر'],

  // ── gluten ──
  ['عيش بلدي|عيش محمص|عيش|خبز فرنسي|خبز|توست|باجيت|باجت|كروتون|كرتون العيش|كروستيني|كراكرز|جريسيني|فوكاتشا|فوكاشيا|تشاباتا|شاباتا|تورتيلا|bread|toast|baguette|croutons|crostini|crackers|grissini|focaccia|ciabatta|tortilla|bun', 'عيش', 'g', '', 'العيش من دقيق القمح'],
  ['معجنات|مخبوزات|pastries|pastry', 'معجنات', 'g', 'de', 'المعجنات من دقيق القمح|المعجنات كتير بيدخل فيها زبدة وبيض', 'المعجنات فيها زبدة أو بيض؟'],
  ['عجينه رقاق|رقاق', 'رقاق', 'g', '', 'الرقاق عجينة من دقيق القمح'],
  ['عجينه سمبوسك|سمبوسك|سمبوسه|sambousek|samosa', 'عجينة سمبوسك', 'g', '', 'عجينة السمبوسك من دقيق القمح'],
  ['فطير مشلتت|مشلتت', 'فطير مشلتت', 'dg', '', 'المشلتت عجينة دقيق بتتفرد بالسمنة'],
  ['عجينه فطير|فطيره|فطير|فطاير|feteer', 'عجينة الفطير', 'g', '', 'عجينة الفطير من دقيق القمح'],
  ['بيتزا|pizza', 'عجينة البيتزا', 'g', 'd', 'عجينة البيتزا من دقيق القمح|البيتزا غالبًا بتنزل بجبنة', 'البيتزا دي عليها جبنة؟'],
  ['عجينه|عجين|سبرنج رول|dough', 'عجينة', 'g', '', 'العجينة من دقيق القمح'],
  ['لسان عصفور|لسان العصفور|orzo', 'لسان عصفور', 'g', '', 'لسان العصفور مكرونة من دقيق القمح'],
  ['مكرونه|باستا|سباجيتي|اسباجتي|سباغيتي|بيني|فيتوتشيني|فوتوتشيني|لازانيا|نودلز|رافيولي|شعريه|نيوكي|pasta|spaghetti|penne|fettuccine|lasagna|noodles|ravioli', 'مكرونة', 'g', '', 'المكرونة من دقيق القمح'],
  ['نجرسكو|نجريسكو|negresco', 'نجرسكو', 'dgp', '', 'النجرسكو مكرونة بفراخ وكريمة'],
  ['كشري|كشرى|koshary', 'كشري', 'g', '', 'الكشري فيه مكرونة وشعرية'],
  ['دقيق|طحين|flour', 'دقيق', 'g', '', 'الدقيق من القمح'],
  ['كوردون بلو|cordon bleu', 'كوردون بلو', 'dgp', 'em', 'الكوردون بلو فراخ محشية جبنة ومتغطية ببقسماط|الكوردون بلو غالبًا بيتغمّس في بيض', 'الكوردون بلو متغطي ببيض؟'],
  ['بانيه|بقسماط|كرسبي|كريسبي|استربس|ستربس|زنجر|panne|crispy chicken|breaded|breadcrumbs', 'بقسماط', 'g', 'e', 'البانيه متغطي بدقيق وبقسماط|البانيه غالبًا بيتغمّس في بيض', 'البانيه متغمّس في بيض؟'],
  ['حواوشي|hawawshi', 'حواوشي', 'gm', '', 'الحواوشي لحمة مفرومة جوه عيش بلدي'],
  ['برجر|بورجر|همبرجر|برغر|burger', 'عيش البرجر', 'g', 'msde', 'البرجر بيتقدم في عيش من القمح|عيش البرجر غالبًا عليه سمسم|عيش البرجر ساعات فيه لبن وبيض', 'عيش البرجر عليه سمسم أو فيه لبن وبيض؟'],
  ['ساندوتش|ساندويتش|سندوتش|سندويتش|راب|كلوب ساندوتش|sandwich|wrap', 'عيش الساندوتش', 'g', 'e', 'الساندوتش في عيش من القمح|الساندوتش ساعات فيه مايونيز', 'الساندوتش فيه مايونيز؟'],
  ['شاورما|shawarma', 'شاورما', '', 'gs', 'الشاورما بتيجي بعيش وطحينة في الغالب', 'الشاورما معاها طحينة أو عيش؟'],
  ['فته|fatta|fatteh', 'عيش الفتة', 'g', 'd', 'الفتة أساسها عيش محمص|عيش الفتة ساعات بيتحمص بسمنة، يعني ألبان', 'عيش الفتة متحمص بسمنة؟'],
  ['تبوله|tabbouleh', 'تبولة', 'g', '', 'التبولة فيها برغل، والبرغل قمح'],
  ['برغل|فريك|كسكسي|كسكس|سميد|قمح|بليله|bulgur|freekeh|couscous|semolina|wheat', 'برغل أو فريك', 'g', '', 'البرغل والفريك والكسكسي كلهم من القمح'],
  ['كبيبه|كبه|kibbeh', 'كبيبة', 'gm', 'n', 'الكبيبة لحمة وبرغل، والبرغل قمح|حشوة الكبيبة ساعات فيها صنوبر، وهو من المكسرات', 'حشوة الكبيبة فيها صنوبر؟'],
  ['صويا صوص|صوص صويا|صوص الصويا|ترياكي|تيرياكي|soy sauce|teriyaki', 'صويا صوص', 'g', '', 'الصويا صوص بيتعمل بقمح'],
  ['بيريل|باربيكان|birell', 'شعير', 'g', 'u', 'البيريل معمول من الشعير، والشعير فيه جلوتين', 'البيريل ده عليه سكر؟'],
  ['شعير|barley', 'شعير', 'g', '', 'الشعير فيه جلوتين زي القمح'],
  ['شوفان|oats', 'شوفان', '', 'g', 'الشوفان كتير بيتطحن مع القمح', 'الشوفان ده مكتوب عليه خالي من الجلوتين؟'],
  ['بطاطس محمره|بطاطس مقليه|زيت قلي|مقلي|مقليه|فرينش فرايز|french fries|fries|fried', 'زيت القلي', '', 'g', 'زيت القلي ساعات بيتقلي فيه بانيه ببقسماط', 'زيت القلي بيتقلي فيه حاجات بدقيق؟'],
  ['صوص باربيكيو|صوص باربكيو|باربيكيو|باربكيو|bbq|barbecue', 'صوص باربيكيو', 'u', 'g', 'صوص الباربيكيو ساعات بيدخل فيه قمح أو شعير', 'صوص الباربيكيو فيه قمح؟'],

  // ── nuts and sesame ──
  ['فول سوداني|سوداني|peanut|peanuts', 'فول سوداني', 'n', '', 'الفول السوداني من أقوى مسببات الحساسية', '', 1],
  ['بن بالبندق|قهوه بندق|بندق|hazelnut|hazelnuts', 'بندق', 'n', '', 'البندق من المكسرات'],
  ['فستق مجروش|فستق حلبي|فستق|بستاشيو|pistachio', 'فستق', 'n', '', 'الفستق من المكسرات', '', 1],
  ['مكسرات متنوعه|مكسرات|nuts', 'مكسرات', 'n', '', '', '', 1],
  ['عين جمل|عين الجمل|جوز|walnut|walnuts', 'جوز (عين جمل)', 'n', '', 'الجوز هو عين الجمل، من المكسرات'],
  ['لوز|كاجو|بيكان|صنوبر|ماكاداميا|almond|almonds|cashew|cashews|pecan|pine nuts', 'مكسرات', 'n', '', 'اللوز والكاجو من المكسرات', '', 1],
  ['برالين|praline', 'برالين', 'nu', '', 'البرالين مكسرات بالكراميل'],
  ['بيستو|pesto', 'بيستو', '', 'nd', 'البيستو كتير بيتعمل بمكسرات وبارميزان', 'البيستو فيه مكسرات أو بارميزان؟'],
  ['صوص طحينه|طحينه|tahini', 'طحينة', 's', '', 'الطحينة سمسم مطحون'],
  ['سمسم|sesame', 'سمسم', 's', '', '', '', 1],
  ['حلاوه طحينيه|حلاوه|halva', 'حلاوة طحينية', 'su', '', 'الحلاوة معمولة من الطحينة، والطحينة سمسم'],
  ['بابا غنوج|باباغنوج|متبل|baba ghanoush|moutabal', 'بابا غنوج', 's', '', 'بابا غنوج باذنجان بطحينة، والطحينة سمسم'],
  ['حمص|hummus', 'حمص', '', 's', 'الحمص المهروس غالبًا فيه طحينة', 'الحمص فيه طحينة؟'],
  ['طعميه|فلافل|falafel', 'طعمية', '', 'sg', 'الطعمية ساعات بيتحط عليها سمسم أو فيها دقيق', 'الطعمية عليها سمسم أو فيها دقيق؟'],
  ['زعتر|دقه|zaatar|dukkah', 'زعتر', '', 'sn', 'خلطة الزعتر والدقة كتير فيها سمسم', 'خلطة الزعتر فيها سمسم أو مكسرات؟'],

  // ── egg ──
  ['مايونيز|مايونيز|هولنديز|ترتار صوص|صوص ترتار|mayonnaise|mayo|hollandaise', 'مايونيز', 'e', '', 'المايونيز أساسه صفار بيض'],
  ['بيض مخفوق|بيض|بيضه|صفار البيض|بياض البيض|egg|eggs', 'بيض', 'e', '', ''],
  ['قرص اومليت|اومليت|اوملت|عجه|شكشوكه|omelette|omelet|shakshuka', 'أومليت', 'e', 'd', 'الأومليت بيض، وكتير بيتعمل بزبدة', 'الأومليت معمول بزبدة ولا بزيت؟'],
  ['سيزر|caesar', 'صوص سيزر', '', 'defg', 'صوص السيزر غالبًا فيه بيض وبارميزان وأنشوجة سمك', 'صوص السيزر معمول من إيه بالظبط؟'],

  // ── fish and seafood ──
  ['كفته سمك|كفته السمك', 'سمك', 'f', 'g', 'الكفتة دي من السمك', 'كفتة السمك فيها بقسماط؟'],
  ['كفته جمبري|كفته الجمبري', 'جمبري', 'h', 'g', 'الكفتة دي من الجمبري', 'كفتة الجمبري فيها رز ولا بقسماط؟'],
  ['تونه|tuna', 'تونة', 'f', '', 'التونة سمك'],
  ['سلمون|سالمون|salmon', 'سلمون', 'f', '', 'السلمون سمك'],
  ['سمكه|سمك|اسماك|بلطي|بوري|دنيس|قاروص|وقار|سردين|رنجه|فسيخ|ملوحه|هامور|fish|sea bass|sea bream', 'سمك', 'f', '', ''],
  ['انشوجه|انشوفي|كافيار|بطارخ|anchovy|anchovies|caviar', 'أنشوجة', 'f', '', 'الأنشوجة سمك صغير مملّح'],
  ['جمبري|روبيان|شريمب|شرمب|كابوريا|كابوريه|سلطعون|كراب|استاكوزا|لوبستر|shrimp|shrimps|prawn|prawns|crab|lobster', 'جمبري', 'h', '', 'الجمبري والكابوريا من القشريات'],
  ['كاليماري|كالاماري|سبيط|جندوفلي|محار|اخطبوط|بلح البحر|سي فود|سيفود|فواكه البحر|calamari|squid|clams|mussels|oysters|octopus|seafood', 'أكل بحري', 'h', '', 'السبيط والجندوفلي من الأكل البحري'],

  // ── poultry (before meat: «كفتة فراخ») ──
  ['كفته فراخ|كفته دجاج|كفته الفراخ', 'فراخ', 'p', 'g', 'الكفتة دي من الفراخ', 'كفتة الفراخ فيها بقسماط؟'],
  ['كبد فراخ|كبده فراخ|سجق فراخ|برجر فراخ|chicken liver', 'فراخ', 'p', '', 'ده من الفراخ'],
  ['شيش طاووق|شيش طاووك|شيش|طاووق|طاووك|shish tawook|shish taouk', 'شيش طاووق', 'p', 'd', 'تتبيلة الشيش كتير بيدخل فيها زبادي أو لبن', 'تتبيلة الشيش فيها زبادي أو لبن؟'],
  ['صدور دجاج|صدور فراخ|قطع فراخ|شوربه فراخ|فراخ|فرخه|دجاج|دجاجه|تشيكن|شيكن|وينجز|اجنحه|chicken|wings', 'فراخ', 'p', '', ''],
  ['حمام محشي|حمام|بط|بطه|وز|سمان|duck|pigeon|quail', 'طيور', 'p', '', ''],

  // ── meat ──
  ['شوربه لحمه|مرقه لحمه|مرقه لحم|beef broth|beef stock', 'شوربة لحمة', 'm', '', 'شوربة اللحمة مرقة حيواني'],
  ['كفته مشويه|كفته|كوفته|kofta', 'كفتة', 'm', 'g', 'الكفتة ساعات بيدخل فيها بقسماط', 'الكفتة فيها بقسماط أو دقيق؟'],
  ['سجق شرقي|سجق|sausage|sausages', 'سجق', 'm', 'gx', 'السجق ساعات بيدخل فيه دقيق أو شطة', 'السجق فيه دقيق أو شطة؟'],
  ['بسطرمه|pastrami|basterma', 'بسطرمة', 'm', 'x', 'البسطرمة لحمة متغطية بخلطة حرّاقة شوية', 'البسطرمة حرّاقة؟'],
  ['ممبار|mombar', 'ممبار', 'm', '', 'الممبار أمعاء محشية رز، يعني لحوم'],
  ['كبده|كلاوي|كوارع|عكاوي|نيفه|طرب|liver|oxtail', 'كبدة وحلويات لحوم', 'm', '', 'دي كلها لحوم'],
  ['بيبروني|سلامي|هوت دوج|لانشون|بيكون|بولونيز|روزبيف|pepperoni|salami|hot dog|bacon|bolognese|roast beef', 'لحوم مصنّعة', 'm', '', 'البيبروني والسلامي لحوم مصنّعة'],
  ['لحمه مفرومه|لحمه|لحم|لحوم|كباب|ضلع ضاني|ضلوع|ضلع|ريش|ريشه|ضاني|ضانى|بتلو|كندوز|بيف|انتركوت|ستيك|روستو|تندرلوين|موزه ضاني|beef|lamb|veal|steak|ribs|kebab|kabab|meat|tenderloin', 'لحمة', 'm', '', ''],
  ['مرقه|مرق|شوربه|broth|stock', 'شوربة', '', 'mp', 'الشوربة ممكن تكون مرقة لحمة أو فراخ حتى لو الطبق خضار', 'الشوربة أساسها مرقة لحمة ولا خضار؟'],

  // ── caffeine ──
  ['قهوه منزوعه الكافيين|ديكاف|decaf', 'قهوة منزوعة الكافيين', '', 'c', 'الديكاف فيه كمية كافيين بسيطة', 'البن ده ديكاف فعلًا؟'],
  ['تارو لاتيه|لاتيه تارو', 'تارو', 'd', '', 'التارو لاتيه لبن ومفيهوش بن'],
  ['شاي اخضر|green tea', 'شاي أخضر', 'c', '', 'الشاي الأخضر فيه كافيين زي الشاي العادي'],
  ['شاي اعشاب|herbal tea', 'أعشاب', '', '', ''],
  ['بودر ماتشا|ماتشا|matcha', 'ماتشا', 'c', '', 'الماتشا شاي أخضر مطحون، وفيه كافيين'],
  ['ايس تي|شاي|كرك|تشاي|tea|chai|iced tea', 'شاي', 'c', '', 'الشاي فيه كافيين'],
  ['كابتشينو|كابوتشينو|لاتيه|فلات وايت|كورتادو|ميكاتو|مكياتو|ماكياتو|cappuccino|latte|flat white|cortado|macchiato', 'إسبريسو باللبن', 'cd', '', 'ده إسبريسو ولبن'],
  ['موكا|mocha', 'موكا', 'cu', 'd', 'الموكا إسبريسو بالشوكولاتة|الموكا غالبًا بتتعمل بلبن', 'الموكا فيها لبن؟'],
  ['فرابتشينو|فرابيتشينو|frappuccino', 'فرابتشينو', 'cdu', '', 'الفرابتشينو قهوة ولبن وتلج'],
  ['شوت اسبريسو|شوتين اسبريسو|حبوب الاسبرسو|اسبريسو|اسبرسو|ايسبريسو|ريستريتو|امريكان كوفي|امريكانو|امريكان|كولد برو|espresso|americano|cold brew', 'إسبريسو', 'c', '', 'الإسبريسو قهوة مركزة'],
  ['بودر كوفي|بن فرنساوي|نسكافيه|نسكافه|قهوه|كوفي|بن|coffee|nescafe', 'بن', 'c', '', 'البن فيه كافيين'],
  ['كوكاكولا|كوكا كولا|كولا|بيبسي|cola|coke|pepsi', 'كولا', 'cu', '', 'الكولا فيها كافيين وسكر'],
  ['ريد بول|ريدبول|مونستر|باور هورس|ستينج|red bull|energy drink', 'ريد بول', 'cu', '', 'مشروب الطاقة فيه كافيين وسكر'],

  // ── sugar and heat ──
  ['دبس رمان|دبس الرمان', 'دبس رمان', '', 'u', 'دبس الرمان عصير متركز', 'دبس الرمان عليه سكر؟'],
  ['عسل نحل|عسل ابيض|عسل اسود|عسل|honey|molasses', 'عسل', 'u', '', 'العسل سكر طبيعي متركز', '', 1],
  ['سيرب سكر|سكر بودره|سكر|سيرب|سيراب|شربات|مربي|syrup|sugar|jam', 'سكر', 'u', '', ''],
  ['موهيتو فليفر|موهيتو فلفر|فلفر موهيتو|فلفر|فليفر|فلافر|توبينج|توبنج|سيراب الرمان|topping|flavour|flavor', 'سيرب بنكهة', 'u', '', 'التوبينج والفليفر سيرب بسكر'],
  ['سبرايت|اسبرايت|سفن اب|سڤن اب|فانتا|ميرندا|شويبس|sprite|fanta|schweppes', 'مياه غازية محلّاة', 'u', '', 'المياه الغازية دي محلّاة بسكر'],
  ['بودر سحلب|سحلب|sahlab', 'بودر سحلب', '', 'u', 'بودر السحلب الجاهز غالبًا فيه سكر', 'بودر السحلب عليه سكر؟'],
  ['موهيتو|نكهه|تارو|سويت بتيتو|سويت بوتيتو|mojito|taro', 'نكهة جاهزة', '', 'u', 'النكهات الجاهزة غالبًا محلّاة بسكر', 'النكهة دي عليها سكر؟'],
  ['ليمون|لايم|lemon|lime', 'ليمون', '', 'u', 'الليمون في المشروبات غالبًا بيتحلّى بسكر', 'الليمون متضاف عليه سكر؟'],
  ['شطه|هالبينو|هالابينو|جالابينو|فلفل حار|هوت صوص|بافلو|سيراتشا|هريسه|سبايسي|chili|jalapeno|jalapeño|spicy|sriracha|buffalo', 'شطة', 'x', '', ''],
  ['مكسيكان|مكسيكي|تندوري|كاجن|كاري|mexican|tandoori|cajun|curry', 'خلطة حرّاقة', '', 'x', 'الخلطة دي غالبًا حرّاقة', 'درجة الشطة في الطبق ده إيه؟'],
  ['بيوريه|عصير|مانجو|فراوله|جوافه|برتقال|اناناس|بطيخ|كيوي|تفاح|موز|رمان|توت|بلوبيري|راسبري|باشون|ليتشي|فواكه|فاكهه|juice|mango|strawberry|orange|pineapple|watermelon|apple|banana|berries|fruit|fruits', 'فاكهة', '', 'u', 'الفاكهة فيها سكر طبيعي عالي', 'العصير متضاف عليه سكر؟'],
];

const NORMS = new Map<string, string>();
/** Arabic (and English) text without the differences people type: hamza, ة/ه, ى/ي, diacritics. (Each text worked out once.) */
export function norm(s: string): string {
  let n = NORMS.get(s);
  if (n === undefined) { n = plainText(s); if (NORMS.size > 20000) NORMS.clear(); NORMS.set(s, n); }
  return n;
}
function plainText(s: string): string {
  return s.toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .replace(/ڤ/g, 'ف').replace(/پ/g, 'ب').replace(/چ/g, 'ج').replace(/گ/g, 'ك').replace(/é|è/g, 'e').replace(/[^\u0621-\u064Aa-zñ ]+/g, ' ').replace(/\s+/g, ' ').trim();
}
const AL = /^(?:وبال|وال|بال|فال|كال|لل|ال)(?=..)/;
/** The forms one written word can stand for: «بالسمنة» → بالسمنه، سمنه. */
function bare(w: string): string[] {
  const a = w.replace(AL, '');
  const out = [w, a];
  if (/^[وب]/.test(a) && a.length > 3) out.push(a.slice(1), a.slice(1).replace(AL, ''));
  return out;
}

const WORDS: Word[] = ROWS.map(([forms, label, has, maybe, why, ask = '', top]) => ({
  forms: forms.split('|').map((f) => norm(f).split(' ')), label, has: [...has].map((c) => CODE[c]), maybe: [...maybe].map((c) => CODE[c]), why, ask, top: !!top,
}));
/** Every written form with its first word, longest first: «جبنة كيري» is found before «جبنة». */
const INDEX = new Map<string, { form: string[]; word: Word }[]>();
WORDS.forEach((word) => word.forms.forEach((form) => {
  const l = INDEX.get(form[0]) ?? [];
  l.push({ form, word }); INDEX.set(form[0], l);
}));
INDEX.forEach((l) => l.sort((a, b) => b.form.length - a.form.length));

/** A reason is only shown for the fact it talks about: «عجينة البيتزا من دقيق القمح» explains gluten, not milk. */
const SAYS: Record<Fact, RegExp> = {
  dairy: /لبن|ألبان|زبد|سمن|جبن|كريم|قشط|زبادي/, gluten: /دقيق|قمح|جلوتين|بقسماط|شعير|عيش|عجين/, nuts: /مكسرات|بندق|لوز|فستق|جوز|كاجو|سوداني|صنوبر|الحساسية/, sesame: /سمسم/,
  egg: /بيض|مايونيز/, fish: /سمك/, shellfish: /قشريات|بحري|جمبري/, meat: /لحم|لحوم|حيواني|مرقة/, poultry: /فراخ|طيور|مرقة/, caffeine: /كافيين|قهوة|إسبريسو|بن /, sugar: /سكر|محلّ|سيرب/, spicy: /حرّاق|شطة/,
};

/**
 * Names that anyone at the table understands: nobody with a milk allergy needs a warning about «سمبوسك جبنة». «لسان عصفور» is
 * wheat and «رقاق» is brushed with ghee, and hardly anyone knows it.
 */
const PLAIN: Partial<Record<Fact, RegExp>> = {
  dairy: /لبن|حليب|جبن|اجبان|كريم|زبد|قشط|سمن|زبادي|ميلك|تشيز|موتزاريلا|كيري|شيدر|لاتيه|milk|chees|cream|butter|yogurt|latte|ghee/,
  gluten: /عيش|خبز|مكرون|باستا|سباجيتي|بيتزا|فطير|برجر|ساندو|سندو|توست|كيك|بسكو|كرواسون|pizza|pasta|bread|burger|sandwich|cake|toast|feteer/,
  nuts: /مكسرات|بندق|فستق|لوز|كاجو|سوداني|بستاشيو|عين جمل|nuts|hazelnut|pistachio|almond|cashew|peanut/, sesame: /سمسم|طحين|sesame|tahini/, egg: /بيض|اومليت|اوملت|عجه|egg|omelet/,
  caffeine: /قهوه|شاي|اسبريسو|اسبرسو|نسكاف|كابتشينو|كوفي|امريكان|كولا|coffee|tea|espresso|cola/, sugar: /سكر|عسل|كراميل|كارمل|شوكلت|شوكليت|نوتيلا|لوتس|syrup|caramel|chocolate|honey/,
};

/** Words that describe the one before them: «لبن سخن» → «اللبن السخن», but «عجينة رقاق» → «عجينة الرقاق». */
const ADJ = new Set('سخن سخنه ساقع مبخر ناعم بلدي مكثف فريش ابيض بيضاء بيضا اسود سوده مشوي مشويه محمر محمره مقلي مقليه مفروم مفرومه سايح شرقي لباني ناشف ناشفه طازه طازج مقطع مقطعه معمر كريمي نباتي مدخن مخفوق مخفوقه ساده حلو حلوه حار صغير صغيره خفيف خفيفه محمص مقرمش مقرمشه مجروش مصري فلاحي بسمتي فرنساوي تركي اخضر احمر مكرمل مكرمله مشكل مشكله دافي دافيه فاخر فاخره خاص خاصه مجفف مجففه مالح مالحه سوتيه مخلل مخلله محشي محشيه متنوع متنوعه موسمي موسميه منعش فوار رقيق رقيقه'.split(' '));
/** «سمنة» → «السمنة», «شوربة لحمة» → «شوربة اللحمة», «جبنة كيري» → «الجبنة الكيري». */
const THE: Record<string, string> = {
  'لبن لوز': 'لبن اللوز', 'لبن نباتي': 'اللبن النباتي', 'زبدة فول سوداني': 'زبدة الفول السوداني', 'جوز هند': 'جوز الهند', 'ديك رومي': 'الديك الرومي', 'لبن مكثف': 'اللبن المكثف',
  'كريمة تزيين': 'كريمة التزيين', 'كريمة فستق': 'كريمة الفستق', 'كريمة لوتس': 'كريمة اللوتس', 'جبنة كريمي': 'الجبنة الكريمي', 'صوص كريمي': 'الصوص الكريمي', 'جبنة شيدر': 'الجبنة الشيدر', 'جبنة كيري': 'الجبنة الكيري', 'جبنة رومي': 'الجبنة الرومي',
  'صوص ألفريدو': 'صوص الألفريدو', 'صوص رانش': 'صوص الرانش', 'رز معمر': 'الرز المعمر', 'جبنة كريمي وبيض': 'الجبنة الكريمي والبيض', 'بسكوت ليدي فينجر': 'بسكوت الليدي فينجر', 'بسكوت لوتس': 'بسكوت اللوتس', 'عجينة سمبوسك': 'عجينة السمبوسك',
  'فطير مشلتت': 'الفطير المشلتت', 'صوص باربيكيو': 'صوص الباربيكيو', 'فول سوداني': 'الفول السوداني', 'جوز (عين جمل)': 'الجوز (عين الجمل)', 'حلاوة طحينية': 'الحلاوة الطحينية', 'صوص سيزر': 'صوص السيزر', 'أكل بحري': 'الأكل البحري', 'لسان عصفور': 'لسان العصفور', 'زيت حار': 'الزيت الحار',
  'شوربة لحمة': 'شوربة اللحمة', 'كبدة وحلويات لحوم': 'الكبدة وحلويات اللحوم', 'لحوم مصنّعة': 'اللحوم المصنّعة', 'شاي أخضر': 'الشاي الأخضر', 'مياه غازية محلّاة': 'المياه الغازية المحلّاة', 'بودر سحلب': 'بودر السحلب', 'نكهة جاهزة': 'النكهة الجاهزة',
  'خلطة حرّاقة': 'الخلطة الحرّاقة', 'دبس رمان': 'دبس الرمان', 'برغل أو فريك': 'البرغل أو الفريك', 'بابا غنوج': 'بابا غنوج', 'أم علي': 'أم علي',
};
const LOAN = /^(?:[اآ]يس|ويبد|وايت|كوردون|ريد|تشيز|صويا|كريم|شيش|سويت|هوت|بلو|بان|سان|كاب|باشون|ليدي|ديك|دارك|كريسبي|ساور|تشيلي|توبينج|بلوبيري) /;
export function the(label: string): string {
  if (THE[label]) return THE[label];
  if (LOAN.test(label)) return `ال${label}`;
  if (/(?:^| )ال/.test(label) || label.startsWith('«')) return label;
  const [first, ...rest] = label.split(' ');
  if (!rest.length) return `ال${first}`;
  if (rest.every((w) => ADJ.has(norm(w)))) return [first, ...rest].map((w) => `ال${w}`).join(' ');
  return rest.length === 1 && !/^[بلو]/.test(rest[0]) ? `${first} ال${rest[0]}` : label;
}

const NOT = new Set(['بدون', 'بلا', 'غير', 'خالي', 'خاليه', 'without', 'no', 'free']);
/** Meat words that mean something else in a cup («قهوة تركي»), and fruit names that are dairy on a plate («قشطة»). */
const NOT_IN_DRINKS: Fact[] = ['meat', 'poultry', 'fish', 'shellfish'];

/** The food words in a text, longest first, each piece of text used once. */
export function wordsIn(text: string): Word[] {
  const tokens = norm(text).split(' ').filter(Boolean).map(bare);
  const out: Word[] = [];
  for (let i = 0; i < tokens.length; i++) {
    let best: { n: number; word: Word } | null = null;
    for (const first of tokens[i]) for (const { form, word } of INDEX.get(first) ?? []) {
      if (form.length <= (best?.n ?? 0) || !form.every((f, k) => tokens[i + k]?.includes(f))) continue;
      best = { n: form.length, word };
    }
    if (!best) continue;
    const before = [tokens[i - 1]?.[0], tokens[i - 2]?.[0]];
    if (!before.some((w) => w && NOT.has(w))) out.push(best.word);
    i += best.n - 1;
  }
  return out;
}

/** The one line of a word that explains this very fact, empty when there is none. */
export const reasonOf = (w: Word, fact: Fact): string => (w.why.startsWith('«') ? w.why : w.why.split('|').find((x) => SAYS[fact].test(x)) ?? '');

export interface Proof {
  label: string;
  /** One line that explains this very fact («السمنة بتتعمل من الزبدة، يعني ألبان»), empty when the word says it by itself. */
  why: string;
  /** The question that settles it in the kitchen (a «maybe»), and every fact that question settles. */
  ask: string; asks: Fact[];
  /** Can be left off the plate (a topping), not part of the base. */
  top: boolean;
  /** The dish's own name already says it. */
  obvious: boolean;
}
export interface DishFacts {
  item: MenuItem;
  /** Ingredients as written (manager > menu > standard). */
  parts: string[];
  /** Something is written about what is inside: only such a dish may be offered as an alternative. */
  known: boolean;
  drink: boolean;
  has: Partial<Record<Fact, Proof[]>>;
  maybe: Partial<Record<Fact, Proof[]>>;
}

const OPTIONAL = /حسب الطلب|يختارها|اختيار|المفضله|المفضلة/;
const SECRET = /الخاص|خاص$|(?:^| )سر |السري/;
const ALLERGENS: Fact[] = ['dairy', 'gluten', 'nuts', 'sesame', 'egg'];

/** What a dish surely has and what it may have. `note` = the manager's approved recipe, when there is one. */
/** One ingredient line by itself; a «house sauce» may have any of the allergens in it. */
export function factsIn(text: string): { has: Set<Fact>; maybe: Set<Fact> } {
  const w = wordsIn(text);
  return { has: new Set(w.flatMap((x) => x.has)), maybe: new Set([...w.flatMap((x) => x.maybe), ...(SECRET.test(text) ? ALLERGENS : [])]) };
}

export function factsOf(item: MenuItem, note?: string | null): DishFacts {
  const cat = categoryById(item.categoryId);
  const drink = cat?.group === 'drinks';
  const ing = ingredientsOf(item, note);
  const parts = ing?.parts ?? [];
  const f: DishFacts = { item, parts, known: parts.length > 0, drink, has: {}, maybe: {} };
  const inName = new Set([...wordsIn(item.nameAr), ...wordsIn(item.nameEn ?? '')]);
  const nameFacts = new Set([...inName].flatMap((w) => w.has));
  const said = `${norm(item.nameAr)} ${norm(item.nameEn ?? '')}`;
  const obvious = (x: Fact) => nameFacts.has(x) && (PLAIN[x]?.test(said) ?? true);
  const add = (to: 'has' | 'maybe', fact: Fact, w: Word) => {
    if (drink && NOT_IN_DRINKS.includes(fact)) return;
    const l = (f[to][fact] ??= []);
    if (!l.some((p) => p.label === w.label)) l.push({ label: w.label, why: reasonOf(w, fact), ask: w.ask, asks: w.maybe, top: w.top, obvious: obvious(fact) });
  };
  const read = (text: string, sure: boolean) => wordsIn(text).forEach((w) => {
    w.has.forEach((x) => add(sure ? 'has' : 'maybe', x, w));
    w.maybe.forEach((x) => add('maybe', x, w));
  });
  for (const p of parts) {
    if (OPTIONAL.test(p)) { read(p, false); continue; }
    // «شوربة لحمة أو فراخ»: only what both sides have is sure.
    const sides = p.split(/\s+(?:أو|او|or)\s+|\//);
    if (sides.length > 1) {
      const each = sides.map((s) => new Set(wordsIn(s).flatMap((w) => w.has)));
      wordsIn(sides.join(' ، ')).forEach((w) => w.has.forEach((x) => add(each.every((s) => s.has(x)) || (NOT_VEG.includes(x) && each.every((s) => NOT_VEG.some((y) => s.has(y)))) ? 'has' : 'maybe', x, w)));
      wordsIn(sides.join(' ، ')).forEach((w) => w.maybe.forEach((x) => add('maybe', x, w)));
      continue;
    }
    read(p, true);
    if (SECRET.test(p)) {
      const label = /صوص.*/.exec(p)?.[0] ?? p;
      const w: Word = { forms: [], label, has: [], maybe: ALLERGENS, why: `«${label}» مكوناته مش مكتوبة في المنيو`, ask: `«${label}» معمول من إيه بالظبط؟`, top: false };
      w.maybe.forEach((x) => add('maybe', x, w));
    }
  }
  // The name proves what the list leaves out («كفتة مشوية» lists only its side dishes); a soup's own name proves nothing.
  const listed = new Set(Object.keys(f.has));
  inName.forEach((w) => { if (w.label === 'شوربة') return; w.has.forEach((x) => { if (!listed.has(x)) add('has', x, w); }); w.maybe.forEach((x) => add('maybe', x, w)); });
  // Said once for the whole section («جميع الشوايات تُقدَّم مع سمبوسك وطبق سلطات»).
  if (cat?.noteAr) read(cat.noteAr, false);
  // Printed in English next to the Arabic, or in the description beside the list of components.
  if (ing?.source === 'menu') (item.components ?? []).forEach((c) => read(c.en, true));
  if (item.components?.length && item.descAr && ing?.source !== 'manager') wordsIn(item.descAr).forEach((w) => [...w.has, ...w.maybe].forEach((x) => { if (!f.has[x]) add('maybe', x, w); }));
  // Options printed under the dish (صوص أحمر / وايت صوص) depend on the guest.
  (item.choices ?? []).forEach((c) => c.options.forEach((o) => wordsIn(o.ar).forEach((w) => [...w.has, ...w.maybe].forEach((x) => { if (!f.has[x]) add('maybe', x, w); }))));
  return f;
}

/** Not in a fasting (صيامي) plate: meat, birds, fish, dairy and eggs. */
export const NOT_FASTING: Fact[] = ['meat', 'poultry', 'dairy', 'egg', 'fish', 'shellfish'];
export const NOT_VEG: Fact[] = ['meat', 'poultry', 'fish', 'shellfish'];

export const hasAny = (f: DishFacts, facts: readonly Fact[]) => facts.some((x) => !!f.has[x]?.length);
/** Nothing written says it has any of these, and nothing makes it doubtful: worth offering, after the chef confirms. */
export const looksClear = (f: DishFacts, facts: readonly Fact[]) => f.known && !facts.some((x) => f.has[x]?.length || f.maybe[x]?.length);
/** The words that prove it, the ones the name doesn't give away first. */
export function proofsOf(f: DishFacts, facts: readonly Fact[]): Proof[] {
  const seen = new Set<string>();
  return facts.flatMap((x) => f.has[x] ?? []).filter((p) => !seen.has(p.label) && !!seen.add(p.label));
}
/** Would a guest or a new captain miss it? (the dish's name doesn't say it) */
export const isHidden = (f: DishFacts, facts: readonly Fact[]) => !facts.some((x) => f.has[x]?.some((p) => p.obvious));

export const allFacts = (notes: Record<string, string | null | undefined> = {}): DishFacts[] =>
  MENU_ITEMS.filter((i) => !i.isAddon).map((i) => factsOf(i, notes[i.id]));
