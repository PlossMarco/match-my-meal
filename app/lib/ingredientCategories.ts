// Grobe, keyword-basierte Kategorisierung von Zutatennamen für die Einkaufsliste.
// Es gibt keine Kategorie-Spalte in der DB – bewusst einfache Heuristik statt Datenmodell-Erweiterung.

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  'Obst & Gemüse': [
    'apfel', 'banane', 'birne', 'orange', 'zitrone', 'limette', 'beere', 'erdbeere', 'himbeere',
    'blaubeere', 'traube', 'kiwi', 'mango', 'ananas', 'avocado', 'tomate', 'gurke', 'paprika',
    'zwiebel', 'knoblauch', 'karotte', 'möhre', 'kartoffel', 'kohl', 'brokkoli', 'blumenkohl',
    'spinat', 'salat', 'pilz', 'champignon', 'zucchini', 'aubergine', 'sellerie', 'lauch',
    'radieschen', 'rote bete', 'mais', 'erbse', 'bohne', 'kürbis', 'ingwer', 'chili', 'petersilie',
    'basilikum', 'koriander', 'minze', 'dill', 'schnittlauch', 'kräuter', 'obst', 'gemüse', 'frucht',
  ],
  'Milchprodukte & Eier': [
    'milch', 'sahne', 'joghurt', 'quark', 'käse', 'butter', 'ei', 'eier', 'frischkäse', 'schmand',
    'buttermilch', 'kefir', 'mozzarella', 'parmesan', 'feta', 'mascarpone', 'ricotta', 'creme fraiche',
  ],
  'Fleisch & Fisch': [
    'fleisch', 'hähnchen', 'huhn', 'pute', 'rind', 'schwein', 'hackfleisch', 'speck', 'schinken',
    'wurst', 'salami', 'lachs', 'thunfisch', 'fisch', 'garnelen', 'shrimps', 'meeresfrüchte', 'bacon',
  ],
  'Getreide & Backwaren': [
    'mehl', 'brot', 'brötchen', 'nudeln', 'pasta', 'spaghetti', 'reis', 'hafer', 'haferflocken',
    'müsli', 'cornflakes', 'couscous', 'quinoa', 'bulgur', 'backpulver', 'hefe', 'zucker', 'teig',
    'toast', 'semmel', 'gebäck',
  ],
  'Tiefkühl': ['tiefkühl', 'tk-', 'gefroren', 'pommes'],
  'Gewürze & Sonstige Zutaten': [
    'salz', 'pfeffer', 'öl', 'olivenöl', 'essig', 'senf', 'ketchup', 'mayonnaise', 'sauce', 'soße',
    'gewürz', 'curry', 'paprikapulver', 'zimt', 'muskat', 'vanille', 'honig', 'marmelade', 'nuss',
    'mandel', 'erdnuss', 'cashew', 'walnuss', 'sesam', 'schokolade', 'kakao', 'brühe', 'bouillon',
    'tomatenmark', 'kokosmilch', 'sojasoße', 'sirup',
  ],
};

// Reihenfolge entspricht grob einem typischen Einkaufsrundgang
export const CATEGORY_ORDER = [
  'Obst & Gemüse',
  'Milchprodukte & Eier',
  'Fleisch & Fisch',
  'Getreide & Backwaren',
  'Tiefkühl',
  'Gewürze & Sonstige Zutaten',
  'Sonstiges',
];

export const categorizeIngredient = (name: string): string => {
  const lower = name.trim().toLowerCase();
  for (const category of CATEGORY_ORDER) {
    const keywords = CATEGORY_KEYWORDS[category];
    if (keywords && keywords.some(kw => lower.includes(kw))) return category;
  }
  return 'Sonstiges';
};
