export type RecipeLang = "ru" | "en" | "vn";

export type LocalizedText = Record<RecipeLang, string>;

/** dish = guest dishes; prep/sauce/custom = prep-card tabs shown in Recipes. */
export type RecipeKind = string;

export type RecipeIngredient = {
  name: LocalizedText;
  /** Amount for the base yield; scaled linearly. */
  amount: number;
  /** The main raw product the card is calculated for; staff enter how much of it they have. */
  main?: boolean;
  unit: string;
  note?: LocalizedText;
};

export type RecipeStep = {
  title?: LocalizedText;
  /** Path under /public. */
  photo?: string;
  items: LocalizedText[];
};

export type RecipeFactIcon = "weight" | "length" | "storage" | "time" | "temperature";

export type RecipeFact = {
  icon: RecipeFactIcon;
  label: LocalizedText;
  value: LocalizedText;
};

export type RecipeStorageIcon = "freezer" | "fridge" | "thaw" | "no-refreeze";

export type RecipeStorageRule = {
  icon: RecipeStorageIcon;
  title: LocalizedText;
  text?: LocalizedText;
};

export type Recipe = {
  id: string;
  kind: RecipeKind;
  /** Display name for custom prep tabs (sauce/prep/dish use i18n). */
  kindLabel?: LocalizedText;
  /** Set when this staff card was published from an ERP prep. Existing catalog cards omit it. */
  erpProductId?: string;
  name: LocalizedText;
  /** Card number, creation date and revision printed in the card header. */
  meta?: { cardNo: string; date: string; revision: string };
  /** Path under /public, e.g. "/food/menu/CLASSIC-HOT-DOG.png". */
  photo?: string;
  /** What one base batch produces, e.g. 1 portion of 250 g or 2 kg of sauce. */
  yield: { amount: number; unit: string; label?: LocalizedText };
  facts?: RecipeFact[];
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
  storage?: RecipeStorageRule[];
  /** Placeholder content that has to be replaced with the real tech card. */
  example?: boolean;
  /** Hidden from staff, still visible in the admin panel. */
  hidden?: boolean;
};

/** Recipes created or fully edited by admins; `deleted` hides built-in recipes from code. */
export type StoredRecipes = { recipes: Recipe[]; deleted: string[] };

/** One language from a localized field, falling back so RU/EN/VN never render blank. */
export function recipeText(value: LocalizedText | undefined, lang: RecipeLang): string {
  if (!value) return "";
  return (value[lang] || value.en || value.vn || value.ru || "").trim();
}

