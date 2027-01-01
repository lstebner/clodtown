/** What the game calls itself on the title screen and the browser tab. To go back to ModTown, change the one word in BRAND (and the titles in index.html, which show while the game loads, and in public/manifest.webmanifest, for when it is installed). */
import { FarmhandLogo } from './FarmhandLogo';
import { Logo as ModTownLogo } from './Logo';

const BRANDS = {
  farmhand: { name: 'Farmhand: Sprawling Acres', Logo: FarmhandLogo },
  modtown: { name: 'ModTown', Logo: ModTownLogo },
};
const BRAND: keyof typeof BRANDS = 'farmhand';
export const GAME = BRANDS[BRAND];

/** Who makes it, and what else they made. */
export const STUDIO = {
  name: 'Rainbow Cow',
  games: [
    { name: 'Farmhand', text: 'The original Farmhand experience', url: 'https://www.farmhand.life' },
    { name: 'Farmhand Go!', text: 'A fast-paced farming game', url: 'https://rainbowcow-studio.itch.io/farmhand-go' },
  ],
  /** An invite that doesn't run out. Farmhand uses the same one. */
  discord: 'https://discord.gg/6cHEZ9H',
};
