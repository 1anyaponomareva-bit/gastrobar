import type { PosterFoodMenuItem } from "@/lib/poster/mapProducts";
import type { AppLang } from "@/lib/i18n";

const HOT_DOG_LABEL = "Hot Dog";

const TITLES_RU: Record<string, string> = {
  "sauce-mayonnaise": "Майонез",
  "sauce-ketchup": "Кетчуп",
  "sauce-mustard": "Горчица",
  "sauce-bbq": "Барбекю",
  "sauce-tomato-herbs": "Томаты и травы",
  "sauce-greek": "Греческий",
  "sauce-sriracha": "Шрирача",
  "sauce-cheese": "Сырный",
  "sauce-burger": "Бургерный",
  "danish-hot-dog": "Датский хот-дог",
  "cheese-bacon-dog": "Хот-дог с сыром и беконом",
  "jalapeno-cheese-dog": "Хот-дог с халапеньо и сыром",
  "cheese-steak-dog": "Хот-дог чизстейк",
  "grilled-chicken-pita": "Курица гриль пита",
  "grilled-pork-pita": "Свинина гриль пита",
  "beef-burger-pita": "Бургер пита",
  "grilled-chicken-box": "Бокс с курицей гриль",
  "grilled-pork-box": "Бокс со свининой гриль",
  "pork-sausage-box": "Бокс со свиными колбасками",
  "beef-burger": "Бургер с говядиной",
  "chicken-wings": "Куриные крылышки",
  "mozzarella-sticks": "Палочки моцарелла",
  "chicken-nuggets": "Наггетсы",
  "french-fries": "Картофель фри",
  "classic-hot-dog": "Классический хот-дог",
  "bbq-bacon-dog": "Хот-дог барбекю с беконом",
  cheeseburger: "Чизбургер",
  "signature-burger": "Фирменный бургер",
  "danish-hot-dog-combo": "Комбо датский хот-дог",
  "cheese-bacon-dog-combo": "Комбо хот-дог с сыром и беконом",
  "cheese-steak-combo": "Комбо чизстейк",
  "pita-combo": "Комбо пита",
  "burger-combo": "Комбо бургер",
  "cheeseburger-combo": "Комбо чизбургер",
};

/** Americanized / brand names — keep in English for vn (and en). */
const TITLES_EN: Record<string, string> = {
  "sauce-mayonnaise": "Mayonnaise",
  "sauce-ketchup": "Ketchup",
  "sauce-mustard": "Mustard",
  "sauce-bbq": "BBQ",
  "sauce-tomato-herbs": "Tomato & herbs",
  "sauce-greek": "Greek",
  "sauce-sriracha": "Sriracha",
  "sauce-cheese": "Cheese",
  "sauce-burger": "Burger",
  "danish-hot-dog": "Danish Hot Dog",
  "cheese-bacon-dog": "Cheese & Bacon Hot Dog",
  "jalapeno-cheese-dog": "Jalapeno & Cheese Hot Dog",
  "cheese-steak-dog": "Cheese Steak Dog",
  "grilled-chicken-pita": "Grilled Chicken Pita",
  "grilled-pork-pita": "Grilled Pork Pita",
  "beef-burger-pita": "Beef Burger Pita",
  "grilled-chicken-box": "Grilled Chicken Box",
  "grilled-pork-box": "Grilled Pork Box",
  "pork-sausage-box": "Pork Sausage Box",
  "beef-burger": "Beef Burger",
  "chicken-wings": "Chicken Wings",
  "mozzarella-sticks": "Mozzarella Sticks",
  "chicken-nuggets": "Nuggets",
  "crispy-fish-bites": "Crispy Fish Bites",
  "french-fries": "French Fries",
  pistachios: "Pistachios",
  peanuts: "Peanuts",
  "simple-hot-dog": "Build Your Own Hot Dog",
  "classic-hot-dog": "Classic Hot Dog",
  "cheddar-bacon-dog": "Cheddar Bacon Hot Dog",
  "jalapeno-cheddar-dog": "Jalapeño Cheddar Hot Dog",
  "bavarian-dog": "Sauerkraut Mustard Hot Dog",
  "bbq-bacon-dog": "BBQ & Bacon Hot Dog",
  "philly-cheesesteak": "Cheesesteak Dog",
  "classic-burger": "Classic Beef Burger",
  cheeseburger: "Cheeseburger",
  "signature-burger": "Signature Burger",
  "fish-burger": "Fish Burger",
  "danish-hot-dog-combo": "Danish Hot Dog Combo",
  "cheese-bacon-dog-combo": "Cheese & Bacon Hot Dog Combo",
  "cheese-steak-combo": "Cheese Steak Combo",
  "pita-combo": "Pita Combo",
  "burger-combo": "Burger Combo",
  "cheeseburger-combo": "Cheese Burger Combo",
  "hot-dog-combo": "Hot Dog Combo",
  "cheese-steak-dog-combo": "Cheese Steak Dog Combo",
  "pita-kebab-combo": "Pita Kebab Combo",
  "family-combo": "Family Combo",
  "kids-nuggets-combo": "Kids Nuggets Combo",
  "kids-hot-dog-combo": "Kids Hot Dog Combo",
  "chicken-kebab": "Chicken Kebab Box",
  "pork-kebab": "Pork Kebab Box",
  "pork-kebab-pita": "Pork Kebab Pita",
  "chicken-kebab-pita": "Chicken Kebab Pita",
  "bavarian-sausage": "Grilled Pork Sausage Box",
  "cheddar-jalapeno-sausage": "Cheddar Jalapeño Sausage Box",
  "grilled-chicken-sausage": "Grilled Chicken Sausage Box",
};

