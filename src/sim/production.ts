import { isCamp } from './camp';
import { finishUpgrade } from './logistics';
import { BURN_TIME, REPAIR, REPAIR_STEP, CREWS, CREWS_PER_COMPANY, DAY, GROW_AMOUNT, GROW_EVERY, HARVEST_TIME, MAX_PLANTING_TIME, TILL_TIME } from './config';
import { CROPS, GOODS } from './data';
import { comboOf, productivity } from './people';
import type { Emit, GameState, Structure } from './types';
import { sellPower, waterSupply } from './utilities';
import { allOf,
  clamp, deed, defOf, doorOf, index, interrupt, isBuilt, isShut, isDaytime, isTop, isUsable, log, mod, rand, randInt, storageOf, yieldScale, addressOf, streetName, huntOf } from './util';

/** Work done here this minute: the sum of everyone on duty. */
export function labour(s: GameState, x: Structure): number {
  const staff = index(s).onDuty.get(x.id) ?? [];
  return staff.reduce((n, p) => n + productivity(p, x), 0) * (comboOf(s, x) ? 1.2 : 1);
}

/** Growth multiplier from time of day and weather, per the design doc. */
export function growthFactor(s: GameState, x: Structure): number {
  const crop = CROPS[x.farm!.crop]!;
  let f = isDaytime(s.time) ? 1 : crop.night;
  if (crop.indoor) f *= isTop(x) ? 1.25 : 1;
  else {
    const sky = s.weather === 'snow' ? crop.snow ?? 0 : s.weather === 'rain' || s.weather === 'storm' ? crop.rain ?? 0.6 : s.rainedUntil > s.time ? 1.5 : crop.arid ? Math.max(1, waterSupply(s).dry) : waterSupply(s).dry;
    // Top farms shrug off bad weather and still enjoy the good.
    f *= isTop(x) ? Math.max(1, sky) : sky;
  }
  return f * mod(s, 'growth') * (1 + Math.min(5, x.farm!.harvests) * 0.05) * (x.farm!.compost ? 1.4 : 1);
}

function updateFarm(s: GameState, x: Structure, emit: Emit) {
  const f = x.farm!, crop = CROPS[f.crop]!;
  if (f.phase === 'grow') {
    if (s.time % GROW_EVERY) return;
    const factor = growthFactor(s, x);
    // The roll is capped at certain, so anything above that becomes extra growth.
    const chance = crop.rate * factor;
    if (rand(s) < chance) f.progress += crop.rate * GROW_AMOUNT * Math.max(1, chance);
    if (f.progress >= 100) { f.phase = 'harvest'; f.progress = 0; }
    return;
  }
  const work = labour(s, x);
  if (!work) return;
  if (f.phase === 'harvest' && f.progress >= 100) { bringIn(s, x, emit); return; }
  const need = f.phase === 'till' ? TILL_TIME : f.phase === 'plant' ? Math.max(20, crop.plant * MAX_PLANTING_TIME) : HARVEST_TIME;
  f.progress = Math.min(100, f.progress + (work / need) * 100);
  if (f.progress < 100) return;
  if (f.phase === 'till') { f.phase = 'plant'; f.progress = 0; }
  else if (f.phase === 'plant') {
    f.phase = 'grow'; f.progress = 0;
    f.compost = (x.stock.compost ?? 0) >= 4;
    if (f.compost) x.stock.compost! -= 4;
  } else bringIn(s, x, emit);
}
function bringIn(s: GameState, x: Structure, emit: Emit) {
  const f = x.farm!, crop = CROPS[f.crop]!;
  const room = storageOf(x) - (x.stock[f.crop] ?? 0);
  // Wait for a truck rather than waste a crop.
  if (room < crop.min * 0.5) return;
  const bonus = 1 + Math.min(10, f.harvests) * 0.03;
  const n = Math.min(room, Math.round(randInt(s, crop.min, crop.max) * bonus * yieldScale(x) * mod(s, 'yield')));
  x.stock[f.crop] = (x.stock[f.crop] ?? 0) + n;
  f.harvests++; f.phase = 'till'; f.progress = 0; f.compost = false;
  s.stats.harvests++; deed(s, `crop:${f.crop}`);
  emit({ type: 'pop', at: doorOf(x), text: `+${n} ${GOODS[f.crop].name}` });
}

/** Top-level factories tick over on their own while their staff are away. */
export const nightMachines = (s: GameState, x: Structure) => isTop(x) && !!index(s).staff.get(x.id)?.length && !index(s).onDuty.get(x.id)?.length;
function updateFactory(s: GameState, x: Structure) {
  const r = defOf(x).recipe!;
  if ((x.stock[r.in] ?? 0) < r.inQty || (x.stock[r.out] ?? 0) + r.outQty > storageOf(x) / 2) return;
  x.progress += ((nightMachines(s, x) ? 0.8 : labour(s, x)) * yieldScale(x) / r.work) * 100;
  if (x.progress < 100) return;
  x.progress = 0;
  x.stock[r.in]! -= r.inQty;
  x.stock[r.out] = (x.stock[r.out] ?? 0) + r.outQty;
}

