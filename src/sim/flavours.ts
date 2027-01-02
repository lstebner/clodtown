/** What residents can invent: how ingredients taste, what they can be made into, and the words for it. No finished invention is written down anywhere. */
import type { Good } from './types';

/** The first nine are how something tastes, the rest are how it looks on someone. */
export const TRAITS = ['sweet', 'savoury', 'earthy', 'fresh', 'rich', 'starchy', 'floral', 'bitter', 'briny', 'bright', 'warm', 'dark', 'rustic', 'soft', 'tough'] as const;
export type Trait = (typeof TRAITS)[number];
export type Traits = Partial<Record<Trait, number>>;
/** How well two traits go together in the average town: 1 is lovely, -1 is awful. Each town's own palate is a little different. Pairs left out are neither. */
export const HARMONY: [Trait, Trait, number][] = [
  ['sweet', 'sweet', 0.3], ['sweet', 'fresh', 0.6], ['sweet', 'rich', 0.8], ['sweet', 'bitter', 0.7], ['sweet', 'savoury', -0.3], ['sweet', 'earthy', 0.1], ['sweet', 'briny', -1.1], ['sweet', 'starchy', 0.4], ['sweet', 'floral', 0.5],
  ['savoury', 'savoury', 0.4], ['savoury', 'earthy', 0.7], ['savoury', 'starchy', 0.7], ['savoury', 'rich', 0.5], ['savoury', 'briny', 0.5], ['savoury', 'fresh', 0.1], ['savoury', 'bitter', -0.3], ['savoury', 'floral', 0.4],
  ['bitter', 'bitter', -0.2], ['bitter', 'rich', 0.8], ['bitter', 'fresh', -0.3], ['bitter', 'briny', -1.1], ['bitter', 'starchy', 0.2], ['bitter', 'earthy', 0.2], ['bitter', 'floral', 0.1],
  ['briny', 'starchy', 0.5], ['briny', 'rich', 0.1], ['briny', 'fresh', 0.4], ['briny', 'floral', 0.5], ['earthy', 'rich', 0.5], ['earthy', 'fresh', 0.1], ['earthy', 'starchy', 0.5], ['earthy', 'floral', 0.3],
  ['fresh', 'fresh', 0.3], ['fresh', 'rich', 0.2], ['fresh', 'floral', 0.5], ['rich', 'rich', 0.2], ['rich', 'starchy', 0.4], ['rich', 'floral', 0.2], ['starchy', 'starchy', -0.3], ['starchy', 'floral', 0.4],
  ['bright', 'bright', -0.2], ['bright', 'warm', 0.6], ['bright', 'dark', 0.3], ['bright', 'rustic', -0.2], ['bright', 'soft', 0.7], ['bright', 'tough', 0.3], ['warm', 'warm', 0.2], ['warm', 'dark', 0.5], ['warm', 'rustic', 0.6], ['warm', 'soft', 0.7], ['warm', 'tough', 0.4],
  ['dark', 'dark', 0], ['dark', 'rustic', 0.4], ['dark', 'soft', 0.3], ['dark', 'tough', 0.9], ['rustic', 'rustic', 0.1], ['rustic', 'soft', 0.5], ['rustic', 'tough', 0.7], ['soft', 'soft', 0.3], ['soft', 'tough', -0.3], ['tough', 'tough', 0.2],
];

