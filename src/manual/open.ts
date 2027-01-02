/** What the page runs first. The booklet reads the saved towns to know what to keep sealed, and never moves or changes them. */
import '@fontsource/baloo-2/500.css';
import '@fontsource/baloo-2/700.css';
import '@fontsource/baloo-2/800.css';
import '@fontsource/lilita-one/400.css';
import '@fontsource/overpass/700.css';
import '@fontsource/overpass/800.css';
import './manual.css';
import { openBox } from '../ui/box';
import { openSaves } from '../ui/saves';

void openSaves(openBox, true).then(() => import('./main'));
