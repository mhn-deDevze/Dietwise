/**
 * Local Food Database
 * Bundled offline foods: Pakistani customs, IFCT Indian, common global foods
 * All nutritional values are per standard serving
 */

export interface LocalFood {
  id: string;
  name: string;
  nameUrdu?: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  portion: string;
  category: 'pakistani' | 'indian' | 'global';
  keywords: string[]; // for fuzzy search
}

// ─── Pakistani Custom Dishes ────────────────────────────
const pakistaniFoods: LocalFood[] = [
  {
    id: 'pk_chicken_biryani',
    name: 'Chicken Biryani',
    nameUrdu: 'چکن بریانی',
    calories: 490,
    protein: 28,
    carbs: 52,
    fat: 18,
    portion: '1 plate (350g)',
    category: 'pakistani',
    keywords: ['biryani', 'chicken', 'rice', 'briyani', 'biriyani'],
  },
  {
    id: 'pk_beef_biryani',
    name: 'Beef Biryani',
    nameUrdu: 'بیف بریانی',
    calories: 530,
    protein: 30,
    carbs: 50,
    fat: 22,
    portion: '1 plate (350g)',
    category: 'pakistani',
    keywords: ['biryani', 'beef', 'rice', 'gosht', 'meat'],
  },
  {
    id: 'pk_chicken_karahi',
    name: 'Chicken Karahi',
    nameUrdu: 'چکن کڑاہی',
    calories: 380,
    protein: 32,
    carbs: 8,
    fat: 26,
    portion: '1 serving (250g)',
    category: 'pakistani',
    keywords: ['karahi', 'kadai', 'chicken', 'curry'],
  },
  {
    id: 'pk_nihari',
    name: 'Nihari',
    nameUrdu: 'نہاری',
    calories: 450,
    protein: 35,
    carbs: 12,
    fat: 30,
    portion: '1 bowl (300g)',
    category: 'pakistani',
    keywords: ['nihari', 'nahari', 'beef', 'stew', 'slow cook'],
  },
  {
    id: 'pk_haleem',
    name: 'Haleem',
    nameUrdu: 'حلیم',
    calories: 350,
    protein: 22,
    carbs: 38,
    fat: 12,
    portion: '1 bowl (250g)',
    category: 'pakistani',
    keywords: ['haleem', 'daleem', 'lentil', 'wheat', 'meat'],
  },
  {
    id: 'pk_daal_chawal',
    name: 'Daal Chawal',
    nameUrdu: 'دال چاول',
    calories: 380,
    protein: 14,
    carbs: 58,
    fat: 10,
    portion: '1 plate (350g)',
    category: 'pakistani',
    keywords: ['daal', 'dal', 'chawal', 'rice', 'lentil', 'dhal'],
  },
  {
    id: 'pk_paratha',
    name: 'Paratha',
    nameUrdu: 'پراٹھا',
    calories: 260,
    protein: 5,
    carbs: 30,
    fat: 14,
    portion: '1 paratha (120g)',
    category: 'pakistani',
    keywords: ['paratha', 'parantha', 'pratha', 'flatbread', 'roti'],
  },
  {
    id: 'pk_omelette',
    name: 'Omelette',
    nameUrdu: 'آملیٹ',
    calories: 190,
    protein: 14,
    carbs: 2,
    fat: 14,
    portion: '2-egg (130g)',
    category: 'pakistani',
    keywords: ['omelette', 'omelet', 'egg', 'anda'],
  },
  {
    id: 'pk_chai',
    name: 'Chai (Doodh Patti)',
    nameUrdu: 'چائے',
    calories: 120,
    protein: 4,
    carbs: 14,
    fat: 5,
    portion: '1 cup (200ml)',
    category: 'pakistani',
    keywords: ['chai', 'tea', 'doodh patti', 'milk tea'],
  },
  {
    id: 'pk_seekh_kebab',
    name: 'Seekh Kebab',
    nameUrdu: 'سیخ کباب',
    calories: 210,
    protein: 18,
    carbs: 4,
    fat: 14,
    portion: '2 pieces (120g)',
    category: 'pakistani',
    keywords: ['seekh', 'kebab', 'kabab', 'minced', 'bbq'],
  },
  {
    id: 'pk_chapli_kebab',
    name: 'Chapli Kebab',
    nameUrdu: 'چپلی کباب',
    calories: 290,
    protein: 20,
    carbs: 10,
    fat: 20,
    portion: '1 kebab (150g)',
    category: 'pakistani',
    keywords: ['chapli', 'kebab', 'peshawari', 'patty'],
  },
  {
    id: 'pk_aloo_keema',
    name: 'Aloo Keema',
    nameUrdu: 'آلو قیمہ',
    calories: 340,
    protein: 22,
    carbs: 20,
    fat: 20,
    portion: '1 serving (250g)',
    category: 'pakistani',
    keywords: ['aloo', 'keema', 'qeema', 'potato', 'mince'],
  },
  {
    id: 'pk_chicken_manchurian',
    name: 'Chicken Manchurian',
    nameUrdu: 'چکن منچورین',
    calories: 320,
    protein: 18,
    carbs: 22,
    fat: 18,
    portion: '1 serving (200g)',
    category: 'pakistani',
    keywords: ['manchurian', 'chicken', 'chinese', 'indo chinese', 'desi chinese'],
  },
];