/** Everything that can go into an invention. `taste` is for eating and `look` is for wearing, because anything that stains can be a dye. */
export const FLAVOURS: Partial<Record<Good, { name: string; taste?: Traits; look?: Traits }>> = {
  strawberry: { name: 'Strawberry', taste: { sweet: 1, fresh: 0.8 }, look: { bright: 1, warm: 0.6 } },
  corn: { name: 'Corn', taste: { sweet: 0.4, savoury: 0.5, starchy: 0.6 } },
  pumpkin: { name: 'Pumpkin', taste: { sweet: 0.5, earthy: 0.5, rich: 0.5 }, look: { warm: 1, bright: 0.6 } },
  agave: { name: 'Agave', taste: { sweet: 1, floral: 0.2 }, look: { rustic: 0.8, tough: 0.5 } },
  apple: { name: 'Apple', taste: { sweet: 0.8, fresh: 0.6 }, look: { bright: 0.8, rustic: 0.4 } },
  mushroom: { name: 'Mushroom', taste: { savoury: 1, earthy: 1 }, look: { rustic: 1, soft: 0.5 } },
  wool: { name: 'Woolly', look: { soft: 1, warm: 0.6 } },
  wheat: { name: 'Wheat', taste: { starchy: 1 } },
  potato: { name: 'Potato', taste: { starchy: 1, savoury: 0.4, earthy: 0.3 } },
  carrot: { name: 'Carrot', taste: { sweet: 0.4, earthy: 0.5, fresh: 0.4 }, look: { warm: 0.7, bright: 0.9 } },
  rice: { name: 'Rice', taste: { starchy: 1 } },
  fish: { name: 'Fish', taste: { savoury: 1, briny: 1 } },
  melon: { name: 'Melon', taste: { sweet: 0.8, fresh: 1 }, look: { bright: 0.7, soft: 0.5 } },
  saffron: { name: 'Saffron', taste: { floral: 1, earthy: 0.3 }, look: { warm: 0.9, bright: 1 } },
  grape: { name: 'Grape', taste: { sweet: 0.8, fresh: 0.5 }, look: { dark: 0.8, bright: 0.4 } },
  coffee: { name: 'Coffee', taste: { bitter: 1, rich: 0.5 }, look: { dark: 0.9, rustic: 0.6 } },
  cocoa: { name: 'Chocolate', taste: { bitter: 0.4, rich: 1, sweet: 0.5 }, look: { dark: 1, warm: 0.5 } },
  orange: { name: 'Orange', taste: { sweet: 0.7, fresh: 0.9 }, look: { bright: 1, warm: 0.7 } },
  avocado: { name: 'Avocado', taste: { rich: 0.9, fresh: 0.5, earthy: 0.3 }, look: { soft: 0.6, rustic: 0.6 } },
  pineapple: { name: 'Pineapple', taste: { sweet: 0.9, fresh: 0.8 }, look: { bright: 1, warm: 0.5 } },
  cranberry: { name: 'Cranberry', taste: { sweet: 0.5, fresh: 0.9, bitter: 0.3 }, look: { bright: 0.9, warm: 0.5 } },
  crab: { name: 'Crab', taste: { savoury: 0.9, briny: 0.7, rich: 0.4 } },
  date: { name: 'Date', taste: { sweet: 1, rich: 0.6, earthy: 0.2 }, look: { warm: 0.7, rustic: 0.7 } },
  salt: { name: 'Salted', taste: { briny: 0.5, savoury: 0.4 } },
  coconut: { name: 'Coconut', taste: { rich: 0.9, sweet: 0.5 }, look: { rustic: 0.8, soft: 0.3 } },
  banana: { name: 'Banana', taste: { sweet: 0.9, rich: 0.5 }, look: { bright: 0.9, soft: 0.5 } },
  peach: { name: 'Peach', taste: { sweet: 0.9, fresh: 0.6, floral: 0.3 }, look: { soft: 0.8, warm: 0.6 } },
  almond: { name: 'Almond', taste: { rich: 0.7, earthy: 0.3, sweet: 0.3 }, look: { rustic: 0.7, soft: 0.5 } },
  maple: { name: 'Maple', taste: { sweet: 1, rich: 0.5, earthy: 0.2 }, look: { warm: 0.9, rustic: 0.7 } },
  olive: { name: 'Olive', taste: { briny: 0.7, savoury: 0.6, rich: 0.3 }, look: { dark: 0.4, rustic: 0.7 } },
  wine: { name: 'Wine', taste: { floral: 0.4, bitter: 0.3, sweet: 0.3, rich: 0.4 }, look: { dark: 0.9, warm: 0.5 } },
};