/** Boats tied up because of the weather. */
export const stormBound = (s: GameState, x: Structure) => s.weather === 'storm' && !isTop(x);
/** Too little room left at a dock for another catch, or at a mine for another load. */
export const dockFull = (x: Structure) => { const b = huntOf(x)!; return storageOf(x) - (x.stock[b.good] ?? 0) < b.min * yieldScale(x) * 0.5; };
function updateDock(s: GameState, x: Structure, emit: Emit) {
  const b = huntOf(x)!, mine = !defOf(x).boats;
  if (!mine && stormBound(s, x)) return;
  x.progress = Math.min(100, x.progress + (labour(s, x) / b.work) * 100);
  // A full boat waits beside a full dock rather than throw anything back.
  if (x.progress < 100 || dockFull(x)) return;
  const n = Math.min(storageOf(x) - (x.stock[b.good] ?? 0), Math.round(randInt(s, b.min, b.max) * yieldScale(x) * (mine && isTop(x) && rand(s) < 0.2 ? 2 : 1)));
  x.progress = 0; x.stock[b.good] = (x.stock[b.good] ?? 0) + n;
  emit({ type: 'pop', at: doorOf(x), text: `+${n} ${GOODS[b.good].name}` });
}

export const repairCost = (x: Structure) => Math.round(defOf(x).cost * (REPAIR + REPAIR_STEP * (x.level - 1)));

export function buildSpeed(s: GameState): number {
  const crew = allOf(s, 'builders').reduce((n, x) => n + (index(s).onDuty.get(x.id)?.length ?? 0) * (isTop(x) ? 2 : 1), 0);
  return (1 + Math.min(12, crew) * 0.35) * mod(s, 'build');
}

/** Sites and upgrades that have their lumber, in the order they will get a crew. */
function readySites(s: GameState) {
  return index(s).structures.filter((x) => !x.lumberDue && (!isBuilt(x) || (x.workLeft && !x.fire && !x.ruined && !x.repairLeft)))
    .sort((a, b) => +!!b.begun - +!!a.begun || (a.turn ?? 0) - (b.turn ?? 0) || a.id - b.id);
}
/** How many sites can be worked on at once, and which are being worked on now. */
export function crews(s: GameState) {
  const ix = index(s), limit = allOf(s, 'builders').reduce((n, x) => n + (isBuilt(x) && !x.ruined && ix.staff.get(x.id)?.length ? CREWS_PER_COMPANY + x.level : 0), CREWS);
  const ready = readySites(s);
  return { limit, active: ready.slice(0, limit), waiting: ready.slice(limit) };
}
/** A crew arrives. If the place has to shut, everyone inside leaves. */
function begin(s: GameState, x: Structure) {
  x.begun = true;
  if (!isShut(x)) return;
  for (const p of index(s).people) if (p.at === x.id && (p.doing === 'work' || p.doing === 'visit' || p.room === x.id)) interrupt(s, p);
}

export function updateStructures(s: GameState, emit: Emit) {
  const ix = index(s), speed = buildSpeed(s), busy = new Set(crews(s).active);
  const canBurn = s.unlocked.includes('fire') && ix.structures.length > 6 && s.weather !== 'rain', bins = s.unlocked.includes('dump'), hourly = s.time % 60 === 0;
  const safe = allOf(s, 'fire').filter((x) => isTop(x) && !x.ruined);
  const hosed = new Set(ix.structures.some((x) => x.fire > 0) ? Object.values(s.vehicles).filter((v) => v.kind === 'fire' && v.state === 'unloading').map((v) => v.target) : []);
  for (const x of ix.structures) {
    if (!isBuilt(x)) {
      if (!busy.has(x)) continue;
      x.begun = true;
      x.buildLeft -= speed;
      if (isBuilt(x)) {
        x.buildLeft = 0; x.begun = false; s.stats.built++; s.rev++;
        log(s, `${x.name} is open at ${addressOf(s, x)}.`, 'good');
        emit({ type: 'pop', at: doorOf(x), text: '* open *' });
      }
      continue;
    }
    if (x.fire > 0) {
      // Once a crew is at work the fire only shrinks, which is up to them.
      if (hosed.has(x.id)) continue;
      x.fire += s.weather === 'rain' || s.weather === 'storm' ? 0.5 : 1;
      if (x.fire >= BURN_TIME) {
        x.fire = 0; x.ruined = true; s.rev++;
        log(s, `Fire wrecked ${x.name}. Repairs cost $${repairCost(x)}.`, 'bad');
        emit({ type: 'toast', text: `${x.name} is wrecked and needs repairs`, mood: 'bad' });
      }
      continue;
    }
    if (x.ruined) continue;
    if (x.repairLeft > 0) { x.repairLeft = Math.max(0, x.repairLeft - speed); continue; }
    if (x.workLeft && busy.has(x)) {
      if (!x.begun) begin(s, x);
      x.workLeft = Math.max(0, x.workLeft - speed);
      if (!x.workLeft) finishUpgrade(s, x, emit);
    }
    // Statues and monuments are stone and bronze, so they never burn.
    if (canBurn && !isShut(x) && !isCamp(x) && !defOf(x).auraUp && rand(s) < (0.012 / DAY) * mod(s, 'fire') && !safe.some((q) => Math.max(Math.abs(q.c - x.c), Math.abs(q.r - x.r)) <= 3)) {
      x.fire = 1;
      log(s, `Fire at ${x.name} on ${streetName(s, x.r + 1)}!`, 'bad');
      emit({ type: 'toast', text: `Fire at ${x.name}!`, mood: 'bad' });
    }
    if (!isUsable(x)) continue;
    if (x.farm) updateFarm(s, x, emit);
    else if (defOf(x).recipe) updateFactory(s, x);
    else if (huntOf(x)) updateDock(s, x, emit);
    if (hourly) sellPower(s, x);
    if (bins && hourly && defOf(x).beds) x.trash = clamp(x.trash + 0.6 * mod(s, 'litter'), 0, 100);
    if (!bins) x.trash = Math.min(x.trash, 40);
  }
}