const TITLES_VN: Record<string, string> = {
  "sauce-mayonnaise": "Sốt mayonnaise",
  "sauce-ketchup": "Sốt cà chua",
  "sauce-mustard": "Sốt mù tạt",
  "sauce-bbq": "Sốt BBQ",
  "sauce-tomato-herbs": "Sốt cà chua và thảo mộc",
  "sauce-greek": "Sốt Hy Lạp",
  "sauce-sriracha": "Sốt sriracha",
  "sauce-cheese": "Sốt phô mai",
  "sauce-burger": "Sốt burger",
  "danish-hot-dog": "Hot dog Đan Mạch",
  "cheese-bacon-dog": "Hot dog phô mai và thịt xông khói",
  "jalapeno-cheese-dog": "Hot dog jalapeño và phô mai",
  "cheese-steak-dog": "Hot dog bít tết phô mai",
  "grilled-chicken-pita": "Pita gà nướng",
  "grilled-pork-pita": "Pita heo nướng",
  "beef-burger-pita": "Pita burger bò",
  "grilled-chicken-box": "Hộp gà nướng",
  "grilled-pork-box": "Hộp heo nướng",
  "pork-sausage-box": "Hộp xúc xích heo",
  "beef-burger": "Burger bò",
  "chicken-wings": "Cánh gà",
  "mozzarella-sticks": "Que phô mai mozzarella chiên",
  "chicken-nuggets": "Gà viên chiên",
  "crispy-fish-bites": "Miếng cá giòn",
  "french-fries": "Khoai tây chiên",
  pistachios: "Hạt dẻ cười rang muối",
  peanuts: "Đậu phộng rang muối",
  "simple-hot-dog": "Tự chọn hot dog",
  "classic-hot-dog": "Hot dog cổ điển",
  "cheddar-bacon-dog": "Hot dog cheddar và thịt xông khói",
  "jalapeno-cheddar-dog": "Hot dog jalapeño cheddar",
  "bavarian-dog": "Hot dog bắp cải muối và mù tạt",
  "bbq-bacon-dog": "Hot dog BBQ và thịt xông khói",
  "philly-cheesesteak": "Hot dog bít tết phô mai",
  "classic-burger": "Burger bò cổ điển",
  cheeseburger: "Burger phô mai",
  "signature-burger": "Burger đặc trưng",
  "fish-burger": "Burger cá",
  "danish-hot-dog-combo": "Combo hot dog Đan Mạch",
  "cheese-bacon-dog-combo": "Combo hot dog phô mai và thịt xông khói",
  "cheese-steak-combo": "Combo cheese steak",
  "pita-combo": "Combo pita",
  "burger-combo": "Combo burger",
  "cheeseburger-combo": "Combo burger phô mai",
  "hot-dog-combo": "Hot Dog Combo",
  "cheese-steak-dog-combo": "Cheese Steak Dog Combo",
  "pita-kebab-combo": "Pita Kebab Combo",
  "family-combo": "Family Combo",
  "kids-nuggets-combo": "Kids Nuggets Combo",
  "kids-hot-dog-combo": "Kids Hot Dog Combo",
  "chicken-kebab": "Hộp thịt gà nướng xiên",
  "pork-kebab": "Hộp thịt heo nướng xiên",
  "pork-kebab-pita": "Pita thịt heo xiên nướng",
  "chicken-kebab-pita": "Pita thịt gà xiên nướng",
  "bavarian-sausage": "Hộp xúc xích heo nướng",
  "cheddar-jalapeno-sausage": "Hộp xúc xích heo phô mai jalapeño",
  "grilled-chicken-sausage": "Hộp xúc xích gà nướng",
};

