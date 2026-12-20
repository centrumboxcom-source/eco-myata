import fs from "node:fs";
import { createClient } from "@supabase/supabase-js";

const env = Object.fromEntries(
  fs
    .readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .filter(Boolean)
    .filter((l) => !l.startsWith("#"))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i), l.slice(i + 1)];
    }),
);

const client = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY,
);

const NEW_CATEGORIES = [
  // Main 13 parents + Novi tovary
  { id: "solodoshchi", name: "Солодощі та печиво", parent_id: null, sort_order: 1 },
  { id: "sneky", name: "Снеки", parent_id: null, sort_order: 2 },
  { id: "pasty-med", name: "Пасти, мед і цукрозамінники", parent_id: null, sort_order: 3 },
  { id: "vehan", name: "Веган", parent_id: null, sort_order: 4 },
  { id: "bakaliia", name: "Бакалія", parent_id: null, sort_order: 5 },
  { id: "khlib-vypichka", name: "Хліб і випічка", parent_id: null, sort_order: 6 },
  { id: "horikhy-nasinnia", name: "Горіхи, насіння, суперфуди", parent_id: null, sort_order: 7 },
  { id: "napoi", name: "Напої", parent_id: null, sort_order: 8 },
  { id: "molochni", name: "Молочні продукти та сири", parent_id: null, sort_order: 9 },
  { id: "miaso", name: "Мʼясо та делікатеси", parent_id: null, sort_order: 10 },
  { id: "vitaminy", name: "Вітаміни і здоровʼя", parent_id: null, sort_order: 11 },
  { id: "dim", name: "Дім і догляд", parent_id: null, sort_order: 12 },
  { id: "dytiache-kharchuvannia", name: "Дитяче харчування", parent_id: null, sort_order: 13 },
  { id: "novi-tovary", name: "Нові товари", parent_id: null, sort_order: 99 },
  { id: "zamorozka-ovochi", name: "Заморозка, овочі, зелень", parent_id: null, sort_order: 999 },

  // Adjacent dietary categories
  { id: "bez-hliutenu", name: "Без глютену", parent_id: null, sort_order: 101 },
  { id: "bez-tsukru", name: "Без цукру", parent_id: null, sort_order: 102 },
  { id: "proteinovi", name: "Протеїнові", parent_id: null, sort_order: 103 },
  { id: "bez-laktozy", name: "Без лактози", parent_id: null, sort_order: 104 },

  // Subcategories: Солодощі
  { id: "solodoshchi-tsukerky", name: "Цукерки, драже, льодяники", parent_id: "solodoshchi", sort_order: 10 },
  { id: "solodoshchi-shokolad", name: "Шоколад", parent_id: "solodoshchi", sort_order: 11 },
  { id: "solodoshchi-batonchyky", name: "Батончики", parent_id: "solodoshchi", sort_order: 12 },
  { id: "solodoshchi-pechyvo", name: "Печиво, вафлі, пряники", parent_id: "solodoshchi", sort_order: 13 },
  { id: "solodoshchi-pastyla", name: "Пастила і мармелад", parent_id: "solodoshchi", sort_order: 14 },
  { id: "solodoshchi-zefir", name: "Зефір, маршмелоу, пташине молоко", parent_id: "solodoshchi", sort_order: 15 },
  { id: "solodoshchi-khalva", name: "Халва і східні солодощі", parent_id: "solodoshchi", sort_order: 16 },
  { id: "solodoshchi-zhuiky", name: "Жуйки", parent_id: "solodoshchi", sort_order: 17 },
  { id: "solodoshchi-korysni", name: "Інші корисні солодощі", parent_id: "solodoshchi", sort_order: 18 },

  // Subcategories: Снеки
  { id: "sneky-chipsy", name: "Чіпси, снеки, палички", parent_id: "sneky", sort_order: 20 },
  { id: "sneky-khlibtsi", name: "Хлібці", parent_id: "sneky", sort_order: 21 },

  // Subcategories: Пасти, мед і цукрозамінники
  { id: "pasty-horikhovi", name: "Горіхові пасти, урбечі, тахіні", parent_id: "pasty-med", sort_order: 30 },
  { id: "med", name: "Мед", parent_id: "pasty-med", sort_order: 31 },
  { id: "pasty-dzhem", name: "Джем і варення", parent_id: "pasty-med", sort_order: 32 },
  { id: "pasty-syropy", name: "Сиропи", parent_id: "pasty-med", sort_order: 33 },
  { id: "pasty-tsukor", name: "Цукор, стевія, еритрит", parent_id: "pasty-med", sort_order: 34 },

  // Subcategories: Веган
  { id: "vehan-tofu", name: "Тофу і фалафель", parent_id: "vehan", sort_order: 40 },
  { id: "vehan-miaso", name: "Вегетаріанські ковбаси і сосиски", parent_id: "vehan", sort_order: 41 },
  { id: "vehan-pashtety", name: "Рослинні паштети і намазки", parent_id: "vehan", sort_order: 42 },
  { id: "vehan-syry-sousy", name: "Веган сири і майонези", parent_id: "vehan", sort_order: 43 },

  // Subcategories: Бакалія
  { id: "bakaliia-krupy", name: "Крупи, рис, бобові", parent_id: "bakaliia", sort_order: 50 },
  { id: "bakaliia-makarony", name: "Макарони і локшина", parent_id: "bakaliia", sort_order: 51 },
  { id: "bakaliia-plastivtsi", name: "Пластівці, гранола, сніданки", parent_id: "bakaliia", sort_order: 52 },
  { id: "bakaliia-boroshno", name: "Борошно і все для випікання", parent_id: "bakaliia", sort_order: 53 },
  { id: "bakaliia-oliia", name: "Олія та оцет", parent_id: "bakaliia", sort_order: 54 },
  { id: "bakaliia-spetsii", name: "Спеції та сіль", parent_id: "bakaliia", sort_order: 55 },
  { id: "bakaliia-sousy", name: "Соуси", parent_id: "bakaliia", sort_order: 56 },
  { id: "bakaliia-konservy", name: "Консервація, овочі в банках, хумус", parent_id: "bakaliia", sort_order: 57 },
  { id: "bakaliia-supy", name: "Супи, каші, швидкі страви", parent_id: "bakaliia", sort_order: 58 },

  // Subcategories: Хліб і випічка
  { id: "khlib-khlib", name: "Хліб і хлібобулочні вироби", parent_id: "khlib-vypichka", sort_order: 60 },
  { id: "khlib-solodka", name: "Солодка випічка", parent_id: "khlib-vypichka", sort_order: 61 },

  // Subcategories: Горіхи, насіння, суперфуди
  { id: "horikhy-horikhy", name: "Горіхи", parent_id: "horikhy-nasinnia", sort_order: 70 },
  { id: "horikhy-sukhofrukty", name: "Сухофрукти", parent_id: "horikhy-nasinnia", sort_order: 71 },
  { id: "nasinnia", name: "Насіння", parent_id: "horikhy-nasinnia", sort_order: 72 },
  { id: "horikhy-superfudy", name: "Суперфуди", parent_id: "horikhy-nasinnia", sort_order: 73 },
  { id: "horikhy-klitkovyna", name: "Клітковина і висівки", parent_id: "horikhy-nasinnia", sort_order: 74 },

  // Subcategories: Напої
  { id: "napoi-chai", name: "Чай", parent_id: "napoi", sort_order: 80 },
  { id: "napoi-kava", name: "Кава", parent_id: "napoi", sort_order: 81 },
  { id: "napoi-voda", name: "Вода", parent_id: "napoi", sort_order: 82 },
  { id: "napoi-soky", name: "Соки і смузі", parent_id: "napoi", sort_order: 83 },
  { id: "napoi-bezalkoholni", name: "Комбуча, енергетики, б/а вино", parent_id: "napoi", sort_order: 84 },

  // Subcategories: Молочні продукти та сири
  { id: "molochni-moloko", name: "Молоко, вершки, яйця", parent_id: "molochni", sort_order: 90 },
  { id: "molochni-syry", name: "Сири", parent_id: "molochni", sort_order: 91 },
  { id: "molochni-yohurty", name: "Йогурти", parent_id: "molochni", sort_order: 92 },
  { id: "molochni-roslynne", name: "Рослинне молоко і вершки", parent_id: "molochni", sort_order: 93 },
  { id: "molochni-morozyvo", name: "Морозиво і суміші для морозива", parent_id: "molochni", sort_order: 94 },

  // Subcategories: Мʼясо та делікатеси
  { id: "miaso-kovbasy", name: "Ковбаси, сосиски, хамон", parent_id: "miaso", sort_order: 100 },
  { id: "miaso-pashtety", name: "Паштети", parent_id: "miaso", sort_order: 101 },
  { id: "miaso-ryba", name: "Риба і морепродукти (консерви)", parent_id: "miaso", sort_order: 102 },

  // Subcategories: Вітаміни і здоровʼя
  { id: "vitaminy-vitaminy", name: "Вітаміни і добавки", parent_id: "vitaminy", sort_order: 110 },
  { id: "vitaminy-dytiachi", name: "Дитячі вітаміни", parent_id: "vitaminy", sort_order: 111 },
  { id: "vitaminy-protein", name: "Протеїн і спортивне харчування", parent_id: "vitaminy", sort_order: 112 },

  // Subcategories: Дім і догляд
  { id: "dim-kosmetyka", name: "Косметика і гігієна", parent_id: "dim", sort_order: 120 },
  { id: "dim-pobut", name: "Побутові дрібниці", parent_id: "dim", sort_order: 121 },
  { id: "dim-svichky", name: "Свічки", parent_id: "dim", sort_order: 122 },
  { id: "dim-podarunky", name: "Подарункові коробки, пакети, сертифікати", parent_id: "dim", sort_order: 123 },
];