// ─── IFCT Indian Foods ──────────────────────────────────
const indianFoods: LocalFood[] = [
  {
    id: 'in_roti',
    name: 'Roti / Chapati',
    calories: 120,
    protein: 3,
    carbs: 25,
    fat: 1,
    portion: '1 piece (40g)',
    category: 'indian',
    keywords: ['roti', 'chapati', 'chapatti', 'phulka', 'flatbread'],
  },
  {
    id: 'in_naan',
    name: 'Naan',
    calories: 260,
    protein: 8,
    carbs: 45,
    fat: 5,
    portion: '1 piece (90g)',
    category: 'indian',
    keywords: ['naan', 'nan', 'bread', 'tandoori'],
  },
  {
    id: 'in_dal_tadka',
    name: 'Dal Tadka',
    calories: 180,
    protein: 10,
    carbs: 24,
    fat: 5,
    portion: '1 bowl (200g)',
    category: 'indian',
    keywords: ['dal', 'daal', 'tadka', 'tarka', 'lentil', 'dhal'],
  },
  {
    id: 'in_aloo_gobi',
    name: 'Aloo Gobi',
    calories: 180,
    protein: 4,
    carbs: 22,
    fat: 9,
    portion: '1 serving (200g)',
    category: 'indian',
    keywords: ['aloo', 'gobi', 'potato', 'cauliflower'],
  },
  {
    id: 'in_paneer_tikka',
    name: 'Paneer Tikka',
    calories: 320,
    protein: 20,
    carbs: 8,
    fat: 24,
    portion: '6 pieces (200g)',
    category: 'indian',
    keywords: ['paneer', 'tikka', 'cottage cheese', 'grilled'],
  },
  {
    id: 'in_butter_chicken',
    name: 'Butter Chicken',
    calories: 440,
    protein: 30,
    carbs: 14,
    fat: 30,
    portion: '1 serving (300g)',
    category: 'indian',
    keywords: ['butter', 'chicken', 'murgh', 'makhani'],
  },
  {
    id: 'in_rajma',
    name: 'Rajma',
    calories: 210,
    protein: 12,
    carbs: 30,
    fat: 5,
    portion: '1 bowl (200g)',
    category: 'indian',
    keywords: ['rajma', 'kidney beans', 'bean curry'],
  },
  {
    id: 'in_chole',
    name: 'Chole / Chana Masala',
    calories: 240,
    protein: 10,
    carbs: 34,
    fat: 8,
    portion: '1 bowl (200g)',
    category: 'indian',
    keywords: ['chole', 'chana', 'chickpea', 'masala'],
  },
  {
    id: 'in_samosa',
    name: 'Samosa',
    calories: 260,
    protein: 5,
    carbs: 28,
    fat: 15,
    portion: '1 piece (100g)',
    category: 'indian',
    keywords: ['samosa', 'sambosa', 'pastry', 'fried'],
  },
  {
    id: 'in_gulab_jamun',
    name: 'Gulab Jamun',
    calories: 175,
    protein: 3,
    carbs: 30,
    fat: 6,
    portion: '2 pieces (80g)',
    category: 'indian',
    keywords: ['gulab', 'jamun', 'dessert', 'sweet', 'mithai'],
  },
  {
    id: 'in_lassi',
    name: 'Lassi (Sweet)',
    calories: 170,
    protein: 6,
    carbs: 28,
    fat: 4,
    portion: '1 glass (250ml)',
    category: 'indian',
    keywords: ['lassi', 'yogurt', 'drink', 'sweet'],
  },
  {
    id: 'in_raita',
    name: 'Raita',
    calories: 60,
    protein: 3,
    carbs: 5,
    fat: 3,
    portion: '1 bowl (100g)',
    category: 'indian',
    keywords: ['raita', 'yogurt', 'cucumber', 'side'],
  },
  {
    id: 'in_kheer',
    name: 'Kheer',
    calories: 220,
    protein: 6,
    carbs: 32,
    fat: 8,
    portion: '1 bowl (150g)',
    category: 'indian',
    keywords: ['kheer', 'rice pudding', 'dessert', 'sweet'],
  },
  {
    id: 'in_idli',
    name: 'Idli',
    calories: 80,
    protein: 2,
    carbs: 17,
    fat: 0.5,
    portion: '1 piece (40g)',
    category: 'indian',
    keywords: ['idli', 'steamed', 'south indian', 'breakfast'],
  },
  {
    id: 'in_dosa',
    name: 'Dosa',
    calories: 170,
    protein: 4,
    carbs: 28,
    fat: 5,
    portion: '1 piece (100g)',
    category: 'indian',
    keywords: ['dosa', 'masala dosa', 'crepe', 'south indian'],
  },
  {
    id: 'in_poha',
    name: 'Poha',
    calories: 250,
    protein: 5,
    carbs: 42,
    fat: 8,
    portion: '1 plate (200g)',
    category: 'indian',
    keywords: ['poha', 'flattened rice', 'chivda', 'breakfast'],
  },
  {
    id: 'in_pav_bhaji',
    name: 'Pav Bhaji',
    calories: 400,
    protein: 10,
    carbs: 52,
    fat: 18,
    portion: '1 serving (300g)',
    category: 'indian',
    keywords: ['pav', 'bhaji', 'bread', 'vegetable'],
  },
  {
    id: 'in_palak_paneer',
    name: 'Palak Paneer',
    calories: 300,
    protein: 16,
    carbs: 10,
    fat: 22,
    portion: '1 serving (250g)',
    category: 'indian',
    keywords: ['palak', 'paneer', 'spinach', 'cottage cheese'],
  },
  {
    id: 'in_pulao',
    name: 'Veg Pulao',
    calories: 280,
    protein: 6,
    carbs: 48,
    fat: 7,
    portion: '1 plate (250g)',
    category: 'indian',
    keywords: ['pulao', 'pilaf', 'rice', 'vegetable'],
  },
  {
    id: 'in_tandoori_chicken',
    name: 'Tandoori Chicken',
    calories: 260,
    protein: 32,
    carbs: 6,
    fat: 12,
    portion: '1 leg piece (200g)',
    category: 'indian',
    keywords: ['tandoori', 'chicken', 'grilled', 'bbq'],
  },
];