/** Something an ingredient can be turned into, and the kind of place that makes it. */
export interface FormDef {
  id: string; shop: string;
  /** What it is like before anything is added. */
  taste: Traits;
  /** Every one of them has this in it already. */
  has?: Good;
  /** At least one of these has to go in, or it wouldn't be one. */
  main: Good[];
  /** These can join in. Anything else takes someone brave. */
  plus: Good[];
  /** Drinks and soups, which are never crunchy. */
  wet?: boolean;
  /** Worn rather than eaten. */
  worn?: boolean;
}
const g = (list: string) => list.split(' ').filter(Boolean) as Good[];
const form = (shop: string, id: string, taste: Traits, main: string, plus: string, more: Partial<FormDef> = {}): FormDef => ({ id, shop, taste, main: g(main), plus: g(plus), ...more });
export const FORMS: FormDef[] = [
  ...['stand', 'juice'].map((shop) => form(shop, 'Juice', { sweet: 0.7, fresh: 0.9 }, 'apple carrot strawberry melon grape orange peach pineapple', 'pumpkin agave saffron banana coconut cranberry', { wet: true })),
  form('stand', 'Jam', { sweet: 1, rich: 0.2 }, 'strawberry apple grape melon pumpkin orange peach', 'saffron wine carrot agave cocoa banana almond pineapple coconut cranberry date', { wet: true }),
  form('stand', 'Pickles', { fresh: 0.5, savoury: 0.6, bitter: 0.2 }, 'carrot mushroom melon corn olive', 'apple grape saffron potato agave'),
  form('stand', 'Chips', { starchy: 0.8, savoury: 0.5 }, 'potato apple carrot corn banana', 'pumpkin saffron agave mushroom fish avocado maple olive'),

  form('sweets', 'Milkshake', { sweet: 0.7, rich: 0.8 }, 'strawberry cocoa coffee pumpkin melon banana peach coconut', 'saffron agave carrot apple wine orange avocado almond maple pineapple date', { wet: true }),
  form('sweets', 'Ice Cream', { sweet: 0.8, rich: 0.9 }, 'strawberry cocoa coffee melon pumpkin banana peach almond maple coconut', 'saffron wine corn grape agave apple orange avocado pineapple date', { wet: true }),
  form('sweets', 'Sundae', { sweet: 0.9, rich: 0.6 }, 'strawberry cocoa coffee grape pumpkin banana', 'saffron agave corn wine apple melon orange peach almond maple pineapple coconut', { wet: true }),
  form('sweets', 'Sorbet', { sweet: 0.7, fresh: 0.9 }, 'strawberry melon apple grape orange peach pineapple', 'wine agave saffron carrot coffee banana coconut cranberry', { wet: true }),
  form('sweets', 'Tart', { sweet: 0.7, starchy: 0.5 }, 'apple strawberry pumpkin grape cocoa orange peach almond pineapple', 'wine saffron carrot rice agave coffee banana maple coconut cranberry date'),
  form('sweets', 'Fritters', { sweet: 0.4, starchy: 0.8 }, 'apple corn pumpkin carrot banana pineapple', 'potato rice agave saffron cocoa melon peach almond maple coconut date'),
  form('sweets', 'Pudding', { sweet: 0.6, rich: 0.6, starchy: 0.3 }, 'rice pumpkin cocoa strawberry banana coconut', 'apple saffron agave wine coffee carrot orange avocado peach almond maple pineapple date', { wet: true }),

  form('diner', 'Soup', { savoury: 0.7, rich: 0.3 }, 'mushroom corn potato carrot pumpkin fish', 'rice saffron wine wheat avocado almond olive', { wet: true }),
  form('diner', 'Stew', { savoury: 0.8, rich: 0.5, starchy: 0.3 }, 'mushroom potato carrot fish', 'wine corn pumpkin saffron apple cocoa olive', { wet: true }),
  form('diner', 'Pie', { savoury: 0.5, starchy: 0.7 }, 'mushroom potato fish pumpkin apple peach', 'corn carrot wine saffron rice olive'),
  form('diner', 'Risotto', { savoury: 0.6, rich: 0.6, starchy: 0.5 }, 'mushroom pumpkin fish corn', 'saffron wine carrot olive almond', { has: 'rice', wet: true }),
  ...['diner', 'salad'].map((shop) => form(shop, 'Salad', { fresh: 1, savoury: 0.2 }, 'carrot apple melon corn potato avocado olive', 'strawberry fish grape mushroom saffron rice orange peach almond pineapple coconut')),
  form('diner', 'Skewers', { savoury: 0.9 }, 'mushroom fish corn potato pineapple', 'pumpkin apple carrot melon agave wine orange avocado peach olive banana maple coconut'),
  form('diner', 'Dumplings', { savoury: 0.6, starchy: 0.7 }, 'mushroom fish potato carrot pumpkin', 'corn rice saffron apple banana'),
  form('diner', 'Curry', { savoury: 0.8, rich: 0.6, floral: 0.2 }, 'fish potato pumpkin mushroom carrot coconut', 'apple rice saffron corn cocoa grape orange banana almond pineapple', { wet: true }),
  form('diner', 'Tacos', { savoury: 0.7, fresh: 0.4, starchy: 0.4 }, 'fish mushroom corn potato avocado', 'cocoa pumpkin agave melon carrot apple olive peach pineapple coconut'),
  form('diner', 'Noodles', { savoury: 0.7, starchy: 0.5 }, 'mushroom fish carrot corn', 'saffron pumpkin wine agave apple olive almond', { has: 'wheat', wet: true }),

  form('bakery', 'Loaf', { starchy: 0.9 }, 'potato pumpkin carrot corn apple rice banana olive', 'saffron mushroom cocoa agave grape avocado almond maple date', { has: 'wheat' }),
  form('bakery', 'Buns', { starchy: 0.7, sweet: 0.5 }, 'cocoa saffron apple strawberry pumpkin agave maple', 'coffee carrot grape potato wine orange almond banana peach date', { has: 'wheat' }),
  form('bakery', 'Muffins', { starchy: 0.5, sweet: 0.7 }, 'strawberry apple pumpkin carrot cocoa corn orange banana peach pineapple', 'coffee saffron agave melon grape almond maple coconut cranberry date', { has: 'wheat' }),
  form('bakery', 'Doughnuts', { sweet: 0.9, starchy: 0.6 }, 'cocoa strawberry apple pumpkin agave maple', 'coffee saffron wine potato grape carrot orange banana peach almond', { has: 'wheat' }),
  form('bakery', 'Flatbread', { starchy: 0.7, savoury: 0.6 }, 'mushroom potato fish corn avocado olive', 'saffron pumpkin grape agave carrot almond', { has: 'wheat' }),
  form('bakery', 'Croissants', { starchy: 0.5, rich: 0.8 }, 'cocoa apple strawberry coffee almond', 'saffron mushroom grape pumpkin orange avocado maple banana peach olive', { has: 'wheat' }),

  ...['cafe', 'catcafe'].map((shop) => form(shop, 'Latte', { bitter: 0.6, rich: 0.7 }, 'pumpkin cocoa saffron agave maple almond', 'carrot strawberry rice corn orange banana', { has: 'coffee', wet: true })),
  ...['cafe', 'catcafe'].map((shop) => form(shop, 'Iced Coffee', { bitter: 0.6, fresh: 0.6 }, 'cocoa strawberry agave apple melon maple almond', 'grape saffron orange banana peach', { has: 'coffee', wet: true })),
  form('cafe', 'Affogato', { bitter: 0.6, sweet: 0.7, rich: 0.5 }, 'cocoa strawberry agave almond', 'wine saffron pumpkin orange maple banana', { has: 'coffee', wet: true }),
  form('chocolatier', 'Truffles', { sweet: 0.5, rich: 0.9 }, 'strawberry coffee wine saffron orange almond coconut', 'apple grape mushroom agave pumpkin maple banana peach pineapple date', { has: 'cocoa' }),
  form('chocolatier', 'Fudge', { sweet: 0.9, rich: 0.8 }, 'coffee strawberry agave pumpkin maple', 'saffron apple carrot corn wine orange almond banana date', { has: 'cocoa' }),
  form('chocolatier', 'Cocoa', { sweet: 0.5, rich: 0.8, bitter: 0.2 }, 'agave strawberry coffee saffron orange maple', 'wine pumpkin corn apple almond banana', { has: 'cocoa', wet: true }),
  form('winebar', 'Spritz', { fresh: 0.9, sweet: 0.4, bitter: 0.2 }, 'apple melon strawberry grape orange peach pineapple', 'saffron agave carrot coffee coconut', { has: 'wine', wet: true }),
  form('winebar', 'Sangria', { sweet: 0.6, rich: 0.3, fresh: 0.5 }, 'strawberry apple melon grape orange peach', 'agave saffron cocoa pumpkin pineapple coconut', { has: 'wine', wet: true }),
  form('winebar', 'Mulled Wine', { rich: 0.6, earthy: 0.4, floral: 0.2 }, 'apple saffron pumpkin cocoa orange', 'agave carrot coffee grape maple almond', { has: 'wine', wet: true }),

  form('juice', 'Smoothie', { sweet: 0.6, fresh: 0.6, rich: 0.4 }, 'strawberry melon orange avocado apple carrot banana peach pineapple', 'agave cocoa grape pumpkin saffron almond maple coconut cranberry date', { wet: true }),
  form('salad', 'Slaw', { fresh: 0.9, savoury: 0.3 }, 'carrot apple corn', 'orange melon mushroom avocado grape saffron fish almond peach olive'),
  form('salad', 'Wrap', { fresh: 0.5, savoury: 0.6, starchy: 0.4 }, 'avocado mushroom carrot corn fish potato olive', 'rice apple orange melon pumpkin saffron almond peach'),
  form('pizza', 'Pizza', { savoury: 0.7, starchy: 0.6 }, 'olive mushroom corn potato fish avocado', 'pumpkin peach carrot apple saffron almond', { has: 'wheat' }),
  form('pizza', 'Calzone', { savoury: 0.8, starchy: 0.6, rich: 0.3 }, 'olive mushroom potato fish pumpkin', 'corn carrot avocado saffron wine', { has: 'wheat' }),
  form('taffy', 'Taffy', { sweet: 1, rich: 0.3 }, 'strawberry orange apple banana date coconut', 'grape peach melon pineapple maple cranberry agave cocoa', { has: 'salt' }),
  form('taffy', 'Caramels', { sweet: 0.8, rich: 0.9 }, 'date cocoa maple almond coffee', 'coconut apple banana agave orange peach', { has: 'salt' }),
  form('taffy', 'Brittle', { sweet: 0.8, starchy: 0.2 }, 'almond maple coconut corn', 'cocoa date saffron coffee orange', { has: 'salt' }),
  form('crabshack', 'Chowder', { savoury: 0.7, rich: 0.7 }, 'crab fish potato corn', 'mushroom carrot saffron coconut', { wet: true }),
  form('crabshack', 'Cakes', { savoury: 0.8, starchy: 0.5 }, 'crab potato corn', 'fish rice carrot mushroom avocado'),
  form('crabshack', 'Rolls', { savoury: 0.7, fresh: 0.5 }, 'crab fish avocado', 'carrot rice apple corn cranberry'),
  form('catcafe', 'Cookies', { sweet: 0.9, starchy: 0.5 }, 'cocoa strawberry pumpkin apple orange almond maple coconut', 'carrot agave saffron coffee avocado melon banana peach pineapple'),

  ...['boutique', 'department'].flatMap((shop) => [
    form(shop, 'Scarf', { soft: 0.9, warm: 0.3 }, 'saffron strawberry grape carrot pumpkin melon wool orange peach', 'apple coffee cocoa wine mushroom agave avocado banana maple olive', { has: 'clothes', worn: true }),
    form(shop, 'Sweater', { soft: 0.7, warm: 0.8 }, 'wool pumpkin saffron apple grape cocoa maple', 'strawberry carrot coffee wine mushroom melon orange peach olive', { has: 'clothes', worn: true }),
    form(shop, 'Hat', { rustic: 0.5, soft: 0.5 }, 'wool mushroom saffron strawberry agave avocado', 'grape apple carrot coffee melon pumpkin orange banana maple peach olive almond', { has: 'clothes', worn: true }),
    form(shop, 'Jacket', { tough: 0.9, dark: 0.3 }, 'cocoa coffee wine grape agave', 'saffron apple mushroom wool pumpkin strawberry avocado olive maple almond', { has: 'leather', worn: true }),
    form(shop, 'Boots', { tough: 0.9, rustic: 0.5 }, 'cocoa coffee agave mushroom wine', 'wool grape saffron strawberry carrot orange avocado maple olive almond', { has: 'leather', worn: true }),
  ]),
];
/** The first shop that makes each form. Scarves are scarves wherever they are sold. */
export const FORM: Record<string, FormDef> = Object.fromEntries([...FORMS].reverse().map((f) => [f.id, f]));
/** Every kind of place that makes something. */
export const makersOf = (form: string) => FORMS.filter((f) => f.id === form).map((f) => f.shop);

