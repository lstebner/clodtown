/** What each invention is served in, and its colours. The little pictures on cards and the big paper ones in town both go by this. */
import type { GameState, Good, Invention, Structure } from '../sim';
import { specialsAt } from '../sim';

export type Vessel = 'glass' | 'shake' | 'mug' | 'bowl' | 'cone' | 'sundae' | 'jar' | 'pie' | 'plate' | 'loaf' | 'buns' | 'ring' | 'bag' | 'skewer' | 'taco' | 'scarf' | 'sweater' | 'hat' | 'jacket' | 'boots';
export const VESSEL: Record<string, Vessel> = {
  Juice: 'glass', Jam: 'jar', Pickles: 'jar', Chips: 'bag',
  Milkshake: 'shake', 'Ice Cream': 'cone', Sundae: 'sundae', Sorbet: 'sundae', Tart: 'pie', Fritters: 'plate', Pudding: 'bowl',
  Soup: 'bowl', Stew: 'bowl', Pie: 'pie', Risotto: 'bowl', Salad: 'bowl', Skewers: 'skewer', Dumplings: 'plate', Curry: 'bowl', Tacos: 'taco', Noodles: 'bowl',
  Smoothie: 'shake', Slaw: 'bowl', Chowder: 'bowl', Taffy: 'plate', Caramels: 'plate', Brittle: 'plate', Cakes: 'plate', Rolls: 'taco', Wrap: 'taco', Cookies: 'plate', Pizza: 'pie', Calzone: 'taco',
  Loaf: 'loaf', Buns: 'buns', Muffins: 'buns', Doughnuts: 'ring', Flatbread: 'pie', Croissants: 'buns',
  Latte: 'mug', 'Iced Coffee': 'glass', Affogato: 'mug', Truffles: 'plate', Fudge: 'plate', Cocoa: 'mug', Spritz: 'glass', Sangria: 'glass', 'Mulled Wine': 'mug',
  Scarf: 'scarf', Sweater: 'sweater', Hat: 'hat', Jacket: 'jacket', Boots: 'boots',
};
/** Each ingredient as it looks once it has been mashed, stirred or dyed into something. */
const MIXED: Partial<Record<Good, string>> = {
  strawberry: '#ee5470', corn: '#f6cf45', pumpkin: '#f0862e', agave: '#63b59c', apple: '#a9cf4a', orange: '#ffa832', avocado: '#b9cf63', banana: '#f8dd6a', peach: '#ffae84', almond: '#dcb483', maple: '#c8722c', olive: '#98a150', pineapple: '#ffd257', coconut: '#fbf6ea', cranberry: '#d13452', date: '#a8623a', salt: '#f4f8fa', crab: '#f08a63', mushroom: '#b98a68', wool: '#f3ead8', wheat: '#dfb25c', potato: '#d9b579', carrot: '#f59a3a', rice: '#f4eeda', fish: '#6fb3d6',
  melon: '#ff8a78', saffron: '#f2b01e', grape: '#8a55b8', coffee: '#8b5a38', cocoa: '#6a3f2a', wine: '#a3244c', clothes: '#5b90b8', leather: '#a8693a', tins: '#8fb6c9',
};
/** Two colours, the strongest first. Something made from a single thing gets cream to go with it. */
export function mixOf(goods: Good[]): [string, string] { const [a, b] = goods.map((g) => MIXED[g] ?? '#d9b579'); return [a, b ?? '#fff3dc']; }
/** The invention a place is proudest of, which it puts up on a post outside: a classic if it sells one, or else the newest. */
export const pride = (s: GameState, x: Structure): Invention | undefined => { const all = specialsAt(s, x); return all.find((d) => d.classic) ?? all.at(-1); };