const has = (text, ...words) => words.some((w) => text.includes(w));

function classifyProduct(p) {
  const n = (p.name || "").toLowerCase();
  const c = p.category || "";

  // Special explicit fixes & isolated categories
  if (c === "testova-katehoriya" || p.id === "testovyy-tovar") return null; // delete
  if (c === "novi-tovary") return "novi-tovary";
  if (c === "ts-dytyache-kharchuvannya") return "dytiache-kharchuvannia";
  if (c === "ts-zamorozka" || c === "ts-zelen" || c === "ts-ovochi-frukty")
    return "zamorozka-ovochi";

  // 1. Мед
  if (
    (c === "ts-bakaliya" || c === "ts-solodoshchi") &&
    has(n, "мед ", "мед.", "крем-мед", "забрус") &&
    !has(n, "медов", "бджіл", "пряник", "гірчиц", "горіх")
  ) {
    return "med";
  }

  // 2. Дім і догляд
  if (c === "care" || (c === "ts-kosmetyka" && !has(n, "дігістап", "кальцій", "вітамін"))) {
    return "dim-kosmetyka";
  }
  if (c === "ts-svichka" || c === "ts-svichka-voskova") return "dim-svichky";
  if (
    c === "ts-hospodarski-tovary" ||
    c === "ts-kraft" ||
    c === "ts-podrunkovyy-boks" ||
    has(n, "пакетик", "пакет ", "пакет-", "коробка", "сертифікат")
  ) {
    return "dim-podarunky";
  }
  if (c === "ts-khimiya") return "dim-pobut";

  // 3. Вітаміни і здоров'я
  if (c === "ts-dytyachi-vitaminy") return "vitaminy-dytiachi";
  if (c === "ts-vitaminy" || c === "ts-immune-4" || c === "ts-efirna-oliya" || c === "ts-kosmetyka") {
    return "vitaminy-vitaminy";
  }
  if (has(n, "полісол")) return "vitaminy-vitaminy";
  if (c === "ts-super-fud" && has(n, "протеїн", "протеін", "альбумін", "whey", "fitwhey")) {
    return "vitaminy-protein";
  }

  // 4. Пасти, сиропи, джем, цукор
  if (c === "ts-pasta" || c === "oils" && has(n, "паста", "урбеч", "тахіні")) {
    return "pasty-horikhovi";
  }
  if (c === "ts-bakaliya" && has(n, "урбеч", "тахіні", "арахісова паста")) {
    return "pasty-horikhovi";
  }
  if (c === "ts-dzhem" || has(n, "джем", "варення", "конфітюр")) {
    return "pasty-dzhem";
  }
  if (c === "ts-syrop" || has(n, "сироп")) {
    return "pasty-syropy";
  }
  if (c === "ts-tsukor") return "pasty-tsukor";

  // 5. Напої
  if (c === "tea" || c === "ts-chay") {
    if (has(n, "цикорій")) return "napoi-kava";
    return "napoi-chai";
  }
  if (c === "ts-kava") return "napoi-kava";
  if (c === "ts-voda" || (c === "ts-bakaliya" && has(n, "вода ", "боржомі"))) {
    return "napoi-voda";
  }
  if (c === "ts-sik" || (c === "ts-bakaliya" && has(n, "сік ", "смузі", "нектар"))) {
    return "napoi-soky";
  }
  if (
    c === "ts-bakaliya" &&
    has(n, "комбуча", "кобуча", "енергетичн", "безалкогольн", "вино ")
  ) {
    return "napoi-bezalkoholni";
  }

  // 6. М'ясо, риба, паштети
  if (c === "ts-myasni-vyroby" || c === "ts-sosysky" || c === "ts-khamon") {
    return "miaso-kovbasy";
  }
  if (c === "ts-pashtet") {
    if (has(n, "рибн", "тунц", "лосос", "тріск")) return "miaso-ryba";
    if (has(n, "куряч", "француз", "індич", "печінков", "мясн")) return "miaso-pashtety";
    return "vehan-pashtety";
  }
  if (c === "ts-bakaliya" && has(n, "тунець", "тунчик", "шпроти", "печінка тріски", "лосось", "сардин", "скумбрі")) {
    return "miaso-ryba";
  }

  // 7. Веган
  if (c === "ts-tofu") return "vehan-tofu";
  if (c === "ts-kovbasa-vehetarianska") return "vehan-miaso";
  if (has(n, "нахлібчик")) return "vehan-pashtety";
  if (has(n, "веган майонез", "веган пармезан", "банош веган")) return "vehan-syry-sousy";

  // 8. Молочні продукти та сири
  if (
    has(n, "кокосове молоко", "кокосові вершки", "вівсяне молоко", "соєве молоко", "напій соєвий", "окосове молоко") ||
    (c === "ts-bakaliya" && has(n, "рослинне молоко", "мигдальне молоко"))
  ) {
    return "molochni-roslynne";
  }
  if (c === "ts-zhushchene-moloko") return "molochni-moloko";
  if (c === "ts-molochka") {
    if (has(n, "морозив")) return "molochni-morozyvo";
    if (has(n, "йогурт")) return "molochni-yohurty";
    if (has(n, "сир", "пармезан", "фета", "чедер", "крем-сир", "моцарел")) return "molochni-syry";
    return "molochni-moloko";
  }

  // 9. Снеки та Хлібці
  if (c === "ts-khlibtsi") return "sneky-khlibtsi";
  if (c === "ts-chipsy-sneky" || has(n, "кукурудз.палички", "кукурудзяні палички", "хумус-снек")) {
    return "sneky-chipsy";
  }

  // 10. Хліб і випічка
  if (c === "ts-khlibobulochni-vyroby") return "khlib-khlib";
  if (c === "ts-vypichka") return "khlib-solodka";

  // 11. Солодощі (fixed: bars with "печиво" flavor go to batonchyky, VERDE set goes to tsukerky)
  if (c === "ts-zhuyky" || has(n, "жуйки ")) return "solodoshchi-zhuiky";
  if (c === "ts-khalva" || has(n, "халва", "лукум", "козинак", "пахлава", "пішманія")) {
    return "solodoshchi-khalva";
  }
  if (c === "ts-pastyla" || has(n, "пастила", "мармелад", "страйпи")) {
    return "solodoshchi-pastyla";
  }
  if (has(n, "зефір", "маршмело", "пташине молоко")) {
    return "solodoshchi-zefir";
  }
  if (c === "ts-shokolad" || c === "ts-shokolad-142" || (c === "ts-solodoshchi" && n.startsWith("шоколад "))) {
    return "solodoshchi-shokolad";
  }
  if (
    has(n, "батончик", "muscle bar", "vegan bar", "protein bar", "fizi ") &&
    !has(n, "арахісова паста")
  ) {
    return "solodoshchi-batonchyky";
  }
  if (c === "ts-pechyvo" || (has(n, "печиво", "печево", "вафл", "пряник") && !has(n, "набір цукерок"))) {
    return "solodoshchi-pechyvo";
  }
  if (c === "ts-tsukerky" || has(n, "цукерк", "драже", "льодяник", "чупачупс", "бджілка", "дамел", "дамл", "пакунок ялинка", "набір фруктових", "набір цукерок")) {
    return "solodoshchi-tsukerky";
  }
  if (c === "sweets" || c === "ts-solodoshchi") {
    return "solodoshchi-korysni";
  }

  // 12. Горіхи, насіння, суперфуди
  if (c === "nuts" || c === "ts-horikhy-sukhofrukty") {
    if (
      has(n, "курага", "родзинки", "ізюм", "фінік", "чорнослив", "інжир", "манго", "ананас", "бананові чіпси", "цукати", "журавлина", "груша сушена", "сушен")
    ) {
      return "horikhy-sukhofrukty";
    }
    if (has(n, "насіння", "гарбуз")) return "nasinnia";
    return "horikhy-horikhy";
  }
  if (c === "ts-nasinnya" || c === "superfoods") return "nasinnia";
  if (c === "ts-vysivky" || (c === "ts-super-fud" && has(n, "висівки", "клітковина", "псиліум", "multi bran"))) {
    return "horikhy-klitkovyna";
  }
  if (c === "ts-super-fud") {
    if (has(n, "насіння", "льон", "чіа", "ляна каша", "омега-мікс", "шрот розторопші")) return "nasinnia";
    if (has(n, "крохмаль", "желатин")) return "bakaliia-boroshno";
    return "horikhy-superfudy";
  }

  // 13. Бакалія
  if (c === "ts-sup" || has(n, "street soup", "стріт суп", "суп ", "крем-суп", "куліш", "борщ")) {
    return "bakaliia-supy";
  }
  if (c === "ts-makarony" || has(n, "макарон", "локшина", "спагеті", "баріла", "дала коста", "далакоста", "фрунчоза", "fusili", "паста з зеленої гречки")) {
    return "bakaliia-makarony";
  }
  if (c === "ts-plastivtsi" || has(n, "пластівці", "гранола", "вівсянка", "геркулес", "сухі сніданки", "кульки гречано")) {
    return "bakaliia-plastivtsi";
  }
  if (c === "ts-krupy") {
    if (has(n, "битки соєві")) return "vehan-miaso";
    return "bakaliia-krupy";
  }
  if (c === "ts-boroshno" || c === "ts-muka" || has(n, "борошно", "мука", "суміш для випікання", "глютен порошок", "екстракт ванілі", "крохмаль", "желатин")) {
    return "bakaliia-boroshno";
  }
  if (c === "ts-oliya" || c === "ts-otset" || c === "oils" || has(n, "олія", "гхі", "оцет")) {
    return "bakaliia-oliia";
  }
  if (c === "ts-spetsii" || has(n, "сіль ", "спеціі", "приправа", "перець", "перців", "кориця", "куркума", "хмелі", "італійські трави", "суміш насіння")) {
    return "bakaliia-spetsii";
  }
  if (c === "ts-sous" || has(n, "соус", "кетчуп", "гірчиця", "pesto", "мітболи")) {
    return "bakaliia-sousy";
  }
  if (c === "ts-bakaliya") {
    if (has(n, "хумус", "оливки", "нут ", "фасоля", "помідори", "passata", "баклажани")) return "bakaliia-konservy";
    if (has(n, "рис ", "сочевиця", "кіноа", "амарант", "гречк")) return "bakaliia-krupy";
    if (has(n, "паста")) return "pasty-horikhovi";
    return "bakaliia-konservy";
  }

  return "bakaliia-konservy";
}

