/** Two-in-one places, which residents dream up and pitch to the player. Every pair is worked out from its two halves, so none of them is written down. */
import type { StructureDef } from './data';

/** What each kind of place lends to a name: first as the twist, then as the thing itself. */
export const HALVES: Record<string, { twist: string; main: string; a: string }> = {
  stand: { twist: 'Farm-Fresh', main: 'Market', a: 'a market stall' }, diner: { twist: 'Dinner', main: 'Diner', a: 'a restaurant' }, bakery: { twist: 'Fresh-Baked', main: 'Bakery', a: 'a bakery' },
  sweets: { twist: 'Ice Cream', main: 'Ice Cream Parlor', a: 'an ice cream parlor' }, grocery: { twist: 'Supermarket', main: 'Grocery', a: 'a grocery store' }, boutique: { twist: 'Dress-Up', main: 'Boutique', a: 'a boutique' },
  cafe: { twist: 'Coffeehouse', main: 'Café', a: 'a coffee house' }, chocolatier: { twist: 'Chocolate', main: 'Chocolate Shop', a: 'a chocolate shop' }, department: { twist: 'Five-Floor', main: 'Emporium', a: 'a department store' }, winebar: { twist: 'Cocktail', main: 'Bar', a: 'a rooftop bar' },
  juice: { twist: 'Smoothie', main: 'Juice Bar', a: 'a juice bar' }, salad: { twist: 'Salad', main: 'Salad Bar', a: 'a salad bar' }, catcafe: { twist: 'Cat', main: 'Cat Cafe', a: 'a cat cafe' },
  pizza: { twist: 'Pizza', main: 'Pizzeria', a: 'a pizzeria' },
  park: { twist: 'Garden', main: 'Garden', a: 'a garden' }, skatepark: { twist: 'Roller', main: 'Rink', a: 'a skate park' }, putt: { twist: 'Mini-Golf', main: 'Putt-Putt', a: 'mini golf' },
  pool: { twist: 'Swim-Up', main: 'Pool', a: 'a swimming pool' }, arcade: { twist: 'Pinball', main: 'Arcade', a: 'an arcade' }, records: { twist: 'Vinyl', main: 'Record Shop', a: 'a record shop' }, karts: { twist: 'Drive-Through', main: 'Speedway', a: 'a go-kart track' },
  cinema: { twist: 'Movie-Night', main: 'Cinema', a: 'a movie theater' }, sports: { twist: 'Stadium', main: 'Arena', a: 'a sports hall' }, casino: { twist: 'Lucky', main: 'Casino', a: 'a casino' }, aquarium: { twist: 'Undersea', main: 'Aquarium', a: 'an aquarium' },
  golf: { twist: 'Country Club', main: 'Golf Club', a: 'a golf club' }, zoo: { twist: 'Safari', main: 'Zoo', a: 'a zoo' }, concert: { twist: 'Live-Music', main: 'Music Hall', a: 'a concert hall' }, themepark: { twist: 'Roller-Coaster', main: 'Fun Park', a: 'a theme park' },
};
/** Too much the same to be an idea. */
const SAME = [['golf', 'putt'], ['boutique', 'department'], ['grocery', 'stand'], ['sweets', 'chocolatier'], ['grocery', 'department'], ['stand', 'juice'], ['diner', 'salad'], ['cafe', 'catcafe']];
export const mixId = (twist: string, main: string) => `${twist}+${main}`;
export const canMix = (twist: string, main: string) => !!HALVES[twist] && !!HALVES[main] && twist !== main && !SAME.some((q) => q.includes(twist) && q.includes(main));

const BLURBS = [(a: string, b: string) => `Half ${a}, half ${b}, and nobody can find the join.`, (a: string, b: string) => `What happens when ${a} and ${b} share a roof.`, (a: string, b: string) => `Come for ${b}, stay for ${a}.`, (a: string, b: string) => `You had to be there. It's ${b}, but also ${a}.`];
/** One place that is two. It costs more than either but less than both, does a bit more than either, and sells whatever its halves sell. */
function blend(a: StructureDef, b: StructureDef): StructureDef {
  const p = a.venue!, q = b.venue!, free = p.free && q.free, mid = (x: number, y: number) => Math.round((x + y) / 2), uses = [...new Set([...(p.uses ?? []), ...(q.uses ?? [])])], treats = [...new Set([...(p.treats ?? []), ...(q.treats ?? [])])].filter((g) => !uses.includes(g));
  return {
    id: mixId(a.id, b.id), parts: [a.id, b.id], name: `${HALVES[a.id].twist} ${HALVES[b.id].main}`, category: b.category, blurb: BLURBS[(a.id.length * 3 + b.id.length) % BLURBS.length](HALVES[a.id].a, HALVES[b.id].a),
    cost: Math.round(Math.max((a.cost + b.cost) * 0.8, Math.max(a.cost, b.cost) * 1.15) / 50) * 50, build: Math.max(a.build, b.build), upkeep: Math.round((a.upkeep + b.upkeep) * 0.7), aura: mid(a.aura, b.aura),
    jobs: free ? 0 : Math.max(2, Math.ceil((a.jobs + b.jobs) / 2)), shifts: b.jobs ? b.shifts : a.shifts, wage: Math.max(a.jobs ? a.wage : 0, b.jobs ? b.wage : 0) || b.wage,
    venue: {
      tag: q.tag, ...(p.tag !== q.tag ? { also: p.tag } : {}), price: free ? 0 : Math.round(p.price && q.price ? ((p.price + q.price) / 2) * 1.1 : Math.max(p.price, q.price) * 0.9), seats: Math.max(8, mid(p.seats, q.seats)), stay: mid(p.stay, q.stay),
      eat: Math.round(Math.max(p.eat, q.eat) * 0.8), fun: Math.min(100, Math.round(Math.max(p.fun, q.fun) * 0.8 + Math.min(p.fun, q.fun) * 0.4)), ...(uses.length ? { uses } : {}), ...(treats.length ? { treats } : {}), ...(free ? { free } : {}),
    },
    ...(uses.length ? { storage: Math.max(a.storage ?? 0, b.storage ?? 0) } : {}), ...(b.outdoor ? { outdoor: true } : {}), ...(b.lift ? { lift: b.lift } : {}),
  };
}
export const allMixes = (list: StructureDef[]) => { const halves = list.filter((d) => HALVES[d.id]); return halves.flatMap((a) => halves.filter((b) => canMix(a.id, b.id)).map((b) => blend(a, b))); };