// ─── Common Global Foods ─────────────────────────────────
const globalFoods: LocalFood[] = [
  // Fruits
  { id: 'gl_apple', name: 'Apple', calories: 95, protein: 0.5, carbs: 25, fat: 0.3, portion: '1 medium (182g)', category: 'global', keywords: ['apple', 'fruit'] },
  { id: 'gl_banana', name: 'Banana', calories: 105, protein: 1.3, carbs: 27, fat: 0.4, portion: '1 medium (118g)', category: 'global', keywords: ['banana', 'fruit'] },
  { id: 'gl_orange', name: 'Orange', calories: 62, protein: 1.2, carbs: 15, fat: 0.2, portion: '1 medium (131g)', category: 'global', keywords: ['orange', 'citrus', 'fruit'] },
  { id: 'gl_mango', name: 'Mango', calories: 200, protein: 2.8, carbs: 50, fat: 1.3, portion: '1 whole (336g)', category: 'global', keywords: ['mango', 'aam', 'fruit', 'tropical'] },
  { id: 'gl_grapes', name: 'Grapes', calories: 104, protein: 1.1, carbs: 27, fat: 0.2, portion: '1 cup (151g)', category: 'global', keywords: ['grapes', 'fruit', 'angoor'] },
  { id: 'gl_watermelon', name: 'Watermelon', calories: 86, protein: 1.7, carbs: 22, fat: 0.4, portion: '2 cups diced (300g)', category: 'global', keywords: ['watermelon', 'tarbooz', 'fruit'] },
  { id: 'gl_strawberry', name: 'Strawberries', calories: 50, protein: 1, carbs: 12, fat: 0.5, portion: '1 cup (152g)', category: 'global', keywords: ['strawberry', 'berry', 'fruit'] },

  // Vegetables
  { id: 'gl_broccoli', name: 'Broccoli (cooked)', calories: 55, protein: 3.7, carbs: 11, fat: 0.6, portion: '1 cup (156g)', category: 'global', keywords: ['broccoli', 'vegetable', 'green'] },
  { id: 'gl_spinach', name: 'Spinach (raw)', calories: 7, protein: 0.9, carbs: 1.1, fat: 0.1, portion: '1 cup (30g)', category: 'global', keywords: ['spinach', 'palak', 'saag', 'green'] },
  { id: 'gl_potato', name: 'Potato (baked)', calories: 160, protein: 4.3, carbs: 37, fat: 0.2, portion: '1 medium (173g)', category: 'global', keywords: ['potato', 'aloo', 'baked'] },
  { id: 'gl_sweet_potato', name: 'Sweet Potato', calories: 112, protein: 2, carbs: 26, fat: 0.1, portion: '1 medium (130g)', category: 'global', keywords: ['sweet potato', 'shakarkandi', 'yam'] },
  { id: 'gl_tomato', name: 'Tomato', calories: 22, protein: 1.1, carbs: 4.8, fat: 0.2, portion: '1 medium (123g)', category: 'global', keywords: ['tomato', 'tamatar'] },
  { id: 'gl_cucumber', name: 'Cucumber', calories: 16, protein: 0.7, carbs: 3.6, fat: 0.1, portion: '1 cup sliced (119g)', category: 'global', keywords: ['cucumber', 'kheera', 'salad'] },

  // Protein
  { id: 'gl_chicken_breast', name: 'Chicken Breast (grilled)', calories: 165, protein: 31, carbs: 0, fat: 3.6, portion: '100g', category: 'global', keywords: ['chicken', 'breast', 'grilled', 'protein'] },
  { id: 'gl_chicken_thigh', name: 'Chicken Thigh', calories: 209, protein: 26, carbs: 0, fat: 11, portion: '1 thigh (116g)', category: 'global', keywords: ['chicken', 'thigh', 'leg'] },
  { id: 'gl_beef_lean', name: 'Beef (lean, cooked)', calories: 250, protein: 26, carbs: 0, fat: 15, portion: '100g', category: 'global', keywords: ['beef', 'steak', 'meat', 'gosht'] },
  { id: 'gl_fish_salmon', name: 'Salmon (baked)', calories: 208, protein: 20, carbs: 0, fat: 13, portion: '100g fillet', category: 'global', keywords: ['salmon', 'fish', 'machli', 'omega'] },
  { id: 'gl_tuna', name: 'Tuna (canned)', calories: 130, protein: 29, carbs: 0, fat: 1, portion: '1 can (142g)', category: 'global', keywords: ['tuna', 'fish', 'canned'] },
  { id: 'gl_shrimp', name: 'Shrimp (cooked)', calories: 100, protein: 24, carbs: 0, fat: 0.3, portion: '100g', category: 'global', keywords: ['shrimp', 'prawn', 'jhinga', 'seafood'] },
  { id: 'gl_egg_boiled', name: 'Boiled Egg', calories: 78, protein: 6, carbs: 0.6, fat: 5, portion: '1 large (50g)', category: 'global', keywords: ['egg', 'boiled', 'anda'] },
  { id: 'gl_egg_fried', name: 'Fried Egg', calories: 92, protein: 6, carbs: 0.4, fat: 7, portion: '1 large', category: 'global', keywords: ['egg', 'fried', 'anda'] },

  // Grains & Carbs
  { id: 'gl_white_rice', name: 'White Rice (cooked)', calories: 205, protein: 4.3, carbs: 45, fat: 0.4, portion: '1 cup (158g)', category: 'global', keywords: ['rice', 'chawal', 'white', 'basmati'] },
  { id: 'gl_brown_rice', name: 'Brown Rice (cooked)', calories: 215, protein: 5, carbs: 45, fat: 1.8, portion: '1 cup (195g)', category: 'global', keywords: ['rice', 'brown', 'whole grain'] },
  { id: 'gl_pasta', name: 'Pasta (cooked)', calories: 220, protein: 8, carbs: 43, fat: 1.3, portion: '1 cup (140g)', category: 'global', keywords: ['pasta', 'spaghetti', 'noodle', 'macaroni'] },
  { id: 'gl_bread_white', name: 'White Bread', calories: 79, protein: 2.7, carbs: 15, fat: 1, portion: '1 slice (30g)', category: 'global', keywords: ['bread', 'white', 'toast', 'slice'] },
  { id: 'gl_bread_whole', name: 'Whole Wheat Bread', calories: 81, protein: 4, carbs: 14, fat: 1.1, portion: '1 slice (32g)', category: 'global', keywords: ['bread', 'wheat', 'brown', 'whole grain'] },
  { id: 'gl_oats', name: 'Oatmeal (cooked)', calories: 150, protein: 5, carbs: 27, fat: 2.5, portion: '1 cup (234g)', category: 'global', keywords: ['oats', 'oatmeal', 'porridge', 'breakfast'] },

  // Dairy
  { id: 'gl_milk_whole', name: 'Whole Milk', calories: 150, protein: 8, carbs: 12, fat: 8, portion: '1 cup (244ml)', category: 'global', keywords: ['milk', 'doodh', 'whole', 'dairy'] },
  { id: 'gl_milk_skim', name: 'Skim Milk', calories: 83, protein: 8, carbs: 12, fat: 0.2, portion: '1 cup (244ml)', category: 'global', keywords: ['milk', 'skim', 'low fat'] },
  { id: 'gl_yogurt', name: 'Plain Yogurt', calories: 100, protein: 5, carbs: 8, fat: 5, portion: '1 cup (170g)', category: 'global', keywords: ['yogurt', 'dahi', 'curd', 'dairy'] },
  { id: 'gl_greek_yogurt', name: 'Greek Yogurt', calories: 130, protein: 12, carbs: 8, fat: 5, portion: '1 cup (170g)', category: 'global', keywords: ['greek', 'yogurt', 'protein', 'dairy'] },
  { id: 'gl_cheese', name: 'Cheddar Cheese', calories: 113, protein: 7, carbs: 0.4, fat: 9, portion: '1 slice (28g)', category: 'global', keywords: ['cheese', 'cheddar', 'dairy', 'paneer'] },
  { id: 'gl_butter', name: 'Butter', calories: 102, protein: 0.1, carbs: 0, fat: 11.5, portion: '1 tbsp (14g)', category: 'global', keywords: ['butter', 'makhan', 'fat'] },

  // Nuts & Seeds
  { id: 'gl_almonds', name: 'Almonds', calories: 164, protein: 6, carbs: 6, fat: 14, portion: '1 oz / 23 nuts (28g)', category: 'global', keywords: ['almonds', 'badam', 'nuts'] },
  { id: 'gl_peanuts', name: 'Peanuts', calories: 170, protein: 7, carbs: 5, fat: 14, portion: '1 oz (28g)', category: 'global', keywords: ['peanuts', 'moongphali', 'nuts', 'groundnut'] },
  { id: 'gl_peanut_butter', name: 'Peanut Butter', calories: 190, protein: 7, carbs: 7, fat: 16, portion: '2 tbsp (32g)', category: 'global', keywords: ['peanut butter', 'pb', 'spread'] },

  // Beverages
  { id: 'gl_coffee_black', name: 'Black Coffee', calories: 2, protein: 0.3, carbs: 0, fat: 0, portion: '1 cup (240ml)', category: 'global', keywords: ['coffee', 'black', 'americano'] },
  { id: 'gl_coffee_latte', name: 'Latte', calories: 190, protein: 10, carbs: 18, fat: 7, portion: '1 grande (480ml)', category: 'global', keywords: ['latte', 'coffee', 'milk', 'espresso'] },
  { id: 'gl_orange_juice', name: 'Orange Juice', calories: 110, protein: 2, carbs: 26, fat: 0.5, portion: '1 cup (240ml)', category: 'global', keywords: ['orange', 'juice', 'oj', 'fruit'] },
  { id: 'gl_cola', name: 'Cola (regular)', calories: 140, protein: 0, carbs: 39, fat: 0, portion: '1 can (355ml)', category: 'global', keywords: ['cola', 'coke', 'pepsi', 'soda', 'soft drink'] },

  // Common Snacks & Fast Food
  { id: 'gl_pizza_slice', name: 'Pizza (Cheese)', calories: 285, protein: 12, carbs: 36, fat: 10, portion: '1 slice (107g)', category: 'global', keywords: ['pizza', 'cheese', 'slice', 'fast food'] },
  { id: 'gl_burger', name: 'Cheeseburger', calories: 350, protein: 17, carbs: 33, fat: 17, portion: '1 burger (150g)', category: 'global', keywords: ['burger', 'cheeseburger', 'fast food', 'beef'] },
  { id: 'gl_fries', name: 'French Fries', calories: 365, protein: 4, carbs: 48, fat: 17, portion: '1 medium (117g)', category: 'global', keywords: ['fries', 'french fries', 'chips', 'potato'] },
  { id: 'gl_chicken_nuggets', name: 'Chicken Nuggets', calories: 280, protein: 14, carbs: 18, fat: 18, portion: '6 pieces (100g)', category: 'global', keywords: ['nuggets', 'chicken', 'fried', 'fast food'] },
  { id: 'gl_sandwich', name: 'Club Sandwich', calories: 350, protein: 20, carbs: 30, fat: 16, portion: '1 sandwich', category: 'global', keywords: ['sandwich', 'club', 'bread', 'lunch'] },
  { id: 'gl_shawarma', name: 'Chicken Shawarma', calories: 450, protein: 25, carbs: 40, fat: 20, portion: '1 wrap (250g)', category: 'global', keywords: ['shawarma', 'wrap', 'chicken', 'middle eastern'] },

  // Healthy / Fitness
  { id: 'gl_protein_shake', name: 'Whey Protein Shake', calories: 130, protein: 25, carbs: 3, fat: 2, portion: '1 scoop + water', category: 'global', keywords: ['protein', 'shake', 'whey', 'supplement', 'gym'] },
  { id: 'gl_avocado', name: 'Avocado', calories: 240, protein: 3, carbs: 13, fat: 22, portion: '1 medium (150g)', category: 'global', keywords: ['avocado', 'healthy fat', 'guac'] },
  { id: 'gl_olive_oil', name: 'Olive Oil', calories: 120, protein: 0, carbs: 0, fat: 14, portion: '1 tbsp (14ml)', category: 'global', keywords: ['olive oil', 'oil', 'cooking', 'fat'] },
  { id: 'gl_honey', name: 'Honey', calories: 64, protein: 0.1, carbs: 17, fat: 0, portion: '1 tbsp (21g)', category: 'global', keywords: ['honey', 'shahad', 'sweet', 'natural'] },
];