function getAdjacentCategories(p, mainCat) {
  const n = (p.name || "").toLowerCase();
  const adj = new Set();

  // Без глютену
  if (has(n, "б/г", "безглют", "без глютену")) adj.add("bez-hliutenu");

  // Без цукру
  if (has(n, "б/ц", "без цукру", "без сахара", "zero", "стеві", "еритрит", "підсолоджувач")) {
    adj.add("bez-tsukru");
  }

  // Протеїнові
  if (has(n, "протеїн", "протеін", "protein", "whey", "кето", "keto", "креатин")) {
    adj.add("proteinovi");
  }

  // Без лактози
  if (has(n, "безлактоз", "без лактози")) adj.add("bez-laktozy");

  // Веган
  const nonVegan = has(
    n,
    "мед",
    "молок",
    "сир",
    "вершк",
    "шоколад",
    "карамел",
    "йогурт",
    "масло гхі",
    "гхі",
    "яйц",
    "курк",
    "ялович",
    "тунц",
    "тунчик",
    "шпрот",
    "тріск",
    "лосос",
    "хамон",
    "мʼяс",
    "мяс",
    "желатин",
    "колаген",
    "прополіс",
    "бджіл",
  );
  const explicitVegan =
    mainCat.startsWith("vehan-") &&
    !has(n, "сирні", "молочний", "з сиром");
  const veganWords = has(
    n,
    "веган",
    "vegan",
    "тофу",
    "хумус",
    "фалафель",
    "кокосове молоко",
    "вівсяне молоко",
    "соєвий",
    "соєве молоко",
    "кокосові вершки",
    "рослинне",
  );
  const veganGroups = [
    "horikhy-horikhy",
    "horikhy-sukhofrukty",
    "nasinnia",
    "sneky-khlibtsi",
    "bakaliia-krupy",
    "bakaliia-plastivtsi",
    "bakaliia-makarony",
    "pasty-dzhem",
    "pasty-syropy",
    "pasty-tsukor",
    "napoi-chai",
  ];
  if (explicitVegan || veganWords || (veganGroups.includes(mainCat) && !nonVegan && !has(n, "протеїн"))) {
    adj.add("vehan");
  }

  return Array.from(adj);
}

