/** Drawings for buttons and counters. Every path fits a 40 by 40 box. */
import type { JSX } from 'preact';

const PATHS = {
  look: 'M2 20C8 10 14 7 20 7s12 3 18 13c-6 10-12 13-18 13S8 30 2 20zM20 13a7 7 0 1 0 0 14a7 7 0 0 0 0-14z',
  staff: 'M20 4a7 7 0 1 1 0 14a7 7 0 0 1 0-14zM6 36c0-10 6-15 14-15s14 5 14 15z',
  price: 'M4 4h14l18 18-14 14L4 18zM12 9a3 3 0 1 0 0 6a3 3 0 0 0 0-6z',
  crop: 'M18 37V23C8 23 4 17 4 8c9 0 14 4 16 11C21 10 27 5 36 5c0 10-5 15-14 15v17z',
  dig: 'M5 13C13 3 27 3 35 13c-5-3-9-4-12.500-4.200V37h-5V8.800C14 9 10 10 5 13z',
  ads: 'M4 15h9L31 5v28L13 24H4zM8 26h7l3 10h-6zM34 13c4 3 4 9 0 12z',
  grow: 'M20 3l15 15h-9v19H14V18H5z',
  paint: 'M8 4h22v10H8zM30 7h6v12H21v5h3v12h-8V24h3v-9h15v-5h-4z',
  name: 'M5 35l2-10L26 6l8 8-19 19zM28 4l3-2 7 7-2 3z',
  remove: 'M15 3h10l2 4h9v5H4V7h9zM7 15h26l-2 22H9zM14 20v12h3V20zM23 20v12h3V20z',
  hammer: 'M6 6h20c6 0 9 4 10 9l-8-3v5h-4v20h-8V17H6z',
  close: 'M10 5l10 10L30 5l5 5-10 10 10 10-5 5-10-10-10 10-5-5 10-10L5 10z',
  people: 'M13 5a6 6 0 1 1 0 12a6 6 0 0 1 0-12zM27 5a6 6 0 1 1 0 12a6 6 0 0 1 0-12zM2 34c0-10 4-15 11-15 3 0 5 1 7 3 2-2 4-3 7-3 7 0 11 5 11 15z',
  trade: 'M3 11L20 3l17 8v19l-17 8-17-8zM8 15v12l9 4V19zM23 19v12l9-4V15zM20 8l-9 4 9 4 9-4z',
  plans: 'M5 5h25a5 5 0 0 1 5 5v25H10a5 5 0 0 1-5-5zM11 11v14h6v-6h6v6h6V11z',
  bank: 'M20 3l17 10v4H3v-4zM6 19h6v11H6zM17 19h6v11h-6zM28 19h6v11h-6zM3 32h34v5H3z',
  menu: 'M4 7h32v6H4zM4 17h32v6H4zM4 27h32v6H4z',
  map: 'M17 3h6v5h10l5 5-5 5H23v3h10v10H23v7h-6v-7H7l-5-5 5-5h10v-3H7V8h10z',
  boat: 'M18 2v22H5zM22 7l12 17H22zM2 28h36l-6 9H8z',
  plus: 'M16 5h8v11h11v8H24v11h-8V24H5v-8h11z',
  minus: 'M5 16h30v8H5z',
  fit: 'M4 4h12v5H9v7H4zM24 4h12v12h-5V9h-7zM4 24h5v7h7v5H4zM31 24h5v12H24v-5h7z',
  full: 'M22 4h14v14l-5-5-7 7-4-4 7-7zM18 36H4V22l5 5 7-7 4 4-7 7z',
  heart: 'M20 36C6 26 3 19 3 13c0-9 12-12 17-3 5-9 17-6 17 3 0 6-3 13-17 23z',
  mood: 'M20 3a17 17 0 1 1 0 34a17 17 0 0 1 0-34zM12 12v6h4v-6zM24 12v6h4v-6zM10 22c2 12 18 12 20 0z',
  home: 'M20 4l17 14h-5v18H22V25h-4v11H8V18H3z',
  diary: 'M8 3h24v34H8zM13 10v3h14v-3zM13 17v3h14v-3zM13 24v3h9v-3z',
  left: 'M26 4l6 6-10 10 10 10-6 6-16-16z',
  right: 'M14 4l-6 6 10 10L8 30l6 6 16-16z',
  talk: 'M8 4h24a5 5 0 0 1 5 5v15a5 5 0 0 1-5 5H19l-10 9v-9H8a5 5 0 0 1-5-5V9a5 5 0 0 1 5-5zM10 14v5h5v-5zM17.500 14v5h5v-5zM25 14v5h5v-5z',
  town: 'M3 6h34v17H3zM9 23h5v14H9zM26 23h5v14h-5z',
  bus: 'M5 6h30v24h-3v5h-6v-5H14v5H8v-5H5zM9 11v8h22v-8zM10 23v3h5v-3zM25 23v3h5v-3z',
  subway: 'M9 4h22l3 6v18l-5 4 4 5h-6l-3-4h-8l-3 4H7l4-5-5-4V10zM11 10v9h18v-9zM11 23v4h5v-4zM24 23v4h5v-4z',
  idea: 'M20 2a13 13 0 0 1 8 23c-2 1.500-2 3-2 5H14c0-2 0-3.500-2-5a13 13 0 0 1 8-23zM14 32h12v3H14zM16 36.500h8v2.500h-8z',
  export: 'M17 3h6v14h7L20 28 10 17h7zM4 25h6v6h20v-6h6v12H4z',
  import: 'M20 3l10 11h-7v14h-6V14h-7zM4 25h6v6h20v-6h6v12H4z',
  chart: 'M4 22h8v14H4zM16 12h8v24h-8zM28 4h8v32h-8z',
  tab: 'M22 3h15v15l-5-5-12 12-5-5L27 8zM3 9h13v6H9v16h16v-7h6v13H3z',
  book: 'M4 6c6-2 12-1 15 2v27c-4-3-9-4-15-2zM36 6c-6-2-12-1-15 2v27c4-3 9-4 15-2z',
  trophy: 'M11 4h18v3h7v5c0 5-3 8-8 9-1 3-3 5-6 6v4h6v5H12v-5h6v-4c-3-1-5-3-6-6-5-1-8-4-8-9V7h7zM8 11c0 3 1 5 3 6v-6zM32 11h-3v6c2-1 3-3 3-6z',
  tree: 'M20 2l12 15h-6l9 12H23v9h-6v-9H5l9-12H8z',
  trio: 'M20 2a7 7 0 0 1 3 13l5 8a7 7 0 1 1-4 7h-8a7 7 0 1 1-4-7l5-8a7 7 0 0 1 3-13z',
  factory: 'M4 36V17l9 7v-7l9 7 1-19h6l1 19 6-6v18zM10 28v4h5v-4zM21 28v4h5v-4z',
  hills: 'M1 34L14 9l8 15 5-8 12 18zM14 16l-3 6 3-1 3 1z',
  letter: 'M3 8h34v24H3zM6 11v4l14 9 14-9v-4l-14 9z',
  tent: 'M20 4l19 31H27l-7-14-7 14H1z',
  sun: 'M20 11a9 9 0 1 1 0 18a9 9 0 0 1 0-18zM18 2h4v6h-4zM18 32h4v6h-4zM2 18h6v4H2zM32 18h6v4h-6zM6 9l3-3 4 4-3 3zM27 30l3-3 4 4-3 3zM31 6l3 3-4 4-3-3zM10 27l3 3-4 4-3-3z',
  bed: 'M3 8h5v13h29v13h-5v-6H8v6H3zM11 11h10a4 4 0 0 1 4 4v3H11z',
  ticket: 'M3 9h34v7a4 4 0 0 0 0 8v7H3v-7a4 4 0 0 0 0-8zM24 12v4h3v-4zM24 18v4h3v-4zM24 24v4h3v-4z',
  plane: 'M37 3c-3-2-6 0-8 2l-7 7L6 8l-3 3 13 8-6 6-5-1-3 3 7 4 4 7 3-3-1-5 6-6 8 13 3-3-4-16 7-7c2-2 4-5 2-8z',
  flame: 'M21 2c2 8 12 12 12 22a13 13 0 0 1-26 0c0-6 3-9 6-13 1 4 2 5 4 6 3-5 4-9 4-15zM20 22c-3 4-5 6-5 9a5 5 0 0 0 10 0c0-3-3-5-5-9z',
  fish: 'M3 20c6-9 17-12 26-4l8-7v22l-8-7C20 32 9 29 3 20zM10 16v4h4v-4z',
  rainbow: 'M2 32a18 18 0 0 1 36 0h-5a13 13 0 0 0-26 0zM10 32a10 10 0 0 1 20 0h-5a5 5 0 0 0-10 0z',
  star: 'M20 3l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z',
} as const;
export type IconName = keyof typeof PATHS;
export const Icon = ({ of, size = 24 }: { of: IconName; size?: number }) => <svg class="ic" aria-hidden="true" width={size} height={size} viewBox="0 0 40 40"><path d={PATHS[of]} fill="currentColor" fill-rule="evenodd" /></svg>;