// ─── Combined Database ───────────────────────────────────
export const LOCAL_FOOD_DB: LocalFood[] = [
  ...pakistaniFoods,
  ...indianFoods,
  ...globalFoods,
];

/**
 * Search local foods by query string.
 * Matches against name and keywords with basic fuzzy logic.
 */
export function searchLocalFoods(query: string): LocalFood[] {
  if (!query || query.trim().length < 2) return [];
  
  const q = query.toLowerCase().trim();
  const words = q.split(/\s+/);

  const scored = LOCAL_FOOD_DB.map((food) => {
    const name = food.name.toLowerCase();
    const allKeywords = food.keywords.join(' ').toLowerCase();
    const nameUrdu = (food.nameUrdu || '').toLowerCase();
    const searchable = `${name} ${allKeywords} ${nameUrdu}`;
    const searchWords = searchable.split(/\s+/);
    
    let score = 0;

    // Exact name match
    if (name === q) score += 100;
    // Name starts with query
    else if (name.startsWith(q)) score += 80;
    // Name contains query
    else if (name.includes(q)) score += 60;

    // Check each word in query against searchable text tokens
    let matchedWordsCount = 0;
    for (const word of words) {
      if (word.length < 2) continue;
      
      if (searchWords.includes(word)) {
        score += 20;
        matchedWordsCount++;
      } else if (searchWords.some(sw => sw.startsWith(word))) {
        score += 10;
        matchedWordsCount++;
      }
    }

    // Keyword exact match bonus
    if (food.keywords.some((kw) => kw === q)) score += 50;
    
    // Penalize if it's a multi-word search but we only matched a fraction
    if (words.length > 1 && matchedWordsCount < words.length) {
      score -= (words.length - matchedWordsCount) * 15;
    }

    return { food, score };
  });

  return scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 20)
    .map((s) => s.food);
}