/** One word for what an ingredient brings, by its strongest trait. */
export const FLAVOUR_WORDS: Record<Trait, string[]> = {
  sweet: ['Sunny', 'Honeyed', 'Candied', 'Sunday', 'Sugar-Dusted'], savoury: ['Smoky', 'Hearty', 'Sizzling', 'Roasted', 'Supper'], earthy: ['Woodland', 'Rustic', 'Hillside', 'Forager'], fresh: ['Garden', 'Summer', 'Zingy', 'Morning', 'Orchard'],
  rich: ['Velvet', 'Midnight', 'Melting', 'Silky', 'Decadent'], starchy: ['Crispy', 'Golden', 'Toasted', 'Crunchy'], floral: ['Blossom', 'Gilded', 'Meadow', 'Sunset'], bitter: ['Wide-Awake', 'Bittersweet', 'Moonlit', 'Early Bird'], briny: ['Harbor', 'Seaside', 'Dockside', 'Deep-Sea'],
  bright: ['Electric', 'Carnival', 'Parade', 'Sunburst'], warm: ['Campfire', 'Sunset', 'Harvest', 'Fireside'], dark: ['Midnight', 'Moonlit', 'Stormy', 'Velvet'], rustic: ['Woodland', 'Trail', 'Ranch', 'Hillside'], soft: ['Cloud', 'Cozy', 'Snuggly', 'Fluffy'], tough: ['Rugged', 'Rodeo', 'Thunder', 'Desert'],
};
/** What starchy things bring to something you drink or spoon up. */
export const WET_WORDS = ['Cozy', 'Homestyle', 'Creamy', 'Comfort'];