const MEEPLE = 'M20 3a8 8 0 0 1 7 12c6 2 11 5 11 9 0 3-3 4-8 3l5 12c1 3 0 4-3 4h-7l-5-9-5 9H8c-3 0-4-1-3-4l5-12c-5 1-8 0-8-3 0-4 5-7 11-9a8 8 0 0 1 7-12z';
/** A wooden figure, for anyone who has a job or a bed. */
export const Pawn = ({ size = 32, fill, line = '#fff', dash }: { size?: number; fill: string; line?: string; dash?: boolean }) => <svg class="pawn" aria-hidden="true" width={size} height={Math.round(size * 1.15)} viewBox="0 0 40 46"><path d={MEEPLE} fill={fill} stroke={line} stroke-width="2.4" stroke-dasharray={dash ? '4 3' : undefined} /></svg>;

/** A face that looks how its owner feels. */
export function Mug({ happy, color, visitor }: { happy: number; color: string; visitor?: boolean }): JSX.Element {
  const mouth = happy > 70 ? 'M12 23q8 9 16 0' : happy > 45 ? 'M13 26h14' : 'M12 28q8-8 16 0';
  return <svg class="mug" aria-hidden="true" viewBox="0 0 40 40">{visitor ? <rect x="2" y="2" width="36" height="36" rx="10" fill={color} /> : <circle cx="20" cy="20" r="18" fill={color} />}<circle cx="20" cy="21" r="13" fill="#fff6e6" /><path d="M14 16v4M26 16v4" stroke="#33283a" stroke-width="3.4" stroke-linecap="round" /><path d={mouth} fill="none" stroke="#33283a" stroke-width="2.8" stroke-linecap="round" /></svg>;
}