const DESCS_EN: Record<string, string> = {
  "sauce-mayonnaise": "Sauce.",
  "sauce-ketchup": "Sauce.",
  "sauce-mustard": "Sauce.",
  "sauce-bbq": "Sauce.",
  "sauce-tomato-herbs": "Sauce.",
  "sauce-greek": "Sauce.",
  "sauce-sriracha": "Sauce.",
  "sauce-cheese": "Sauce.",
  "sauce-burger": "Sauce.",
  "danish-hot-dog": "Danish hot dog.",
  "cheese-bacon-dog": "With cheese and bacon.",
  "jalapeno-cheese-dog": "Jalapeño and cheese.",
  "cheese-steak-dog": "Steak hot dog.",
  "grilled-chicken-pita": "With chicken.",
  "grilled-pork-pita": "With pork.",
  "beef-burger-pita": "With a beef patty.",
  "grilled-chicken-box": "Box with chicken.",
  "grilled-pork-box": "Box with pork.",
  "pork-sausage-box": "Box with pork sausages.",
  "beef-burger": "Beef burger with a beef patty.",
  "chicken-wings": "Chicken wings.",
  "mozzarella-sticks": "Cheese sticks.",
  "chicken-nuggets": "Nuggets.",
  "crispy-fish-bites":
    "Crispy basa fish bites in breading, served with tartar sauce.",
  "french-fries": "French fries.",
  pistachios: "Roasted salted pistachios for beer and cocktails.",
  peanuts: "Crunchy salted peanuts — a classic bar snack.",
  "simple-hot-dog": "Pick your sausage, toppings and sauces.",
  "classic-hot-dog": "Classic sausage and ketchup.",
  "cheddar-bacon-dog":
    "Fried onion, pickles, cheese sauce, ketchup, mustard, bacon and crispy onion.",
  "jalapeno-cheddar-dog":
    "Fried onion, cheese sauce, ketchup, jalapeño and crispy onion.",
  "bavarian-dog": "Sauerkraut, mayo, mustard and crispy onion.",
  "bbq-bacon-dog": "Barbecue and bacon.",
  "philly-cheesesteak":
    "Thinly sliced beef steak, melted cheese, fried onion and bell pepper.",
  "classic-burger":
    "Burger sauce, lettuce, tomato, patty, pickles, pickled onion and burger sauce.",
  cheeseburger: "Cheeseburger.",
  "signature-burger": "Signature burger.",
  "fish-burger":
    "Tartar sauce, pickles, patty, sauerkraut, fried onion and tartar sauce.",
  "danish-hot-dog-combo": "Hot dog, french fries and a drink.",
  "cheese-bacon-dog-combo": "Cheese and bacon hot dog, french fries and a drink.",
  "cheese-steak-combo": "Cheese steak dog, french fries and a drink.",
  "pita-combo": "Pita, french fries and a drink.",
  "burger-combo": "Burger, french fries and a drink.",
  "cheeseburger-combo": "Cheeseburger, french fries and a drink.",
  "hot-dog-combo": "Any classic Hot Dog, french fries and a drink.",
  "cheese-steak-dog-combo": "Cheese Steak Dog, french fries and a drink.",
  "pita-kebab-combo":
    "Pita kebab — chicken or pork, french fries and a drink.",
  "family-combo":
    "Classic burger or cheeseburger, plus sides and drinks.",
  "kids-nuggets-combo":
    "Nuggets, french fries, juice or a drink and a surprise toy.",
  "kids-hot-dog-combo": "Classic Hot Dog, french fries and a surprise toy.",
  "chicken-kebab":
    "Box with marinated grilled chicken kebab and tomato sauce.",
  "pork-kebab":
    "Box with juicy marinated pork kebab and tomato sauce.",
  "pork-kebab-pita":
    "Pita with grilled pork kebab, fresh vegetables and sauce.",
  "chicken-kebab-pita":
    "Pita with grilled chicken kebab, fresh vegetables and sauce.",
  "bavarian-sausage": "Box with grilled pork sausages.",
  "cheddar-jalapeno-sausage": "Box with grilled pork sausages with cheese.",
  "grilled-chicken-sausage": "Box with grilled chicken sausages.",
};

