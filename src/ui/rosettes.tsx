/** A prize rosette for each achievement, cut from card. */
import type { FeatGroup } from '../sim';
import { Icon, type IconName } from './icons';

/** What is in the middle of each one. */
export const BADGES: Record<string, IconName> = {
  'pop-100': 'people', 'pop-500': 'home', 'pop-1000': 'town', district: 'map', districts: 'fit', rating: 'star', cash: 'price', credit: 'bank',
  lumber: 'tree', top: 'grow', sites: 'hammer', row: 'paint', every: 'home', plans: 'plans', dreamt: 'idea',
  combos: 'heart', 'combos-all': 'heart', triangle: 'trio', looks: 'look', eyesores: 'factory', view: 'hills',
  crops: 'trade', compost: 'crop', habit: 'diary', towns: 'letter', sell: 'export',
  notables: 'star', 'notables-all': 'trophy', happy: 'mood', hands: 'staff', dream: 'people', camp: 'tent', idea: 'idea', classic: 'book',
  visitors: 'talk', 'visitors-50k': 'letter', critic: 'star', price: 'price', winter: 'sun', rooms: 'bed', ads: 'ads', fairs: 'ticket',
  bus: 'bus', change: 'plus', fares: 'chart', subway: 'subway', modes: 'plane',
  fire: 'flame', watch: 'fish', cow: 'rainbow',
};
export const RIBBONS: Record<FeatGroup, string> = { town: '#00694b', build: '#b9520f', near: '#c0392f', work: '#42802a', people: '#7553b0', visit: '#b53f76', ride: '#2f6596', odd: '#8a5f12' };

/** The frill round the edge: a circle of little bumps. */
const FRILL = (() => { const n = 14, at = (i: number) => { const a = (i / n) * 2 * Math.PI; return `${(32 + Math.sin(a) * 27).toFixed(1)} ${(32 - Math.cos(a) * 27).toFixed(1)}`; }; return `M${at(0)}${Array.from({ length: n }, (_, i) => `A6.4 6.4 0 0 1 ${at(i + 1)}`).join('')}z`; })();
/** Pinned on if the town has it, or else only an outline of where it goes. */
export const Rosette = ({ id, group, won, secret, size = 56 }: { id: string; group: FeatGroup; won: boolean; secret?: boolean; size?: number }) => <span class={`rosette ${won ? 'got' : ''}`} style={{ '--k': RIBBONS[group], width: `${size}px`, height: `${Math.round(size * 1.22)}px` }} aria-hidden="true">
  <svg viewBox="0 0 64 78">{won ? <><path class="tails" d="M19 46L11 75l10-4 7 6 5-25zM45 46l8 29-10-4-7 6-5-25z" /><path class="frill" d={FRILL} /><circle class="face" cx="32" cy="32" r="21" /></> : <circle class="gap" cx="32" cy="32" r="25" />}</svg>
  {secret ? <b>?</b> : <Icon of={BADGES[id]} size={Math.round(size * 0.4)} />}
</span>;
