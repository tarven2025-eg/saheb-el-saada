/**
 * Official 2026 menu dataset — Saheb El Saada (صاحب السعادة – مسرح . مطعم)
 *
 * SOURCE: "Al_MOEZ.ST- MENU.pdf" (27 pages) supplied by the owner.
 * Every name, price, description, component and choice below is transcribed
 * from that PDF. `page` is the PDF page number.
 *
 * NOT IN SOURCE (never guessed): allergens, full recipes/ingredients beyond the
 * printed description, preparation times. These live in Firestore
 * `menuOverrides/{itemId}` and default to "requires verification".
 *
 * `sourceNotes` records places where the printed menu itself is unclear
 * (truncated text, Arabic/English mismatch) so management can verify them.
 */
export const MENU_SOURCE = {
    file: 'Al_MOEZ.ST- MENU.pdf',
    pages: 27,
    year: 2026,
    currency: 'EGP',
    /** Printed on every page of the menu. */
    billingNoteAr: 'يضاف 12% خدمة و 14% ضريبة',
    showFeeNoteAr: 'في حالة حضور العروض الفنية صباحاً أو مساءً يتم إضافة رسوم الحفلة لكل فرد',
};
export const MENU_CATEGORIES = [
    { id: 'breakfast', nameAr: 'الفطار', nameEn: 'Breakfast', page: 2, group: 'food' },
    { id: 'breakfast_sides', nameAr: 'الأطباق الجانبية', nameEn: 'Side Dishes', page: 3, group: 'food' },
    { id: 'omelette', nameAr: 'أطباق البيض', nameEn: 'Omelette Dishes', page: 3, group: 'food' },
    { id: 'soups', nameAr: 'الشوربة', nameEn: 'Soups', page: 4, group: 'food' },
    { id: 'appetizers', nameAr: 'المقبلات', nameEn: 'Appetizers', page: 5, group: 'food' },
    { id: 'salads', nameAr: 'السلطات', nameEn: 'Salads', page: 6, group: 'food' },
    { id: 'tajins', nameAr: 'طواجن صاحب السعادة', nameEn: 'Saheb el Saada Tajins', page: 7, group: 'food' },
    { id: 'traditional_oven', nameAr: 'الفرن الفلاحي', nameEn: 'Traditional Oven Specialties', page: 8, group: 'food' },
    {
        id: 'grills', nameAr: 'شوايات صاحب السعادة', nameEn: 'Saheb El Saada Grill', page: 9, group: 'food',
        noteAr: 'جميع الشوايات تُقدَّم مع: ارز بسمتي، بطاطس محمره، طبق مقبلات مشكله، ورق عنب، محاشي مشكله، سمبوسك، طبق سلاطه رباعي',
        noteEn: 'All Grill Platters Are Served With: Basmati rice, fried potatoes, and an assorted appetizer platter (including stuffed vine leaves, assorted stuffed vegetables, and sambousek), plus a four-section salad platter.',
    },
    { id: 'chicken', nameAr: 'أطباق الدجاج', nameEn: 'Chicken Dishes', page: 10, group: 'food' },
    { id: 'meat', nameAr: 'أطباق اللحوم', nameEn: 'Meat Dishes', page: 11, group: 'food' },
    { id: 'pizza', nameAr: 'البيتزا', nameEn: 'Pizza', page: 12, group: 'food' },
    { id: 'savory_feteer', nameAr: 'الفطير الحادق', nameEn: 'Savory Feteer', page: 13, group: 'food' },
    { id: 'sweet_feteer', nameAr: 'الفطير الحلو', nameEn: 'Sweet Feteer', page: 14, group: 'food' },
    { id: 'sweet_feteer_addons', nameAr: 'إضافات الفطير الحلو', nameEn: 'Sweet Feteer Add-ons', page: 14, group: 'addons' },
    { id: 'meshaltet', nameAr: 'الفطير المشلتت', nameEn: 'Egyptian Layered Feteer', page: 15, group: 'food' },
    { id: 'meshaltet_addons', nameAr: 'إضافات الفطير المشلتت', nameEn: 'Layered Feteer Add-ons', page: 15, group: 'addons' },
    { id: 'desserts', nameAr: 'الحلو', nameEn: 'Desserts', page: 16, group: 'food' },
    { id: 'winter_drinks', nameAr: 'المشروبات الشتوية', nameEn: 'Winter Drinks', page: 18, group: 'drinks' },
    { id: 'coffee', nameAr: 'مشروبات القهوة', nameEn: 'Coffee Drinks', page: 18, group: 'drinks' },
    { id: 'herbal', nameAr: 'الأعشاب', nameEn: 'Herbal Drinks', page: 18, group: 'drinks' },
    { id: 'fresh_juices', nameAr: 'عصائر فريش', nameEn: 'Fresh Juices', page: 20, group: 'drinks' },
    { id: 'smoothies', nameAr: 'سموزي', nameEn: 'Smoothies', page: 20, group: 'drinks' },
    { id: 'cocktails', nameAr: 'الكوكتيل', nameEn: 'Cocktails', page: 21, group: 'drinks' },
    { id: 'iced_coffee', nameAr: 'آيس كوفي & فراپيه', nameEn: 'Iced Coffee & Frappés', page: 22, group: 'drinks' },
    { id: 'milkshakes', nameAr: 'ميلك شيك', nameEn: 'Milkshakes', page: 24, group: 'drinks' },
    { id: 'mocktails', nameAr: 'هيلثي درينك & موكتيل', nameEn: 'Healthy Drinks & Mocktails', page: 25, group: 'drinks' },
    { id: 'soft_drinks', nameAr: 'سوفت درينك', nameEn: 'Soft Drinks', page: 26, group: 'drinks' },
];
const b = (ar, en) => ({ ar, en });
const choice = (labelAr, labelEn, options, required = true) => ({ labelAr, labelEn, options, required });
const items = [];
function add(categoryId, page, rows) {
    for (const [id, nameAr, nameEn, price, extra] of rows) {
        items.push({ id, categoryId, nameAr, nameEn, price, currency: 'EGP', page, ...(extra ?? {}) });
    }
}
// ───────────── Food ─────────────
add('breakfast', 2, [
    ['oriental_breakfast', 'فطار أورينتال', 'Oriental Breakfast', 220, {
            descAr: 'طبق فول - ٣ قرص طعمية - بطاطس - قرص أومليت - مخلل',
            descEn: 'Foul plate – 3 falafel pieces – French fries – omelette – pickles',
        }],
    ['falahy_breakfast', 'فطار فلاحى', 'Falahy Breakfast', 280, {
            descAr: '٣ قطع فطير مشلتت - جبنة - عسل اسود',
            descEn: '3 pieces of meshaltet feteer – cheese – molasses',
        }],
    ['foul_your_choice', 'فول من اختيارك', 'Foul of Your Choice', 85, {
            choices: [choice('طريقة الفول', 'Foul style', [
                    b('زبدة', 'Butter'), b('زيت زيتون', 'Olive Oil'), b('زيت حار', 'Hot Chili Oil'), b('إسكندراني', 'Alexandrian Style'), b('زيت وليمون', 'Oil & Lemon'),
                ])],
        }],
    ['oriental_breakfast_platter', 'صينية فطار شرقي', 'Oriental Breakfast Platter', 599, {
            serves: 2,
            components: [
                b('٢ طبق فول', '2 Foul Bowls'), b('٤ أقراص فلافل', '4 Falafel'), b('جبنة بالطماطم', 'Cheese with Tomatoes'), b('بطاطس', 'French Fries'),
                b('أومليت', 'Omelette'), b('عيش بلدي', 'Egyptian Baladi Bread'), b('نصف فطير مشلتت', 'Half Meshaltet Feteer'), b('عسل اسود - مش', 'molasses – Mish'), b('براد شاي', 'Teapot of tea'),
            ],
        }],
    ['egyptian_feteer_meshaltet_breakfast', 'فطير مشلتت', 'Egyptian Feteer Meshaltet', 470, {
            descAr: 'يقدَّم مع جبنة، عسل أسود، مش', descEn: 'Served with Cheese, Molasses, Mish Cheese',
        }],
]);
add('breakfast_sides', 3, [
    ['fried_potatoes', 'بطاطس محمرة', 'Fried Potatoes', 75],
    ['cheese_with_tomatoes', 'جبنة بالطماطم', 'Cheese with Tomatoes', 85],
    ['falafel_3', 'طعميه – ٣ قطع', 'Falafel – 3 pieces', 50],
]);
add('omelette', 3, [
    ['omelette_your_choice', 'أومليت من اختيارك', 'Omelette of Your Choice', 165, {
            choices: [choice('نوع الأومليت', 'Omelette type', [b('سجق', 'Sausage'), b('بسطرمة', 'Pastrami'), b('خضروات', 'Vegetables'), b('بيض مخفوق', 'Scrambled Eggs')])],
        }],
]);
add('soups', 4, [
    ['chicken_mushroom_soup', 'شوربة كريمة الفراخ والمشروم', 'Chicken & Mushroom Cream Soup', 185],
    ['lentil_soup', 'شوربة عدس', 'Lentil Soup', 129],
    ['orzo_soup', 'لسان عصفور', 'Orzo Soup', 75],
    ['molokhia_soup', 'شوربة ملوخية', 'Molokhia Soup', 80],
]);
add('appetizers', 5, [
    ['vine_leaves', 'ورق عنب', 'Vine Leaves', 125],
    ['baked_raqaq_meat', 'رقاق باللحمة', 'Baked Raqaq with Meat', 330],
    ['mombar', 'ممبار', 'Stuffed Intestines (mombar)', 140],
    ['sausage_pomegranate', 'سجق بدبس الرمان', 'Sausage with Pomegranate Mo', 270, {
            sourceNotes: ['الاسم الإنجليزي مطبوع مقطوعًا في المنيو ("Pomegranate Mo") — يُرجَّح أنه Molasses ويحتاج تأكيد.'],
        }],
    ['mixed_mahshi', 'تشكيلة محاشي', 'Mixed Mahshi', 250],
    ['cheese_sambousek', 'سمبوسك جبنة', 'Cheese Sambousek', 110],
    ['meat_sambousek', 'سمبوسك لحمة', 'Meat Sambousek', 125],
    ['meat_hawawshi', 'حواوشي لحمة', 'Meat Hawawshi', 275, {
            descAr: 'يقدم مع بطاطس محمره و مخلل', descEn: 'Served with French fries and pickles',
        }],
    ['saheb_al_saada_mix_appetizer', 'تشكيلة صاحب السعادة', 'Saheb Al Saada Mix', 499, {
            components: [b('سمبوسك لحمة', 'Meat Sambousek'), b('سمبوسك جبنة', 'Cheese Sambousek'), b('ممبار', 'mombar'), b('ورق عنب', 'Vine Leaves'), b('حواوشي', 'Hawawshi'), b('بطاطس', 'French Fries')],
        }],
]);
add('salads', 6, [
    ['yogurt', 'زبادي', 'Yogurt', 60],
    ['tahini', 'طحينة', 'Tahini', 65],
    ['baladi_salad', 'سلطة بلدي', 'Baladi Salad', 60],
    ['moroccan_eggplant', 'باذنجان مغربي', 'Moroccan Eggplant', 75, {
            descAr: 'بتتبيلة صاحب السعادة الخاصة', descEn: 'Prepared with Saheb el saada’s Special Seasoning',
        }],
    ['pickled_eggplant', 'باذنجان مخلل', 'Pickled Eggplant', 60],
    ['pickled_tomato', 'طماطم مخلله', 'Pickled Tomato', 60],
    ['pickled_lemon', 'ليمون معصفر', 'Pickled Lemon', 75],
    ['mixed_pickles', 'مخلل مشكل', 'Mixed Pickles', 55],
    ['baba_ghanoush', 'بابا غنوج', 'Baba Ghanoush', 68],
    ['assorted_salad_platter', 'تشكيلة سلطات', 'Assorted Salad Platter', 105, {
            components: [b('طحينة', 'Tahini'), b('بابا غنوج', 'Baba Ghanoush'), b('سلطة خضراء', 'Green Salad'), b('طماطم مخللة', 'Pickled Tomatoes')],
        }],
]);
add('tajins', 7, [
    ['okra_meat', 'بامية باللحمة', 'Okra with Meat', 470, {
            descAr: 'طاجن بامية مصري باللحمة، يُقدَّم مع أرز أبيض.', descEn: 'Traditional Egyptian okra with meat, served with white rice.',
        }],
    ['potatoes_meat', 'بطاطس باللحمة', 'Potatoes with Meat', 470, {
            descAr: 'طاجن بطاطس بالخضروات واللحمة، يُقدَّم مع أرز أبيض.', descEn: 'Potato, vegetables and meat casserole, served with white rice.',
        }],
    ['meat_onions', 'لحمة بالبصل', 'Meat with Onions', 470, {
            descAr: 'قطع لحم بصوص البصل المكرمل الخاص بالقصر، تُقدَّم مع أرز أبيض.', descEn: 'Tender meat cooked with the palace’s special caramelized onion sauce, served with white rice.',
        }],
    ['vine_leaves_lamb_ribs_tajin', 'طاجن ورق عنب بالضلوع', 'Stuffed Vine Leaves with Lamb Ribs Casserole', 700, {
            descAr: 'ورق عنب مع ضلوع ضاني، مغطى بصوص ماماي الخاص.', descEn: 'Stuffed vine leaves with lamb ribs, topped with Mamay’s special sauce.',
        }],
    ['fattah_lamb_ribs', 'فتة بالضلوع', 'Fattah with Lamb Ribs', 650, {
            descAr: 'فتة مصرية بالضلوع، بالعيش المحمص بالسمنة البلدي، تُقدَّم مع صوص الخل والثوم.', descEn: 'Egyptian fattah with lamb ribs, toasted bread with local ghee, served with garlic and vinegar sauce.',
        }],
    ['fattah_lamb_shank', 'فتة موزة ضاني', 'Fattah with Lamb Shank', 1300, {
            descAr: 'موزة ضاني، بالعيش المحمص بالسمنة البلدي، تُقدَّم مع صوص الخل والثوم.', descEn: 'Egyptian fattah with lamb shank, toasted bread with local ghee, served with garlic and vinegar sauce.',
        }],
    ['lamb_shank_vine_leaves', 'موزة بورق العنب', 'Lamb Shank with Vine Leaves', 1350, {
            descAr: 'موزة ضاني مع ورق عنب، تُقدَّم مع صوص الخل والثوم.', descEn: 'Lamb shank with stuffed vine leaves, served with garlic and vinegar sauce.',
        }],
    ['meat_fattah', 'فتة لحمة', 'Meat Fattah', 545, {
            descAr: 'فتة مصرية باللحمة، بالعيش المحمص بالسمنة البلدي، تُقدَّم مع صوص الخل والثوم.', descEn: 'Egyptian fattah with Meat, toasted bread with local ghee, served with garlic and vinegar sauce.',
        }],
]);
add('traditional_oven', 8, [
    ['baked_rice_meat', 'أرز معمر باللحمة', 'Baked Rice with Meat', 450, {
            descAr: 'رز معمر فلاحي باللحمة، اللبن، القشطة والسمنة البلدي.', descEn: 'Traditional Roz Meammar with meat, milk, cream and local ghee.',
        }],
    ['baked_rice_chicken', 'أرز معمر بالفراخ', 'Baked Rice with chickens', 400, {
            descAr: 'أرز معمر فلاحي بالفراخ، اللبن، القشطة والسمنة البلدي.', descEn: 'Traditional Roz Meammar with chicken, milk, cream and local ghee.',
        }],
]);
add('grills', 9, [
    ['el_saada_grill', 'شواية السعادة', 'El Saada Grill', 1499, {
            serves: 2,
            descAr: '٤ كفتة مشوية، ٤ شيش طاووق، ٤ سجق، ٤ حواوشي.', descEn: 'grilled kofta, 4 shish tawook skewers, 4 sausages, 4 hawawshi pieces.',
            sourceNotes: ['الوصف الإنجليزي في المنيو لا يذكر عدد الكفتة، والعربي يذكر ٤.'],
        }],
    ['layali_el_moez_grill', 'شواية ليالي المعز', 'Layali El Moez Grill', 1800, {
            serves: 2, descAr: '٤ كفته، ٤ شيش، ٤ كباب، ٢ ضلع ضاني', descEn: '4 Kofta, 4 Shish, 4 Kebab, 2 Lamb Ribs.',
        }],
    ['saheb_el_saada_grill', 'شواية صاحب السعادة', 'Saheb El Saada Grill', 2250, {
            serves: 2, descAr: '٤ كباب، ٤ قطع صدور دجاج، ٤ كفته، ٢ ريش', descEn: '4 Kebab, 4 chicken breast pieces, 4 kofta, 2 lamb chops.',
        }],
]);
add('chicken', 10, [
    ['boneless_chicken', 'دجاج مسحب', 'Boneless Chicken', 390, {
            descAr: 'نصف دجاج مسحب مشوي يقدم مع الأرز البسمتي والخضروات المشوية و البطاطس المحمرة.', descEn: 'Half grilled boneless chicken served with basmati rice, grilled vegetables, and French fries.',
        }],
    ['grilled_chicken_breast', 'صدور دجاج مع صوص من اختيارك', 'Grilled Chicken Breast', 450, {
            descAr: 'تقدم مع الأرز الأبيض والبطاطس المحمرة.', descEn: 'Served with white rice and French fries.',
            choices: [choice('الصوص', 'Sauce', [b('ليمون بالأعشاب', 'Lemon & Herbs'), b('مشروم', 'Mushroom')])],
        }],
    ['shish_tawook', 'شيش طاووق', 'Shish Tawook', 400, {
            descAr: 'قطع شيش طاووق مشوية بتتبيلة مميزة تقدم مع الأرز البسمتي والبطاطس المحمرة.', descEn: 'Marinated grilled chicken skewers served with basmati rice and French fries.',
        }],
    ['chicken_cordon_bleu', 'كوردون بلو', 'Chicken Cordon Bleu', 430, {
            descAr: 'شرائح صدور الدجاج المحشوة بالتركي والسلامي والموتزاريلا، تقدم مع صوص الشيدر والأرز الأبيض والبطاطس المحمرة.',
            descEn: 'Breaded chicken breast stuffed with turkey, salami, and mozzarella, served with cheddar sauce, white rice, and French fries.',
        }],
    ['chicken_pane', 'دجاج بانيه', 'Chicken Pane', 400, {
            descAr: 'دجاج بانيه يقدم مع مكرونة من اختيارك.', descEn: 'Breaded chicken served with your choice of pasta.',
            choices: [choice('صوص المكرونة', 'Pasta sauce', [b('صوص أحمر', 'Red Sauce'), b('وايت صوص', 'White Sauce')])],
        }],
]);
add('meat', 11, [
    ['grilled_kofta', 'كفتة مشوية', 'Grilled Kofta', 450, {
            descAr: 'الكفتة المشوية بتوليفة خاصة من صاحب السعادة تقدم مع الارز البسمتي بالزبيب والخضار المشوي والبطاطس المحمرة',
            descEn: 'Our signature grilled kofta, seasoned with Saheb El Saada’s special spice blend, served with raisin basmati rice, grilled vegetables, and crispy French fries.',
        }],
    ['grilled_kebab', 'كباب مشوي', 'Grilled Kebab', 1100, {
            descAr: '٦ قطع من الكباب المشوي مع الارز البسمتي بالزبيب مع الخضار المشوي والبطاطس المحمرة',
            descEn: 'Six pieces of perfectly grilled kebab, served with raisin basmati rice, grilled vegetables, and crispy French fries.',
        }],
    ['el_basha_mix', 'ميكس الباشا', 'El Basha Mix', 499, {
            descAr: 'كفتة وشيش طاووك مع الارز البسمتي بالزبيب والبطاطس المحمرة',
            descEn: 'A delicious combination of grilled kofta and shish tawook, served with raisin basmati rice and crispy French fries.',
        }],
    ['saheb_el_saada_mix_grill', 'ميكس صاحب السعادة', 'Saheb El saada Mix Grill', 940, {
            descAr: 'تشكيلة من اللحوم كفتة وشيش طاووك وكباب وريشة وسجق وسمبوسك مع الارز البسمتي بالزبيب والبطاطس المحمرة',
            descEn: 'A premium mixed grill platter featuring grilled kofta, shish tawook, kebab, lamb chops, baladi sausage, and crispy sambousek, served with raisin basmati rice and crispy French fries.',
        }],
    ['mawlana_platter', 'طبق مولانا', 'Mawlana Platter', 650, {
            descAr: 'شرائح من الضلع الضاني روستو مع الارز البسمتي بالزبيب مع العسل الابيض والخضار المشوي',
            descEn: 'Slow-roasted lamb rib slices served with raisin basmati rice, grilled vegetables, and a touch of natural honey.',
        }],
    ['grilled_chops', 'ريش مشوية', 'Grilled Chops', 1000, {
            descAr: '٥ قطع من الريش الضاني او البتلو حسب طلبك مشوية مع الارز البسمتي بالزبيب والبطاطس المحمرة',
            descEn: '5 pieces of grilled lamb or veal chops, as per your preference, served with raisin basmati rice and fried potatoes.',
            choices: [choice('نوع الريش', 'Chops type', [b('ضاني', 'Lamb'), b('بتلو', 'Veal')])],
        }],
]);
add('pizza', 12, [
    ['margherita_pizza', 'بيتزا مارجريتا', 'Margherita Pizza', 200],
    ['vegetable_pizza', 'بيتزا خضار', 'Vegetable Pizza', 230],
    ['bbq_chicken_pizza', 'بيتزا فراخ باربيكيو', 'BBQ Chicken Pizza', 300],
    ['ranch_chicken_pizza', 'بيتزا فراخ رانش', 'Ranch Chicken Pizza', 330],
    ['pepperoni_pizza', 'بيتزا بيبروني', 'Pepperoni Pizza', 275],
    ['tuna_pizza', 'بيتزا تونة', 'Tuna Pizza', 300],
    ['mix_cheese_pizza', 'بيتزا ميكس جبن', 'Mix Cheese Pizza', 295],
    ['prince_mamai_pizza', 'بيتزا صاحب السعادة', 'Prince MAMAI Pizza', 350, {
            sourceNotes: ['الاسم العربي "بيتزا صاحب السعادة" والإنجليزي "Prince MAMAI Pizza" — كما في المنيو.'],
        }],
]);
add('savory_feteer', 13, [
    ['sausage_kiri_feteer', 'فطيرة سجق كيري', 'Sausage & Kiri Feteer', 325],
    ['pastrami_kiri_feteer', 'فطيرة بسطرمة كيري', 'Pastrami & Kiri Feteer', 325],
    ['sausage_pastrami_kiri_feteer', 'فطيرة سجق بسطرمة كيري', 'Sausage, Pastrami & Kiri Feteer', 395],
    ['bbq_chicken_feteer', 'فطيرة فراخ باربيكيو', 'BBQ Chicken Feteer', 290],
    ['chicken_ranch_feteer', 'فطيرة فراخ رانش', 'Chicken Ranch Feteer', 290],
    ['mixed_cheese_feteer', 'فطيرة ميكس جبن', 'Mixed Cheese Feteer', 300],
    ['vegetable_feteer', 'فطيرة خضروات', 'Vegetable Feteer', 230],
    ['tuna_feteer', 'فطيرة تونة', 'Tuna Feteer', 320],
    ['prince_mamai_feteer', 'فطيرة صاحب السعادة', 'Prince MAMAI Signature Feteer', 400],
]);
add('sweet_feteer', 14, [
    ['apple_cinnamon_feteer', 'فطيرة تفاح وقرفة', 'Apple & Cinnamon Feteer', 275],
    ['honey_ishta_feteer', 'فطيرة عسل وقشطة', 'Honey & Ishta Feteer', 285],
    ['lotus_nutella_feteer', 'فطيرة لوتس نوتيلا', 'Lotus & Nutella Feteer', 285],
    ['nutella_banana_feteer', 'فطيرة نوتيلا موز', 'Nutella & Banana Feteer', 270],
    ['bogasha_feteer', 'فطيرة بغاشة', 'Bogasha Feteer', 210],
    ['pistachio_feteer', 'فطيرة فستق', 'Pistachio Feteer', 280],
    ['dubai_pie', 'فطيرة دبي', 'Dubai Pie', 300],
]);
add('sweet_feteer_addons', 14, [
    ['addon_sf_ishta', 'قشطة', 'Ishta', 50, { isAddon: true }],
    ['addon_sf_custard', 'كاسترد', 'Custard', 50, { isAddon: true }],
    ['addon_sf_honey', 'عسل', 'Honey', 50, { isAddon: true }],
    ['addon_sf_nutella', 'نوتيلا', 'Nutella', 60, { isAddon: true }],
    ['addon_sf_pistachio', 'فستق', 'Pistachio', 70, { isAddon: true }],
    ['addon_sf_white_chocolate', 'وايت شوكلت', 'White Chocolate', 60, { isAddon: true }],
]);
add('meshaltet', 15, [
    ['half_feteer_meshaltet_ghee', 'نصف فطير مشلتت بالسمن البلدي', 'Half Feteer Meshaltet with Ghee', 280, {
            descAr: 'يُقدَّم مع جبنة بيضاء وعسل أسود', descEn: 'Served with white cheese & black honey',
        }],
    ['feteer_meshaltet_ghee', 'فطير مشلتت بالسمن البلدي', 'Feteer Meshaltet with Ghee', 470, {
            descAr: 'يُقدَّم مع جبنة بيضاء، عسل أسود، ومِش', descEn: 'Served with white cheese, black honey & fermented cheese (Mesh)',
        }],
    ['royal_meshaltet_meat', 'مشلتت الملوك البلدي باللحمة', 'Royal Meshaltet with Meat', 480, {
            descAr: 'فطير مشلتت باللحمة', descEn: 'Meshaltet with Meat',
        }],
]);
add('meshaltet_addons', 15, [
    ['addon_ml_mesh', 'مش', 'Fermented Cheese (Mesh)', 60, { isAddon: true }],
    ['addon_ml_white_cheese', 'جبنة بيضا', 'White Cheese', 55, { isAddon: true }],
    ['addon_ml_cheese_tomatoes', 'جبنة بالطماطم', 'Cheese with Tomatoes', 59, { isAddon: true }],
    ['addon_ml_honey', 'عسل أبيض', 'Honey', 60, { isAddon: true }],
    ['addon_ml_tahini', 'طحينة', 'Tahini', 50, { isAddon: true }],
    ['addon_ml_ishta', 'قشطة بلدي', 'Local Cream (Ishta)', 75, { isAddon: true }],
    ['addon_ml_black_honey', 'عسل أسود', 'Black Honey', 45, { isAddon: true }],
]);
add('desserts', 16, [
    ['cheesecake', 'تشيز كيك', 'Cheesecake', 180, {
            choices: [choice('النكهة', 'Flavor', [b('بلوبيري', 'Blueberry'), b('فراولة', 'Strawberry'), b('كراميل', 'Caramel'), b('شوكليت', 'Chocolate'), b('نوتيلا', 'Nutella')])],
        }],
    ['molten_cake', 'مولتن كيك', 'Molten Chocolate Cake', 190],
    ['om_ali_classic', 'أم علي سادة', 'Classic Om Ali', 140],
    ['om_ali_mix', 'أم علي ميكس', 'Om Ali Mix', 160, {
            choices: [choice('الإضافة', 'Topping', [b('مكسرات', 'Nuts'), b('فاكهه', 'Fruits'), b('آيس كريم', 'Ice Cream'), b('نوتيلا', 'Nutella')])],
        }],
    ['rice_pudding_classic', 'أرز باللبن سادة', 'Rice Pudding - Classic', 99],
    ['rice_pudding_mix', 'أرز باللبن ميكس', 'Rice Pudding Mix', 120, {
            choices: [choice('الإضافة', 'Topping', [b('فاكهه', 'Fruits'), b('آيس كريم', 'Ice Cream'), b('مكسرات', 'Nuts'), b('نوتيلا', 'Nutella'), b('كراميل', 'Caramel')])],
        }],
    ['fruit_salad_classic', 'فروت سلاط سادة', 'Fruit Salad - Classic', 175],
    ['fruit_salad_ice_cream', 'فروت سلاط بالآيس كريم', 'Fruit Salad with Ice Cream', 199],
    ['ice_cream_3_scoops', 'آيس كريم سادة', 'Ice Cream – 3 Scoops', 130],
    ['ice_cream_mix', 'آيس كريم ميكس', 'Ice Cream Mix', 150, {
            choices: [choice('الإضافة', 'Topping', [b('مكسرات', 'Nuts'), b('نوتيلا', 'Nutella'), b('لوتس', 'Lotus'), b('ويفر', 'Wafer')])],
        }],
    ['chocolate_mousse_cake', 'شوكليت كيك موس', 'Chocolate Mousse Cake', 180],
    ['seasonal_fruit_platter', 'طبق فواكه موسمية', 'Seasonal Fruit Platter', 400],
    ['oriental_sweets', 'حلويات شرقية', 'Oriental Sweets Selection', 420],
    ['honey_cake', 'هاني كيك', 'Honey Cake', 170],
    ['carrot_cake', 'كاروت كيك', 'Carrot Cake', 170],
    ['red_velvet_cake', 'ريد فلفلد كيك', 'Red Velvet Cake', 285],
    ['tiramisu', 'تيراميسو', 'Tiramisu', 255],
    ['cupcake', 'كاب كيب', 'Cupcake', 120, { sourceNotes: ['الاسم العربي مطبوع "كاب كيب" في المنيو.'] }],
    ['mixed_nuts_platter', 'طبق مكسرات', 'Mixed Nuts Platter', 450],
    ['san_sebastian', 'سان سباستيان', 'San Sebastian Cheesecake', 290, {
            choices: [choice('النكهة', 'Flavor', [b('نوتيلا', 'Nutella'), b('بستاشيو', 'Pistachio'), b('كراميل', 'Caramel'), b('بلو بيري', 'Blue Berry'), b('فراولة', 'Strawberry')])],
        }],
]);
// ───────────── Drinks ─────────────
add('winter_drinks', 18, [
    ['plain_sahlab', 'سحلب ساده', 'Plain Sahlab', 105],
    ['sahlab_nuts', 'سحلب مكسرات', 'Sahlab with Nuts', 125],
    ['lotus_sahlab', 'سحلب لوتس', 'Lotus Sahlab', 130],
    ['nutella_sahlab', 'سحلب نوتيلا', 'Nutella Sahlab', 130],
    ['sahlab_fruits', 'سحلب فواكه', 'Sahlab with Fruits', 150],
    ['hot_lotus', 'هوت لوتس', 'Hot Lotus', 130],
    ['seasonal_hummus_sham', 'حمص الشام موسمي', 'Seasonal Spiced hummus', 110],
]);
add('coffee', 18, [
    ['tea', 'شاي', 'Tea', 55],
    ['teapot_tea', 'شاي براد', 'Teapot Tea', 65],
    ['tea_with_milk', 'شاي باللبن', 'Tea with milk', 110],
    ['single_espresso', 'اسبريسو سنجل', 'Single Espresso', 70],
    ['double_espresso', 'اسبريسو دوبل', 'Double Espresso', 95],
    ['single_macchiato', 'ميكاتو سنجل', 'Single Macchiato', 75],
    ['double_macchiato', 'ميكاتو دوبل', 'Double Macchiato', 105],
    ['cappuccino', 'كابتشينو', 'Cappuccino', 120],
    ['cafe_latte', 'لاتيه', 'Café Latte', 115],
    ['hot_mocha', 'هوت موكا', 'Hot Mocha', 130],
    ['black_nescafe', 'نسكافيه بلاك', 'Black Nescafé', 65],
    ['nescafe_milk', 'نسكافيه باللبن', 'Nescafé with Milk', 98],
    ['hot_caramel_macchiato', 'هوت كراميل ميكاتو', 'Hot Caramel Macchiato', 130],
    ['single_turkish_coffee', 'قهوة تركي سنجل', 'Single Turkish Coffee', 69],
    ['double_turkish_coffee', 'قهوة تركي دوبل', 'Double Turkish Coffee', 95],
    ['french_coffee', 'قهوة فرنساوي', 'French Coffee', 105],
    ['hazelnut_coffee', 'قهوة بندق', 'Hazelnut Coffee', 105],
    ['americano', 'أمريكان كوفي', 'Americano', 90],
    ['cortado', 'كورتادو', 'Cortado', 115],
    ['flat_white', 'فلات وايت', 'Flat White', 120],
    ['spanish_latte_hot', 'سبانش لاتيه', 'Spanish Latte', 130],
    ['hot_chocolate', 'هوت شوكلت', 'Hot Chocolate', 95],
    ['hot_matcha', 'هوت ماتشا', 'Hot Matcha', 155],
    ['hot_chocolate_marshmallow', 'هوت شوكلت مارشيملو', 'Hot Chocolate Marshmallow', 120],
    ['hot_white_chocolate', 'هوت وايت شوكلت', 'Hot White Chocolate', 115],
    ['hot_pistachio', 'هوت بستاشيو', 'Hot Pistachio', 110],
    ['hola_latte', 'هولا لاتيه', 'Hola Latte', 125],
]);
add('herbal', 18, [
    ['hot_cider', 'هوت سيدر', 'Hot Cider', 105, { descAr: 'عصير تفاح + ٢ عود قرفة', descEn: 'Apple juice + 2 cinnamon sticks' }],
    ['boiled_mint', 'نعناع مغلي', 'Boiled Mint', 55],
    ['green_tea', 'شاي اخضر', 'green tea', 55],
    ['anise', 'ينسون', 'Anise', 55],
    ['healthy_mix', 'ميكس هيلثى', 'Healthy Mix', 105, { descAr: 'عصير برتقال + عصير ليمون + نعناع فريش + جنزبيل', descEn: 'Orange juice + lemon juice + fresh mint + ginger' }],
]);
add('fresh_juices', 20, [
    ['juice_mango', 'مانجو', 'Mango', 155],
    ['juice_guava', 'جوافة', 'Guava', 151],
    ['juice_orange', 'برتقال', 'Orange', 141],
    ['juice_lemon', 'ليمون', 'Lemon', 141],
    ['juice_lemon_mint', 'ليمون بالنعناع', 'Lemon with Mint', 141],
    ['juice_banana_milk', 'موز باللبن', 'Banana with Milk', 160],
    ['juice_pineapple', 'أناناس', 'Pineapple', 155],
    ['juice_watermelon', 'بطيخ', 'Watermelon', 151],
    ['juice_strawberry', 'فراولة', 'Strawberry', 151],
    ['juice_kiwi', 'كيوي', 'Kiwi', 161],
]);
add('smoothies', 20, [
    ['smoothie_mango', 'مانجو', 'Mango', 175],
    ['smoothie_strawberry', 'فراولة', 'Strawberry', 165],
    ['smoothie_lemon_berry', 'ليمون بيري', 'Lemon Berry', 165],
    ['smoothie_pineapple', 'أناناس', 'Pineapple', 175],
    ['smoothie_mixed_berries', 'ميكس بيري', 'Mixed Berries', 155, { descAr: 'بلوبيري + راسبري + عصير فراولة', descEn: 'Blueberry + Raspberry + Strawberry Juice' }],
    ['smoothie_lemon_mint', 'ليمون نعناع', 'Lemon Mint', 160],
    ['smoothie_watermelon', 'بطيخ', 'Watermelon', 175],
    ['smoothie_kiwi_mango', 'كيوي مانجو', 'Kiwi Mango', 180],
]);
add('cocktails', 21, [
    ['cocktail_florida', 'فلوريدا', 'Florida', 185, { descAr: 'مانجو + فراولة + جوافة', descEn: 'Mango, strawberry & guava' }],
    ['cocktail_mango_kiwi', 'مانجو كيوي', 'Mango Kiwi', 185, { descAr: 'مانجو + كيوي + بيوريه مانجو + بيوريه كيوي', descEn: 'Mango, kiwi, mango purée & kiwi purée' }],
    ['cocktail_blue_ocean', 'بلو اوشن', 'Blue Ocean', 185, { descAr: 'عصير اناناس + كيوي + بلوكوراساو', descEn: 'Pineapple Juice + Kiwi + Blue Curaçao' }],
    ['cocktail_caribbean', 'كاريبيان', 'Caribbean', 190, { descAr: 'مانجو + ايس كريم فانيليا + برتقال + توبينج باشون', descEn: 'Mango + Vanilla Ice Cream + Orange + Passion Fruit Topping' }],
    ['cocktail_sweet_sunrise', 'سويت صان رايز', 'Sweet Sunrise', 165, { descAr: 'عصير برتقال + فلفر رمان', descEn: 'Orange Juice + Pomegranate Flavor' }],
    ['cocktail_valencia', 'فالنسيا', 'Valencia', 180, { descAr: 'عصير اناناس + نعناع فريش + كيوي + عصير مانجو', descEn: 'Pineapple Juice + Fresh Mint + Kiwi + Mango Juice' }],
    ['cocktail_watermelon_lychee', 'بطيخ ليتشي', 'Watermelon Lychee', 185, { descAr: 'بطيخ فريش + توبينج ليتشي', descEn: 'Fresh Watermelon + Lychee Topping' }],
    ['cocktail_blue_pina_colada', 'بيناكولادا بلو', 'Blue Piña Colada', 181, { descAr: 'اناناس + بلوكوراساو + جوزهند + ايس كريم فانيليا', descEn: 'Pineapple + Blue Curaçao + Coconut + Vanilla Ice Cream' }],
]);
add('iced_coffee', 22, [
    ['frappuccino_coffee', 'فراپّيتشينو كوفي', 'Frappuccino Coffee', 160, { descAr: 'اسبريسو+بودر كوفي+لبن+ويبد كريم', descEn: 'Espresso + Coffee Powder + Milk + Whipped Cream' }],
    ['caramel_frappe', 'فراپيه كراميل', 'Caramel Frappé', 170, { descAr: 'صوص كارميل+بودر كوفي+اسبريسو+لبن+ويبد كريم', descEn: 'Caramel Sauce + Coffee Powder + Espresso + Milk + Whipped Cream' }],
    ['mocha_frappe', 'فراپيه موكا', 'Mocha Frappé', 175, { descAr: 'صوص شوكلت+اسبريسو+بودر كوفي+لبن+ويبد كريم', descEn: 'Chocolate Sauce + Espresso + Coffee Powder + Milk + Whipped Cream' }],
    ['vanilla_frappe', 'فراپيه فانيليا', 'Vanilla Frappé', 175, { descAr: 'بودر كوفي+اسبريسو+لبن+ويبد كريم', descEn: 'Coffee Powder + Espresso + Milk + Whipped Cream' }],
    ['matcha_frappe', 'فراپيه ماتشا', 'Matcha Frappe', 185, { descAr: 'لبن+ماتشا+اسبرسو+بودر كوفي+ويبد كريم', descEn: 'Milk + Matcha + Espresso + Coffee Powder + Whipped Cream' }],
    ['volt_frappe', 'فرابيه فولت', 'Volt Frappe', 185, { descAr: 'لبن مع الاسبرسو والايس كريم الفانيليا وحبوب الاسبرسو القطع', descEn: 'Milk + Espresso + Vanilla Ice Cream + Espresso Bean Pieces' }],
]);
add('iced_coffee', 23, [
    ['iced_americano', 'آيس أمريكان', 'Iced Americano', 145, { descAr: 'شوت اسبريسو+مياه', descEn: 'Espresso Shot + Water' }],
    ['iced_latte', 'آيس لاتيه', 'Iced Latte', 150, { descAr: 'لبن+اسبرسو+حليب مكثف', descEn: 'Milk + Espresso + Condensed Milk' }],
    ['iced_mocha', 'آيس موكا', 'Iced Mocha', 165, { descAr: 'لبن+صوص شوكلت+اسبرسو', descEn: 'Milk + Chocolate Sauce + Espresso' }],
    ['spanish_latte_frappe', 'فراپيه سبانش لاتيه', 'Spanish Latte', 165, {
            descAr: 'لبن+اسبرسو+حليب مكثف', descEn: 'Espresso Shot + Water',
            sourceNotes: ['الوصف الإنجليزي في المنيو ("Espresso Shot + Water") لا يطابق الوصف العربي (لبن+اسبرسو+حليب مكثف) — يحتاج تأكيد.'],
        }],
    ['iced_chocolate', 'ايس شوكلت', 'Iced Chocolate', 155, { descAr: 'لبن+بودر شوكلت', descEn: 'Milk + Chocolate Powder' }],
    ['iced_caramel_macchiato', 'ايس كارمل ميكاتو', 'Iced Caramel Macchiato', 165, { descAr: 'لبن+فلفر فانيليا+توبينج كارمل +اسبرسو', descEn: 'Milk + Vanilla Flavor + Caramel Topping + Espresso' }],
    ['iced_taro', 'ايس تارو', 'Iced Taro', 155, { descAr: 'لبن+سويت بتيتو', descEn: 'Milk + Sweet Potato' }],
    ['iced_tea', 'ايس تي', 'Iced Tea', 145, {
            descAr: 'شاي مع النكهه المفضله', descEn: 'Tea + Your Choice of Flavor',
            sourceNotes: ['قائمة النكهات المتاحة غير مذكورة في المنيو — يجب سؤال الضيف عن النكهة وتأكيد المتاح من البار.'],
        }],
    ['iced_matcha', 'ايس ماتشا', 'Iced Matcha', 170, { descAr: 'فلفر الفانيليا مع اللبن وبودر الماتشا والثلج', descEn: 'Vanilla Flavor + Milk + Matcha Powder + Ice' }],
]);
add('milkshakes', 24, [
    ['milkshake_vanilla', 'ميلك ڤانيليا', 'Vanilla milkshake', 165, { descAr: 'آيس كريم ڤانيليا + ڤانيليا + لبن', descEn: 'Vanilla ice cream + vanilla + milk' }],
    ['milkshake_chocolate', 'ميلك شوكولاتة', 'Chocolate milkshake', 165, { descAr: 'آيس كريم شوكولاتة + صوص شوكولاتة + لبن', descEn: 'Chocolate ice cream + chocolate sauce + milk' }],
    ['milkshake_caramel', 'ميلك كراميل', 'Caramel milkshake', 170, { descAr: 'آيس كريم كراميل + صوص كراميل + لبن', descEn: 'Caramel ice cream + caramel sauce + milk' }],
    ['milkshake_lotus', 'ميلك لوتس', 'Lotus milkshake', 170, { descAr: 'آيس كريم لوتس + لوتس صوص + لبن', descEn: 'Lotus ice cream + lotus sauce + milk' }],
    ['milkshake_oreo', 'ميلك أوريو', 'Oreo milkshake', 170, { descAr: 'ايس كريم فانيليا + بسكوت اوريو + لبن + صوص شوكلت', descEn: 'Vanilla ice cream + Oreo biscuits + milk + chocolate sauce' }],
    ['milkshake_pistachio', 'ميلك بستاشيو', 'Pistachio milkshake', 175, { descAr: 'آيس كريم ڤانيليا + كريمة فستق + فستق قطع + لبن', descEn: 'Vanilla ice cream + pistachio cream + pistachio pieces + milk' }],
    ['milkshake_mango', 'ميلك مانجو', 'Mango milkshake', 165, { descAr: 'بيوريه مانجو + آيس كريم مانجو + لبن', descEn: 'Mango puree + mango ice cream + milk' }],
    ['milkshake_strawberry', 'ميلك فراولة', 'Strawberry milkshake', 165, { descAr: 'بيوريه فراولة + آيس كريم فراولة + لبن', descEn: 'Strawberry puree + strawberry ice cream + milk' }],
    ['milkshake_cashew', 'ميلك كاجو', 'Cashew milkshake', 175, { descAr: 'كاجو + ايس كريم فانيليا + لبن + صوص كراميل', descEn: 'Cashews + vanilla ice cream + milk + caramel sauce' }],
    ['milkshake_blueberry', 'ميلك شيك بلوبيري', 'Blueberry Milkshake', 170, { descAr: 'ايس كريم فانيليا + صوص بلوبيري + لبن + ويبد كريم', descEn: 'Vanilla Ice Cream + Blueberry Sauce + Milk + Whipped Cream' }],
    ['milkshake_maltesers', 'ميلك شيك مالتيزر', 'Maltesers Milkshake', 190, { descAr: 'ايس كريم فانيليا + لبن + مالتيزر + ويبد كريم', descEn: 'Vanilla Ice Cream + Milk + Maltesers + Whipped Cream' }],
]);
add('mocktails', 25, [
    ['virgin_mojito_classic', 'فيرجن موهيتو كلاسيك', 'Virgin Mojito Classic', 145, { descAr: 'موهيتو فليفر مع ليمون ونعناع ومياه غازية', descEn: 'Mojito flavor with lemon, mint, and Soda.' }],
    ['sunshine', 'صن شاين', 'Sunshine', 140, { descAr: 'نكهة رمان مع مياه غازيه', descEn: 'Pomegranate flavor with Soda.' }],
    ['lychee_redbull_mojito', 'موهيتو ريدبول ليتشي', 'Lychee Red Bull Mojito', 180, { descAr: 'توبينج ليتشي مع موهيتو فلفر وريدبول', descEn: 'Lychee Topping + Mojito Flavor + Red Bull' }],
    ['passionista', 'باشونستا', 'Passionista', 170, { descAr: 'باشون فريش مع الريحان والليمون وبيوريه باشون واسبرايت', descEn: 'Fresh Passion Fruit + Basil + Lemon + Passion Fruit Purée + Sprite' }],
    ['berry_blast', 'بيري بلاست', 'Berry Blast', 175, { descAr: 'خليط التوت الازرق والاحمر والاسود مع الفراوله الفريش وسيراب الرمان وسبرايت', descEn: 'Blueberries + Raspberries + Blackberries + Fresh Strawberries + Pomegranate Syrup + Sprite' }],
    ['passion_slush', 'سلاش باشون', 'Passion Slush', 160, { descAr: 'عصير برتقال+عصير ليمون+باشون بيوريه', descEn: 'Orange Juice + Lemon Juice + Passion Fruit Purée' }],
    ['apple_raspberry', 'ابل راسبيري', 'Apple Raspberry', 165, { descAr: 'موهيتو فليفر مع اسبرايت مع التوت الاحمر مع التفاح الفريش', descEn: 'Mojito Flavor + Sprite + Raspberries + Fresh Apple' }],
    ['mojito_joy', 'موهيتو جوي', 'Mojito Joy', 170, { descAr: 'فلفر موهيتو مع اسبرايت والكيوي والنعناع الفريش والليمون والبرتقال والروزماري وبلوكوراساو', descEn: 'Mojito Flavor + Sprite + Kiwi + Fresh Mint + Lemon + Orange + Rosemary + Blue Curaçao' }],
    ['mojito_gold', 'موهيتو جولد', 'Mojito Gold', 165, { descAr: 'جوز الهند مع شرائح الاناناس مع الليمون وشيبس اناناس', descEn: 'Coconut + Pineapple Slices + Lemon + Pineapple Chips' }],
    ['marley_mojito', 'مارلي موهيتو', 'Marley Mojito', 160, { descAr: 'موهيتو مع الليمون وعصير الاناناس مع جوز الهند والرمان', descEn: 'Mojito + Lemon + Pineapple Juice + Coconut + Pomegranate' }],
]);
add('soft_drinks', 26, [
    ['cola_sprite_fanta', 'كولا / سبرايت / فانتا', 'Cola / Sprite / Fanta', 55, {
            choices: [choice('نوع المشروب', 'Drink', [b('كولا', 'Cola'), b('سبرايت', 'Sprite'), b('فانتا', 'Fanta')])],
        }],
    ['schweppes', 'شويبس', 'Schweppes (local soda drink)', 55],
    ['birell', 'بيريل', 'Birell (non-alcoholic malt beverage)', 57],
    ['sparkling_water', 'مياه فوارة', 'Sparkling Water', 75],
    ['small_mineral_water', 'مياه معدنية صغيرة', 'Small Mineral Water', 35],
    ['red_bull', 'ريد بول', 'Red Bull', 130, {
            choices: [choice('النوع', 'Type', [b('كلاسيك', 'Classic'), b('اطعمه', 'Flavored'), b('دايت', 'Diet')])],
        }],
]);
export const MENU_ITEMS = items;
/** Live counts (the arrays are swapped for a restaurant's own menu at sign-in). */
export const MENU_STATS = {
    get categories() { return MENU_CATEGORIES.length; },
    get items() { return MENU_ITEMS.filter((i) => !i.isAddon).length; },
    get addons() { return MENU_ITEMS.filter((i) => i.isAddon).length; },
};
export function categoryById(id) {
    return MENU_CATEGORIES.find((c) => c.id === id);
}
