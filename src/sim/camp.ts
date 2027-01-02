import type { GameState, Structure } from './types';
import { addressOf, bedsOf, cell, cellPos, dist, doorOf, index, islandOf, isUsable, log, neighbours, place } from './util';

/** A camp appears by itself when people have nowhere to live. The player never builds one. */
export const isCamp = (x: Structure) => x.def === 'camp';

/** The town's camp if it has room, or a new one. `spare` is how many empty blocks there must be. */
export function campWithRoom(s: GameState, spare: number, avoid?: number): Structure | undefined {
  const ix = index(s), camp = ix.structures.find(isCamp);
  // Counted live: several people can arrive during one tick.
  if (camp) return isUsable(camp) && ix.people.filter((p) => p.home === camp.id).length < bedsOf(camp) ? camp : undefined;
  const free = s.owned.flatMap((own, i) => (own && i !== avoid && !ix.grid.has(i) ? [cellPos(i)] : []));
  if (free.length < spare) return undefined;
  // Somewhere quiet, out of the way of whatever the player is building.
  const { gate } = islandOf(s), score = (q: { c: number; r: number }) => dist(doorOf(q), gate) * 0.3 - neighbours(s, q.c, q.r).length;
  const at = free.reduce((a, b) => (score(b) > score(a) ? b : a)), x = place(s, 'camp', at.c, at.r);
  x.buildLeft = 0;
  log(s, `Tents have gone up at ${addressOf(s, x)}. The town needs more homes.`, 'bad');
  return x;
}
export function strikeCamp(s: GameState, x: Structure) {
  for (const v of Object.values(s.vehicles)) if (v.target === x.id) v.target = null;
  delete s.structures[x.id];
  s.rev++;
  log(s, 'The tent camp has packed up. Everyone has a proper home.', 'good');
}
export const blockOf = (x: Structure) => cell(x.c, x.r);