/** Cover for list thumbnails and the detail hero: `photo` or legacy `image`. */
export function recipeCoverPhoto(recipe: { photo?: string } | Record<string, unknown>): string | undefined {
  const extra = recipe as Record<string, unknown>;
  for (const key of ["photo", "image"] as const) {
    const value = extra[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return undefined;
}

function asLocalized(value: unknown): LocalizedText | undefined {
  if (typeof value === "string") {
    const text = value.trim();
    if (!text) return undefined;
    return { ru: text, en: text, vn: text };
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const row = value as Record<string, unknown>;
  const en = typeof row.en === "string" ? row.en.trim() : "";
  const vn = typeof row.vn === "string" ? row.vn.trim() : "";
  const ru = typeof row.ru === "string" ? row.ru.trim() : "";
  const fallback = en || ru || vn;
  if (!fallback) return undefined;
  return { en: en || ru || vn, vn: vn || en || ru, ru: ru || en || vn };
}

function parseCookingStep(value: unknown): RecipeStep | null {
  if (typeof value === "string") {
    const lines = value
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => asLocalized(line))
      .filter((line): line is LocalizedText => Boolean(line));
    return lines.length ? { items: lines } : null;
  }
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const title = asLocalized(row.title);
  const photoRaw = row.photo ?? row.image;
  const photo = typeof photoRaw === "string" && photoRaw.trim() ? photoRaw.trim() : undefined;
  const rawItems = row.items ?? row.method ?? row.text ?? row.body ?? row.instructions ?? row.cooking;
  let items: LocalizedText[] = [];
  if (typeof rawItems === "string") {
    items = rawItems
      .split(/\r?\n/)
      .map((line) => asLocalized(line))
      .filter((line): line is LocalizedText => Boolean(line));
  } else if (Array.isArray(rawItems)) {
    items = rawItems.map(asLocalized).filter((line): line is LocalizedText => Boolean(line));
  }
  if (!items.length && !title) {
    const loc = asLocalized(row);
    if (loc) items = [loc];
  }
  if (!items.length && !title && !photo) return null;
  return { ...(title ? { title } : {}), ...(photo ? { photo } : {}), items };
}

function normalizeCookingStep(step: RecipeStep): RecipeStep | null {
  const title = step.title ? asLocalized(step.title) : undefined;
  const items = (step.items ?? []).map(asLocalized).filter((line): line is LocalizedText => Boolean(line));
  const photo = step.photo?.trim() || undefined;
  if (!title && !items.length && !photo) return null;
  return { ...(title ? { title } : {}), ...(photo ? { photo } : {}), items };
}

function firstCookingSource(extra: Record<string, unknown>): unknown {
  for (const key of ["instructions", "method", "cooking", "technology", "cookingSteps"] as const) {
    const value = extra[key];
    if (value == null || value === "") continue;
    if (Array.isArray(value) && value.length === 0) continue;
    return value;
  }
  return undefined;
}

/**
 * Cooking technology for the VN/staff viewer. Canonical key is `steps`;
 * ERP/admin payloads sometimes stored the same text as instructions/method.
 */
export function recipeCookingSteps(recipe: Recipe | (Recipe & Record<string, unknown>)): RecipeStep[] {
  const extra = recipe as Recipe & Record<string, unknown>;
  const direct = Array.isArray(recipe.steps)
    ? recipe.steps.map(normalizeCookingStep).filter((step): step is RecipeStep => Boolean(step))
    : [];
  if (direct.length) return direct;
  const alt = firstCookingSource(extra);
  if (alt == null || alt === "") return [];
  if (typeof alt === "string") {
    const step = parseCookingStep(alt);
    return step ? [step] : [];
  }
  if (Array.isArray(alt)) {
    return alt.map(parseCookingStep).filter((step): step is RecipeStep => Boolean(step));
  }
  if (typeof alt === "object") {
    const nested = (alt as Record<string, unknown>).steps ?? (alt as Record<string, unknown>).items;
    if (Array.isArray(nested)) {
      return nested.map(parseCookingStep).filter((step): step is RecipeStep => Boolean(step));
    }
    const step = parseCookingStep(alt);
    return step ? [step] : [];
  }
  return [];
}

/** Built-in recipes from code, replaced or removed by admin-stored ones, plus admin-created recipes. */
export function mergeRecipes(stored: StoredRecipes | null): Recipe[] {
  if (!stored) return RECIPES;
  const storedIds = new Set(stored.recipes.map((recipe) => recipe.id));
  const deleted = new Set(stored.deleted);
  const builtIn = RECIPES.filter((recipe) => !deleted.has(recipe.id)).map(
    (recipe) => (storedIds.has(recipe.id) ? stored.recipes.find((item) => item.id === recipe.id)! : recipe),
  );
  const builtInIds = new Set(RECIPES.map((recipe) => recipe.id));
  const created = stored.recipes.filter((recipe) => !builtInIds.has(recipe.id) && !deleted.has(recipe.id));
  return [...builtIn, ...created].map((recipe) => {
    const photo = recipeCoverPhoto(recipe);
    return { ...recipe, ...(photo ? { photo } : {}), steps: recipeCookingSteps(recipe) };
  });
}

export type IngredientOverride = { amount?: number };

/** recipeId → ingredient key → edited amounts. Stored on the server, edited in /recipes/admin. */
export type RecipeOverrides = Record<string, Record<string, IngredientOverride>>;

/** Stable id of an ingredient inside its recipe; overrides are keyed by it. */
export function ingredientKey(ingredient: RecipeIngredient): string {
  return ingredient.name.en
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const WEIGHT_UNITS = new Set(["g", "ml"]);

/** Grams for g/kg, millilitres for ml/l, otherwise the amount as is. */
export function baseUnitAmount(amount: number, unit: string): number {
  return unit === "kg" || unit === "l" ? amount * 1000 : amount;
}

export const MAX_MAIN_INGREDIENTS = 4;

/** Indexes of the main ingredients: the flagged ones (up to 4), otherwise the heaviest by weight or volume. */
export function mainIngredientIndexes(recipe: Recipe): number[] {
  const flagged = recipe.ingredients
    .map((ingredient, index) => (ingredient.main ? index : -1))
    .filter((index) => index >= 0)
    .slice(0, MAX_MAIN_INGREDIENTS);
  return flagged.length ? flagged : recipe.ingredients.length ? [heaviestIngredientIndex(recipe)] : [];
}

function heaviestIngredientIndex(recipe: Recipe): number {
  let best = 0;
  let bestAmount = -1;
  recipe.ingredients.forEach((ingredient, index) => {
    if (!["g", "kg", "ml", "l"].includes(ingredient.unit)) return;
    const amount = baseUnitAmount(ingredient.amount, ingredient.unit);
    if (amount > bestAmount) {
      best = index;
      bestAmount = amount;
    }
  });
  return best;
}

export function applyRecipeOverrides(recipe: Recipe, overrides: RecipeOverrides | null): Recipe {
  const edits = overrides?.[recipe.id];
  if (!edits || !Object.keys(edits).length) return recipe;

  let yieldDelta = 0;
  const ingredients = recipe.ingredients.map((ingredient) => {
    const amount = edits[ingredientKey(ingredient)]?.amount;
    if (amount === undefined) return ingredient;
    if (WEIGHT_UNITS.has(ingredient.unit)) yieldDelta += amount - ingredient.amount;
    return { ...ingredient, amount };
  });

  const recipeYield =
    recipe.yield.unit === "g" && yieldDelta
      ? { ...recipe.yield, amount: Math.round((recipe.yield.amount + yieldDelta) * 10) / 10 }
      : recipe.yield;

  return { ...recipe, ingredients, yield: recipeYield };
}

const l = (ru: string, en: string, vn: string): LocalizedText => ({ ru, en, vn });

const SAUSAGE_PHOTO = "/recipes/chicken-sausage";
const FISH_BITES_PHOTO = "/recipes/fish-bites";

export const RECIPES: Recipe[] = [
  {
    id: "chicken-sausage",
    kind: "prep",
    meta: { cardNo: "GF-PR-001", date: "30.10.2026", revision: "01" },
    name: l("Куриная колбаска (1 кг)", "Chicken Sausage (1 kg)", "Xúc xích gà (1 kg)"),
    photo: `${SAUSAGE_PHOTO}/hero.jpg`,
    yield: {
      amount: 1248.5,
      unit: "g",
      label: l(
        "1 партия ≈ 1,2 кг (9–10 колбасок)",
        "1 batch ≈ 1.2 kg (9–10 sausages)",
        "1 mẻ ≈ 1,2 kg (9–10 cây)",
      ),
    },
    facts: [
      { icon: "weight", label: l("Вес 1 шт", "Portion weight", "Trọng lượng 1 cây"), value: l("120–130 г", "120–130 g", "120–130 g") },
      { icon: "length", label: l("Длина", "Length", "Chiều dài"), value: l("17–18 см", "17–18 cm", "17–18 cm") },
      { icon: "storage", label: l("Хранение", "Storage", "Bảo quản"), value: l("−18 °C, до 180 дней", "−18 °C, up to 180 days", "−18 °C, tối đa 180 ngày") },
    ],
    ingredients: [
      { name: l("Куриное бедро без кости", "Chicken thigh boneless", "Thịt đùi gà (không xương)"), amount: 870, unit: "g" },
      { name: l("Куриная кожа", "Chicken skin", "Da gà"), amount: 130, unit: "g" },
      { name: l("Чёрный перец молотый", "Black pepper powder", "Tiêu đen (bột)"), amount: 2, unit: "g" },
      { name: l("Сахар", "Sugar", "Đường"), amount: 2, unit: "g" },
      { name: l("Вода (ледяная)", "Water (iced)", "Nước (đá)"), amount: 150, unit: "ml" },
      { name: l("Соль", "Salt", "Muối"), amount: 15, unit: "g" },
      { name: l("Горчичный порошок", "Mustard powder", "Bột mù tạt"), amount: 1.5, unit: "g" },
      { name: l("Луковый порошок", "Onion powder", "Bột hành"), amount: 3, unit: "g" },
      { name: l("Сливочное масло несолёное", "Butter (unsalted)", "Bơ lạt"), amount: 70, unit: "g" },
      { name: l("Чесночный порошок", "Garlic powder", "Bột tỏi"), amount: 3, unit: "g" },
      { name: l("Паприка сладкая молотая", "Paprika powder (sweet)", "Bột ớt chuông (ngọt)"), amount: 2, unit: "g" },
    ],
    steps: [
      {
        title: l("Подготовка мяса", "Meat preparation", "Chuẩn bị nguyên liệu"),
        photo: `${SAUSAGE_PHOTO}/step-1.jpg`,
        items: [
          l(
            "Удалить лишний жир, осколки костей и посторонние примеси.",
            "Remove excess fat, bone fragments and impurities.",
            "Loại bỏ mỡ thừa, xương vụn và tạp chất.",
          ),
          l(
            "Взять 870 г куриного бедра без кости и 130 г куриной кожи.",
            "Use 870 g chicken thigh (boneless) and 130 g chicken skin.",
            "Sử dụng 870 g thịt đùi gà (không xương) và 130 g da gà.",
          ),
        ],
      },
      {
        title: l("Нарезка", "Cutting", "Thái nhỏ"),
        photo: `${SAUSAGE_PHOTO}/step-2.jpg`,
        items: [
          l("270 г бедра — на фарш.", "270 g chicken thigh for grinding.", "270 g thịt đùi gà để xay."),
          l(
            "600 г бедра нарезать кубиком 6–8 мм.",
            "600 g chicken thigh cut into 6–8 mm cubes.",
            "600 g thịt đùi gà cắt hạt lựu 6–8 mm.",
          ),
        ],
      },
      {
        title: l("Измельчение", "Grinding", "Xay thịt"),
        photo: `${SAUSAGE_PHOTO}/step-3.jpg`,
        items: [
          l(
            "Прокрутить 270 г бедра через решётку 4 мм, 2 раза.",
            "Grind 270 g chicken thigh through a 4 mm plate, twice.",
            "Xay 270 g thịt đùi gà qua mặt sàng 4 mm, 2 lần.",
          ),
          l(
            "Прокрутить 130 г кожи через решётку 4 мм, 2 раза.",
            "Grind 130 g chicken skin through a 4 mm plate, twice.",
            "Xay 130 g da gà qua mặt sàng 4 mm, 2 lần.",
          ),
        ],
      },
      {
        title: l("Замес", "Mixing", "Trộn thịt"),
        photo: `${SAUSAGE_PHOTO}/step-4.jpg`,
        items: [
          l(
            "В дежу положить фарш, кожу, кубики мяса, все специи, ледяную воду и масло.",
            "Add ground chicken, ground skin, diced chicken, all spices, iced water and butter into the bowl.",
            "Cho thịt xay, da xay, thịt hạt lựu, tất cả gia vị, nước đá và bơ vào tô.",
          ),
          l("Перемешать до однородности (2 минуты).", "Mix until well combined (2 minutes).", "Trộn đều hỗn hợp (2 phút)."),
          l(
            "Собрать массу со дна и перемешать ещё 2 минуты.",
            "Scrape the bottom of the bowl and mix again for 2 minutes.",
            "Cạo phần thịt ở đáy tô và trộn lại thêm 2 phút.",
          ),
        ],
      },
      {
        title: l("Выдержка в холоде", "Resting", "Ủ lạnh"),
        photo: `${SAUSAGE_PHOTO}/step-5.jpg`,
        items: [l("Выдержать 12–24 часа при 2–4 °C.", "Rest 12–24 hours at 2–4 °C.", "Ủ lạnh 12–24 giờ ở 2–4 °C.")],
      },
      {
        title: l("Подготовка оболочки", "Prepare casing", "Chuẩn bị vỏ"),
        photo: `${SAUSAGE_PHOTO}/step-6.jpg`,
        items: [
          l("Оболочка — свиная черева (натуральная).", "Pork intestines (natural casing).", "Vỏ: lòng heo (vỏ tự nhiên)."),
          l("Хорошо промыть от соли.", "Rinse well from salt.", "Rửa sạch muối."),
          l("Замочить в тёплой воде на 30–60 минут.", "Soak in warm water 30–60 minutes.", "Ngâm nước ấm 30–60 phút."),
          l("Промыть водой изнутри и снаружи.", "Rinse with water inside and outside.", "Rửa nước bên trong và bên ngoài."),
        ],
      },
      {
        title: l("Набивка", "Stuffing", "Nhồi xúc xích"),
        photo: `${SAUSAGE_PHOTO}/step-7.jpg`,
        items: [
          l("Заполнить шприц фаршем.", "Fill the sausage stuffer with the meat mixture.", "Cho hỗn hợp thịt vào máy nhồi."),
          l("Насадка 2 см.", "Use a 2 cm nozzle.", "Sử dụng ống nhồi 2 cm."),
          l("Набивать плотно, без пузырей воздуха.", "Stuff without air pockets.", "Nhồi chặt, tránh bọt khí."),
          l("Перекрутить на колбаски нужной длины.", "Twist sausages to the desired length.", "Xoắn từng cây theo chiều dài mong muốn."),
        ],
      },
      {
        title: l("Формовка", "Forming", "Tạo hình"),
        photo: `${SAUSAGE_PHOTO}/step-8.jpg`,
        items: [
          l(
            "Перекручивать поочерёдно по и против часовой стрелки.",
            "Twist each sausage alternately clockwise and counterclockwise.",
            "Xoắn từng cây theo chiều kim đồng hồ và ngược lại.",
          ),
          l("Длина: 17–18 см.", "Length: 17–18 cm.", "Chiều dài: 17–18 cm."),
          l("Вес: 120–130 г.", "Weight: 120–130 g.", "Trọng lượng: 120–130 g."),
          l("Разложить на решётку с промежутком 1 см.", "Place sausages on a rack, 1 cm apart.", "Xếp lên khay, cách nhau 1 cm."),
        ],
      },
      {
        title: l("Приготовление", "Cooking", "Nấu chín"),
        photo: `${SAUSAGE_PHOTO}/step-9.jpg`,
        items: [
          l("Печь на 125 °C (проверять термометром).", "Set the oven to 125 °C (use a thermometer).", "Đặt nhiệt độ lò 125 °C (dùng nhiệt kế)."),
          l(
            "Под решётку поставить противень с горячей водой.",
            "Place a tray with hot water under the rack.",
            "Đặt khay nước nóng bên dưới.",
          ),
          l(
            "Вставить термощуп в 2 самые крупные колбаски.",
            "Insert the thermometer into the two largest sausages.",
            "Cắm nhiệt kế vào 2 cây lớn nhất.",
          ),
          l("Поставить колбаски в печь.", "Put the sausages in the oven.", "Cho xúc xích vào lò."),
          l(
            "Готовить до 72–74 °C внутри.",
            "Cook until the internal temperature reaches 72–74 °C.",
            "Nấu đến khi nhiệt độ bên trong đạt 72–74 °C.",
          ),
        ],
      },
      {
        title: l("Охлаждение", "Cooling", "Làm lạnh"),
        photo: `${SAUSAGE_PHOTO}/step-10.jpg`,
        items: [
          l("Переложить в ледяную воду на 10 минут.", "Transfer to ice water for 10 minutes.", "Ngâm nước đá 10 phút."),
          l("Обсушить.", "Dry.", "Để ráo."),
        ],
      },
      {
        title: l("Вакуумная упаковка", "Vacuum packing", "Đóng gói"),
        photo: `${SAUSAGE_PHOTO}/step-11.jpg`,
        items: [
          l("По 2 колбаски в вакуумный пакет.", "Pack two sausages per vacuum bag.", "Đóng gói 2 cây/túi hút chân không."),
          l("Вакуум на максимум.", "Vacuum at maximum.", "Hút chân không tối đa."),
          l(
            "Этикетка: название, дата производства, срок годности (6 месяцев), вес.",
            "Label: product name, production date, expiry date (6 months), weight.",
            "Ghi nhãn: tên sản phẩm, ngày sản xuất, hạn sử dụng (6 tháng), trọng lượng.",
          ),
        ],
      },
    ],
    storage: [
      { icon: "freezer", title: l("Морозильник −18 °C", "Freezer −18 °C", "Ngăn đông −18 °C"), text: l("до 180 дней", "up to 180 days", "tối đa 180 ngày") },
      { icon: "thaw", title: l("После разморозки", "After thawing", "Sau khi rã đông"), text: l("7 дней", "7 days", "7 ngày") },
      { icon: "no-refreeze", title: l("Повторно не замораживать", "Do not refreeze", "Không tái đông") },
    ],
  },
  {
    id: "fish-bites",
    kind: "prep",
    meta: { cardNo: "GF-PR-002", date: "01.11.2026", revision: "01" },
    name: l("Фиш байтс (1 кг)", "Fish Bites (1 kg)", "Cá tẩm bột chiên (1 kg)"),
    photo: `${FISH_BITES_PHOTO}/hero.jpg`,
    yield: {
      amount: 1429,
      unit: "g",
      label: l("1 партия ≈ 1,43 кг", "1 batch ≈ 1.43 kg", "1 mẻ ≈ 1,43 kg"),
    },
    facts: [
      {
        icon: "weight",
        label: l("Вес порции", "Portion weight", "Trọng lượng 1 phần"),
        value: l("170–185 г (5 шт)", "170–185 g (5 pieces)", "170–185 g (5 miếng)"),
      },
      { icon: "weight", label: l("Вес 1 кусочка", "Piece weight", "Trọng lượng 1 miếng"), value: l("25–28 г", "25–28 g", "25–28 g") },
      { icon: "storage", label: l("Хранение", "Storage", "Bảo quản"), value: l("−18 °C, до 180 дней", "−18 °C, up to 180 days", "−18 °C, tối đa 180 ngày") },
    ],
    ingredients: [
      { name: l("Сахар", "Sugar", "Đường"), amount: 5, unit: "g" },
      { name: l("Чёрный перец молотый", "Black pepper (powder)", "Tiêu đen (bột)"), amount: 2, unit: "g" },
      { name: l("Чесночный порошок", "Garlic powder", "Bột tỏi"), amount: 2, unit: "g" },
      { name: l("Соль", "Salt", "Muối"), amount: 8, unit: "g" },
      { name: l("Луковый порошок", "Onion powder", "Bột hành"), amount: 2, unit: "g" },
      { name: l("Яйца", "Eggs", "Trứng gà"), amount: 3, unit: "egg" },
      { name: l("Вода", "Water", "Nước"), amount: 50, unit: "ml" },
      { name: l("Мука", "Flour", "Bột mì"), amount: 100, unit: "g" },
      { name: l("Панко", "Panko", "Bột chiên xù (Panko)"), amount: 260, unit: "g" },
      { name: l("Филе басы", "Basa fillet", "Phi lê cá basa"), amount: 1000, unit: "g" },
    ],
    steps: [
      {
        title: l("Разморозка", "Defrosting", "Rã đông"),
        photo: `${FISH_BITES_PHOTO}/step-1.jpg`,
        items: [
          l(
            "Разморозить филе басы в холодильнике (2–4 °C).",
            "Defrost the basa fillet in the refrigerator (2–4 °C).",
            "Rã đông phi lê cá basa trong tủ lạnh (2–4 °C).",
          ),
          l("Слить жидкость.", "Drain the liquid.", "Để ráo nước."),
          l("Тщательно обсушить.", "Pat dry thoroughly.", "Thấm khô hoàn toàn."),
        ],
      },
      {
        title: l("Нарезка", "Cutting", "Cắt nhỏ"),
        photo: `${FISH_BITES_PHOTO}/step-2.jpg`,
        items: [
          l(
            "Разделить филе на спинку и брюшко.",
            "Separate the fillet along the back (loin) and belly parts.",
            "Tách phi lê thành phần lưng và phần bụng riêng.",
          ),
          l(
            "Спинку нарезать кусочками по 25–28 г.",
            "Cut the back (loin) part into pieces of 25–28 g each.",
            "Cắt phần lưng thành miếng 25–28 g.",
          ),
        ],
      },
      {
        title: l("Маринование", "Seasoning", "Ướp gia vị"),
        photo: `${FISH_BITES_PHOTO}/step-3.jpg`,
        items: [
          l("Смешать все специи и соль.", "Mix all spices and salt.", "Trộn đều các loại gia vị và muối."),
          l(
            "Добавить к рыбе и хорошо перемешать, чтобы специи легли равномерно.",
            "Add to the fish and mix well to coat evenly.",
            "Thêm vào cá, trộn đều để gia vị thấm đều.",
          ),
          l("Мариновать в холодильнике 25 минут.", "Refrigerate and marinate for 25 minutes.", "Ướp trong tủ lạnh 25 phút."),
          l(
            "Достать из холодильника и слегка перемешать ещё раз.",
            "Remove from the refrigerator and mix lightly again.",
            "Lấy ra khỏi tủ lạnh và trộn nhẹ lại.",
          ),
        ],
      },
      {
        title: l("Панировка", "Breading", "Tẩm bột"),
        photo: `${FISH_BITES_PHOTO}/step-4.jpg`,
        items: [
          l(
            "Панировать в один слой в таком порядке:",
            "Bread in one layer in the following order:",
            "Tẩm bột theo một lớp, theo thứ tự:",
          ),
          l("1) мука;", "1) flour;", "1) bột mì;"),
          l("2) яичная смесь;", "2) egg mixture;", "2) hỗn hợp trứng;"),
          l("3) панко.", "3) panko breadcrumbs.", "3) bột chiên xù (panko)."),
          l(
            "Разложить на противень так, чтобы кусочки не касались друг друга.",
            "Arrange the pieces on a tray without touching each other.",
            "Xếp các miếng lên khay, không để chúng chạm vào nhau.",
          ),
        ],
      },
      {
        title: l("Заморозка", "Freezing", "Cấp đông"),
        photo: `${FISH_BITES_PHOTO}/step-5.jpg`,
        items: [
          l(
            "Поставить противень в морозильник до полного замерзания.",
            "Place the tray in the freezer until completely frozen.",
            "Đặt khay vào ngăn đông đến khi đông cứng hoàn toàn.",
          ),
        ],
      },
      {
        title: l("Упаковка", "Packing", "Đóng gói"),
        photo: `${FISH_BITES_PHOTO}/step-6.jpg`,
        items: [
          l("Когда панировка затвердеет:", "After the coating is firm:", "Sau khi lớp bột đã cứng:"),
          l(
            "Упаковать в пищевые пакеты по 5 шт (общий вес 170–185 г).",
            "Pack into food bags, 5 pieces per bag (total weight 170–185 g).",
            "Đóng gói vào túi thực phẩm, mỗi túi 5 miếng (tổng trọng lượng 170–185 g).",
          ),
          l(
            "Плотно завязать пакет, выпустив лишний воздух.",
            "Tie the bag tightly, removing excess air.",
            "Buộc chặt túi, loại bỏ không khí.",
          ),
          l("Хранить в морозильнике.", "Store in the freezer.", "Bảo quản trong ngăn đông."),
        ],
      },
    ],
    storage: [
      { icon: "freezer", title: l("Морозильник −18 °C", "Freezer −18 °C", "Ngăn đông −18 °C"), text: l("до 180 дней", "up to 180 days", "tối đa 180 ngày") },
    ],
  },
  {
    id: "classic-hot-dog",
    kind: "dish",
    example: true,
    name: l("Классический хот-дог", "Classic Hot Dog", "Hot dog cổ điển"),
    photo: "/food/menu/CLASSIC-HOT-DOG.png",
    yield: {
      amount: 1,
      unit: "pcs",
      label: l("1 порция ≈ 250 г", "1 portion ≈ 250 g", "1 phần ≈ 250 g"),
    },
    ingredients: [
      { name: l("Булочка для хот-дога", "Hot dog bun", "Bánh mì hot dog"), amount: 1, unit: "pcs" },
      { name: l("Сосиска Hot Dog Sausage", "Hot Dog Sausage", "Xúc xích hot dog"), amount: 1, unit: "pcs" },
      { name: l("Кетчуп", "Ketchup", "Tương cà"), amount: 15, unit: "g" },
      { name: l("Горчица жёлтая", "Yellow mustard", "Mù tạt vàng"), amount: 10, unit: "g" },
      { name: l("Маринованные огурцы", "Pickles", "Dưa chuột muối"), amount: 20, unit: "g" },
      { name: l("Жареный лук", "Fried onion", "Hành phi"), amount: 5, unit: "g" },
    ],
    steps: [
      {
        items: [
          l("Обжарить сосиску на гриле 4–5 минут, поворачивая.", "Grill the sausage for 4–5 minutes, turning it.", "Nướng xúc xích 4–5 phút, trở đều."),
          l(
            "Разрезать булочку и прогреть её на гриле 30 секунд.",
            "Slice the bun and warm it on the grill for 30 seconds.",
            "Cắt bánh mì và làm nóng trên vỉ nướng 30 giây.",
          ),
          l(
            "Положить сосиску, сверху огурцы, кетчуп и горчицу зигзагом.",
            "Add the sausage, then pickles, ketchup and mustard in a zigzag.",
            "Đặt xúc xích, thêm dưa chuột, tương cà và mù tạt theo hình zíc zắc.",
          ),
          l(
            "Посыпать жареным луком и подать в коробке для хот-дога.",
            "Sprinkle with fried onion and serve in a hot dog box.",
            "Rắc hành phi và cho vào hộp hot dog.",
          ),
        ],
      },
    ],
  },
];