const DESCS_VN: Record<string, string> = {
  "sauce-mayonnaise": "Sốt.",
  "sauce-ketchup": "Sốt.",
  "sauce-mustard": "Sốt.",
  "sauce-bbq": "Sốt.",
  "sauce-tomato-herbs": "Sốt.",
  "sauce-greek": "Sốt.",
  "sauce-sriracha": "Sốt.",
  "sauce-cheese": "Sốt.",
  "sauce-burger": "Sốt.",
  "danish-hot-dog": "Hot dog Đan Mạch.",
  "cheese-bacon-dog": "Với phô mai và thịt xông khói.",
  "jalapeno-cheese-dog": "Ớt jalapeño và phô mai.",
  "cheese-steak-dog": "Hot dog bít tết.",
  "grilled-chicken-pita": "Với gà.",
  "grilled-pork-pita": "Với heo.",
  "beef-burger-pita": "Với chả bò.",
  "grilled-chicken-box": "Hộp với gà.",
  "grilled-pork-box": "Hộp với heo.",
  "pork-sausage-box": "Hộp xúc xích heo.",
  "beef-burger": "Burger bò với chả bò.",
  "chicken-wings": "Cánh gà.",
  "mozzarella-sticks": "Que phô mai.",
  "chicken-nuggets": "Nuggets.",
  "crispy-fish-bites":
    "Miếng cá basa chiên giòn, kèm sốt tartar.",
  "french-fries": "Khoai tây chiên.",
  pistachios: "Hạt dẻ cười rang muối — kèm bia và cocktail.",
  peanuts: "Đậu phộng giòn muối — món quen ở bar.",
  "simple-hot-dog": "Chọn xúc xích, topping và sốt theo ý bạn.",
  "classic-hot-dog": "Xúc xích classic và ketchup.",
  "cheddar-bacon-dog":
    "Hành phi, dưa muối, sốt phô mai, ketchup, mù tạt, thịt xông khói và hành giòn.",
  "jalapeno-cheddar-dog":
    "Hành phi, sốt phô mai, ketchup, ớt jalapeño và hành giòn.",
  "bavarian-dog": "Bắp cải muối chua, mayonnaise, mù tạt và hành giòn.",
  "bbq-bacon-dog": "BBQ và thịt xông khói.",
  "philly-cheesesteak":
    "Thịt bò thái mỏng, phô mai chảy, hành phi và ớt chuông.",
  "classic-burger":
    "Sốt burger, rau xà lách, cà chua, bánh thịt, dưa muối, hành ngâm và sốt burger.",
  cheeseburger: "Cheeseburger.",
  "signature-burger": "Burger đặc trưng.",
  "fish-burger":
    "Sốt tartar, dưa muối, bánh cá, bắp cải muối chua, hành phi và sốt tartar.",
  "danish-hot-dog-combo": "Hot dog, khoai tây chiên và nước uống.",
  "cheese-bacon-dog-combo": "Hot dog phô mai và thịt xông khói, khoai tây chiên và nước uống.",
  "cheese-steak-combo": "Cheese steak dog, khoai tây chiên và nước uống.",
  "pita-combo": "Pita, khoai tây chiên và nước uống.",
  "burger-combo": "Burger, khoai tây chiên và nước uống.",
  "cheeseburger-combo": "Cheeseburger, khoai tây chiên và nước uống.",
  "hot-dog-combo": "Hot Dog classic tùy chọn, khoai tây chiên và nước uống.",
  "cheese-steak-dog-combo": "Cheese Steak Dog, khoai tây chiên và nước uống.",
  "pita-kebab-combo":
    "Pita kebab — gà hoặc heo, khoai tây chiên và nước uống.",
  "family-combo":
    "Burger classic hoặc cheeseburger, kèm món phụ và nước uống.",
  "kids-nuggets-combo":
    "Nuggets, khoai tây chiên, nước ép hoặc nước uống và đồ chơi bất ngờ.",
  "kids-hot-dog-combo": "Hot Dog classic, khoai tây chiên và đồ chơi bất ngờ.",
  "chicken-kebab":
    "Hộp thịt gà xiên nướng ướp gia vị, kèm sốt cà chua.",
  "pork-kebab":
    "Hộp thịt heo xiên nướng mọng nước ướp gia vị, kèm sốt cà chua.",
  "pork-kebab-pita":
    "Pita thịt heo xiên nướng, rau tươi và sốt.",
  "chicken-kebab-pita":
    "Pita thịt gà xiên nướng, rau tươi và sốt.",
  "bavarian-sausage": "Hộp xúc xích heo nướng trên lò.",
  "cheddar-jalapeno-sausage": "Hộp xúc xích heo phô mai nướng trên lò.",
  "grilled-chicken-sausage": "Hộp xúc xích gà nướng trên lò.",
};