const dryRun = process.argv.includes("--dry-run");

(async () => {
  const products = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await client
      .from("products")
      .select("id,name,category,category_ids,active,stock,related_category")
      .order("id")
      .range(offset, offset + 999);
    if (error) throw error;
    products.push(...data);
    if (data.length < 1000) break;
  }

  const { data: oldCats, error: catErr } = await client
    .from("categories")
    .select("id,name");
  if (catErr) throw catErr;

  const stats = {};
  const updates = [];
  const toDeleteProducts = [];

  for (const p of products) {
    const mainCat = classifyProduct(p);
    if (!mainCat) {
      toDeleteProducts.push(p.id);
      continue;
    }
    const adj = getAdjacentCategories(p, mainCat);
    stats[mainCat] = stats[mainCat] || { total: 0, inStock: 0 };
    stats[mainCat].total++;
    if (p.stock > 0) stats[mainCat].inStock++;
    for (const a of adj) {
      stats[a] = stats[a] || { total: 0, inStock: 0 };
      stats[a].total++;
      if (p.stock > 0) stats[a].inStock++;
    }
    updates.push({
      id: p.id,
      category: mainCat,
      category_ids: adj,
      related_category: "",
    });
  }

  console.log("Total products:", products.length, "Updates:", updates.length, "Delete:", toDeleteProducts);
  console.log("Category counts (total / inStock):");
  for (const c of NEW_CATEGORIES) {
    if (c.parent_id === null && !["dytiache-kharchuvannia", "novi-tovary", "zamorozka-ovochi", "bez-hliutenu", "bez-tsukru", "proteinovi", "bez-laktozy"].includes(c.id)) {
      const children = NEW_CATEGORIES.filter((x) => x.parent_id === c.id);
      const tot = children.reduce((s, x) => s + (stats[x.id]?.total || 0), 0);
      const stk = children.reduce((s, x) => s + (stats[x.id]?.inStock || 0), 0);
      console.log(`  ${c.name} (${c.id}): ${tot} / ${stk}`);
    }
  }
  for (const id of ["dytiache-kharchuvannia", "novi-tovary", "zamorozka-ovochi", "vehan", "bez-hliutenu", "bez-tsukru", "proteinovi", "bez-laktozy"]) {
    console.log(`  [${id}]: ${stats[id]?.total || 0} / ${stats[id]?.inStock || 0}`);
  }

  if (dryRun) {
    console.log("DRY RUN COMPLETE. No DB changes made.");
    return;
  }

  // 1. Upsert all new categories
  const { error: upCatErr } = await client
    .from("categories")
    .upsert(NEW_CATEGORIES, { onConflict: "id" });
  if (upCatErr) throw upCatErr;
  console.log("Upserted", NEW_CATEGORIES.length, "categories.");

  // 2. Update products in batches of 100
  for (let i = 0; i < updates.length; i += 100) {
    const batch = updates.slice(i, i + 100);
    await Promise.all(
      batch.map(async (u) => {
        const { error } = await client
          .from("products")
          .update({
            category: u.category,
            category_ids: u.category_ids,
            related_category: u.related_category,
          })
          .eq("id", u.id);
        if (error) throw error;
      }),
    );
  }
  console.log("Updated", updates.length, "products.");

  // 3. Delete test product if any
  for (const pid of toDeleteProducts) {
    await client.from("products").delete().eq("id", pid);
  }

  // 4. Delete old categories that are not in NEW_CATEGORIES
  const newIds = new Set(NEW_CATEGORIES.map((c) => c.id));
  const oldIds = oldCats.map((c) => c.id).filter((id) => !newIds.has(id));
  if (oldIds.length) {
    const { error: delErr } = await client
      .from("categories")
      .delete()
      .in("id", oldIds);
    if (delErr) {
      console.warn("Could not delete some old categories:", delErr.message);
    } else {
      console.log("Deleted", oldIds.length, "old categories.");
    }
  }
  console.log("ALL DONE!");
})();