const SAUSAGE_LABEL_BY_ID: Record<AppLang, Record<string, string>> = {
  ru: {
    "no-onion": "лук на выбор",
    "crispy-onion": "хрустящий лук",
    "onion-spread": "луковый соус",
    "no-pita": "Без питы",
    pita: "Пита",
  },
  en: {
    "no-onion": "onion of choice",
    "crispy-onion": "crispy onion",
    "onion-spread": "onion spread",
    "no-pita": "No pita",
    pita: "Pita",
    "standard-pork": "Standard pork sausage",
    craft: "House-made craft sausage (choice of chicken, pork or beef)",
    "craft-chicken": "Craft chicken sausage",
    "craft-pork": "Craft pork sausage",
    "craft-pork-cheese": "Craft pork sausage with cheese",
    pork: "Pork kebab",
    chicken: "Chicken kebab",
  },
  vn: {
    "no-onion": "Hành tùy chọn",
    "crispy-onion": "Hành giòn",
    "onion-spread": "Sốt hành",
    "no-pita": "Không pita",
    pita: "Pita",
    "standard-pork": "Xúc xích heo tiêu chuẩn",
    craft: "Xúc xích craft tự làm (chọn gà, heo hoặc heo phô mai)",
    "craft-chicken": "Xúc xích craft gà",
    "craft-pork": "Xúc xích craft heo",
    "craft-pork-cheese": "Xúc xích craft heo phô mai",
    pork: "Thịt heo xiên nướng",
    chicken: "Thịt gà xiên nướng",
  },
};

const SAUSAGE_LABEL_BY_RU: Record<AppLang, Record<string, string>> = {
  ru: {},
  en: {
    "Стандартная свиная сосиска": "Standard pork sausage",
    "Крафтовая колбаска собственного производства": "House-made craft sausage",
    "Крафтовая колбаска (курица, свинина или говядина на выбор)":
      "House-made craft sausage (chicken, pork or beef)",
    "Крафтовая колбаска (курица, свинина или свинина с сыром на выбор)":
      "House-made craft sausage (chicken, pork or pork with cheese)",
    "Классическая свиная сосиска": "Classic pork sausage",
    "Куриная крафтовая сосиска": "Craft chicken sausage",
    "Свиная крафтовая сосиска": "Craft pork sausage",
    "Свиная крафтовая сосиска с сыром": "Craft pork sausage with cheese",
    "Свиной шашлык": "Pork kebab",
    "Куриный шашлык": "Chicken kebab",
  },
  vn: {
    "Стандартная свиная сосиска": "Xúc xích heo tiêu chuẩn",
    "Крафтовая колбаска собственного производства": "Xúc xích craft tự làm",
    "Крафтовая колбаска (курица, свинина или говядина на выбор)":
      "Xúc xích craft tự làm (chọn gà, heo hoặc bò)",
    "Крафтовая колбаска (курица, свинина или свинина с сыром на выбор)":
      "Xúc xích craft tự làm (chọn gà, heo hoặc heo phô mai)",
    "Классическая свиная сосиска": "Xúc xích heo classic",
    "Куриная крафтовая сосиска": "Xúc xích craft gà",
    "Свиная крафтовая сосиска": "Xúc xích craft heo",
    "Свиная крафтовая сосиска с сыром": "Xúc xích craft heo phô mai",
    "Свиной шашлык": "Thịt heo xiên nướng",
    "Куриный шашлык": "Thịt gà xiên nướng",
  },
};

const BYO_OPTION_LABEL: Record<AppLang, Record<string, string>> = {
  ru: {},
  en: {
    "fried-onion": "Fried onion",
    "pickled-onion": "Pickled onion",
    "crispy-onion": "Crispy onion",
    "sour-cabbage": "Sauerkraut",
    pickles: "Pickles",
    jalapeno: "Jalapeño",
    "crispy-bacon": "Crispy bacon",
    mayonnaise: "Mayonnaise",
    ketchup: "Ketchup",
    mustard: "Mustard",
    "honey-mustard": "Honey mustard",
    bbq: "BBQ",
    cheese: "Cheese sauce",
    sriracha: "Sriracha",
    "sweet-chilli": "Sweet chilli",
    tartar: "Tartar",
    "tomato-herbs": "Tomato & herbs",
  },
  vn: {
    "fried-onion": "Hành phi",
    "pickled-onion": "Hành ngâm",
    "crispy-onion": "Hành giòn",
    "sour-cabbage": "Bắp cải muối chua",
    pickles: "Dưa chua",
    jalapeno: "Jalapeño",
    "crispy-bacon": "Thịt xông khói giòn",
    mayonnaise: "Mayonnaise",
    ketchup: "Ketchup",
    mustard: "Mù tạt",
    "honey-mustard": "Mù tạt mật ong",
    bbq: "BBQ",
    cheese: "Sốt phô mai",
    sriracha: "Sriracha",
    "sweet-chilli": "Ớt ngọt",
    tartar: "Tartar",
    "tomato-herbs": "Cà chua & thảo mộc",
  },
};

export function foodMenuDisplayName(item: PosterFoodMenuItem, lang: AppLang): string {
  let base: string;
  if (lang === "ru") {
    base = TITLES_RU[item.id] ?? item.name;
  } else if (lang === "vn") {
    base = TITLES_VN[item.id] ?? TITLES_EN[item.id] ?? item.name;
  } else {
    base = TITLES_EN[item.id] ?? item.name;
  }

  if (item.category === "hot-dogs") {
    if (item.hotDogPrefix === false) return base;
    if (!base.toLowerCase().includes("hot dog")) {
      return `${HOT_DOG_LABEL} ${base}`;
    }
  }
  return base;
}

export function foodMenuDisplayDescription(item: PosterFoodMenuItem, lang: AppLang): string {
  if (lang === "ru") return item.description || "";
  if (lang === "vn") {
    return DESCS_VN[item.id] ?? DESCS_EN[item.id] ?? (item.description || "");
  }
  return DESCS_EN[item.id] ?? (item.description || "");
}

export function foodSausageOptionLabel(
  option: { id: string; label: string; shortLabel?: string },
  lang: AppLang,
): string {
  const source = option.shortLabel || option.label;
  if (lang === "ru") return source;
  return (
    SAUSAGE_LABEL_BY_ID[lang][option.id] ??
    SAUSAGE_LABEL_BY_RU[lang][source] ??
    SAUSAGE_LABEL_BY_RU[lang][option.label] ??
    source
  );
}

export function foodBuildYourOwnOptionLabel(id: string, fallback: string, lang: AppLang): string {
  if (lang === "ru") return fallback;
  return BYO_OPTION_LABEL[lang][id] ?? fallback;
}

export function foodCategoryLabelKey(
  categoryId: string,
): `food_cat_${string}` | "cat_all" {
  if (categoryId === "all") return "cat_all";
  return `food_cat_${categoryId.replace(/-/g, "_")}` as `food_cat_${string}`;
}
